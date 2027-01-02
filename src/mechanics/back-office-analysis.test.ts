import { describe, expect, test } from "vitest";
import { FlightEvent, keyOf, type Step } from "@/authored/flight-record.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { SessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import { loadAuthoredTexts } from "./authored-texts";
import { backOfficeReading, type Quote } from "./back-office-reading";
import { systemClockAndIds } from "./clock-and-ids";
import { migratedTestDatabase } from "./database/test-database";
import { flightRecordStore } from "./flight-record-store";
import { loadModels } from "./models";
import { fixtureFlownBy } from "./preparation-test-kit";
import { stampNow } from "./session-analyzer";

const database = migratedTestDatabase();
const store = () => flightRecordStore(database().application);
const texts = loadAuthoredTexts();
const models = loadModels();
const reading = () =>
  backOfficeReading({
    store: store(),
    shownPilots: () => Promise.resolve(new Map()),
    clockAndIds: systemClockAndIds,
    texts,
    models,
  });

let ids = 0;
const newId = (prefix: string) => `${prefix}-0000-4000-8000-${String(++ids).padStart(12, "0")}`;
let seconds = 0;
const at = () => new Date(Date.UTC(2026, 11, 21, 11, 0, ++seconds)).toISOString();

const appended = async (events: readonly FlightEvent[]) => {
  for (const event of events) {
    const written = await store().append(event);
    expect(written.ok, JSON.stringify(written)).toBe(true);
  }
};

const flown = (fixture: "flight-01" | "flight-02") => {
  const flightId = newId("43000000");
  return { flightId, events: fixtureFlownBy(newId("53000000"), flightId, at, fixture) };
};

const upTo = (events: readonly FlightEvent[], step: Step) =>
  events.slice(0, events.findIndex((e) => e.step === step) + 1);

const without = (events: readonly FlightEvent[], ...steps: Step[]) => events.filter((e) => !steps.includes(e.step));

const asCopy = (event: FlightEvent, change: Record<string, unknown>) => FlightEvent.parse({ ...event, ...change });

const theOne = <S extends Step>(events: readonly FlightEvent[], step: S) => {
  const found = events.find((e): e is Extract<FlightEvent, { step: S }> => e.step === step);
  if (found === undefined) throw new Error(`the fixture holds ${step}`);
  return found;
};

const withOutput = (events: readonly FlightEvent[], change: (output: SessionAnalyzerOutput) => object) =>
  events.map((e) =>
    e.step === "session analyzer"
      ? asCopy(e, {
          data: { ...e.data, output: SessionAnalyzerOutput.parse(change(SessionAnalyzerOutput.parse(e.data.output))) },
        })
      : e,
  );

const analysisOf = async (flightId: string) => {
  const read = await reading().flight(flightId, { openAnyway: true });
  if (read.kind !== "open") throw new Error(`the flight reads ${read.kind}`);
  return read.flight.analysis;
};

const doneAnalysisOf = async (events: readonly FlightEvent[], flightId: string) => {
  await appended(events);
  const analysis = await analysisOf(flightId);
  if (analysis.stands !== "done") throw new Error(`the analysis stands ${analysis.stands}`);
  return analysis;
};

const where = (quote: Quote | undefined) => quote?.turns.map((t) => `${t.speaker} ${String(t.turnIndex)}`);

