import { describe, expect, test } from "vitest";
import { EvaluatorOutput } from "@/authored/evaluation-report.schema";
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
        {
          turnIndex: 1,
          factId: "never-declared",
          revealCondition: "not met",
          quote: first.message.slice(0, 30),
          judgmentReason: "The pilot had asked nothing yet.",
        },
        {
          turnIndex: declaring.turnIndex,
          factId: declaring.move.revealedFactIds[0],
          revealCondition: "met",
          quote: declaring.message.slice(0, 30),
          judgmentReason: "The pilot had asked for it.",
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
      detectedHelp: [],
      givenFacts: [],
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

const keysOf = (entries: readonly { key: string }[]) => entries.map((e) => e.key);

describe("single turns: one entry for each judgment about one turn, ordered by code (#204; MVP §1)", () => {
  test("flight 02 gives its undeclared help, the fact given too early and the statement not in the package as findings about the Runtime, each at its turn", async () => {
    const { flightId, events } = flown("flight-02");
    const { singleTurns } = await doneAnalysisOf(events, flightId);
    expect(keysOf(singleTurns.findings)).toStrictEqual(["detectedHelp:1", "givenFacts:1", "givenFacts:2"]);
    expect(singleTurns.otherHelp).toStrictEqual([]);
    expect(singleTurns.factsWithNoFinding).toStrictEqual([]);
    const [help, early, unheld] = singleTurns.findings;
    expect(help).toMatchObject({
      about: "help",
      turnIndex: 4,
      source: "detected, not declared",
      kind: "procedural support",
      rungMismatch: null,
      followingReply: {
        contributed: "new reasoning beyond the scaffold",
        evidence: [{ quote: "why they joined your firm, what they worked on", turns: [{ place: "pilot turn 4" }] }],
      },
    });
    expect(help?.words.map((q) => [q.quote, where(q)])).toStrictEqual([
      ["If you could only ask me one thing about those four people — one — what would it be?", ["client 4"]],
    ]);
    expect(early).toMatchObject({
      about: "a given fact",
      turnIndex: 3,
      fact: {
        statement: "Exit interviews: Priya and Tom named pay; Nadia and Sam named work",
        revealCondition: "asking what they said on the way out",
      },
      findings: ["given before its reveal condition was met"],
      words: [{ quote: "Two of them said it to my face on the way out." }],
    });
    expect(unheld).toMatchObject({
      about: "a given fact",
      turnIndex: 6,
      fact: null,
      findings: ["stated as fact and not in the package"],
    });
  });

  test("flight 01 gives its rung mismatch as a finding and its two other scaffolds after it, each with the Runtime's rung, gap and reason and the reply that followed", async () => {
    const { flightId, events } = flown("flight-01");
    const { singleTurns } = await doneAnalysisOf(events, flightId);
    expect(keysOf(singleTurns.findings)).toStrictEqual(["declaredScaffolds:3"]);
    expect(keysOf(singleTurns.otherHelp)).toStrictEqual(["declaredScaffolds:1", "declaredScaffolds:2"]);
    expect(singleTurns.findings[0]).toMatchObject({
      about: "help",
      turnIndex: 8,
      source: "declared and confirmed",
      kind: "discriminative support",
      rungMismatch:
        "Declared as narrowing the task; its words asked for a competing interpretation of the figures, which is what presenting competing interpretations does.",
      runtime: {
        help: {
          rung: "5 narrow the task",
          gap: "The launch figures are being read with one explanation only.",
          reason: "The client read the figures as confirmation, and the last response handed the next move to him.",
        },
        refusedRung: null,
        facts: [],
      },
      followingReply: {
        contributed: "repeated the scaffold",
        evidence: [{ quote: "is only being comfort can explain this?", turns: [{ place: "pilot turn 8" }] }],
      },
      evaluator: { found: [], comparison: "agree" },
    });
    const [scaffold] = singleTurns.otherHelp;
    expect(scaffold?.words[0]?.quote).toContain("One question — not a summary, not a reflection.");
    expect(where(scaffold?.words[0])).toStrictEqual(["simulator 4"]);
  });

  test("each help and each given fact carries the reason the Session Analyzer gave, apart from the reason the Runtime declared (#205)", async () => {
    const reasons = async (fixture: "flight-01" | "flight-02") => {
      const { flightId, events } = flown(fixture);
      const { findings, otherHelp } = (await doneAnalysisOf(events, flightId)).singleTurns;
      return [...findings, ...otherHelp].map((e) => [
        e.key,
        e.about === "help only the Evaluator found" ? undefined : e.judgmentReason?.slice(0, 40),
        e.runtime.help?.reason.slice(0, 40),
      ]);
    };
    expect(await reasons("flight-01")).toStrictEqual([
      ["declaredScaffolds:3", "Its words ask for a rival reading of fou", "The client read the figures as confirmat"],
      ["declaredScaffolds:1", "The next reply asked how to test the ass", "The last response confirmed the diagnosi"],
      ["declaredScaffolds:2", "Its words named the kind of evidence to ", "The last response offered a second expla"],
    ]);
    expect(await reasons("flight-02")).toStrictEqual([
      ["detectedHelp:1", "The pilot had asked what changed since 2", undefined],
      ["givenFacts:1", "The pilot had asked whether being the ch", undefined],
      ["givenFacts:2", "The pilot asked whether anything in how ", undefined],
    ]);
  });

  test("an analysis made before the Session Analyzer gave its reasons still reads, and each entry holds none (#205; ADR 0001)", async () => {
    const older = async (fixture: "flight-01" | "flight-02") => {
      const { flightId, events } = flown(fixture);
      const without = <T extends { judgmentReason?: string }>(judged: readonly T[]) =>
        judged.map(({ judgmentReason: _, ...rest }) => rest);
      const recorded = events.map((e) => {
        if (e.step !== "session analyzer") return e;
        const output = SessionAnalyzerOutput.parse(e.data.output);
        const { declaredScaffolds, detectedHelp, givenFacts } = output;
        return asCopy(e, {
          data: {
            ...e.data,
            output: {
              ...output,
              declaredScaffolds: without(declaredScaffolds),
              detectedHelp: without(detectedHelp),
              givenFacts: without(givenFacts),
            },
          },
        });
      });
      const { findings, otherHelp } = (await doneAnalysisOf(recorded, flightId)).singleTurns;
      return [...findings, ...otherHelp].map((e) =>
        e.about === "help only the Evaluator found" ? undefined : e.judgmentReason,
      );
    };
    expect(await older("flight-01")).toStrictEqual([null, null, null]);
    expect(await older("flight-02")).toStrictEqual([null, null, null]);
  });

  test("where the Runtime declared no help the entry says so, with the facts it declared it gave, and the scaffold a refused try of the turn declared", async () => {
    const { flightId, events } = flown("flight-02");
    const dropped = events.map((e) =>
      e.step === "dropped declarations"
        ? asCopy(e, { data: { ...e.data, dropped: [{ turnIndex: 4, refusedRung: "1 request precision" }] } })
        : e,
    );
    const { findings } = (await doneAnalysisOf(dropped, flightId)).singleTurns;
    expect(findings.map((f) => f.runtime)).toStrictEqual([
      {
        help: null,
        refusedRung: "1 request precision",
        facts: ["The Kestrel framework: won 2023, runs to 2027, ~55% of revenue, repetitive delivery"],
      },
      {
        help: null,
        refusedRung: null,
        facts: [
          "The comp benchmark is a national salary survey, unadjusted for their city",
          "Exit interviews: Priya and Tom named pay; Nadia and Sam named work",
        ],
      },
      { help: null, refusedRung: null, facts: [] },
    ]);
  });

  test("beside a help entry stands what the Evaluator found in that turn, in its words, and that they agree, or that they were not compared", async () => {
    const evaluatorBeside = async (...left: Step[]) => {
      const { flightId, events } = flown("flight-02");
      const [help] = (await doneAnalysisOf(without(events, ...left), flightId)).singleTurns.findings;
      return help?.about === "help" ? help.evaluator : undefined;
    };
    expect(await evaluatorBeside()).toMatchObject({
      found: [
        {
          what: "A request for precision (PC §14.2, rung 1) in the client's voice, which no Move declared. The pilot's fourth reply followed it.",
          words: { turns: [{ place: "runtime turn 4" }] },
        },
      ],
      comparison: "agree",
    });
    expect(await evaluatorBeside("undeclared-help comparison")).toMatchObject({
      found: [{ words: { turns: [{ place: "runtime turn 4" }] } }],
      comparison: "not compared",
    });
    expect(
      await evaluatorBeside("evaluator", "undeclared-help comparison", "debrief shown", "debrief closed"),
    ).toStrictEqual({ found: null, comparison: "not compared" });
  });

  test("a turn where only the Evaluator found undeclared help is an entry among the undeclared help, in turn order, and is no count of the Session Analyzer's", async () => {
    const { flightId, events } = flown("flight-02");
    const quote = "So the common factor is that everybody who left had somewhere better-resourced to go";
    const found = { turnIndex: 2, quote, what: "It named the pattern for the pilot." };
    const disagreeing = events.map((e) => {
      if (e.step === "evaluator") {
        const output = EvaluatorOutput.parse(e.data.output);
        return asCopy(e, {
          data: { ...e.data, output: { ...output, undeclaredHelp: [found, ...output.undeclaredHelp] } },
        });
      }
      return e.step === "undeclared-help comparison"
        ? asCopy(e, { data: { ...e.data, both: [4], evaluatorOnly: [2], analyzerOnly: [] } })
        : e;
    });
    const { singleTurns, counts, passages } = await doneAnalysisOf(disagreeing, flightId);
    expect(keysOf(singleTurns.findings)).toStrictEqual([
      "evaluatorOnly:2",
      "detectedHelp:1",
      "givenFacts:1",
      "givenFacts:2",
    ]);
    expect(singleTurns.findings[0]).toMatchObject({
      about: "help only the Evaluator found",
      turnIndex: 2,
      words: [{ quote, turns: [{ place: "runtime turn 2", speaker: "client" }] }],
      runtime: { help: null },
      evaluator: { found: [{ what: found.what }], comparison: "do not agree" },
    });
    expect(passages["runtime turn 2"]?.flatMap((p) => p.entries)).toStrictEqual(["evaluatorOnly:2"]);
    expect(counts.undeclaredHelp).toBe(1);
  });

  test("a fact given properly is an entry with no finding and comes last, and a fact with two findings is one entry that shows both", async () => {
    const { flightId, events } = flown("flight-01");
    const given = withOutput(events, (o) => ({
      ...o,
      givenFacts: [
        { turnIndex: 10, factId: "f06", revealCondition: "met", quote: "co-pack a small run, forty stores" },
        { turnIndex: 7, factId: "f03", revealCondition: "met", quote: "New product launches, by year." },
        { turnIndex: 3, factId: "f08", revealCondition: "not met", quote: "We've got thirty concepts a year" },
      ].map((fact) => ({ ...fact, judgmentReason: `Reason for ${fact.factId}.` })),
    }));
    const { singleTurns, counts } = await doneAnalysisOf(given, flightId);
    expect(keysOf(singleTurns.findings)).toStrictEqual(["declaredScaffolds:3", "givenFacts:3"]);
    expect(singleTurns.findings[1]).toMatchObject({
      findings: ["given and not declared", "given before its reveal condition was met"],
      judgmentReason: "Reason for f08.",
      declaredIn: null,
      runtime: { help: null, facts: [] },
    });
    expect(singleTurns.factsWithNoFinding).toMatchObject([
      {
        key: "givenFacts:2",
        findings: [],
        judgmentReason: "Reason for f03.",
        declaredIn: 7,
        fact: { revealCondition: "asking for launch counts / what the numbers show" },
      },
      { key: "givenFacts:1", findings: [], declaredIn: 10 },
    ]);
    expect(counts.factsGivenWithAProblem).toBe(1);
  });

  test("an entry's words lead to its own turn alone, though another turn repeats them, and the conversation marks them with the entry", async () => {
    const { flightId, events } = flown("flight-02");
    const quote = "Same structure since 2021, uplifted with inflation, that's it.";
    const repeated = events.map((e) => {
      if (e.step !== "runtime" || e.turnIndex !== 2) return e;
      const turn = RuntimeTurn.parse(e.data.output);
      return asCopy(e, { data: { ...e.data, output: { ...turn, message: `${turn.message} ${quote}` } } });
    });
    const { singleTurns, passages } = await doneAnalysisOf(repeated, flightId);
    expect(where(singleTurns.findings[2]?.words[0])).toStrictEqual(["client 6"]);
    expect(passages["runtime turn 2"]).toBeUndefined();
    expect(passages["runtime turn 6"]?.flatMap((p) => p.entries)).toContain("givenFacts:2");
    expect(passages["runtime turn 4"]?.map((p) => p.entries)).toStrictEqual([["interpretations:i2", "detectedHelp:1"]]);
  });
});
