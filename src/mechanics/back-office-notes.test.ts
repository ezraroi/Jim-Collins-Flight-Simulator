import { describe, expect, test } from "vitest";
import { FlightEvent, FlightRecord, keyOf, type Step } from "@/authored/flight-record.schema";
import { SessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import { loadAuthoredTexts } from "./authored-texts";
import { backOfficeReading, type NewNoteOn } from "./back-office-reading";
import type { ClockAndIds } from "./clock-and-ids";
import { consolidationScreenOf } from "./consolidation";
import { conversationOf } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import { debriefOf } from "./debrief";
import { flightRecordStore } from "./flight-record-store";
import { loadModels } from "./models";
import { fixtureFlownBy } from "./preparation-test-kit";
import { SCREEN_STEPS, screenState } from "./screen-state";

const database = migratedTestDatabase();
const store = () => flightRecordStore(database().application);

let seconds = 0;
const at = () => new Date(Date.UTC(2026, 11, 21, 10, 0, ++seconds)).toISOString();
const clockAndIds: ClockAndIds = {
  now: at,
  newId: () => {
    throw new Error("a note creates no ID");
  },
};
const reading = () =>
  backOfficeReading({
    store: store(),
    shownPilots: () => Promise.resolve(new Map()),
    clockAndIds,
    texts: loadAuthoredTexts(),
    models: loadModels(),
  });

let ids = 0;
const newId = (prefix: string) => `${prefix}-0000-4000-8000-${String(++ids).padStart(12, "0")}`;

const appended = async (events: readonly FlightEvent[]) => {
  for (const event of events) {
    const written = await store().append(event);
    expect(written.ok, JSON.stringify(written)).toBe(true);
  }
};

const upTo = (events: readonly FlightEvent[], step: Step) =>
  events.slice(0, events.findIndex((e) => e.step === step) + 1);

const NOT_ANYWAY = { openAnyway: false };

const flown = async (last?: Step, fixture: "flight-01" | "flight-02" = "flight-01") => {
  const pilotId = newId("52000000");
  const flightId = newId("42000000");
  const events = fixtureFlownBy(pilotId, flightId, at, fixture);
  await appended(last === undefined ? events : upTo(events, last));
  return { pilotId, flightId, events };
};

const ON_FLIGHT = {
  writtenBy: "Roi",
  text: "The temptation never tempted.",
  on: { kind: "the flight" },
} satisfies { writtenBy: string; text: string; on: NewNoteOn };
const onStep = (step: number | string): NewNoteOn => ({ kind: "a step", step });
const onEntry = (entry: string): NewNoteOn => ({ kind: "an entry", entry });

const opened = async (flightId: string) => {
  const read = await reading().flight(flightId, { openAnyway: true });
  if (read.kind !== "open") throw new Error(`flight ${flightId} does not open`);
  return read.flight;
};

const written = async (...args: Parameters<ReturnType<typeof reading>["addNote"]>) => {
  const note = await reading().addNote(...args);
  if (note.kind !== "written") throw new Error(`no note written: ${JSON.stringify(note)}`);
  return note.note;
};

describe("the design team writes a note on a whole flight or on one step of it, keyed by its number within the flight (#181; MVP §1, §5 row 10)", () => {
  test("a note on the flight is written at number 1, with who wrote it, its text and when, and shows at the top of the flight", async () => {
    const { pilotId, flightId } = await flown();
    const note = await written(flightId, ON_FLIGHT, { openAnyway: false });
    expect(note).toMatchObject({
      flightId,
      number: 1,
      writtenBy: "Roi",
      text: "The temptation never tempted.",
      on: { kind: "the flight" },
    });
    const flight = await opened(flightId);
    expect(flight.notes).toEqual([note]);
    expect(flight.nextNote).toBe(2);
    const [event] = (await store().flight(pilotId, flightId, ["note"])).map((e) => ({ ...e, at: "" }));
    expect(event).toMatchObject({
      flightId,
      step: "note",
      attempt: "1",
      turnIndex: 0,
      retry: 0,
      pilotId,
      data: { writtenBy: "Roi", text: "The temptation never tempted.", on: "the flight" },
    });
  });

  test("a note on a step, named by its number on the map or by its key, is on that step's five-part key, and the step's place is unchanged", async () => {
    const { flightId } = await flown();
    const before = await opened(flightId);
    const third = before.steps[2];
    const fifth = before.steps[4];
    if (third === undefined || fifth === undefined) throw new Error("the fixture has five steps");
    const byNumber = await written(flightId, { ...ON_FLIGHT, on: onStep(3) }, { openAnyway: false });
    const byKey = await written(
      flightId,
      { ...ON_FLIGHT, text: "A second thought.", on: onStep(fifth.key) },
      { openAnyway: false },
    );
    expect(byNumber.on).toEqual({ kind: "a step", key: third.key, number: 3 });
    expect(byKey).toMatchObject({ number: 2, on: { kind: "a step", key: fifth.key, number: 5 } });
    const after = await opened(flightId);
    expect(after.steps.map((s) => s.key)).toEqual(before.steps.map((s) => s.key));
    expect(after.notes.map((n) => n.number)).toEqual([1, 2]);
    const [event] = (await store().summarizedFlights({ flightId, steps: ["note"] }))[0] ?? [];
    expect(event?.step === "note" && event.data.on).toEqual(keyParts(third.event));
  });

  test("a double submit writes one note: a second write at the number the form was opened with is not written", async () => {
    const { flightId } = await flown();
    const { nextNote } = await opened(flightId);
    const [first, second] = await Promise.all([
      reading().addNote(flightId, { ...ON_FLIGHT, number: nextNote }, { openAnyway: false }),
      reading().addNote(flightId, { ...ON_FLIGHT, number: nextNote }, { openAnyway: false }),
    ]);
    expect([first.kind, second.kind].sort()).toEqual(["not written", "written"]);
    expect((await opened(flightId)).notes).toHaveLength(1);
  });

  test("without a number, each note takes the next free one, even written at once", async () => {
    const { flightId } = await flown();
    const notes = await Promise.all(
      [1, 2, 3].map((n) =>
        reading().addNote(flightId, { ...ON_FLIGHT, text: `Note ${String(n)}.` }, { openAnyway: false }),
      ),
    );
    expect(notes.map((n) => n.kind)).toEqual(["written", "written", "written"]);
    expect((await opened(flightId)).notes.map((n) => n.number)).toEqual([1, 2, 3]);
  });

  test.each<[string, number | string]>([
    ["a number past the flight's steps", 999],
    ["a key of another flight", "not-this-flight | request |  | 0 | 0"],
  ])("a note on %s is not written, as no such step", async (_, step) => {
    const { flightId } = await flown();
    expect((await reading().addNote(flightId, { ...ON_FLIGHT, on: onStep(step) }, { openAnyway: false })).kind).toBe(
      "no such step",
    );
    expect((await opened(flightId)).notes).toEqual([]);
  });

  test("a note on a note is not written, as no such step", async () => {
    const { pilotId, flightId } = await flown();
    await written(flightId, ON_FLIGHT, { openAnyway: false });
    const [note] = await store().flight(pilotId, flightId, ["note"]);
    if (note === undefined) throw new Error("the note is written");
    expect(
      (await reading().addNote(flightId, { ...ON_FLIGHT, on: onStep(keyOf(note)) }, { openAnyway: false })).kind,
    ).toBe("no such step");
  });

  test("a note with no writer or no text is not written", async () => {
    const { flightId } = await flown();
    for (const note of [
      { ...ON_FLIGHT, writtenBy: "" },
      { ...ON_FLIGHT, text: "" },
    ])
      expect((await reading().addNote(flightId, note, { openAnyway: false })).kind).toBe("not written");
    expect((await opened(flightId)).notes).toEqual([]);
  });

  test("a note on a flight the record does not hold is not found", async () => {
    expect((await reading().addNote(newId("42000000"), ON_FLIGHT, { openAnyway: false })).kind).toBe("no such flight");
  });

  test("an active flight is closed to a note unless the writer opens it anyway", async () => {
    const { flightId } = await flown("scene shown");
    expect(await reading().addNote(flightId, ON_FLIGHT, { openAnyway: false })).toMatchObject({
      kind: "closed",
    });
    expect((await opened(flightId)).notes).toEqual([]);
    expect((await reading().addNote(flightId, ON_FLIGHT, { openAnyway: true })).kind).toBe("written");
  });
});

describe("a note on a step shows beside it in the conversation: as a mark beside its turn or the scene (#181; #180)", () => {
  test("a note on a Runtime turn and one on the scene shown are marks of that turn and of the scene; a note on the flight marks neither", async () => {
    const { flightId } = await flown();
    const { steps } = await opened(flightId);
    const turn = steps.find((s) => s.step === "runtime" && s.turnIndex === 2);
    const scene = steps.find((s) => s.step === "scene shown");
    if (turn === undefined || scene === undefined) throw new Error("the fixture has a second turn and a scene");
    await written(flightId, ON_FLIGHT, { openAnyway: false });
    const onTurn = await written(
      flightId,
      { ...ON_FLIGHT, text: "Too soft.", on: onStep(turn.key) },
      { openAnyway: false },
    );
    const onScene = await written(
      flightId,
      { ...ON_FLIGHT, text: "Long.", on: onStep(scene.key) },
      { openAnyway: false },
    );
    const { conversation } = await opened(flightId);
    const noteMark = (n: typeof onTurn) => ({
      kind: "note",
      key: n.key,
      number: n.number,
      writtenBy: "Roi",
      text: n.text,
    });
    expect(conversation.turns.find((t) => t.key === turn.key)?.marks).toContainEqual(noteMark(onTurn));
    expect(conversation.scene?.marks).toEqual([noteMark(onScene)]);
    const marks = [...conversation.turns.flatMap((t) => t.marks), ...(conversation.scene?.marks ?? [])];
    expect(marks.filter((m) => m.kind === "note")).toHaveLength(2);
  });
});

const keyParts = (e: FlightEvent) => ({
  flightId: e.flightId,
  step: e.step,
  attempt: e.attempt,
  turnIndex: e.turnIndex,
  retry: e.retry,
});

describe("an older design-team read event reads as a note on the whole flight, and a new note's number comes after it (#181; ADR 0001)", () => {
  const olderRead = async (flightId: string, pilotId: string, read: string) => {
    await database().applicationPool.query(
      "INSERT INTO flight_events (flight_id, step, attempt, turn_index, retry, pilot_id, at, data, schema_version) VALUES ($1, 'design-team read', $2, 0, 0, $3, $4, $5, '0.11')",
      [
        flightId,
        read,
        pilotId,
        at(),
        JSON.stringify({ readBy: "Moshe", why: "a criterion dispute", findings: "The criterion asked too much." }),
      ],
    );
  };

  test("the older read is note 1, and the next note is written at 2", async () => {
    const { pilotId, flightId } = await flown();
    await olderRead(flightId, pilotId, "1");
    const flight = await opened(flightId);
    expect(flight.notes).toMatchObject([
      {
        number: 1,
        writtenBy: "Moshe",
        text: "a criterion dispute\nThe criterion asked too much.",
        on: { kind: "the flight" },
      },
    ]);
    expect(flight.nextNote).toBe(2);
    expect((await written(flightId, ON_FLIGHT, { openAnyway: false })).number).toBe(2);
    expect((await opened(flightId)).notes.map((n) => n.number)).toEqual([1, 2]);
    expect(FlightRecord.safeParse(await store().flight(pilotId, flightId)).success).toBe(true);
    expect((await store().flight(pilotId, flightId, ["note"])).map((e) => e.attempt)).toEqual(["1", "2"]);
  });

  test("a note at the older read's number is not written, so the two never share a key and the flight still reads", async () => {
    const { pilotId, flightId } = await flown();
    await olderRead(flightId, pilotId, "1");
    expect((await reading().addNote(flightId, { ...ON_FLIGHT, number: 1 }, { openAnyway: false })).kind).toBe(
      "not written",
    );
    expect((await opened(flightId)).notes).toHaveLength(1);
    expect(FlightRecord.safeParse(await store().flight(pilotId, flightId)).success).toBe(true);
  });
});

describe("every note across flights, newest first, each linked to its flight and step; an active flight's notes withhold their text (#181; #176, decisions of 21 December 2026, 2)", () => {
  test("the notes of two flights, newest first", async () => {
    const one = await flown();
    const two = await flown();
    const first = await written(one.flightId, ON_FLIGHT, { openAnyway: false });
    const second = await written(two.flightId, { ...ON_FLIGHT, on: onStep(2) }, { openAnyway: false });
    const third = await written(one.flightId, { ...ON_FLIGHT, text: "Later." }, { openAnyway: false });
    const notes = (await reading().notes()).filter((n) => [one.flightId, two.flightId].includes(n.flightId));
    expect(notes).toEqual([
      { ...third, closed: false, pilot: one.pilotId },
      { ...second, closed: false, pilot: two.pilotId },
      { ...first, closed: false, pilot: one.pilotId },
    ]);
  });

  test("a note on an active flight is listed without its text or its step", async () => {
    const { pilotId, flightId } = await flown("scene shown");
    const note = await written(flightId, { ...ON_FLIGHT, on: onStep(2) }, { openAnyway: true });
    expect((await reading().notes()).find((n) => n.flightId === flightId)).toStrictEqual({
      closed: true,
      flightId,
      pilot: pilotId,
      key: note.key,
      number: 1,
      writtenBy: "Roi",
      at: note.at,
    });
  });
});

describe("a note on one entry of the flight's used Session Analyzer Output, such as a disagreement with one judgment, stays with that entry and keeps every rule of a note (#206; DR-0027; MVP §1, §5 row 10)", () => {
  const ON_ENTRY = { writtenBy: "Roi", text: "The pilot's question had earned it." };
  const analysisOf = async (flightId: string) => {
    const { analysis } = await opened(flightId);
    if (analysis.stands !== "done") throw new Error(`the analysis stands ${analysis.stands}`);
    return analysis;
  };
  const withOneMoreOfEach = (events: readonly FlightEvent[]) =>
    events.map((e) => {
      if (e.step !== "session analyzer") return e;
      const output = SessionAnalyzerOutput.parse(e.data.output);
      const collinsResponses = [{ conceptNamed: "The Flywheel", response: "defer", where: "Observation o1." }];
      return FlightEvent.parse({ ...e, data: { ...e.data, output: { ...output, collinsResponses } } });
    });

  test("it is recorded on the key of the used call and on the entry inside its output: an observation by its ID, another entry by its list and its position", async () => {
    const { pilotId, flightId, events } = await flown(undefined, "flight-02");
    const call = events.find((e) => e.step === "session analyzer");
    if (call === undefined) throw new Error("the fixture holds a session analyzer call");
    const onObservation = await written(flightId, { ...ON_ENTRY, on: onEntry("observations:o2") }, NOT_ANYWAY);
    const onHelp = await written(flightId, { ...ON_ENTRY, on: onEntry("detectedHelp:1") }, NOT_ANYWAY);
    expect([onObservation.number, onHelp.number]).toEqual([1, 2]);
    const recorded = await store().flight(pilotId, flightId, ["note"]);
    expect(recorded.map((e) => e.step === "note" && e.data.on)).toEqual([
      { call: keyParts(call), entry: { list: "observations", id: "o2" } },
      { call: keyParts(call), entry: { list: "detectedHelp", position: 1 } },
    ]);
  });

  test("it is on its entry in the analysis, in the flight's notes and in every note, each naming the entry; it is on no step and no turn", async () => {
    const { pilotId, flightId } = await flown(undefined, "flight-02");
    const onInterpretation = await written(flightId, { ...ON_ENTRY, on: onEntry("interpretations:i1") }, NOT_ANYWAY);
    const onFact = await written(flightId, { ...ON_ENTRY, on: onEntry("givenFacts:2") }, NOT_ANYWAY);
    await written(flightId, ON_FLIGHT, NOT_ANYWAY);
    const { analysis, notes, conversation } = await opened(flightId);
    if (analysis.stands !== "done") throw new Error("the fixture is analysed");
    expect(onInterpretation.on).toEqual({
      kind: "an entry",
      key: "interpretations:i1",
      list: "interpretations",
      statement: analysis.interpretations[0]?.statement,
      turnIndex: null,
    });
    const fact = analysis.singleTurns.findings.find((e) => e.key === "givenFacts:2");
    expect(onFact.on).toEqual({
      kind: "an entry",
      key: "givenFacts:2",
      list: "givenFacts",
      statement: null,
      turnIndex: fact?.turnIndex,
    });
    expect(analysis.notes).toEqual({ "interpretations:i1": [onInterpretation], "givenFacts:2": [onFact] });
    expect(notes.slice(0, 2)).toEqual([onInterpretation, onFact]);
    expect((await reading().notes()).filter((n) => n.flightId === flightId)).toContainEqual({
      ...onFact,
      closed: false,
      pilot: pilotId,
    });
    expect(conversation.turns.flatMap((t) => t.marks).filter((m) => m.kind === "note")).toEqual([]);
  });

  test.each(["flight-01", "flight-02"] as const)(
    "every entry of %s that comes from the output can carry a note",
    async (fixture) => {
      const flightId = newId("42000000");
      await appended(withOneMoreOfEach(fixtureFlownBy(newId("52000000"), flightId, at, fixture)));
      const { interpretations, observations, unknowable, transferTests, collinsResponses, singleTurns } =
        await analysisOf(flightId);
      const keys = [
        ...[interpretations, observations, unknowable, transferTests, collinsResponses],
        ...[singleTurns.findings, singleTurns.otherHelp, singleTurns.factsWithNoFinding],
      ].flatMap((entries) => entries.map((e) => e.key));
      expect(keys).toContain("collinsResponses:1");
      for (const entry of keys) await written(flightId, { ...ON_ENTRY, on: onEntry(entry) }, NOT_ANYWAY);
      expect(Object.keys((await analysisOf(flightId)).notes).sort()).toEqual([...keys].sort());
    },
  );

  test.each([
    "observations:o99",
    "observations:1",
    "detectedHelp:2",
    "detectedHelp:0",
    "declaredScaffolds:1",
    "evaluatorOnly:2",
    "no such list:1",
    "",
  ])("a note on %j, which flight 02's output does not hold, is not written, as no such entry", async (entry) => {
    const { flightId } = await flown(undefined, "flight-02");
    expect(await reading().addNote(flightId, { ...ON_ENTRY, on: onEntry(entry) }, NOT_ANYWAY)).toEqual({
      kind: "no such entry",
    });
    expect((await opened(flightId)).notes).toEqual([]);
  });

  test("a note on an entry of a flight with no used output is not written: one not analysed, and one whose outputs were all refused", async () => {
    const pilotId = newId("52000000");
    const refusedFlight = newId("42000000");
    const analysed = fixtureFlownBy(pilotId, refusedFlight, at, "flight-02").filter(
      (e) => e.step !== "session evidence package" && e.step !== "undeclared-help comparison",
    );
    await appended(
      analysed.map((e) =>
        e.step === "session analyzer"
          ? FlightEvent.parse({ ...e, data: { ...e.data, outcome: "refused", reasons: ["SA-03: planted"] } })
          : e,
      ),
    );
    const notYet = await flown("end flight", "flight-02");
    for (const flightId of [refusedFlight, notYet.flightId])
      expect(
        await reading().addNote(flightId, { ...ON_ENTRY, on: onEntry("observations:o1") }, { openAnyway: true }),
      ).toEqual({ kind: "no such entry" });
  });

  test("a double submit writes one note, and an active flight is closed to it unless the writer opens it anyway", async () => {
    const on = onEntry("detectedHelp:1");
    const { flightId } = await flown(undefined, "flight-02");
    const { nextNote } = await opened(flightId);
    const twice = await Promise.all(
      [1, 2].map(() => reading().addNote(flightId, { ...ON_ENTRY, on, number: nextNote }, NOT_ANYWAY)),
    );
    expect(twice.map((n) => n.kind).sort()).toEqual(["not written", "written"]);

    const active = newId("42000000");
    const pilot = newId("52000000");
    await appended(fixtureFlownBy(pilot, active, at, "flight-02").filter((e) => e.step !== "debrief closed"));
    expect((await reading().addNote(active, { ...ON_ENTRY, on }, NOT_ANYWAY)).kind).toBe("closed");
    expect((await opened(active)).notes).toEqual([]);
    const note = await written(active, { ...ON_ENTRY, on }, { openAnyway: true });
    expect((await reading().notes()).find((n) => n.flightId === active)).toStrictEqual({
      closed: true,
      flightId: active,
      pilot,
      key: note.key,
      number: 1,
      writtenBy: "Roi",
      at: note.at,
    });
  });

  test("the record refuses a note on an entry of a call that gave no used output", async () => {
    const { pilotId, flightId, events } = await flown(undefined, "flight-02");
    const call = events.find((e) => e.step === "session analyzer");
    const runtime = events.find((e) => e.step === "runtime");
    if (call === undefined || runtime === undefined) throw new Error("the fixture holds both calls");
    const noteOn = (callKey: object) =>
      FlightEvent.safeParse({
        ...{ flightId, step: "note", attempt: "1", turnIndex: 0, retry: 0, pilotId, at: at() },
        data: { writtenBy: "Roi", text: "Planted.", on: { call: callKey, entry: { list: "observations", id: "o1" } } },
      });
    expect(noteOn(keyParts(runtime)).success).toBe(false);
    const another = noteOn({ ...keyParts(call), retry: 2 });
    if (!another.success) throw new Error("a note on another try of the call has the shape of a note");
    expect((await store().append(another.data)).ok).toBe(false);
  });
});

const NOTE_TEXT = "Planted note: the package's attractive failure was weak.";

describe("no note reaches a pilot: the screen state, the conversation, the consolidation and the debrief are as they were; consolidation.test.ts holds a consolidation shown (#181; MVP §1, §8; IF-04)", () => {
  const pilotViews = async (pilotId: string) => ({
    whole: screenState(await store().pilotFlights(pilotId)),
    shown: screenState(await store().pilotFlights(pilotId, SCREEN_STEPS)),
    conversation: await conversationOf(store(), pilotId),
    consolidation: await consolidationScreenOf(store(), pilotId),
    debrief: await debriefOf(store(), pilotId),
  });

  test.each<[string, Step | undefined]>([
    ["preparing", "request"],
    ["under way", "scene shown"],
    ["ended, before its debrief", "end flight"],
    ["ended, its debrief shown", "debrief shown"],
    ["left by its pilot", undefined],
  ])(
    "a note on a flight %s, on one of its steps, and on an entry of its analysis where it has one, leaves every pilot view as it was",
    async (_, last) => {
      const { pilotId, flightId } = await flown(last);
      const before = await pilotViews(pilotId);
      expect((await reading().addNote(flightId, { ...ON_FLIGHT, text: NOTE_TEXT }, { openAnyway: true })).kind).toBe(
        "written",
      );
      expect(
        (await reading().addNote(flightId, { ...ON_FLIGHT, text: NOTE_TEXT, on: onStep(1) }, { openAnyway: true }))
          .kind,
      ).toBe("written");
      if (last === undefined)
        await written(flightId, { ...ON_FLIGHT, text: NOTE_TEXT, on: onEntry("observations:o1") }, NOT_ANYWAY);
      const after = await pilotViews(pilotId);
      expect(after).toEqual(before);
      expect(JSON.stringify(after)).not.toContain(NOTE_TEXT);
    },
  );

  test("a note on a closed past flight does not make it active again, nor change the flight under way", async () => {
    const past = await flown();
    const pilotId = past.pilotId;
    const active = newId("42000000");
    await appended(upTo(fixtureFlownBy(pilotId, active, at, "flight-01"), "scene shown"));
    const before = await pilotViews(pilotId);
    expect((await written(past.flightId, { ...ON_FLIGHT, text: NOTE_TEXT }, { openAnyway: false })).number).toBe(1);
    expect(await pilotViews(pilotId)).toEqual(before);
    expect(before.shown.active).toEqual({ flightId: active, stands: "begun" });
  });
});
