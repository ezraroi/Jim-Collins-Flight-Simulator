import { describe, expect, test } from "vitest";
import { FlightEvent, keyOf, type Step } from "@/authored/flight-record.schema";
import { loadAuthoredTexts } from "./authored-texts";
import { backOfficeReading } from "./back-office-reading";
import { systemClockAndIds } from "./clock-and-ids";
import { migratedTestDatabase } from "./database/test-database";
import { flightRecordStore } from "./flight-record-store";
import { loadModels } from "./models";
import { fixtureFlownBy } from "./preparation-test-kit";

const database = migratedTestDatabase();
const store = () => flightRecordStore(database().application);
const PILOT_NAMES = new Map<string, string>();
const reading = () =>
  backOfficeReading({
    store: store(),
    shownPilots: () => Promise.resolve(PILOT_NAMES),
    clockAndIds: systemClockAndIds,
    texts: loadAuthoredTexts(),
    models: loadModels(),
  });

let ids = 0;
const newId = (prefix: string) => `${prefix}-0000-4000-8000-${String(++ids).padStart(12, "0")}`;
let seconds = 0;
const at = () => new Date(Date.UTC(2026, 11, 21, 9, 0, ++seconds)).toISOString();

const appended = async (events: readonly FlightEvent[]) => {
  for (const event of events) {
    const written = await store().append(event);
    expect(written.ok, JSON.stringify(written)).toBe(true);
  }
};

const upTo = (events: readonly FlightEvent[], step: Step) =>
  events.slice(0, events.findIndex((e) => e.step === step) + 1);

const flown = (fixture: "flight-01" | "flight-02" = "flight-01") => {
  const pilotId = newId("51000000");
  const flightId = newId("41000000");
  return { pilotId, flightId, events: fixtureFlownBy(pilotId, flightId, at, fixture) };
};

const listed = async (flightId: string) => (await reading().flights()).find((f) => f.flightId === flightId);

const readable = async (flightId: string) => {
  const flight = await listed(flightId);
  if (flight?.closed !== false) throw new Error("the flight is listed, and not active");
  return flight;
};

const flagsOf = async (flightId: string) => (await readable(flightId)).flags;

const asCopy = (event: FlightEvent, change: Record<string, unknown>) => FlightEvent.parse({ ...event, ...change });