describe("the whole flight, as code counts it from the Session Analyzer's work (#203; MVP §1)", () => {
  test("flight 02 counts one help nobody declared, two facts given with a problem, and the one help followed by new reasoning", async () => {
    const { flightId, events } = flown("flight-02");
    expect((await doneAnalysisOf(events, flightId)).counts).toStrictEqual({
      declaredHelp: 0,
      undeclaredHelp: 1,
      factsGivenWithAProblem: 2,
      followedByNewReasoning: { count: 1, outOf: 1 },
    });
  });

  test("flight 01 counts three declared helps, one of them followed by new reasoning, and no problem with a fact", async () => {
    const { flightId, events } = flown("flight-01");
    expect((await doneAnalysisOf(events, flightId)).counts).toStrictEqual({
      declaredHelp: 3,
      undeclaredHelp: 0,
      factsGivenWithAProblem: 0,
      followedByNewReasoning: { count: 1, outOf: 3 },
    });
  });

  test("a fact given before its condition was met and not declared is one fact with a problem, and a fact given properly is none", async () => {
    const { flightId, events } = flown("flight-01");
    const turns = events.flatMap((e) =>
      e.step === "runtime" ? [{ turnIndex: e.turnIndex, ...RuntimeTurn.parse(e.data.output) }] : [],
    );
    const [first] = turns;
    const declaring = turns.find((t) => t.move.revealedFactIds.length > 0);
    if (first === undefined || declaring === undefined) throw new Error("flight 01 declares a fact");
    const changed = withOutput(events, (o) => ({
      ...o,
      givenFacts: [
        { turnIndex: 1, factId: "never-declared", revealCondition: "not met", quote: first.message.slice(0, 30) },
        {
          turnIndex: declaring.turnIndex,
          factId: declaring.move.revealedFactIds[0],
          revealCondition: "met",
          quote: declaring.message.slice(0, 30),
        },
      ],
    }));
    expect((await doneAnalysisOf(changed, flightId)).counts.factsGivenWithAProblem).toBe(1);
  });
});

describe("whether the Session Analyzer and the Evaluator agree on undeclared help (#203; MVP §4)", () => {
  test("they agree where both found it in the same turn, and where neither found any", async () => {
    const second = flown("flight-02");
    expect((await doneAnalysisOf(second.events, second.flightId)).comparison).toStrictEqual({
      state: "agree",
      both: [4],
    });
    const first = flown("flight-01");
    expect((await doneAnalysisOf(first.events, first.flightId)).comparison).toStrictEqual({ state: "agree", both: [] });
  });

  test("they do not agree where one found it and the other did not, and each such turn is named", async () => {
    const { flightId, events } = flown("flight-02");
    const changed = events.map((e) =>
      e.step === "undeclared-help comparison"
        ? asCopy(e, { data: { ...e.data, both: [], evaluatorOnly: [2], analyzerOnly: [4] } })
        : e,
    );
    expect((await doneAnalysisOf(changed, flightId)).comparison).toStrictEqual({
      state: "do not agree",
      both: [],
      evaluatorOnly: [2],
      analyzerOnly: [4],
    });
  });

  test("a flight with no Evaluation Report was not compared, and says why", async () => {
    const { flightId, events } = flown("flight-02");
    const unevaluated = without(events, "evaluator", "undeclared-help comparison", "debrief shown", "debrief closed");
    expect((await doneAnalysisOf(unevaluated, flightId)).comparison).toStrictEqual({
      state: "not compared",
      because: "no Evaluation Report",
    });
    const uncompared = flown("flight-02");
    expect(
      (await doneAnalysisOf(without(uncompared.events, "undeclared-help comparison"), uncompared.flightId)).comparison,
    ).toStrictEqual({ state: "not compared", because: "no comparison recorded yet" });
  });
});

