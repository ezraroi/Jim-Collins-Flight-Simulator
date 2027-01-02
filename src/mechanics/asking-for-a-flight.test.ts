import type { FlightLanguage } from "@/authored/flight-languages";
import { readFileSync } from "node:fs";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { FlightEvent, FlightRecord, MODEL_CALL_STEPS } from "@/authored/flight-record.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { migratedTestDatabase } from "./database/test-database";
import { fakeAnthropic } from "./fake-anthropic";
import { flightRecordStore } from "./flight-record-store";
import { jobQueue, queueSettings } from "./jobs";
import { loadModels } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { heldJobs, runPreparation } from "./preparation-test-kit";
import { prepareFlight } from "./prepare-flight";
import { screenState } from "./screen-state";

const database = migratedTestDatabase();
const collins = loadCollins();
let boss: PgBoss | undefined;
const queue = () => {
  if (boss === undefined) throw new Error("the queue is not started");
  return boss;
};

beforeAll(async () => {
  boss = new PgBoss(queueSettings(database().applicationUrl, false));
  await boss.start();
});

afterAll(async () => {
  await boss?.stop({ graceful: false });
});

let ids = 0;
let seconds = 0;
const fakeClockAndIds: ClockAndIds = {
  now: () => new Date(Date.UTC(2026, 11, 7, 10, 0, ++seconds)).toISOString(),
  newId: () => `20000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const newPilot = () => `30000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;

const store = () => flightRecordStore(database().application);
const policy = () => practiceSelectionPolicy(store(), collins, texts);
const services = () => ({
  store: store(),
  texts,
  collins,
  queue: jobQueue(queue()),
  clockAndIds: fakeClockAndIds,
});
const texts = loadAuthoredTexts();
const jobServices = () => ({
  store: store(),
  policy: policy(),
  collins,
  clockAndIds: fakeClockAndIds,
  client: fakeAnthropic().client,
  texts,
  models: loadModels(),
  queue: heldJobs(),
});

const asked = async (pilotId: string, language: FlightLanguage = "english") => {
  const outcome = await askForFlight(services(), pilotId, language);
  return outcome.flightId;
};
const screen = async (pilotId: string) => screenState(await store().pilotFlights(pilotId));

const FIXTURE: unknown = JSON.parse(readFileSync(new URL("./fixtures/flight-01-record.json", import.meta.url), "utf8"));

const flownFlight = (pilotId: string, flightId: string, arrival?: string): FlightEvent[] =>
  FlightRecord.parse(FIXTURE).map((event) => {
    const moved = { ...event, pilotId, flightId };
    if (!(moved.step in MODEL_CALL_STEPS) || !("stamp" in moved.data)) return moved;
    const output: unknown =
      moved.step === "evaluator" && arrival !== undefined
        ? { ...Object(moved.data.output), arrival }
        : moved.data.output;
    return FlightEvent.parse({
      ...moved,
      data: {
        ...moved.data,
        output,
        context: { parts: [{ artifact: "role-contract", version: "fixture", content: "Part 2" }], request: {} },
        stamp: { ...moved.data.stamp, producedWith: { "role-contract": "fixture" } },
      },
    });
  });

const writeFlown = async (events: FlightEvent[]) => {
  const [first] = events;
  if (first === undefined) throw new Error("the fixture holds no events");
  const closed = { ...first, step: "debrief closed", data: {} };
  for (const event of [...events, FlightEvent.parse(closed)]) {
    const written = await store().append(event);
    expect(written).toMatchObject({ ok: true });
  }
};

const runJob = async (attempts = false) => {
  const [job] = await queue().fetch<unknown>("prepare-flight");
  if (job === undefined) throw new Error("no prepare-flight job was queued");
  await (attempts ? runPreparation(jobServices(), job.data) : prepareFlight(jobServices(), job.data));
  return job.data;
};

describe("a pilot presses entry.start: the request is written and the pilot waits (IF-01, IF-04, IF-05; MVP §11)", () => {
  test("the request records the language the pilot chose, the next visit preselects it, and a later ask for the open flight does not change it (IF-38)", async () => {
    const pilotId = newPilot();
    expect((await screen(pilotId)).language).toBe("english");
    const flightId = await asked(pilotId, "hebrew-feminine");
    expect(await asked(pilotId, "english")).toBe(flightId);
    const record = await store().flight(pilotId, flightId);
    expect(record.map((e) => [e.step, e.data])).toEqual([["request", { language: "hebrew-feminine" }]]);
    expect((await screen(pilotId)).language).toBe("hebrew-feminine");
    expect((await screen(newPilot())).language).toBe("english");
    await runJob();
  });

  test("entry.start writes the request, under the pilot's ID, and queues the job that prepares the flight", async () => {
    const pilotId = newPilot();
    const flightId = await asked(pilotId);
    expect(await store().flight(pilotId, flightId)).toEqual([
      expect.objectContaining({
        ...{ step: "request", flightId, pilotId, attempt: "", turnIndex: 0, retry: 0 },
        data: { language: "english" },
      }),
    ]);
    expect(await runJob()).toEqual({ flightId });
  });

  test("while the flight is prepared, the screen shows wait.preparing and the entry offers only entry.continue", async () => {
    const pilotId = newPilot();
    const flightId = await asked(pilotId);
    expect(await screen(pilotId)).toEqual({
      active: { flightId, stands: "preparing" },
      entry: "entry.continue",
      noFlight: false,
      language: "english",
    });
    await runJob();
  });

  test("once the package is flown and the pilot has not opened it, the entry offers entry.ready (IF-04)", async () => {
    const pilotId = newPilot();
    const flightId = await asked(pilotId);
    await runJob(true);
    expect(await screen(pilotId)).toEqual({
      active: { flightId, stands: "ready" },
      entry: "entry.ready",
      noFlight: false,
      language: "english",
    });
  });

  test("a pilot with no active flight is offered entry.start", async () => {
    expect(await screen(newPilot())).toEqual({
      active: null,
      entry: "entry.start",
      noFlight: false,
      language: "english",
    });
  });

  test("a double submit of entry.start writes one request: a pilot holds at most one active flight", async () => {
    const pilotId = newPilot();
    const flights = await Promise.all([asked(pilotId), asked(pilotId), asked(pilotId)]);
    expect(new Set(flights).size).toBe(1);
    expect((await store().pilotFlights(pilotId)).flat().filter((e) => e.step === "request")).toHaveLength(1);
    await runJob();
  });
});

describe("the job writes the Practice Brief and the Collins Evidence Bundle (MVP §5, rows 1 and 4; MVP §11, *The Run Harness*)", () => {
  test("the Brief draws its concept with a seed of its own, which names no flight, and the bundle is built from that concept", async () => {
    const pilotId = newPilot();
    const flightId = await asked(pilotId);
    await runJob();
    const record = await store().flight(pilotId, flightId);
    expect(record.map((e) => e.step).slice(0, 6)).toEqual([
      "request",
      "practice brief",
      "preparation chosen",
      "preparation opened",
      "practice brief",
      "bundle",
    ]);
    const [, brief, , , askedFor, bundle] = record;
    expect(askedFor?.data).toEqual(brief?.data);
    expect(brief?.step === "practice brief" && brief.data.collinsRetrievalDirection.seed).not.toBe(flightId);
    expect(brief?.step === "practice brief" && bundle?.step === "bundle" && bundle.data.drawnConceptId).toBe(
      brief?.step === "practice brief" && brief.data.collinsRetrievalDirection.conceptId,
    );
  });

  test("a job run twice adds nothing", async () => {
    const pilotId = newPilot();
    const flightId = await asked(pilotId);
    const data = await runJob();
    const once = await store().flight(pilotId, flightId);
    await prepareFlight(jobServices(), data);
    expect(await store().flight(pilotId, flightId)).toEqual(once);
  });

  test("a job whose data is more than key fields is not run", async () => {
    await expect(prepareFlight(jobServices(), { flightId: "x", pilotId: "y" })).rejects.toThrow();
  });
});

describe("the Practice Selection Policy reads one pilot's history by pilotId, and nothing about performance (PS-01, PS-02; SC §9.1, §16.8)", () => {
  test("one pilot's history never reaches another's Brief", async () => {
    const flown = newPilot();
    const other = newPilot();
    await writeFlown(flownFlight(flown, fakeClockAndIds.newId()));

    const otherFlight = await asked(other);
    await runJob();
    const otherBrief = (await store().flight(other, otherFlight)).find((e) => e.step === "practice brief");
    expect(otherBrief?.step === "practice brief" && otherBrief.data.patternsToAvoid).toEqual({
      industries: [],
      organizationalForms: [],
    });

    const flownFlightId = await asked(flown);
    await runJob();
    const flownBrief = (await store().flight(flown, flownFlightId)).find((e) => e.step === "practice brief");
    expect(flownBrief?.step === "practice brief" && flownBrief.data.patternsToAvoid).toEqual({
      industries: ["food and beverage manufacturing"],
      organizationalForms: ["family-owned business"],
    });
  });

  test("two pilots whose flights differ only in how the Evaluator judged them get the same Brief", async () => {
    const first = newPilot();
    const second = newPilot();
    await writeFlown(flownFlight(first, fakeClockAndIds.newId(), "arrived"));
    await writeFlown(flownFlight(second, fakeClockAndIds.newId(), "did not arrive"));
    const seed = fakeClockAndIds.newId();
    expect(await policy().briefFor(first, seed)).toEqual(await policy().briefFor(second, seed));
  });
});

describe("the screen state is built from the record (IF-04, IF-29)", () => {
  const event = (pilotId: string, flightId: string, step: FlightEvent["step"], data = {}, attempt = "") =>
    FlightEvent.parse({
      flightId,
      pilotId,
      step,
      attempt,
      turnIndex: 0,
      retry: 0,
      at: fakeClockAndIds.now(),
      data,
    });

  test("a flight prepared while the pilot was away is offered with entry.ready", async () => {
    const pilotId = newPilot();
    const flightId = await asked(pilotId);
    await runJob();
    await store().append(event(pilotId, flightId, "package flown", { packageAttempt: "1" }));
    expect(await screen(pilotId)).toEqual({
      active: { flightId, stands: "ready" },
      entry: "entry.ready",
      noFlight: false,
      language: "english",
    });
  });

  test("a flight under way is offered with entry.continue, until debrief closed ends it", async () => {
    const pilotId = newPilot();
    const flightId = await asked(pilotId);
    await runJob();
    await store().append(event(pilotId, flightId, "package flown", { packageAttempt: "1" }));
    await store().append(event(pilotId, flightId, "scene shown"));
    expect(await screen(pilotId)).toEqual({
      active: { flightId, stands: "begun" },
      entry: "entry.continue",
      noFlight: false,
      language: "english",
    });
    await store().append(event(pilotId, flightId, "end flight"));
    await store().append(event(pilotId, flightId, "debrief shown"));
    await store().append(event(pilotId, flightId, "debrief closed"));
    expect(await screen(pilotId)).toEqual({
      active: null,
      entry: "entry.start",
      noFlight: false,
      language: "english",
    });
  });

  test("the package loop running out ends the active flight", async () => {
    const pilotId = newPilot();
    const flightId = await asked(pilotId);
    await runJob();
    await store().append(event(pilotId, flightId, "package loop exhausted"));
    expect(await screen(pilotId)).toEqual({ active: null, entry: "entry.start", noFlight: true, language: "english" });
  });
});