describe("the back office lists every flight with where it stands; an active flight shows only its key facts (#177; MVP §1; IF-04)", () => {
  test.each<[Step, string]>([
    ["request", "preparing"],
    ["package flown", "open"],
    ["runtime", "open"],
    ["end flight", "ended"],
    ["debrief shown", "debriefed"],
  ])(
    "a flight up to %s stands %s, is active, and shows only its pilot, when it started and where it stands",
    async (step, stands) => {
      const { pilotId, flightId, events } = flown();
      await appended(upTo(events, step));
      expect(await listed(flightId)).toStrictEqual({
        flightId,
        pilotId,
        pilot: pilotId,
        startedAt: events[0]?.at,
        stands,
        closed: true,
      });
    },
  );

  test("a flight its pilot has left is debriefed and shows its aim, client, turns, model calls and flags", async () => {
    const { pilotId, flightId, events } = flown();
    await appended(events);
    const { shape, ...rest } = await readable(flightId);
    expect(shape).toHaveLength(events.length);
    expect(rest).toStrictEqual({
      flightId,
      pilotId,
      pilot: pilotId,
      startedAt: events[0]?.at,
      stands: "debriefed",
      closed: false,
      aim: "PC §9.4 Investigation",
      clientName: "Daniel Okafor",
      turns: 10,
      modelCalls: 21,
      flags: {
        refusals: [],
        sentBack: 0,
        missingDebrief: false,
        undeclaredHelp: [],
        packageProblem: false,
        disputes: 4,
        feedback: 1,
      },
    });
  });

  test("a flight that could not be prepared is readable at once, with nothing of a conversation", async () => {
    const { pilotId, flightId, events } = flown();
    const [request, brief] = events;
    if (request === undefined || brief === undefined) throw new Error("the fixture starts with a request and a brief");
    await appended([request, brief, asCopy(request, { step: "preparation failed", at: at(), data: {} })]);
    expect(await listed(flightId)).toMatchObject({
      pilotId,
      stands: "no flight prepared",
      closed: false,
      aim: "PC §9.4 Investigation",
      clientName: "Daniel Okafor",
      turns: null,
      modelCalls: 0,
    });
  });

  test("the Gate sending packages back is flagged, by how many it sent back", async () => {
    const { flightId, events } = flown();
    const [request, brief] = events;
    if (request === undefined || brief === undefined) throw new Error("the fixture starts with a request and a brief");
    const sentBack = (attempt: string) =>
      asCopy(request, {
        step: "quality gate report",
        attempt,
        at: at(),
        data: {
          producedWith: {
            qualityGateReportSchema: "fixture",
            packageQualityRubric: "fixture",
            packageQualityGateRoleContract: "fixture",
          },
          verdict: "revise",
          blockingReasons: [{ ruleId: "R1", reason: "BACK-OFFICE" }],
          recommendedChanges: [],
        },
      });
    await appended([
      request,
      brief,
      sentBack("1"),
      sentBack("2"),
      sentBack("3"),
      asCopy(request, { step: "package loop exhausted", at: at(), data: {} }),
    ]);
    expect(await flagsOf(flightId)).toMatchObject({ sentBack: 3 });
  });

  test("refusals and failures are flagged by component", async () => {
    const { flightId, events } = flown();
    const firstTurn = events.findIndex((e) => e.step === "runtime");
    const turn = events[firstTurn];
    if (turn?.step !== "runtime") throw new Error("the fixture has a Runtime turn");
    const refused = asCopy(turn, { data: { ...turn.data, outcome: "refused", reasons: ["BACK-OFFICE"] } });
    const failed = asCopy(turn, {
      retry: 1,
      data: {
        context: turn.data.context,
        outputSchema: turn.data.outputSchema,
        outcome: "failed",
        error: { message: "BACK-OFFICE", retryable: true },
        stamp: turn.data.stamp,
      },
    });
    await appended([
      ...events.slice(0, firstTurn),
      refused,
      failed,
      asCopy(turn, { retry: 2 }),
      ...events.slice(firstTurn + 1),
    ]);
    expect((await flagsOf(flightId)).refusals).toStrictEqual([{ component: "Runtime", refused: 1, failed: 1 }]);
    expect((await readable(flightId)).modelCalls).toBe(23);
  });

  test("a flight its pilot left with no debrief shown is ended, with its missing debrief flagged", async () => {
    const { flightId, events } = flown();
    const ending = upTo(events, "end flight");
    const last = ending.at(-1);
    if (last === undefined) throw new Error("the fixture ends a flight");
    await appended([
      ...ending,
      asCopy(last, { step: "debrief failed", at: at(), data: {} }),
      asCopy(last, { step: "debrief closed", at: at(), data: {} }),
    ]);
    expect(await listed(flightId)).toMatchObject({ stands: "ended", closed: false, flags: { missingDebrief: true } });
  });

  test("help the Runtime did not declare is flagged by its turns", async () => {
    const { flightId, events } = flown("flight-02");
    await appended(events);
    expect((await flagsOf(flightId)).undeclaredHelp).toStrictEqual([4]);
  });

  test("a package problem the Evaluator recorded is flagged", async () => {
    const { flightId, events } = flown();
    await appended(
      events.map((e) =>
        e.step === "evaluator" && e.data.outcome === "accepted"
          ? asCopy(e, {
              data: {
                ...e.data,
                output: Object.assign({}, e.data.output, {
                  packageProblems: [{ what: "BACK-OFFICE", evidence: [{ from: "pilot", quote: "BACK-OFFICE" }] }],
                }),
              },
            })
          : e,
      ),
    );
    expect((await flagsOf(flightId)).packageProblem).toBe(true);
  });

  test("a package problem in any Evaluation Report of the flight is flagged, a corrected report without one after it included", async () => {
    const { flightId, events } = flown();
    const first = events.find((e) => e.step === "evaluator" && e.data.outcome === "accepted");
    if (first?.step !== "evaluator") throw new Error("the fixture holds an accepted Evaluator output");
    await appended(
      events.map((e) =>
        e === first
          ? asCopy(e, {
              data: {
                ...e.data,
                output: Object.assign({}, e.data.output, {
                  packageProblems: [{ what: "BACK-OFFICE", evidence: [{ from: "pilot", quote: "BACK-OFFICE" }] }],
                }),
              },
            })
          : e.step === "dispute decision" && e.attempt === "fb2"
            ? asCopy(e, {
                data: {
                  ...e.data,
                  output: { outcome: "corrected report", reason: "Corrected.", correctedReport: first.data.output },
                },
              })
            : e,
      ),
    );
    expect((await flagsOf(flightId)).packageProblem).toBe(true);
  });

  test("every pilot's flights are listed, newest first", async () => {
    const older = flown();
    const newer = flown();
    await appended(upTo(older.events, "request"));
    await appended(upTo(newer.events, "request"));
    const flightIds = (await reading().flights()).map((f) => f.flightId);
    expect(flightIds.indexOf(newer.flightId)).toBeLessThan(flightIds.indexOf(older.flightId));
    expect(older.pilotId).not.toBe(newer.pilotId);
  });
});