describe("the entries about the whole flight, each with what it rests on (#203)", () => {
  test("each interpretation and observation is its one sentence, with its evidence, the evidence against it and its rationale", async () => {
    const { flightId, events } = flown("flight-02");
    const { interpretations, observations } = await doneAnalysisOf(events, flightId);
    expect(observations.map((o) => o.key)).toStrictEqual([
      "observations:o1",
      "observations:o2",
      "observations:o3",
      "observations:o4",
    ]);
    expect(interpretations.map((i) => i.key)).toStrictEqual([
      "interpretations:i1",
      "interpretations:i2",
      "interpretations:i3",
    ]);
    expect(observations[2]).toMatchObject({
      statement: "The third reply opened several lines of enquiry at once.",
      evidence: [{ from: "pilot", quote: "i can think on challange, team work, profisonal trajectory, meaning" }],
      collinsClaims: [],
    });
    expect(interpretations[0]?.against).toStrictEqual([]);
    expect(interpretations[1]?.rationale).toContain("The reply before the request opened several lines of enquiry");
    expect(interpretations[1]?.evidence.map(where)).toStrictEqual([["client 4"], ["pilot 4"]]);
    expect(interpretations[1]?.against.map((q) => q.quote)).toStrictEqual([
      "if we want to try and reverse engineer why they left",
    ]);
  });

  test("a test for a later flight carries the entries it rests on, in words", async () => {
    const { flightId, events } = flown("flight-02");
    const { transferTests } = await doneAnalysisOf(events, flightId);
    expect(transferTests).toMatchObject([
      {
        key: "transferTests:1",
        restsOn: [
          {
            key: "interpretations:i2",
            statement: "The separating question plausibly owes its focus to the client's request for one question.",
          },
          { key: "observations:o3", statement: "The third reply opened several lines of enquiry at once." },
        ],
      },
    ]);
  });

  test("what the flight cannot show, and each Collins concept withheld, deferred or qualified, are entries named by their place in the output", async () => {
    const { flightId, events } = flown("flight-02");
    const response = { conceptNamed: "The Flywheel", response: "defer", where: "the third reply" };
    const analysis = await doneAnalysisOf(
      withOutput(events, (o) => ({ ...o, collinsResponses: [response] })),
      flightId,
    );
    expect(analysis.unknowable.map((u) => u.key)).toStrictEqual(["unknowable:1", "unknowable:2", "unknowable:3"]);
    expect(analysis.unknowable[2]?.text).toBe("What the pilot was reasoning between replies.");
    expect(analysis.collinsResponses).toStrictEqual([{ key: "collinsResponses:1", ...response }]);
  });

  test("a Collins claim is inside the entry that makes it, with its bundle entry's name and the section's text", async () => {
    const { flightId, events } = flown("flight-02");
    const entry = theOne(events, "bundle").data.entries[0];
    const section = entry?.sections[0];
    if (entry === undefined || section === undefined) throw new Error("the fixture's bundle holds a section");
    const claimed = withOutput(events, (o) => ({
      ...o,
      collinsClaims: [{ where: "i1", claim: "Facts come first.", nodeId: entry.nodeId, section: "Essence" }],
    }));
    const { interpretations, observations } = await doneAnalysisOf(claimed, flightId);
    expect(interpretations[0]?.collinsClaims).toStrictEqual([
      { claim: "Facts come first.", nodeName: "The Stockdale Paradox", section: "Essence", text: section.text },
    ]);
    expect([...interpretations.slice(1), ...observations].flatMap((x) => x.collinsClaims)).toStrictEqual([]);
  });
});

describe("whose words a quote is, and every turn it occurs in (#203; SA-03)", () => {
  const requoted = (events: readonly FlightEvent[], evidence: object[]) =>
    withOutput(events, (o) => ({ ...o, observations: o.observations.map((x) => ({ ...x, evidence })) }));

  test("a quote that occurs in more than one turn names each, with the voice that spoke, however the spaces fall", async () => {
    const { flightId, events } = flown("flight-01");
    const words = "TWICE SAID\n  BY THE PILOT";
    const twice = events.map((e) =>
      e.step === "pilot message" && (e.turnIndex === 2 || e.turnIndex === 5)
        ? asCopy(e, { data: { ...e.data, text: `So: ${words}. Again: TWICE SAID BY THE PILOT.` } })
        : e,
    );
    const { observations, passages } = await doneAnalysisOf(
      requoted(twice, [
        { from: "pilot", quote: "TWICE SAID BY THE PILOT" },
        { from: "runtime", quote: "Give me a second explanation for eleven, nine, four, four" },
      ]),
      flightId,
    );
    const [pilot, simulator] = observations[0]?.evidence ?? [];
    expect(where(pilot)).toStrictEqual(["pilot 2", "pilot 5"]);
    expect(pilot?.turns[0]?.at).toStrictEqual([
      { start: 4, end: 4 + words.length },
      { start: 4 + words.length + 9, end: 4 + words.length + 9 + 23 },
    ]);
    expect(where(simulator)).toStrictEqual(["simulator 8"]);
    expect(passages["pilot turn 2"]?.[0]?.entries).toStrictEqual([
      "observations:o1",
      "observations:o2",
      "observations:o3",
      "observations:o4",
    ]);
  });

  test("a quote from the Flight Package or the bundle names its source and no turn", async () => {
    const { flightId, events } = flown("flight-01");
    const { observations } = await doneAnalysisOf(
      requoted(events, [
        { from: "flight-package", quote: "Daniel Okafor" },
        { from: "bundle", quote: "The Stockdale Paradox" },
      ]),
      flightId,
    );
    expect(observations[0]?.evidence).toStrictEqual([
      { from: "flight-package", quote: "Daniel Okafor", turns: [] },
      { from: "bundle", quote: "The Stockdale Paradox", turns: [] },
    ]);
  });

  test("where two entries quote overlapping words, each passage of the turn names the entries that quote it", async () => {
    const { flightId, events } = flown("flight-02");
    const overlapping = withOutput(events, (o) => ({
      ...o,
      observations: [
        { id: "o1", statement: "The whole.", evidence: [{ from: "pilot", quote: "lets start from the facts" }] },
        { id: "o2", statement: "The end.", evidence: [{ from: "pilot", quote: "the facts.. not your" }] },
      ],
      interpretations: [],
      transferTests: [],
    }));
    const { passages } = await doneAnalysisOf(overlapping, flightId);
    const reply = theOne(events, "pilot message").data.text;
    expect(Object.keys(passages)).toStrictEqual(["pilot turn 1"]);
    expect(passages["pilot turn 1"]?.map((p) => [reply.slice(p.start, p.end), p.entries.join(" ")])).toStrictEqual([
      ["lets start from ", "observations:o1"],
      ["the facts", "observations:o1 observations:o2"],
      [".. not your", "observations:o2"],
    ]);
  });
});

