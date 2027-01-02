import { describe, expect, test } from "vitest";
import { RecordedEvaluatorOutput } from "@/authored/evaluation-report.schema";
import { FlightEvent, keyOf, type Step } from "@/authored/flight-record.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { loadAuthoredTexts } from "./authored-texts";
import { backOfficeReading } from "./back-office-reading";
import { systemClockAndIds } from "./clock-and-ids";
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

const flown = (fixture: "flight-01" | "flight-02" = "flight-01") => {
  const pilotId = newId("52000000");
  const flightId = newId("42000000");
  return { pilotId, flightId, events: fixtureFlownBy(pilotId, flightId, at, fixture) };
};

const upTo = (events: readonly FlightEvent[], step: Step) =>
  events.slice(0, events.findIndex((e) => e.step === step) + 1);

const conversationOf = async (flightId: string) => {
  const read = await reading().flight(flightId, { openAnyway: true });
  if (read.kind !== "open") throw new Error(`the flight reads ${read.kind}`);
  return read.flight.conversation;
};

const keyAtStep = (events: readonly FlightEvent[], step: Step, attempt = "") => {
  const found = events.find((e) => e.step === step && e.attempt === attempt);
  if (found === undefined) throw new Error(`the fixture holds ${step}`);
  return keyOf(found);
};

const asCopy = (event: FlightEvent, change: Record<string, unknown>) => FlightEvent.parse({ ...event, ...change });

const runtimeAt = (events: readonly FlightEvent[], turnIndex: number) => {
  const found = events.find((e) => e.step === "runtime" && e.turnIndex === turnIndex);
  if (found?.step !== "runtime") throw new Error(`the fixture holds Runtime turn ${String(turnIndex)}`);
  return found;
};

const withMove = (event: FlightEvent, change: Record<string, unknown>) => {
  if (event.step !== "runtime") throw new Error("a Runtime turn");
  const output = RuntimeTurn.parse(event.data.output);
  return asCopy(event, { data: { ...event.data, output: { ...output, move: { ...output.move, ...change } } } });
};

describe("the conversation: the scene as the pilot read it, then every turn (#180)", () => {
  test("the scene comes first, as the pilot's opening card showed it, then every client, simulator and pilot turn in order", async () => {
    const { flightId, events } = flown();
    await appended(events);
    const conversation = await conversationOf(flightId);
    expect(conversation.scene?.card.client.name).toBe("Daniel Okafor");
    expect(conversation.scene?.key).toBe(keyAtStep(events, "scene shown"));
    const turns = conversation.turns.map((t) => `${t.from} ${String(t.turnIndex)}`);
    expect(turns).toStrictEqual([
      "client 1",
      "pilot 1",
      "client 2",
      "pilot 2",
      "client 3",
      "pilot 3",
      "simulator 4",
      "pilot 4",
      "client 5",
      "pilot 5",
      "simulator 6",
      "pilot 6",
      "client 7",
      "pilot 7",
      "simulator 8",
      "pilot 8",
      "client 9",
      "pilot 9",
      "client 10",
    ]);
    const pilotReply = events.find((e) => e.step === "pilot message" && e.turnIndex === 1);
    if (pilotReply?.step !== "pilot message") throw new Error("the fixture holds the pilot's first reply");
    expect(conversation.turns[1]).toMatchObject({ key: keyOf(pilotReply), text: pilotReply.data.text });
    expect(conversation.language).toBe("english");
  });

  test("a Hebrew flight says so, so that its recorded text can be shown right to left", async () => {
    const { flightId, events } = flown();
    const [request, ...rest] = events;
    if (request === undefined) throw new Error("the fixture starts with a request");
    await appended([asCopy(request, { data: { language: "hebrew-feminine" } }), ...rest]);
    expect((await conversationOf(flightId)).language).toBe("hebrew-feminine");
  });
});