describe("the back office shows a pilot by their name where it has one, and the list holds each flight's map in small (#178)", () => {
  test("a pilot the directory names is shown by that name, and every step of a readable flight is in its small map", async () => {
    const { pilotId, flightId, events } = flown();
    PILOT_NAMES.set(pilotId, "Dana Levi");
    await appended(events);
    const flight = await readable(flightId);
    expect(flight.pilot).toBe("Dana Levi");
    expect(flight.shape.map((m) => m.participant)).toEqual((await opened(flightId)).steps.map((s) => s.participant));
    expect(flight.shape[0]).toStrictEqual({ participant: "pilot", outcome: null, codeOutcome: null });
  });
});

const opened = async (flightId: string) => {
  const read = await reading().flight(flightId, { openAnyway: false });
  if (read.kind !== "open") throw new Error(`the flight is ${read.kind}`);
  return read.flight;
};

describe("the back office opens a flight on the map: its built views and its steps, each with its key, outcome, stamp and timing (#178; MVP §1; IF-04)", () => {
  test("an active flight is closed: only its key facts come back, unless the reader opens it anyway", async () => {
    const { pilotId, flightId, events } = flown();
    await appended(upTo(events, "pilot message"));
    expect(await reading().flight(flightId, { openAnyway: false })).toStrictEqual({
      kind: "closed",
      facts: { flightId, pilotId, pilot: pilotId, startedAt: events[0]?.at, stands: "open", closed: true },
    });
    const anyway = await reading().flight(flightId, { openAnyway: true });
    if (anyway.kind !== "open") throw new Error("opened anyway, the flight opens");
    expect(anyway.flight.facts).toMatchObject({ closed: true, stands: "open" });
    expect(anyway.flight.steps.map((s) => s.step)).toEqual(upTo(events, "pilot message").map((e) => e.step));
  });

  test("a flight no one asked for is not found", async () => {
    expect(await reading().flight(newId("41000000"), { openAnyway: true })).toStrictEqual({ kind: "no such flight" });
  });

  test("a flight that could not be prepared opens at once, its steps all before the flight, with no conversation", async () => {
    const { flightId, events } = flown();
    const [request, brief] = events;
    if (request === undefined || brief === undefined) throw new Error("the fixture starts with a request and a brief");
    await appended([request, brief, asCopy(request, { step: "preparation failed", at: at(), data: {} })]);
    const flight = await opened(flightId);
    expect(flight.steps.map((s) => [s.step, s.participant, s.section, s.codeOutcome])).toEqual([
      ["request", "pilot", "before the flight", null],
      ["practice brief", "our code", "before the flight", null],
      ["preparation failed", "our code", "before the flight", "failed for good"],
    ]);
    expect(flight.story).toMatchObject({
      aim: "PC §9.4 Investigation",
      clientName: "Daniel Okafor",
      turns: null,
      ended: null,
      debriefCame: false,
      classification: null,
    });
    expect(flight.views).toMatchObject({ flightPackage: null, evaluationReports: [], sessionEvidencePackage: null });
  });

  test("a whole flight: each step in recorded order, with its participant, section, outcome, stamp and timing, and the story above it", async () => {
    const { pilotId, flightId, events } = flown();
    await appended(events);
    const flight = await opened(flightId);
    expect(flight.steps.map((s) => s.key)).toEqual(events.map(keyOf));
    const turn = flight.steps.find((s) => s.step === "runtime");
    expect(turn).toMatchObject({
      participant: "Runtime",
      section: "the conversation",
      outcome: "delivered",
      codeOutcome: null,
      stamp: { component: "Runtime", producedWith: { "role-contract": "fixture" } },
      timing: { at: events.find((e) => e.step === "runtime")?.at },
    });
    expect(turn?.voice).toMatch(/^(client|simulator)$/);
    expect(flight.steps.find((s) => s.step === "request")).toMatchObject({ section: "before the flight", stamp: null });
    expect(flight.steps.find((s) => s.step === "evaluator")).toMatchObject({
      participant: "Evaluator",
      section: "after the flight",
      outcome: "accepted",
    });
    expect(flight.story).toMatchObject({
      pilot: pilotId,
      aim: "PC §9.4 Investigation",
      clientName: "Daniel Okafor",
      turns: 10,
      debriefCame: true,
      classification: "scaffolded arrival",
    });
    expect(flight.story.ended).not.toBeNull();
    expect(flight.story.waits.length).toBeGreaterThan(0);
    expect(flight.views.flightPackage?.scenarioWorld.simulatedClient.name).toBe("Daniel Okafor");
    expect(flight.views.evaluationReports.length).toBeGreaterThan(0);
  });

  test("a model call carries its context's parts with their sizes, and never their text", async () => {
    const { flightId, events } = flown();
    await appended(events);
    const flight = await opened(flightId);
    const calls = flight.steps.filter((s) => s.parts !== null);
    expect(calls.length).toBe(21);
    for (const call of calls)
      expect(call.parts).toStrictEqual([{ artifact: "role-contract", version: "fixture", size: 9 }]);
    expect(JSON.stringify(flight)).not.toContain('"content"');
    expect(flight.steps.filter((s) => s.parts === null).every((s) => s.stamp === null)).toBe(true);
  });

  test("the retries of one key are joined, and a model call is traced to the steps of this flight its parts name and onward", async () => {
    const { flightId, events } = flown();
    const firstTurn = events.findIndex((e) => e.step === "runtime");
    const turn = events[firstTurn];
    if (turn?.step !== "runtime") throw new Error("the fixture has a Runtime turn");
    const scene = events.find((e) => e.step === "scene shown");
    if (scene === undefined) throw new Error("the fixture shows the scene");
    const named = (e: FlightEvent, version: string) =>
      asCopy(e, {
        data: {
          ...e.data,
          context: { parts: [{ artifact: "run-state", version, content: "BACK-OFFICE" }], request: {} },
          stamp: { component: "Runtime", model: "m", effort: "e", producedWith: { "run-state": version } },
        },
      });
    const refused = named(
      asCopy(turn, { data: { ...turn.data, outcome: "refused", reasons: ["BACK-OFFICE"] } }),
      keyOf(scene),
    );
    const retried = named(asCopy(turn, { retry: 1 }), keyOf(scene));
    await appended([...events.slice(0, firstTurn), refused, retried, ...events.slice(firstTurn + 1)]);
    const flight = await opened(flightId);
    const tries = flight.steps.filter((s) => s.step === "runtime" && s.turnIndex === 1);
    expect(tries.map((s) => [s.outcome, s.retryOf])).toEqual([
      ["refused", null],
      ["delivered", keyOf(refused)],
    ]);
    expect(tries[1]?.given).toEqual([keyOf(scene)]);
    expect(flight.steps.find((s) => s.key === keyOf(scene))?.passedTo).toEqual(
      expect.arrayContaining([keyOf(refused), keyOf(retried)]),
    );
  });
});

