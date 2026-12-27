import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FLIGHT_RECORD_SCHEMA_VERSION, FlightEvent, FlightRecord } from "./src/authored/flight-record.schema";
import { RuntimeTurn } from "./src/authored/runtime-move.schema";
import { loadAuthoredTexts } from "./src/mechanics/authored-texts";
import { systemClockAndIds } from "./src/mechanics/clock-and-ids";
import { loadCollins } from "./src/mechanics/collins";
import { loadModelSettings } from "./src/mechanics/config";
import { stampGaps } from "./src/mechanics/context-assembler";
import { beginConversation } from "./src/mechanics/conversation";
import { keyAt, type FlightRecordStore } from "./src/mechanics/flight-record-store";
import { flownPackage } from "./src/mechanics/flight-record-views";
import { modelClient } from "./src/mechanics/generate";
import { modelsOf } from "./src/mechanics/models";
import { openingCard } from "./src/mechanics/opening-card";
import { practiceSelectionPolicy } from "./src/mechanics/practice-selection-policy";
import { claudeSubscription } from "./src/mechanics/claude-subscription";
import { packageAttempt, prepareFlight } from "./src/mechanics/prepare-flight";
import { notOkWith, ok, type Result } from "./src/mechanics/result";
import { PACKAGE_ATTEMPTS } from "./src/mechanics/retry";
import { runtimeTurn } from "./src/mechanics/runtime-turn";

// #167
const OPENINGS = 20;
const MOST_FLIGHTS = 32;
const AT_ONCE = 3;

const [folder, fake, mode] = process.argv.slice(2);
if (folder === undefined) throw new Error("name the folder the results go in");
const settings = loadModelSettings();
const client = modelClient(settings);
if (fake !== "--fake" && client.paidBy !== "subscription")
  throw new Error("this trial runs on the Claude subscription only: set MODEL_PAID_BY=subscription");

const records = join(folder, "records");
const openings = join(folder, "openings");
for (const path of [records, openings]) mkdirSync(path, { recursive: true });

writeFileSync(join(folder, ".gitignore"), "*\n");

const flights = new Map<string, FlightRecord>();
const save = (file: string, value: unknown) => {
  writeFileSync(`${file}.part`, JSON.stringify(value, null, 1));
  renameSync(`${file}.part`, file);
};
const atUsageLimit = (e: FlightEvent) => "error" in e.data && e.data.error?.atUsageLimit === true;
for (const file of readdirSync(records).filter((name) => name.endsWith(".json"))) {
  const record = FlightRecord.parse(JSON.parse(readFileSync(join(records, file), "utf8")));
  const stopped = record.findIndex(atUsageLimit);
  const [first] = record;
  if (first !== undefined) flights.set(first.flightId, stopped === -1 ? record : record.slice(0, stopped));
}

const issuesOf = (error: { issues: readonly { path: readonly PropertyKey[]; message: string }[] }) =>
  error.issues.map((i) => `${i.path.map(String).join(".")}: ${i.message}`);

const recordOf = (flightId: string): FlightRecord => flights.get(flightId) ?? [];

function added(flightId: string, eventFor: (record: FlightRecord) => Result<FlightEvent>): Result<FlightEvent> {
  const record = recordOf(flightId);
  const event = eventFor(record);
  if (!event.ok) return event;
  const parsed = FlightEvent.safeParse({ ...event.value, schemaVersion: FLIGHT_RECORD_SCHEMA_VERSION });
  if (!parsed.success) return notOkWith(issuesOf(parsed.error));
  const gaps = stampGaps(parsed.data);
  if (gaps.length > 0) return notOkWith(gaps);
  const whole = FlightRecord.safeParse([...record, parsed.data]);
  if (!whole.success) return notOkWith(issuesOf(whole.error));
  flights.set(flightId, whole.data);
  save(join(records, `${flightId}.json`), whole.data);
  return ok(parsed.data);
}

