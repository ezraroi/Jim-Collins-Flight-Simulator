import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod/v4";
import { FlightEvent, type FlightRecord } from "./src/authored/flight-record.schema";
import { loadAuthoredTexts } from "./src/mechanics/authored-texts";
import { claudeSubscription } from "./src/mechanics/claude-subscription";
import { systemClockAndIds } from "./src/mechanics/clock-and-ids";
import { loadModelSettings } from "./src/mechanics/config";
import { designPackage } from "./src/mechanics/design-package";
import type { FlightRecordStore } from "./src/mechanics/flight-record-store";
import { upgraded } from "./src/mechanics/flight-record-upgrades";
import { modelClient } from "./src/mechanics/generate";
import { modelsOf } from "./src/mechanics/models";
import { ok } from "./src/mechanics/result";

// #194: one first-turn call for each Practice Brief of the trial on #167, by the application's own code as it is on this branch.
const CALLS = 15;
const AT_ONCE = 3;

const [baseline, folder, mode] = process.argv.slice(2);
if (baseline === undefined || folder === undefined) throw new Error("name the stored records' folder and the results'");
const settings = loadModelSettings();
const token = settings.subscriptionToken;
if (mode !== "--fake" && token === undefined) throw new Error("this trial runs on the Claude subscription only");
mkdirSync(folder, { recursive: true });
writeFileSync(join(folder, ".gitignore"), "*\n");

const texts = loadAuthoredTexts();
const unused = () => Promise.reject(new Error("the trial does not use this"));

function eventsIn(name: string): FlightRecord {
  const stored = z.array(z.unknown()).parse(JSON.parse(readFileSync(join(baseline ?? "", name), "utf8")));
  return stored.map((e) =>
    FlightEvent.parse(
      upgraded(
        z
          .looseObject({
            step: z.string(),
            turnIndex: z.number(),
            schemaVersion: z.string().optional(),
            data: z.unknown(),
          })
          .parse(e),
      ),
    ),
  );
}

async function firstCallOn(name: string): Promise<boolean> {
  const before = eventsIn(name);
  const brief = before.find((e) => e.step === "practice brief");
  const bundle = before.find((e) => e.step === "bundle");
  const was = before.find((e) => e.step === "package designer");
  if (brief?.step !== "practice brief" || bundle?.step !== "bundle" || was?.step !== "package designer")
    throw new Error(`${name} holds no Practice Brief, bundle or first call`);
  const written: FlightRecord = [];
  const store: FlightRecordStore = {
    append(event) {
      written.push(event);
      return Promise.resolve(ok(event));
    },
    eventAt: (_, key) =>
      Promise.resolve(
        written.find((e) => e.turnIndex === key.turnIndex && e.retry === key.retry && e.step === key.step),
      ),
    flight: () => Promise.resolve([...before.filter((e) => e.step !== "package designer"), ...written]),
    pilotFlights: () => Promise.resolve([]),
    appendTo: unused,
    requestOf: unused,
    summarizedFlights: unused,
  };
  const send = token === undefined ? fetch : claudeSubscription(token);
  let calls = 0;
  const once: typeof fetch = (input, init) =>
    ++calls === 1 ? send(input, init) : Promise.reject(new Error("only the first call is made"));
  await designPackage(
    { store, texts, client: modelClient(settings, once), clockAndIds: systemClockAndIds, models: modelsOf(texts) },
    brief,
    bundle,
    "english",
    "1",
  ).catch((error: unknown) => {
    if (written.length === 0) throw error;
  });
  const [now] = written;
  if (now?.step !== "package designer") throw new Error(`${name} made no call`);
  writeFileSync(join(folder ?? "", name), JSON.stringify(now, null, 1));
  const { outcome, reasons, error, output, outputSchema, stamp, usage, stopReason } = now.data;
  console.log(
    JSON.stringify({
      name,
      before: { outcome: was.data.outcome, contract: was.data.stamp.producedWith["role-contract"] },
      outcome,
      reasons,
      error,
      keys: typeof output === "object" && output !== null ? Object.keys(output) : undefined,
      end: typeof output === "string" ? output.slice(-60) : undefined,
      outputSchema,
      contract: stamp.producedWith["role-contract"],
      stopReason,
      usage,
    }),
  );
  return error?.atUsageLimit === true;
}

const waiting = readdirSync(baseline)
  .filter((name) => name.endsWith(".json"))
  .sort()
  .slice(0, CALLS)
  .filter((name) => !existsSync(join(folder, name)));
const run = { limited: false };
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let next = waiting.shift(); next !== undefined && !run.limited; next = waiting.shift())
      if (await firstCallOn(next)) run.limited = true;
  }),
);
process.exitCode = run.limited ? 2 : 0;