describe("the quiet marks beside each turn, each derived from the record (#180)", () => {
  test("the help given, with its rung, and the facts revealed, are marked on the turn that gave them", async () => {
    const { flightId, events } = flown();
    await appended(events);
    const { turns } = await conversationOf(flightId);
    const marksOf = (from: string, turnIndex: number) =>
      turns.find((t) => t.from === from && t.turnIndex === turnIndex)?.marks;
    expect(marksOf("simulator", 4)).toStrictEqual([{ kind: "help", rung: "2 point to the gap" }]);
    expect(marksOf("client", 2)).toMatchObject([{ kind: "facts revealed" }]);
    expect(marksOf("client", 2)?.[0]).toHaveProperty("factIds.length", 2);
    expect(marksOf("client", 9)?.[0]).toMatchObject({ kind: "facts revealed" });
    expect(marksOf("client", 3)).toStrictEqual([]);
    expect(marksOf("pilot", 3)).toStrictEqual([]);
  });

  test("pressure added and a proposal to end are marked on their turns", async () => {
    const { flightId, events } = flown();
    const pressed = withMove(runtimeAt(events, 3), { perturbationId: "p1" });
    const proposed = withMove(runtimeAt(events, 10), {
      voice: "simulator",
      endProposal: { ground: "the target capability appears demonstrated", statement: "We could stop here." },
    });
    await appended(
      events.map((e) => (e === runtimeAt(events, 3) ? pressed : e === runtimeAt(events, 10) ? proposed : e)),
    );
    const { turns } = await conversationOf(flightId);
    expect(turns.find((t) => t.turnIndex === 3 && t.from !== "pilot")?.marks).toStrictEqual([
      { kind: "pressure added", perturbationId: "p1" },
    ]);
    expect(turns.find((t) => t.turnIndex === 10)).toMatchObject({
      from: "simulator",
      marks: [
        { kind: "facts revealed" },
        { kind: "proposed to end", ground: "the target capability appears demonstrated" },
      ],
    });
  });

  test("help the Runtime did not declare is marked on its turn, with who noticed it", async () => {
    const { flightId, events } = flown("flight-02");
    await appended(events);
    const { turns } = await conversationOf(flightId);
    expect(turns.find((t) => t.from === "client" && t.turnIndex === 4)?.marks).toContainEqual({
      kind: "help not declared",
      noticedBy: ["Evaluator", "Session Analyzer"],
    });
    expect(turns.filter((t) => t.marks.some((m) => m.kind === "help not declared"))).toHaveLength(1);
  });

  test("a refused try is marked on the turn delivered after it, and a turn never delivered marks its tries on the pilot's reply it answered", async () => {
    const { flightId, events } = flown();
    const third = runtimeAt(events, 3);
    const refusedThird = asCopy(third, {
      data: { ...third.data, outcome: "refused", reasons: ["planted"] },
    });
    const deliveredThird = asCopy(third, { retry: 1, at: at() });
    const reply9 = events.findIndex((e) => e.step === "pilot message" && e.turnIndex === 9);
    const tenth = runtimeAt(events, 10);
    const refusedTenth = (retry: number) =>
      asCopy(tenth, { retry, at: at(), data: { ...tenth.data, outcome: "refused", reasons: ["planted"] } });
    const end = events.find((e) => e.step === "end flight");
    if (end === undefined) throw new Error("the fixture ends the flight");
    const record = [
      ...events.slice(0, reply9 + 1).flatMap((e) => (e === third ? [refusedThird, deliveredThird] : [e])),
      refusedTenth(0),
      refusedTenth(1),
      asCopy(end, { at: at() }),
    ];
    await appended(record);
    const { turns, places } = await conversationOf(flightId);
    expect(turns.find((t) => t.from === "client" && t.turnIndex === 3)?.marks).toStrictEqual([
      { kind: "try not delivered", key: keyOf(refusedThird), turnIndex: 3, retry: 0, outcome: "refused" },
    ]);
    expect(turns.find((t) => t.from === "pilot" && t.turnIndex === 9)?.marks).toStrictEqual([
      { kind: "try not delivered", key: keyOf(refusedTenth(0)), turnIndex: 10, retry: 0, outcome: "refused" },
      { kind: "try not delivered", key: keyOf(refusedTenth(1)), turnIndex: 10, retry: 1, outcome: "refused" },
    ]);
    expect(places[keyOf(refusedThird)]).toBe(places[keyOf(deliveredThird)]);
    expect(places[keyOf(refusedTenth(1))]).toBe("pilot turn 9");
  });
});

describe("every step has one place in the conversation, so a step picked on the map is found in it (#180)", () => {
  test("each step sits in a turn, the scene, the ending or one folded section, and each fold lists the steps that made it", async () => {
    const { flightId, events } = flown();
    await appended(events);
    const { places, folds } = await conversationOf(flightId);
    const placeOf = (step: Step, attempt = "") => places[keyAtStep(events, step, attempt)];
    expect(Object.keys(places)).toHaveLength(events.length);
    expect(placeOf("request")).toBe("before the flight");
    expect(placeOf("package flown")).toBe("before the flight");
    expect(placeOf("scene shown")).toBe("the scene");
    expect(placeOf("end flight")).toBe("the ending");
    expect(placeOf("evaluator")).toBe("debrief");
    expect(placeOf("debrief closed")).toBe("debrief");
    expect(placeOf("feedback opened", "fb1")).toBe("disputes and feedback");
    expect(placeOf("dispute decision", "fb1")).toBe("disputes and feedback");
    expect(placeOf("session evidence package")).toBe("session analysis");
    expect(placeOf("dropped declarations")).toBe("session analysis");
    expect(placeOf("pilot message")).toBe("pilot turn 1");
    expect(placeOf("runtime")).toBe("runtime turn 1");
    expect(folds["before the flight"]).toStrictEqual(
      events
        .slice(
          0,
          events.findIndex((e) => e.step === "scene shown"),
        )
        .map(keyOf),
    );
    expect(folds.consolidation).toStrictEqual([]);
    for (const [fold, keys] of Object.entries(folds)) for (const key of keys) expect(places[key]).toBe(fold);
  });
});