const noDatabase = { executeSql: () => Promise.resolve({ rows: [] }) };
const store: FlightRecordStore = {
  async append(event, andThen) {
    const stands = added(event.flightId, () => ok(event));
    if (stands.ok) await andThen?.(noDatabase);
    return stands;
  },
  appendTo: (flightId, eventFor) => Promise.resolve(added(flightId, eventFor)),
  flight: (pilotId, flightId, steps) =>
    Promise.resolve(
      recordOf(flightId).filter((e) => e.pilotId === pilotId && (steps === undefined || steps.includes(e.step))),
    ),
  pilotFlights: (pilotId, steps) =>
    Promise.resolve(
      [...flights.values()]
        .filter((record) => record[0]?.pilotId === pilotId)
        .map((record) => record.filter((e) => steps === undefined || steps.includes(e.step))),
    ),
  eventAt: (pilotId, key) =>
    Promise.resolve(
      recordOf(key.flightId).find(
        (e) =>
          e.pilotId === pilotId &&
          e.step === key.step &&
          e.attempt === key.attempt &&
          e.turnIndex === key.turnIndex &&
          e.retry === key.retry,
      ),
    ),
  requestOf: (flightId) => Promise.resolve(recordOf(flightId).find((e) => e.step === "request")),
  summarizedFlights: () => Promise.resolve([...flights.values()]),
};

const texts = loadAuthoredTexts();
const collins = loadCollins();
const services = {
  store,
  collins,
  texts,
  client,
  clockAndIds: systemClockAndIds,
  policy: practiceSelectionPolicy(store, collins, texts),
  models: modelsOf(texts),
  queue: { send: () => Promise.resolve() },
};

const has = (flightId: string, step: FlightEvent["step"]) => recordOf(flightId).some((e) => e.step === step);
const failed = (flightId: string) =>
  has(flightId, "preparation failed") || has(flightId, "package loop exhausted") || lostFirstMessage(flightId);
const firstMessage = (flightId: string) =>
  recordOf(flightId).find((e) => e.step === "runtime" && e.data.outcome === "delivered");
const lostFirstMessage = (flightId: string) =>
  recordOf(flightId).filter((e) => e.step === "runtime").length >= 3 && firstMessage(flightId) === undefined;
const isOpening = (flightId: string) => existsSync(join(openings, `${flightId}.json`));
const run = { stopped: false };

async function openingFor(flightId: string): Promise<void> {
  await prepareFlight(services, { flightId });
  for (const attempt of PACKAGE_ATTEMPTS) {
    if (has(flightId, "package flown") || failed(flightId)) break;
    await packageAttempt(services, { flightId, attempt });
  }
  const pkg = flownPackage(recordOf(flightId));
  const pilotId = recordOf(flightId)[0]?.pilotId;
  if (pkg === null || pilotId === undefined) return;
  if (!has(flightId, "scene shown")) {
    const begun = await beginConversation(services, pilotId);
    if (!begun.ok) throw new Error(begun.reasons.join("; "));
  }
  const sink = { voice: () => undefined, words: () => undefined, restart: () => undefined };
  if (firstMessage(flightId) === undefined) await runtimeTurn(services, pilotId, flightId, 1, sink);
  const spoken = firstMessage(flightId);
  if (spoken?.step !== "runtime") return;
  const { message } = RuntimeTurn.parse(spoken.data.output);
  save(join(openings, `${flightId}.json`), { openingCard: openingCard(pkg), firstMessage: message, package: pkg });
}

function nextFlight(started: Set<string>): string | undefined {
  const waiting = [...flights.keys()].find((id) => !started.has(id) && !isOpening(id) && !failed(id));
  if (waiting !== undefined) return waiting;
  const live = [...flights.keys()].filter((id) => !failed(id)).length;
  if (live >= OPENINGS || flights.size >= MOST_FLIGHTS) return undefined;
  const flightId = systemClockAndIds.newId();
  const asked = added(flightId, () =>
    ok(
      FlightEvent.parse({
        ...keyAt(flightId, "request"),
        pilotId: systemClockAndIds.newId(),
        at: systemClockAndIds.now(),
        data: { language: "english" },
      }),
    ),
  );
  if (!asked.ok) throw new Error(asked.reasons.join("; "));
  return flightId;
}