describe("the map holds each package's steps, its result, and the tries at each of the Package Designer's turns (#178; MVP §11, The Run Harness)", () => {
  const prepared = () => {
    const { flightId, events } = flown();
    const whole = events.flatMap((e) =>
      e.step === "package designer" && e.turnIndex === 2
        ? [asCopy(e, { data: { ...e.data, outcome: "refused", reasons: ["BACK-OFFICE"] } }), asCopy(e, { retry: 1 })]
        : [e],
    );
    const ofPackage = whole.filter(isOfPackage);
    return { flightId, whole, ofPackage };
  };
  const isOfPackage = (e: FlightEvent) =>
    ["package designer", "code checks", "package quality gate", "quality gate report"].includes(e.step);
  const keysOf = (events: readonly FlightEvent[], turnIndex?: number) =>
    events
      .filter((e) => turnIndex === undefined || (e.step === "package designer" && e.turnIndex === turnIndex))
      .map(keyOf);

  test("a flown package with a refused turn is one package, and both tries are at the one turn", async () => {
    const { flightId, whole, ofPackage } = prepared();
    await appended(whole);
    expect((await opened(flightId)).packages).toStrictEqual([
      {
        number: 1,
        result: "flown",
        steps: keysOf(ofPackage),
        designerTurns: [
          { turnIndex: 1, tries: keysOf(ofPackage, 1) },
          { turnIndex: 2, tries: keysOf(ofPackage, 2) },
        ],
      },
    ]);
    expect(keysOf(ofPackage, 2)).toHaveLength(2);
  });

  test("a package the Gate sent back and the next one flown are two packages", async () => {
    const { flightId, whole, ofPackage } = prepared();
    const [request] = whole;
    if (request === undefined) throw new Error("the fixture starts with a request");
    const sentBack = asCopy(request, {
      step: "quality gate report",
      attempt: "1",
      at: at(),
      data: {
        producedWith: {
          qualityGateReportSchema: "fixture",
          packageQualityRubric: "fixture",
          packageQualityGateRoleContract: "fixture",
        },
        verdict: "revise",
        blockingReasons: [{ ruleId: "R1", reason: "BACK-OFFICE" }],
        recommendedChanges: [],
      },
    });
    const first = [...ofPackage, sentBack];
    const second = ofPackage.map((e) => asCopy(e, { attempt: "2" }));
    const begins = whole.findIndex(isOfPackage);
    await appended([
      ...whole.slice(0, begins),
      ...first,
      ...second,
      ...whole
        .slice(begins + ofPackage.length)
        .map((e) => (e.step === "package flown" ? asCopy(e, { data: { packageAttempt: "2" } }) : e)),
    ]);
    expect((await opened(flightId)).packages.map((p) => [p.number, p.result, p.steps])).toEqual([
      [1, "sent back", keysOf(first)],
      [2, "flown", keysOf(second)],
    ]);
  });

  test("a package the preparation stopped in is not finished, and a flight stopped before any package has none", async () => {
    const { flightId, whole } = prepared();
    const [request] = whole;
    if (request === undefined) throw new Error("the fixture starts with a request");
    const stopped = asCopy(request, { step: "preparation failed", at: at(), data: {} });
    const begun = whole.slice(0, whole.findIndex(isOfPackage) + 1);
    await appended([...begun, stopped]);
    expect((await opened(flightId)).packages).toMatchObject([{ number: 1, result: "not finished" }]);

    const none = flown();
    const [asked] = none.events;
    if (asked === undefined) throw new Error("the fixture starts with a request");
    await appended([asked, asCopy(asked, { step: "preparation failed", at: at(), data: {} })]);
    expect((await opened(none.flightId)).packages).toEqual([]);
  });
});