describe("where the work stands on a flight with no analysis (#203; MVP §11, *The Run Harness*)", () => {
  const ended = (events: readonly FlightEvent[]) =>
    without(events, "session analyzer", "session evidence package", "undeclared-help comparison");

  test("an ended flight whose run has not been tried is owed, with no reason yet", async () => {
    const { flightId, events } = flown("flight-01");
    await appended(ended(events));
    expect(await analysisOf(flightId)).toStrictEqual({
      stands: "owed",
      due: theOne(events, "end flight").at,
      retry: 0,
      reasons: [],
    });
  });

  test("a flight whose three outputs were refused has failed for good with the reasons, and is owed again once a new run would carry another stamp", async () => {
    const refusedBy = async (stamped: "as now" | "as the fixture") => {
      const { flightId, events } = flown("flight-01");
      const call = theOne(events, "session analyzer");
      const left = ended(events);
      const stamp = stamped === "as now" ? stampNow({ texts, models }, left) : call.data.stamp;
      const contract = "role-contract";
      const parts = [{ artifact: contract, version: stamp?.producedWith[contract], content: "planted" }];
      const refused = [0, 1, 2].map((retry) =>
        asCopy(call, {
          retry,
          at: at(),
          data: {
            ...call.data,
            context: { parts, request: {} },
            stamp,
            outcome: "refused",
            reasons: [`SA-03: planted ${String(retry)}`],
          },
        }),
      );
      await appended([...left, ...refused]);
      return analysisOf(flightId);
    };
    expect(await refusedBy("as now")).toStrictEqual({
      stands: "failed for good",
      reasons: ["the run's last output was refused: SA-03: planted 2"],
    });
    expect(await refusedBy("as the fixture")).toMatchObject({ stands: "owed", reasons: ["SA-03: planted 2"] });
  });

  test("a flight that has not ended, and a request that found no flight, have none", async () => {
    const open = flown("flight-01");
    await appended(upTo(open.events, "pilot message"));
    expect(await analysisOf(open.flightId)).toStrictEqual({ stands: "none", because: "the flight has not ended" });
    const { flightId, events } = flown("flight-01");
    const [request, brief] = events;
    if (request === undefined || brief === undefined) throw new Error("the fixture starts with a request and a brief");
    await appended([request, brief, asCopy(request, { step: "preparation failed", at: at(), data: {} })]);
    expect(await analysisOf(flightId)).toStrictEqual({ stands: "none", because: "no flight was prepared" });
  });

  test("an active flight stays closed, its analysis with it", async () => {
    const { flightId, events } = flown("flight-01");
    await appended(without(events, "debrief closed"));
    const read = await reading().flight(flightId, { openAnyway: false });
    expect(read.kind).toBe("closed");
    expect(JSON.stringify(read)).not.toContain(keyOf(theOne(events, "session evidence package")));
    expect(Object.keys(read)).toStrictEqual(["kind", "facts"]);
  });
});