describe("how the conversation ended, and whether a debrief came, as the record states it (#180)", () => {
  test("a flight the pilot ended after replying says how many replies, and that the debrief came", async () => {
    const { flightId, events } = flown();
    await appended(events);
    expect((await conversationOf(flightId)).ending).toStrictEqual({
      kind: "ended",
      at: events.find((e) => e.step === "end flight")?.at,
      onTheRuntimesProposal: false,
      pilotReplies: 9,
      debrief: { came: true },
    });
  });

  test("a flight with no reply from the pilot says so, and that no debrief came because every Evaluator try was refused and debrief failed was written", async () => {
    const { flightId, events } = flown();
    const reply = events.findIndex((e) => e.step === "pilot message");
    const end = events.find((e) => e.step === "end flight");
    const evaluator = events.find((e) => e.step === "evaluator");
    if (end === undefined || evaluator?.step !== "evaluator") throw new Error("the fixture ends and is evaluated");
    const refused = (retry: number) =>
      asCopy(evaluator, { retry, at: at(), data: { ...evaluator.data, outcome: "refused", reasons: ["planted"] } });
    await appended([
      ...events.slice(0, reply),
      asCopy(end, { at: at() }),
      refused(0),
      refused(1),
      refused(2),
      asCopy(end, { step: "debrief failed", at: at(), data: {} }),
    ]);
    const { ending, turns, folds } = await conversationOf(flightId);
    expect(turns).toHaveLength(1);
    expect(ending).toMatchObject({
      kind: "ended",
      pilotReplies: 0,
      debrief: { came: false, evaluatorTries: { refused: 3, failed: 0 }, debriefFailed: true },
    });
    expect(folds.debrief).toHaveLength(4);
  });

  test("a flight still open says so, and one with no flight prepared says there was no conversation", async () => {
    const open = flown();
    await appended(upTo(open.events, "pilot message"));
    expect((await conversationOf(open.flightId)).ending).toStrictEqual({ kind: "open" });

    const failed = flown();
    const [request, brief] = failed.events;
    if (request === undefined || brief === undefined) throw new Error("the fixture starts with a request and a brief");
    await appended([request, brief, asCopy(request, { step: "preparation failed", at: at(), data: {} })]);
    const conversation = await conversationOf(failed.flightId);
    expect(conversation.ending).toStrictEqual({ kind: "no flight prepared" });
    expect(conversation.scene).toBeNull();
    expect(conversation.turns).toStrictEqual([]);
  });
});

describe("the disputes fold shows each dispute's decision, and the debrief fold the corrected debrief the pilot read (#180)", () => {
  test("each dispute comes with its decision, feedback on the flight with none; a corrected debrief the pilot was shown is read beside the first", async () => {
    const { flightId, events } = flown();
    const first = events.find((e) => e.step === "evaluator" && e.data.outcome === "accepted");
    if (first?.step !== "evaluator") throw new Error("the fixture holds an accepted Evaluator output");
    const output = RecordedEvaluatorOutput.parse(first.data.output);
    const debrief = { ...output.debrief, firstLayer: "BACK-OFFICE corrected." };
    const decided = events.flatMap((e) =>
      e.step === "dispute decision" && e.attempt === "fb2"
        ? [
            asCopy(e, {
              data: {
                ...e.data,
                output: { outcome: "corrected report", reason: "Corrected.", correctedReport: { ...output, debrief } },
              },
            }),
            asCopy(e, { step: "debrief shown", retry: 0, at: at(), data: {} }),
          ]
        : [e],
    );
    await appended(decided);
    const conversation = await conversationOf(flightId);
    expect(conversation.feedback.map((f) => [f.attempt, f.decision])).toStrictEqual([
      ["fb1", expect.objectContaining({ outcome: "contested" })],
      ["fb2", { outcome: "corrected report", reason: "Corrected." }],
      ["fb3", expect.objectContaining({ outcome: "not upheld" })],
      ["fb4", expect.objectContaining({ outcome: "routed to the design-team read" })],
      ["fb5", null],
    ]);
    expect(conversation.correctedDebriefs).toStrictEqual([
      { feedbackId: "fb2", debrief, classification: output.classification },
    ]);
  });

  test("a corrected report the pilot was never shown is not read as a debrief", async () => {
    const { flightId, events } = flown();
    const first = events.find((e) => e.step === "evaluator" && e.data.outcome === "accepted");
    if (first?.step !== "evaluator") throw new Error("the fixture holds an accepted Evaluator output");
    await appended(
      events.map((e) =>
        e.step === "dispute decision" && e.attempt === "fb2"
          ? asCopy(e, {
              data: {
                ...e.data,
                output: {
                  outcome: "corrected report",
                  reason: "Corrected.",
                  correctedReport: RecordedEvaluatorOutput.parse(first.data.output),
                },
              },
            })
          : e,
      ),
    );
    expect((await conversationOf(flightId)).correctedDebriefs).toStrictEqual([]);
  });
});
