import { describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { FLIGHT_RECORD_SCHEMA_VERSION, FlightEvent, keyOf, type Step } from "@/authored/flight-record.schema";
import { loadAuthoredTexts } from "./authored-texts";
import { backOfficeReading } from "./back-office-reading";
import { systemClockAndIds } from "./clock-and-ids";
import { foundIn, whoWasGivenWhat } from "./back-office-step";
import { migratedTestDatabase } from "./database/test-database";
import { flightRecordStore } from "./flight-record-store";
import { loadModels } from "./models";
import { fixtureFlownBy } from "./preparation-test-kit";

const database = migratedTestDatabase();
const store = () => flightRecordStore(database().application);
const reading = () =>
  backOfficeReading({
    store: store(),
    shownPilots: () => Promise.resolve(new Map()),
    clockAndIds: systemClockAndIds,
    texts: loadAuthoredTexts(),
    models: loadModels(),
  });

let ids = 0;
const newId = (prefix: string) => `${prefix}-0000-4000-8000-${String(++ids).padStart(12, "0")}`;
let seconds = 0;
const at = () => new Date(Date.UTC(2026, 11, 21, 10, 0, ++seconds)).toISOString();

const appended = async (events: readonly FlightEvent[]) => {
  for (const event of events) {
    const written = await store().append(event);
    expect(written.ok, JSON.stringify(written)).toBe(true);
  }
};

const upTo = (events: readonly FlightEvent[], step: Step) =>
  events.slice(0, events.findIndex((e) => e.step === step) + 1);

const flown = () => {
  const pilotId = newId("52000000");
  const flightId = newId("42000000");
  return { pilotId, flightId, events: fixtureFlownBy(pilotId, flightId, at, "flight-01") };
};

const keyAtStep = (events: readonly FlightEvent[], step: Step) => {
  const found = events.find((e) => e.step === step);
  if (found === undefined) throw new Error(`the fixture has a ${step}`);
  return keyOf(found);
};

const asCopy = (event: FlightEvent, change: Record<string, unknown>) => FlightEvent.parse({ ...event, ...change });

const opened = async (flightId: string, which: number | string) => {
  const read = await reading().step(flightId, which, { openAnyway: false });
  if (read.kind !== "open") throw new Error(`the step is ${read.kind}`);
  return read.step;
};

const runtimeAt = (events: readonly FlightEvent[], turnIndex: number) => {
  const turn = events.find((e) => e.step === "runtime" && e.turnIndex === turnIndex);
  if (turn?.step !== "runtime") throw new Error(`the fixture has Runtime turn ${String(turnIndex)}`);
  return turn;
};

function withContext(turn: ReturnType<typeof runtimeAt>, runState: unknown, more: { artifact: string }[] = []) {
  const parts = [
    { artifact: "role-contract", version: "fixture", content: "STEP-CONTRACT" },
    { artifact: "run-state", version: "fixture", content: runState },
    ...more.map((p) => ({ ...p, version: "fixture", content: { said: "STEP-MORE" } })),
  ];
  const request = {
    system: [{ type: "text", text: "STEP-CONTRACT", cache_control: { type: "ephemeral", ttl: "1h" } }],
    messages: [{ role: "user", content: [{ type: "text", text: JSON.stringify(runState) }] }],
    model: "claude-step",
    max_tokens: 4096,
    output_config: { effort: "high", format: { type: "json_schema", schema: { type: "object" } } },
    stream: true,
  };
  return asCopy(turn, {
    data: {
      ...turn.data,
      context: { parts, request },
      stamp: {
        ...turn.data.stamp,
        model: "claude-step",
        effort: "high",
        producedWith: Object.fromEntries(parts.map((p) => [p.artifact, p.version])),
      },
    },
  });
}

describe("the back office opens one step of a flight whole: what went in, the call, what came out and who received it next (#179; MVP §1)", () => {
  test("a model call's step carries its context and its request exactly as recorded", async () => {
    const { flightId, events } = flown();
    const first = withContext(runtimeAt(events, 1), { nextTurnIndex: 1 });
    await appended(events.map((e) => (keyOf(e) === keyOf(first) ? first : e)));
    const step = await opened(flightId, keyOf(first));
    expect(step.event).toStrictEqual({ ...first, schemaVersion: FLIGHT_RECORD_SCHEMA_VERSION });
    if (first.step !== "runtime") throw new Error("a Runtime turn");
    const recorded = z
      .object({ parts: z.array(z.object({ content: z.unknown() })), request: z.unknown() })
      .parse(first.data.context);
    expect(step.context?.request).toStrictEqual(recorded.request);
    expect(step.context?.parts.map((p) => p.content)).toStrictEqual(recorded.parts.map((p) => p.content));
    expect(step.context?.parts.map((p) => [p.artifact, p.size])).toStrictEqual([
      ["role-contract", "STEP-CONTRACT".length],
      ["run-state", JSON.stringify({ nextTurnIndex: 1 }).length],
    ]);
    expect(step.call).toStrictEqual({
      model: "claude-step",
      effort: "high",
      stamp: first.data.stamp,
      usage: first.data.usage ?? null,
      stopReason: first.data.stopReason ?? null,
      requestId: first.data.requestId ?? null,
      paidBy: "api",
      claudeCodeVersion: null,
    });
  });

  test("a step is found by its place in recorded order as well as by its key, and a step the flight lacks is not found", async () => {
    const { flightId, events } = flown();
    await appended(events);
    expect((await opened(flightId, 1)).event.step).toBe("request");
    const third = events[2];
    if (third === undefined) throw new Error("the fixture has three steps");
    expect((await opened(flightId, 3)).step.key).toBe(keyOf(third));
    expect(await reading().step(flightId, events.length + 1, { openAnyway: false })).toStrictEqual({
      kind: "no such step",
    });
    expect(await reading().step(flightId, "no such key", { openAnyway: false })).toStrictEqual({
      kind: "no such step",
    });
    expect(await reading().step(newId("42000000"), 1, { openAnyway: true })).toStrictEqual({ kind: "no such flight" });
  });

  test("the parts repeated from the call before are marked the same, and the new and changed ones are marked", async () => {
    const { flightId, events } = flown();
    const first = withContext(runtimeAt(events, 1), { nextTurnIndex: 1 });
    const second = withContext(runtimeAt(events, 2), { nextTurnIndex: 2 }, [{ artifact: "runtime-moves-view" }]);
    const changed = new Map([first, second].map((e) => [keyOf(e), e]));
    await appended(events.map((e) => changed.get(keyOf(e)) ?? e));
    expect((await opened(flightId, keyOf(first))).context?.parts.map((p) => p.sinceTheCallBefore)).toStrictEqual([
      "first",
      "first",
    ]);
    const step = await opened(flightId, keyOf(second));
    expect(step.context?.callBefore).toBe(keyOf(first));
    expect(step.context?.parts.map((p) => [p.artifact, p.sinceTheCallBefore])).toStrictEqual([
      ["role-contract", "same"],
      ["run-state", "changed"],
      ["runtime-moves-view", "new"],
    ]);
  });

  test("a refused output comes with the reasons it was refused, and its retry is who received it next", async () => {
    const { flightId, events } = flown();
    const turn = runtimeAt(events, 1);
    const refused = asCopy(turn, {
      data: { ...turn.data, outcome: "refused", reasons: ["STEP-REASON one", "STEP-REASON two"] },
    });
    const retried = asCopy(turn, { retry: 1 });
    await appended(events.flatMap((e) => (keyOf(e) === keyOf(turn) ? [refused, retried] : [e])));
    const step = await opened(flightId, keyOf(refused));
    expect(step.came).toMatchObject({ outcome: "refused", reasons: ["STEP-REASON one", "STEP-REASON two"] });
    expect(step.passedOn).toContainEqual({ key: keyOf(retried), how: "tried again" });
    expect((await opened(flightId, keyOf(retried))).wentIn).toContainEqual({ key: keyOf(refused), how: "tried again" });
  });

  test("a Runtime turn shows its hidden Runtime Move beside the words the pilot saw", async () => {
    const { flightId, events } = flown();
    await appended(events);
    const turn = runtimeAt(events, 1);
    const step = await opened(flightId, keyOf(turn));
    expect(step.came.runtimeTurn).toStrictEqual(turn.data.output);
    expect(step.came.runtimeTurn?.move.voice).toBe("client");
  });

  test("what went into a step of our code or of the pilot is marked inferred from the order code runs, never recorded", async () => {
    const { flightId, events } = flown();
    await appended(events);
    const scene = await opened(flightId, keyAtStep(events, "scene shown"));
    expect(scene.wentIn).toStrictEqual([
      { key: keyAtStep(events, "package flown"), how: "inferred from the order code runs" },
    ]);
    expect(scene.context).toBeNull();
    expect(scene.call).toBeNull();
  });

  test("an artifact code builds from events is given whole with the step that built it", async () => {
    const { flightId, events } = flown();
    await appended(events);
    const built = async (step: Step) => (await opened(flightId, keyAtStep(events, step))).recordedObject;
    expect(await built("package flown")).toMatchObject({
      name: "Flight Package",
      object: { scenarioWorld: { simulatedClient: { name: "Daniel Okafor" } } },
    });
    expect(await built("evaluator")).toMatchObject({
      name: "Evaluation Report",
      object: { classification: { label: "scaffolded arrival" } },
    });
    expect(await built("session evidence package")).toMatchObject({ name: "Session Evidence Package" });
    const feedback = await built("feedback opened");
    expect(feedback?.name).toBe("Feedback Record");
    expect(Array.isArray(feedback?.object)).toBe(true);
    expect(await built("request")).toBeNull();
  });

  test("an active flight's step is closed unless the reader opens it anyway", async () => {
    const { pilotId, flightId, events } = flown();
    await appended(upTo(events, "pilot message"));
    expect(await reading().step(flightId, 1, { openAnyway: false })).toStrictEqual({
      kind: "closed",
      facts: { flightId, pilotId, pilot: pilotId, startedAt: events[0]?.at, stands: "open", closed: true },
    });
    expect((await reading().step(flightId, 1, { openAnyway: true })).kind).toBe("open");
  });
});

describe("who was given what, and finding text, within one flight (#179)", () => {
  const flight = async () => {
    const { flightId, events } = flown();
    const first = withContext(runtimeAt(events, 1), { nextTurnIndex: 1 }, [{ artifact: "flight-package" }]);
    await appended(events.map((e) => (keyOf(e) === keyOf(first) ? first : e)));
    const read = await reading().flight(flightId, { openAnyway: false });
    if (read.kind !== "open") throw new Error("the flight opens");
    return { events, steps: read.flight.steps };
  };

  test("each component is shown the parts it received, and the parts others received that it never saw", async () => {
    const { steps } = await flight();
    const given = whoWasGivenWhat(steps);
    expect(given.find((g) => g.component === "Runtime")).toStrictEqual({
      component: "Runtime",
      received: [
        { artifact: "role-contract", calls: 10 },
        { artifact: "run-state", calls: 1 },
        { artifact: "flight-package", calls: 1 },
      ],
      neverSaw: [],
    });
    expect(given.find((g) => g.component === "Evaluator")).toMatchObject({
      received: [{ artifact: "role-contract" }],
      neverSaw: ["run-state", "flight-package"],
    });
  });

  test("text is found in what the steps recorded, each find naming its step", async () => {
    const { events, steps } = await flight();
    const message = events.find((e) => e.step === "pilot message");
    if (message?.step !== "pilot message") throw new Error("the fixture has a pilot message");
    const phrase = message.data.text.slice(5, 25).toUpperCase();
    const found = foundIn(steps, phrase);
    expect(found.map((f) => f.key)).toContain(keyOf(message));
    expect(found.find((f) => f.key === keyOf(message))?.excerpt.toUpperCase()).toContain(phrase);
    expect(foundIn(steps, "no flight holds this phrase")).toStrictEqual([]);
    expect(foundIn(steps, "  ")).toStrictEqual([]);
  });
});