const COMPARED = 15;

async function firstCallOf(index: number): Promise<string> {
  const flightId = `16700000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
  if (recordOf(flightId).some((e) => e.step === "package designer")) return flightId;
  const send = settings.subscriptionToken === undefined ? fetch : claudeSubscription(settings.subscriptionToken);
  let calls = 0;
  const once: typeof fetch = (input, init) =>
    ++calls === 1 ? send(input, init) : Promise.reject(new Error("only the first call is compared"));
  const one = { ...services, client: modelClient(settings, once) };
  const asked = added(flightId, () =>
    ok(
      FlightEvent.parse({
        ...keyAt(flightId, "request"),
        pilotId: flightId,
        at: systemClockAndIds.now(),
        data: { language: "english" },
      }),
    ),
  );
  if (!asked.ok && recordOf(flightId).length === 0) throw new Error(asked.reasons.join("; "));
  await prepareFlight(one, { flightId });
  await packageAttempt(one, { flightId, attempt: "1" });
  return flightId;
}

if (mode === "compare") {
  let next = 0;
  const compare = async () => {
    while (next < COMPARED && !run.stopped) {
      const flightId = await firstCallOf(next++);
      const first = recordOf(flightId).find((e) => e.step === "package designer");
      if (first?.step !== "package designer") continue;
      if (atUsageLimit(first)) run.stopped = true;
      const { outcome, reasons, error, output, stamp, usage } = first.data;
      const end = typeof output === "string" ? output.slice(-12) : "";
      const contract = stamp.producedWith["role-contract"];
      console.log(JSON.stringify({ flightId, contract, outcome, reasons, error, end, usage }));
    }
  };
  await Promise.all([compare(), compare()]);
  process.exit(run.stopped ? 2 : 0);
}

const started = new Set<string>();
async function work(): Promise<void> {
  for (let flightId = nextFlight(started); !run.stopped && flightId !== undefined; flightId = nextFlight(started)) {
    started.add(flightId);
    await openingFor(flightId);
    if (recordOf(flightId).some(atUsageLimit)) run.stopped = true;
    const made = readdirSync(openings).filter((name) => name.endsWith(".json")).length;
    const ended = isOpening(flightId) ? "opening" : recordOf(flightId).some(atUsageLimit) ? "usage limit" : "none";
    console.log(`${systemClockAndIds.now()} ${flightId} ${ended} (${String(made)} of ${String(OPENINGS)})`);
  }
}
const workers = await Promise.allSettled(Array.from({ length: AT_ONCE }, work));

const calls = (record: FlightRecord) =>
  record.flatMap((e) => ("stamp" in e.data ? [{ step: e.step, data: e.data }] : []));
save(
  join(folder, "summary.json"),
  [...flights.values()].map((record) => {
    const flightId = record[0]?.flightId ?? "";
    const facts = flownPackage(record)?.scenarioWorld.facts ?? [];
    return {
      flightId,
      opening: isOpening(flightId),
      steps: record.map((e) => [
        e.step,
        e.attempt,
        e.turnIndex,
        e.retry,
        e.at,
        "outcome" in e.data ? e.data.outcome : "",
      ]),
      verdicts: record.flatMap((e) => (e.step === "quality gate report" ? [e.data] : [])),
      facts: Object.fromEntries(
        ["initially-visible", "revealable", "explicitly-unknown", "unavailable-to-client"].map((status) => [
          status,
          facts.filter((f) => f.status === status).length,
        ]),
      ),
      calls: calls(record).map(({ step, data }) => ({
        step,
        stamp: data.stamp,
        ...("usage" in data ? { usage: data.usage } : {}),
        ...("error" in data ? { error: data.error } : {}),
      })),
    };
  }),
);
for (const worker of workers) if (worker.status === "rejected") console.error(worker.reason);
const made = readdirSync(openings).filter((name) => name.endsWith(".json")).length;
console.log(
  `${String(made)} openings of ${String(flights.size)} flights${run.stopped ? "; stopped at the usage limit" : ""}`,
);
if (made < OPENINGS) process.exitCode = run.stopped ? 2 : 1;
