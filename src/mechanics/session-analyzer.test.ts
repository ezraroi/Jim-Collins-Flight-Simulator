import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { DesignerTurn1Output } from "@/authored/designer-output.schema";
import { EvaluationReport } from "@/authored/evaluation-report.schema";
import { FlightEvent, keyOf, type FlightRecord } from "@/authored/flight-record.schema";
import { RuntimeMove, RuntimeTurn } from "@/authored/runtime-move.schema";
import { SESSION_ANALYZER_INPUT_CONTRACT } from "@/authored/session-analyzer-input-contract";
import { SessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { assembleContext } from "./context-assembler";
import { beginConversation, sendPilotMessage } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import { debriefOf, writeDebrief } from "./debrief";
import { endFlight } from "./end-flight";
import {
  designerTurnTexts,
  fakeAnthropic,
  FLIGHT_01_TURNS,
  type FakeAnthropic,
  type ScriptedReply,
} from "./fake-anthropic";
import { flightRecordStore } from "./flight-record-store";
import { evaluationReports, sessionEvidencePackage, undeclaredHelpComparison } from "./flight-record-views";
import { jobDataOf, jobQueue, queueSettings, type JobData } from "./jobs";
import { loadModels } from "./models";
import { movesView } from "./post-flight-views";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import {
  briefFor,
  contextPartsOf,
  editedTexts,
  flownBy,
  insertAfter,
  markOtherAims,
  runPreparation,
} from "./preparation-test-kit";
import { runtimeTurn, type TurnSink } from "./runtime-turn";
import { analyzeSession, sessionAnalyzerFailed } from "./session-analyzer";
import { reopenSessionAnalyzer, sessionAnalyzerOwing, sweep } from "./sweep";
import { SESSION_ANALYZER_LIMITS } from "./session-analyzer-stands";
import { compareUndeclaredHelp } from "./session-evidence-checks";

const database = migratedTestDatabase();
const collins = loadCollins();
const TEXTS = loadAuthoredTexts();
const MODELS = loadModels();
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
let milliseconds = 0;
const clockAndIds: ClockAndIds = {
  now: () => new Date(Date.UTC(2026, 11, 7, 18, 0, 0, ++milliseconds)).toISOString(),
  newId: () => `e0000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const pilotIdOf = (n: number) => `f0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const newPilot = () => pilotIdOf(++pilots);
const everyPilot = { pilotIds: () => Promise.resolve(Array.from({ length: pilots }, (_, k) => pilotIdOf(k + 1))) };
const store = () => flightRecordStore(database().application);
const now = () => clockAndIds.now();

const write = async (events: FlightEvent[]) => {
  for (const event of events) expect(await store().append(event)).toMatchObject({ ok: true });
};

const TURNS = FLIGHT_01_TURNS.map((t) => RuntimeTurn.parse(t));
const turn = (k: number): RuntimeTurn => {
  const found = TURNS[k - 1];
  if (found === undefined) throw new Error(`flight 01 has no turn ${String(k)}`);
  return found;
};

const silent: TurnSink = { voice: () => undefined, words: () => undefined, restart: () => undefined };

const pilotActs = () => ({
  store: store(),
  clockAndIds,
  pool: database().applicationPool,
  queue: jobQueue(queue()),
});

const servicesWith = (fake: FakeAnthropic, texts: AuthoredTexts = TEXTS) => ({
  store: store(),
  clockAndIds,
  client: fake.client,
  texts,
  collins,
  models: loadModels(),
});

async function queued<N extends "debrief" | "session-analyzer">(name: N, flightId: string): Promise<JobData<N>[]> {
  const jobs = (await queue().fetch<unknown>(name, { batchSize: 50 })).filter(
    (j) => jobDataOf(name, j.data).flightId === flightId,
  );
  if (jobs.length > 0)
    await queue().complete(
      name,
      jobs.map((j) => j.id),
    );
  return jobs.map((j) => jobDataOf(name, j.data));
}

interface Flown {
  pilotId: string;
  flightId: string;
  debrief: JobData<"debrief">;
  analysis: JobData<"session-analyzer">;
}

async function flownAndEnded(
  pilotId = newPilot(),
  {
    runtime = [],
    messages = ["What changed in the last two years?"],
    marker = "PLANTED-BRIEF-MARKER",
    texts = TEXTS,
    designer = [],
    gate = [],
    leaveJobsQueued = false,
  }: {
    runtime?: ScriptedReply[];
    messages?: string[];
    marker?: string;
    texts?: AuthoredTexts;
    designer?: ScriptedReply[];
    gate?: ScriptedReply[];
    leaveJobsQueued?: boolean;
  } = {},
): Promise<Flown> {
  const asked = await askForFlight(
    { store: store(), queue: jobQueue(queue()), clockAndIds, texts: TEXTS, collins },
    pilotId,
    "english",
  );
  const [prepare] = await queue().fetch<unknown>("prepare-flight");
  if (prepare === undefined) throw new Error("no prepare-flight job was queued");
  await write([briefFor(collins, pilotId, asked.flightId, now(), marker)]);
  const fake = fakeAnthropic({ "designer turn 1": designer, gate, runtime });
  await runPreparation(
    {
      store: store(),
      policy: practiceSelectionPolicy(store(), collins, TEXTS),
      collins,
      clockAndIds,
      client: fake.client,
      texts,
      models: loadModels(),
    },
    prepare.data,
  );
  const begun = await beginConversation(pilotActs(), pilotId);
  if (!begun.ok) throw new Error(begun.reasons.join("; "));
  const services = servicesWith(fake, texts);
  await runtimeTurn(services, pilotId, asked.flightId, 1, silent);
  for (const [i, message] of messages.entries()) {
    const sent = await sendPilotMessage(pilotActs(), pilotId, message);
    if (!sent.ok) throw new Error(sent.reasons.join("; "));
    await runtimeTurn(services, pilotId, asked.flightId, i + 2, silent);
  }
  const ended = await endFlight(pilotActs(), pilotId);
  if (!ended.ok) throw new Error(ended.reasons.join("; "));
  if (leaveJobsQueued)
    return {
      pilotId,
      flightId: asked.flightId,
      debrief: { flightId: asked.flightId, retry: 0 },
      analysis: { flightId: asked.flightId, retry: 0 },
    };
  const [debrief, ...moreDebriefs] = await queued("debrief", asked.flightId);
  const [analysis, ...moreAnalyses] = await queued("session-analyzer", asked.flightId);
  if (debrief === undefined || analysis === undefined || moreDebriefs.length + moreAnalyses.length > 0)
    throw new Error("End flight queues one debrief job and one Session Analyzer job");
  return { pilotId, flightId: asked.flightId, debrief, analysis };
}

type AnalyzerEvent = Extract<FlightEvent, { step: "session analyzer" }>;
const analyzerCalls = (record: FlightRecord) =>
  record.filter((e): e is AnalyzerEvent => e.step === "session analyzer").sort((a, b) => a.retry - b.retry);
const analyzerRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "session analyzer");
const steps = (record: FlightRecord, step: FlightEvent["step"]) => record.filter((e) => e.step === step);

const REFUSED_OUTPUT = "refused-session-analyzer-output";
const refusedOutputIn = (call: AnalyzerEvent | undefined) => {
  if (call === undefined) throw new Error("a Session Analyzer call was expected");
  return contextPartsOf(call).find((p) => p.artifact === REFUSED_OUTPUT)?.content;
};
const misquoting = (quote: string): ScriptedReply => ({
  report: (o) => ({
    ...o,
    observations: [{ id: "o1", statement: "An observation.", evidence: [{ from: "pilot", quote }] }],
  }),
});

const scaffolded = (reason = "The diagnosis is untested.", statement = "We could stop here.") => ({
  move: {
    ...turn(2).move,
    behavior: "coaching",
    voice: "simulator",
    scaffold: { rung: "2 point to the gap", gap: "The diagnosis is untested.", reason },
    endProposal: { ground: "the remaining gap is better tested later", statement },
  },
  message: turn(2).message,
});

describe("End flight queues the Session Analyzer's job, whose output passes its checks before code joins it with the flight record (MVP §4; SC §12.4; SA-01; MVP §11, *How the application runs*)", () => {
  test("End flight queues one Session Analyzer job for the flight; the job's output is accepted under the Session Analyzer's model and effort, and the join is recorded beside it", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded(newPilot(), {
      runtime: [{ text: JSON.stringify(turn(1)) }, { text: JSON.stringify(scaffolded()) }],
    });
    expect(analysis).toEqual({ flightId, retry: 0 });
    const fake = fakeAnthropic();
    await analyzeSession(servicesWith(fake), analysis);
    const record = await store().flight(pilotId, flightId);
    const [call, ...more] = analyzerCalls(record);
    expect(more).toEqual([]);
    expect(call).toMatchObject({ retry: 0, data: { outcome: "accepted" } });
    expect(call?.data.stamp).toMatchObject({
      component: "Session Analyzer",
      model: MODELS["Session Analyzer"].model,
      effort: MODELS["Session Analyzer"].effort,
    });
    expect(analyzerRequests(fake)[0]?.body).toMatchObject({
      model: MODELS["Session Analyzer"].model,
      output_config: { effort: MODELS["Session Analyzer"].effort },
      max_tokens: MODELS["Session Analyzer"].maxOutputTokens,
    });
    expect(steps(record, "session evidence package")).toHaveLength(1);
    const joined = sessionEvidencePackage(record);
    expect(joined.assistanceProfile).toHaveLength(1);
    expect(joined.assistanceProfile[0]).toMatchObject({
      source: "declared and confirmed",
      turnIndex: 2,
      text: turn(2).message,
      declared: {
        rung: "2 point to the gap",
        gap: "The diagnosis is untested.",
        reason: "The diagnosis is untested.",
      },
      followingReply: { text: null },
    });
  });

  test("the job run again adds nothing and calls no model", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    const fake = fakeAnthropic();
    await analyzeSession(servicesWith(fake), analysis);
    const record = await store().flight(pilotId, flightId);
    await analyzeSession(servicesWith(fake), analysis);
    expect(analyzerRequests(fake)).toHaveLength(1);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  test("an output that weighs a scaffold no Move declared is refused, kept whole with its reasons, and retried; only the output that passed is joined (SA-04)", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    const overweighed: ScriptedReply = {
      report: (o) => ({
        ...o,
        declaredScaffolds: [
          {
            turnIndex: 1,
            source: "declared, judged light",
            kind: "procedural support",
            supplied: "PLANTED-OVERWEIGHED",
            judgmentReason: "PLANTED-REASON",
            followingReply: { contributed: "no reply followed", evidence: [] },
          },
        ],
      }),
    };
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [overweighed] })), analysis);
    const record = await store().flight(pilotId, flightId);
    const calls = analyzerCalls(record);
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    expect(calls[0]?.data.reasons?.some((r) => r.startsWith("SA-"))).toBe(true);
    expect(JSON.stringify(calls[0]?.data.output)).toContain("PLANTED-OVERWEIGHED");
    expect(JSON.stringify(sessionEvidencePackage(record))).not.toContain("PLANTED-OVERWEIGHED");
  });

  test("an output whose quote is blank is refused and retried (SA-03; #150)", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    const blank: ScriptedReply = {
      report: (o) => ({
        ...o,
        observations: [{ id: "o1", statement: "An observation.", evidence: [{ from: "pilot", quote: " " }] }],
      }),
    };
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [blank] })), analysis);
    const calls = analyzerCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    expect(calls[0]?.data.reasons).toEqual([expect.stringContaining("SA-03: observation o1")]);
  });

  test("after a call and its two retries fail, no join is recorded, and the debrief stands shown as before (IF-16)", async () => {
    const { pilotId, flightId, analysis, debrief } = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    const shown = await debriefOf(store(), pilotId);
    const failing: ScriptedReply = { status: 500 };
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [failing, failing, failing] })), analysis);
    const record = await store().flight(pilotId, flightId);
    expect(analyzerCalls(record).map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "failed"],
      [1, "failed"],
      [2, "failed"],
    ]);
    expect(steps(record, "session evidence package")).toEqual([]);
    expect(steps(record, "undeclared-help comparison")).toEqual([]);
    expect(await debriefOf(store(), pilotId)).toEqual(shown);
  });
});

describe("a retry corrects the outputs refused so far in its run, each given with its reasons; the first attempt of every run is given none (SA-01; MVP §11, *The Run Harness*; #153)", () => {
  const failing: ScriptedReply = { status: 500 };
  const givenBack = (...calls: (AnalyzerEvent | undefined)[]) =>
    calls.map((c) => ({ output: c?.data.output, reasons: c?.data.reasons }));

  test("the second attempt is given the first refused output with its reasons, the third both, in its context and in the request sent", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    const fake = fakeAnthropic({ "session analyzer": [misquoting("PLANTED-FIRST"), misquoting("PLANTED-SECOND")] });
    await analyzeSession(servicesWith(fake), analysis);
    const calls = analyzerCalls(await store().flight(pilotId, flightId));
    const [first, second, third] = calls;
    expect(calls.map((c) => c.data.outcome)).toEqual(["refused", "refused", "accepted"]);
    expect(first?.data.reasons).toEqual([expect.stringContaining("SA-03: observation o1")]);
    expect(refusedOutputIn(first)).toBeUndefined();
    expect(refusedOutputIn(second)).toEqual(givenBack(first));
    expect(refusedOutputIn(third)).toEqual(givenBack(first, second));
    const sent = analyzerRequests(fake).map((r) => JSON.stringify(r.body));
    expect(sent.map((body) => [body.includes("PLANTED-FIRST"), body.includes("PLANTED-SECOND")])).toEqual([
      [false, false],
      [true, false],
      [true, true],
    ]);
  });

  test("an output its schema refuses is given back too", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    const shapeless: ScriptedReply = { report: (o) => ({ ...o, unknowable: [] }) };
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [shapeless] })), analysis);
    const [first, second] = analyzerCalls(await store().flight(pilotId, flightId));
    expect(first?.data.reasons).toEqual([expect.stringContaining("unknowable")]);
    expect(refusedOutputIn(second)).toEqual(givenBack(first));
  });

  test("a failed call gives nothing to correct, and the retry after it still carries the output refused before it", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    const replies = [misquoting("PLANTED-FIRST"), failing];
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": replies })), analysis);
    const calls = analyzerCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => c.data.outcome)).toEqual(["refused", "failed", "accepted"]);
    expect(refusedOutputIn(calls[2])).toEqual(givenBack(calls[0]));
  });

  test("a job run again after a crash builds the retry's context from the record", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    const crashesAtTheRetry = {
      ...store(),
      append: async (event: FlightEvent) => {
        if (event.step === "session analyzer" && event.retry === 1) throw new Error("planted crash");
        return store().append(event);
      },
    };
    const refusing = fakeAnthropic({ "session analyzer": [misquoting("PLANTED-FIRST")] });
    await expect(analyzeSession({ ...servicesWith(refusing), store: crashesAtTheRetry }, analysis)).rejects.toThrow(
      "planted crash",
    );
    const again = fakeAnthropic();
    await analyzeSession(servicesWith(again), analysis);
    const calls = analyzerCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => c.data.outcome)).toEqual(["refused", "accepted"]);
    expect(refusedOutputIn(calls[1])).toEqual(givenBack(calls[0]));
    expect(analyzerRequests(again)[0]?.body).toEqual(analyzerRequests(refusing)[1]?.body);
  });

  test("a later run starts without the outputs an earlier run had refused", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    const refused = misquoting("PLANTED-EARLIER");
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [refused, refused, refused] })), analysis);
    const fake = fakeAnthropic({ "session analyzer": [misquoting("PLANTED-LATER")] });
    await analyzeSession(servicesWith(fake), { flightId, retry: 3 });
    const calls = analyzerCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => c.retry)).toEqual([0, 1, 2, 3, 4]);
    expect(refusedOutputIn(calls[3])).toBeUndefined();
    expect(refusedOutputIn(calls[4])).toEqual(givenBack(calls[3]));
    expect(JSON.stringify(analyzerRequests(fake).map((r) => r.body))).not.toContain("PLANTED-EARLIER");
  });
});

describe("code flags each turn where a refused attempt declared a scaffold and the delivered turn declares none (MVP §4; #48)", () => {
  test("a turn refused on its Move that declared a scaffold, followed by a delivered turn with none, is recorded as dropped with the refused rung", async () => {
    const refusedWithScaffold = {
      move: {
        ...turn(2).move,
        voice: "simulator",
        revealedFactIds: ["no-such-fact"],
        scaffold: { rung: "3 narrow the field", gap: "A gap.", reason: "A reason." },
      },
      message: "A refused message.",
    };
    const { pilotId, flightId, analysis } = await flownAndEnded(newPilot(), {
      runtime: [
        { text: JSON.stringify(turn(1)) },
        { text: JSON.stringify(refusedWithScaffold) },
        { text: JSON.stringify(turn(2)) },
      ],
    });
    await analyzeSession(servicesWith(fakeAnthropic()), analysis);
    const [dropped, ...more] = steps(await store().flight(pilotId, flightId), "dropped declarations");
    expect(more).toEqual([]);
    expect(dropped?.data).toMatchObject({ dropped: [{ turnIndex: 2, refusedRung: "3 narrow the field" }] });
  });

  test("a flight with no refused attempt records the check with nothing dropped, even when the Session Analyzer's calls fail", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    const failing: ScriptedReply = { status: 400 };
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [failing] })), analysis);
    const [dropped] = steps(await store().flight(pilotId, flightId), "dropped declarations");
    expect(dropped?.data).toMatchObject({ dropped: [] });
  });
});

describe("code compares the two post-flight roles' undeclared help, once both outputs exist, whichever job ends last (MVP §4; SC §16.1, OQ-08)", () => {
  test("the Session Analyzer before the debrief: the debrief job records the comparison", async () => {
    const { pilotId, flightId, analysis, debrief } = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic()), analysis);
    expect(steps(await store().flight(pilotId, flightId), "undeclared-help comparison")).toEqual([]);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    const record = await store().flight(pilotId, flightId);
    expect(steps(record, "undeclared-help comparison")).toHaveLength(1);
    const [report] = evaluationReports(record);
    if (report === undefined) throw new Error("a report was expected");
    expect(undeclaredHelpComparison(record)).toStrictEqual(
      compareUndeclaredHelp(report, sessionEvidencePackage(record)),
    );
    expect(undeclaredHelpComparison(record)).toMatchObject({
      both: [],
      evaluatorOnly: [],
      analyzerOnly: [],
      callsForDesignTeamRead: false,
    });
  });

  test("the debrief before the Session Analyzer: the Session Analyzer's job records it; where the two disagree, it calls for the design-team read", async () => {
    const { pilotId, flightId, analysis, debrief } = await flownAndEnded();
    const evaluatorFound: ScriptedReply = {
      report: (o) => ({
        ...o,
        undeclaredHelp: [{ turnIndex: 1, quote: turn(1).message.slice(0, 30), what: "It narrowed the field." }],
      }),
    };
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [evaluatorFound] })), debrief);
    expect(evaluationReports(await store().flight(pilotId, flightId))[0]?.undeclaredHelp).toHaveLength(1);
    expect(steps(await store().flight(pilotId, flightId), "undeclared-help comparison")).toEqual([]);
    await analyzeSession(servicesWith(fakeAnthropic()), analysis);
    const record = await store().flight(pilotId, flightId);
    expect(steps(record, "undeclared-help comparison")).toHaveLength(1);
    expect(undeclaredHelpComparison(record)).toMatchObject({
      both: [],
      evaluatorOnly: [1],
      analyzerOnly: [],
      callsForDesignTeamRead: true,
    });
  });

  test("either job run again adds nothing", async () => {
    const { pilotId, flightId, analysis, debrief } = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic()), analysis);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    const record = await store().flight(pilotId, flightId);
    await analyzeSession(servicesWith(fakeAnthropic()), analysis);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  test("nothing of the comparison or the Session Evidence Package reaches the pilot's debrief", async () => {
    const { pilotId, analysis, debrief } = await flownAndEnded();
    const marked: ScriptedReply = {
      report: (o) => ({ ...o, unknowable: ["PLANTED-ANALYZER-WORDS"] }),
    };
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [marked] })), analysis);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    const shown = JSON.stringify(await debriefOf(store(), pilotId));
    expect(shown).not.toContain("PLANTED-ANALYZER-WORDS");
    expect(shown).not.toContain("evaluatorOnly");
  });
});

describe("the Session Analyzer's context holds exactly what its Role Input Contract requires, the messages it attaches in order, and nothing it forbids (SC §6.9, §11.4, §12.4; SC AT-03; session-analyzer-input-contract.ts)", () => {
  const MARKER = "PLANTED-FORBIDDEN-MARKER";
  const REASON = "PLANTED-SCAFFOLD-REASON";
  const STATEMENT = "PLANTED-END-STATEMENT";
  const REFUSED = "PLANTED-REFUSED-TURN";
  const REFUSED_GAP = "PLANTED-REFUSED-GAP";
  const REFUSED_REASON = "PLANTED-REFUSED-REASON";
  const REPORT = "PLANTED-EVALUATION-REPORT";

  const markedTexts = (): AuthoredTexts =>
    editedTexts(TEXTS, {
      "session-analyzer-role-contract.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 1\. /, MARKER), /^## Part 3\. /, MARKER),
      "collins-grounding-policy.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 2\. /, MARKER), /^## Part 5\. /, MARKER),
      "runtime-role-contract.md": (t) => insertAfter(t, /^## Part 2\. /, MARKER),
      "evaluator-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-designer-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-gate-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-rubric.md": (t) => `${t}\n${MARKER}\n`,
      "scenario-grammar.md": (t) => `${t}\n${MARKER}\n`,
      "variation-policy.md": (t) => `${t}\n${MARKER}\n`,
      "practice-selection-strategy.md": (t) => `${t}\n${MARKER}\n`,
      "constitution-texts.md": (t) =>
        [/^## 11\.2 /, /^## 12\.8 /, /^## 13\.1 /, /^## 15\.1 /].reduce(
          (text, heading) => insertAfter(text, heading, MARKER),
          markOtherAims(t, MARKER),
        ),
    });

  const refusedOnItsMove = {
    move: {
      ...turn(2).move,
      voice: "simulator",
      revealedFactIds: ["no-such-fact"],
      scaffold: { rung: "3 narrow the field", gap: REFUSED_GAP, reason: REFUSED_REASON },
    },
    message: REFUSED,
  };
  const runtime: ScriptedReply[] = [
    { text: JSON.stringify(turn(1)) },
    { text: JSON.stringify(refusedOnItsMove) },
    { text: JSON.stringify(scaffolded(REASON, STATEMENT)) },
    { text: JSON.stringify(turn(3)) },
  ];

  const designer: ScriptedReply[] = [
    { text: designerTurnTexts((p) => ({ ...p, initialScene: `${String(p.initialScene)} ${MARKER}` })).first },
    {
      text: JSON.stringify({
        ...JSON.parse(designerTurnTexts().first),
        collinsResponses: [{ conceptNamed: MARKER, response: "withhold", where: MARKER }],
      }),
    },
  ];
  const gate: ScriptedReply[] = [{ findings: { "SG-01": { result: "fail", change: MARKER } } }];

  const feedbackOf = (pilotId: string, flightId: string): FlightEvent[] =>
    flownBy(pilotId, flightId, now, MARKER, true).filter((e) =>
      ["feedback opened", "pilot dispute turn", "talk ended", "acknowledgment"].includes(e.step),
    );

  const lastFlownMarked = (events: FlightEvent[]): FlightEvent[] =>
    events.map((e) => {
      if (e.step !== "package designer" || e.turnIndex !== 1) return e;
      const turn = DesignerTurn1Output.parse(e.data.output);
      return FlightEvent.parse({
        ...e,
        data: { ...e.data, output: { ...turn, initialScene: `${turn.initialScene} ${MARKER}` } },
      });
    });

  const run = async (analyzer: ScriptedReply[] = [{ status: 500 }]) => {
    const pilotId = newPilot();
    const other = newPilot();
    const texts = markedTexts();
    await write([
      ...lastFlownMarked(flownBy(pilotId, clockAndIds.newId(), now, MARKER, false)),
      ...flownBy(other, clockAndIds.newId(), now, MARKER, true),
    ]);
    const flight = await flownAndEnded(pilotId, {
      runtime,
      messages: ["First reply.", "Second reply."],
      marker: MARKER,
      texts,
      designer,
      gate,
    });
    const reported: ScriptedReply = {
      report: (o) => ({
        ...o,
        debrief: { firstLayer: REPORT, detail: REPORT },
        undeclaredHelp: [{ turnIndex: 1, quote: turn(1).message.slice(0, 30), what: REPORT }],
      }),
    };
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [reported] }), texts), flight.debrief);
    const feedback = feedbackOf(pilotId, flight.flightId);
    expect(feedback.map((e) => e.step)).toContain("feedback opened");
    await write(feedback);
    await write(flownBy(other, clockAndIds.newId(), now, MARKER, true));
    const record = await store().flight(pilotId, flight.flightId);
    expect(record.some((e) => e.step === "package flown" && e.data.packageAttempt === "2")).toBe(true);
    expect(record.some((e) => e.step === "runtime" && e.data.outcome === "refused")).toBe(true);
    expect(JSON.stringify(feedback)).toContain(MARKER);
    expect(JSON.stringify(evaluationReports(record))).toContain(REPORT);
    const fake = fakeAnthropic({ "session analyzer": analyzer });
    await analyzeSession(servicesWith(fake, texts), flight.analysis);
    const after = await store().flight(pilotId, flight.flightId);
    return { ...flight, fake, calls: analyzerCalls(after), record: after };
  };

  const call = (calls: AnalyzerEvent[], retry: number) => {
    const found = calls.find((c) => c.retry === retry);
    if (found === undefined) throw new Error(`no Session Analyzer call at retry ${String(retry)}`);
    return found;
  };
  const part = (e: AnalyzerEvent, artifact: string) => contextPartsOf(e).find((p) => p.artifact === artifact)?.content;

  test("exactly the required parts are present, in the contract's order, each its permitted fields only", async () => {
    const { calls } = await run();
    const first = call(calls, 1);
    expect(contextPartsOf(first).map((p) => p.artifact)).toEqual(
      SESSION_ANALYZER_INPUT_CONTRACT.required.map((r) => r.artifact).filter((a) => a !== REFUSED_OUTPUT),
    );
    const prompt = String(part(first, "role-contract"));
    expect(prompt).toMatch(/^## Part 2\. /);
    expect(prompt).not.toMatch(/^## Part [13]\. /m);
    expect(String(part(first, "capability-text"))).toMatch(/^## 9\.4 Investigation/);
    expect(String(part(first, "scaffold-ladder-text"))).toMatch(
      /^## 14\.2 Scaffold ladder[\s\S]*\n## 14\.3 Scaffolding rules/,
    );
    const policy = String(part(first, "collins-grounding-policy"));
    expect(policy).toMatch(/^## Part 1\. [\s\S]*\n## Part 3\. [\s\S]*\n## Part 4\. /);
    expect(policy).not.toMatch(/^## Part [25]\. /m);
    expect(part(first, "session-analyzer-output-schema")).toEqual(z.toJSONSchema(SessionAnalyzerOutput));
  });

  test("a marker planted in every input the contract forbids — the scaffold's reason and the end proposal's ground, a turn refused on its Move, the Evaluation Report, the Feedback Record, the Brief, a rejected package, the Quality Gate Report, the Designer Output, the Runtime's and other roles' texts, and another flight's and another pilot's records — appears nowhere in any request", async () => {
    const { fake, calls } = await run([{ status: 500 }, misquoting("PLANTED-OWN-OUTPUT")]);
    expect(analyzerRequests(fake)).toHaveLength(3);
    expect(JSON.stringify(refusedOutputIn(call(calls, 2)))).toContain("PLANTED-OWN-OUTPUT");
    const sent = JSON.stringify([...analyzerRequests(fake).map((r) => r.body), ...calls.map((c) => c.data.context)]);
    for (const planted of [MARKER, REASON, STATEMENT, REFUSED, REFUSED_GAP, REFUSED_REASON, REPORT])
      expect(sent).not.toContain(planted);
  });

  test("the transcript attaches the delivered turns and the pilot's replies in order, up to end flight; the Moves view and the declared route are the flight's", async () => {
    const { calls, record } = await run();
    const first = call(calls, 0);
    const transcript = JSON.stringify(part(first, "flight-transcript"));
    const order = [turn(1).message, "First reply.", turn(2).message, "Second reply.", turn(3).message].map((t) =>
      transcript.indexOf(JSON.stringify(t).slice(1, -1)),
    );
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(transcript).toContain('"event":"end flight"');
    expect(part(first, "runtime-moves-view")).toEqual(
      movesView([turn(1).move, RuntimeMove.parse(scaffolded(REASON, STATEMENT).move), turn(3).move]),
    );
    expect(part(first, "declared-route")).toMatchObject({ pilotReplies: ["independent", "scaffolded"] });
    const end = record.find((e) => e.step === "end flight");
    const asRecorded = end === undefined ? null : keyOf(end);
    for (const artifact of ["flight-transcript", "runtime-moves-view", "declared-route"])
      expect(contextPartsOf(first).find((p) => p.artifact === artifact)?.version).toBe(asRecorded);
  });

  test("the flown package and the bundle are the ones the record holds, at the versions it names, and the stamp names every part's version", async () => {
    const { calls, record } = await run();
    const first = call(calls, 0);
    const parts = contextPartsOf(first);
    const bundle = record.find((e) => e.step === "bundle");
    expect(parts.find((p) => p.artifact === "collins-evidence-bundle")).toMatchObject({
      version: bundle === undefined ? null : keyOf(bundle),
      content: bundle?.data,
    });
    const designerTwo = record.find((e) => e.step === "package designer" && e.attempt === "2" && e.turnIndex === 2);
    expect(parts.find((p) => p.artifact === "flight-package")?.version).toBe(
      designerTwo === undefined ? null : keyOf(designerTwo),
    );
    expect(first.data.stamp.producedWith).toMatchObject(Object.fromEntries(parts.map((p) => [p.artifact, p.version])));
  });

  test("a retry after a failed call is sent the same context, and assembling twice from the same inputs gives the same context", async () => {
    const { calls } = await run();
    expect(call(calls, 1).data.context).toEqual(call(calls, 0).data.context);
    const sources = Object.fromEntries(
      contextPartsOf(call(calls, 0)).map((p) => [p.artifact, { version: p.version, content: p.content }]),
    );
    const once = assembleContext(SESSION_ANALYZER_INPUT_CONTRACT, sources);
    expect(once.ok).toBe(true);
    expect(assembleContext(SESSION_ANALYZER_INPUT_CONTRACT, sources)).toStrictEqual(once);
  });

  test("the Evaluation Report the comparison reads is the one the Session Analyzer never saw", async () => {
    const { record } = await run([]);
    expect(EvaluationReport.parse(evaluationReports(record)[0]).undeclaredHelp).toHaveLength(1);
    expect(undeclaredHelpComparison(record)).toMatchObject({ evaluatorOnly: [1], callsForDesignTeamRead: true });
  });
});

describe("a later run continues the retries and rewrites nothing; a job that fails for good is recorded once through its dead letter (MVP §9; MVP §11, *The Run Harness*)", () => {
  const failing: ScriptedReply = { status: 500 };

  test("after a run of retryable failures, a job at retry 3 calls at 3, 4 and 5, keeps every earlier call as written, and joins the first accepted output", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [failing, failing, failing] })), analysis);
    const before = await store().flight(pilotId, flightId);
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [failing] })), { flightId, retry: 3 });
    const record = await store().flight(pilotId, flightId);
    expect(record.slice(0, before.length)).toEqual(before);
    expect(analyzerCalls(record).map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "failed"],
      [1, "failed"],
      [2, "failed"],
      [3, "failed"],
      [4, "accepted"],
    ]);
    expect(steps(record, "session evidence package")).toHaveLength(1);
  });

  test("a job for a flight whose Session Evidence Package exists calls no model and adds nothing", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic()), analysis);
    const record = await store().flight(pilotId, flightId);
    const fake = fakeAnthropic();
    await analyzeSession(servicesWith(fake), { flightId, retry: 3 });
    expect(analyzerRequests(fake)).toEqual([]);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  async function failedForGood(flightId: string, retry = 0): Promise<unknown> {
    await queue().send("session-analyzer", { flightId, retry }, { retryLimit: 0, singletonKey: flightId });
    const jobs = await queue().fetch<unknown>("session-analyzer", { batchSize: 50 });
    const mine = jobs.find((j) => jobDataOf("session-analyzer", j.data).flightId === flightId);
    if (mine === undefined) throw new Error("no Session Analyzer job was queued");
    await queue().fail("session-analyzer", mine.id);
    const dead = await queue().fetch<unknown>("session-analyzer-failed", { batchSize: 50 });
    const found = dead.find((j) => jobDataOf("session-analyzer-failed", j.data).flightId === flightId);
    if (found === undefined) throw new Error("the failed Session Analyzer job reached no dead-letter queue");
    return found.data;
  }

  test("a job the queue fails for good reaches *session-analyzer-failed*, which writes *session analyzer failed* once, at its job's retry, with why", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    const data = await failedForGood(flightId, 3);
    expect(data).toEqual({ flightId, retry: 3 });
    await sessionAnalyzerFailed(servicesWith(fakeAnthropic()), data);
    await sessionAnalyzerFailed(servicesWith(fakeAnthropic()), data);
    expect(steps(await store().flight(pilotId, flightId), "session analyzer failed")).toEqual([
      expect.objectContaining({ attempt: "", turnIndex: 0, retry: 3 }),
    ]);
    const [failed] = steps(await store().flight(pilotId, flightId), "session analyzer failed");
    expect(failed?.step === "session analyzer failed" ? failed.data.reason : "").toContain("job failed for good");
  });

  test("where the context cannot be assembled, the reason says so", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    const broken = editedTexts(TEXTS, { "collins-grounding-policy.md": () => "" });
    await sessionAnalyzerFailed(servicesWith(fakeAnthropic(), broken), { flightId, retry: 0 });
    const [failed] = steps(await store().flight(pilotId, flightId), "session analyzer failed");
    expect(failed?.step === "session analyzer failed" ? failed.data.reason : "").toContain("cannot be assembled");
  });

  test("nothing is written once a Session Evidence Package exists", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic()), analysis);
    await sessionAnalyzerFailed(servicesWith(fakeAnthropic()), { flightId, retry: 0 });
    expect(steps(await store().flight(pilotId, flightId), "session analyzer failed")).toEqual([]);
  });
});

describe("the sweep reads from the record what each ended flight still owes, and queues or writes it; a failure is owed again when its stamp changes, or by hand (MVP §9; MVP §11, *The Run Harness*)", () => {
  const failing: ScriptedReply = { status: 500 };
  const cutOff: ScriptedReply = { text: '{"declaredScaffolds": [', stopReason: "max_tokens" };
  const minutesFromNow = (minutes: number) => new Date(Date.parse(now()) + minutes * 60_000).toISOString();
  const at = (when: string, fake = fakeAnthropic(), texts: AuthoredTexts = TEXTS) => ({
    ...servicesWith(fake, texts),
    queue: jobQueue(queue()),
    pilots: everyPilot,
    clockAndIds: { now: () => when, newId: () => clockAndIds.newId() },
  });
  const swept = async (when: string, texts: AuthoredTexts = TEXTS) => {
    await sweep(at(when, fakeAnthropic(), texts), () => undefined);
  };
  const bumpedContract = () =>
    editedTexts(TEXTS, {
      "session-analyzer-role-contract.md": (t) => t.replace(/^\*\*Version:\*\* [0-9.]+/m, "**Version:** 9.9"),
    });

  test("a run of retryable failures stays owed: the sweep queues nothing before the wait, then the next run at retry 3, whose output is joined", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [failing, failing, failing] })), analysis);
    await swept(now());
    expect(await queued("session-analyzer", flightId)).toEqual([]);
    await swept(minutesFromNow(SESSION_ANALYZER_LIMITS.firstWaitHours * 60 + 1));
    const [next, ...more] = await queued("session-analyzer", flightId);
    expect(more).toEqual([]);
    expect(next).toEqual({ flightId, retry: 3 });
    await analyzeSession(servicesWith(fakeAnthropic()), next);
    const record = await store().flight(pilotId, flightId);
    expect(analyzerCalls(record).map((c) => c.retry)).toEqual([0, 1, 2, 3]);
    expect(steps(record, "session evidence package")).toHaveLength(1);
  });

  test("a flight whose replies are cut off at their maximum output length fails for good, and the sweep never runs it again while its stamp is unchanged", async () => {
    const { flightId, analysis } = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [cutOff, cutOff, cutOff] })), analysis);
    await swept(minutesFromNow(60 * 24));
    expect(await queued("session-analyzer", flightId)).toEqual([]);
    const [listed] = (await sessionAnalyzerOwing({ ...servicesWith(fakeAnthropic()), pilots: everyPilot })).filter(
      (o) => o.flightId === flightId,
    );
    expect(listed?.stands.stands === "failed for good" ? listed.stands.reason : "").toContain("output limit");
  });

  test("a flight whose three outputs were all refused stays failed for good through repeated sweeps, and is owed again when a version changes (#153)", async () => {
    const { flightId, analysis } = await flownAndEnded();
    const refused = misquoting("PLANTED-MISQUOTE");
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [refused, refused, refused] })), analysis);
    for (const hours of [1, 2, 24 * 30]) {
      await swept(minutesFromNow(60 * hours));
      expect(await queued("session-analyzer", flightId)).toEqual([]);
    }
    await swept(now(), bumpedContract());
    expect(await queued("session-analyzer", flightId)).toEqual([{ flightId, retry: 3 }]);
  });

  test("after a new Role Contract version, the same failed flight is owed again and the sweep runs it with no command", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [cutOff, cutOff, cutOff] })), analysis);
    const texts = bumpedContract();
    await swept(now(), texts);
    const [next] = await queued("session-analyzer", flightId);
    expect(next).toEqual({ flightId, retry: 3 });
    if (next === undefined) throw new Error("the sweep queues the flight");
    await analyzeSession(servicesWith(fakeAnthropic(), texts), next);
    const record = await store().flight(pilotId, flightId);
    expect(analyzerCalls(record).at(-1)?.data.stamp.producedWith).toMatchObject({ "role-contract": "9.9" });
    expect(steps(record, "session evidence package")).toHaveLength(1);
  });

  test("the command lists owed and failed flights with their reasons and changes nothing; reopening a failed flight writes who asked, once, and its run succeeds under new keys", async () => {
    const { pilotId, flightId, analysis } = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [cutOff, cutOff, cutOff] })), analysis);
    const before = await store().flight(pilotId, flightId);
    const listed = await sessionAnalyzerOwing({ ...servicesWith(fakeAnthropic()), pilots: everyPilot });
    expect(listed.find((o) => o.flightId === flightId)?.stands.stands).toBe("failed for good");
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    expect(await reopenSessionAnalyzer(at(now()), flightId, "Roi")).toEqual({
      ok: true,
      value: { flightId, retry: 3 },
    });
    expect((await reopenSessionAnalyzer(at(now()), flightId, "Roi")).ok).toBe(false);
    const record = await store().flight(pilotId, flightId);
    expect(steps(record, "session analyzer reopened")).toEqual([
      expect.objectContaining({ retry: 3, data: { reopenedBy: "Roi" } }),
    ]);
    const [next] = await queued("session-analyzer", flightId);
    expect(next).toEqual({ flightId, retry: 3 });
    if (next === undefined) throw new Error("reopening queues the run");
    await analyzeSession(servicesWith(fakeAnthropic()), next);
    expect(steps(await store().flight(pilotId, flightId), "session evidence package")).toHaveLength(1);
  });

  test("reopening is refused for a flight that is not failed for good", async () => {
    const { flightId } = await flownAndEnded();
    expect(await reopenSessionAnalyzer(at(now()), flightId, "Roi")).toMatchObject({ ok: false });
    expect(await reopenSessionAnalyzer(at(now()), "no-such-flight", "Roi")).toMatchObject({ ok: false });
  });

  test("with every queued job lost, the sweep queues each owed flight, never a done one; two sweeps queue one job for a flight", async () => {
    const owed = await flownAndEnded();
    const finished = await flownAndEnded();
    await analyzeSession(servicesWith(fakeAnthropic()), finished.analysis);
    await swept(now());
    await swept(now());
    expect(await queued("session-analyzer", owed.flightId)).toEqual([{ flightId: owed.flightId, retry: 0 }]);
    expect(await queued("session-analyzer", finished.flightId)).toEqual([]);
  });

  test("End flight and a sweep at the same moment queue one Session Analyzer job, and running it twice leaves no duplicate event", async () => {
    const { pilotId, flightId } = await flownAndEnded(newPilot(), { leaveJobsQueued: true });
    await swept(now());
    const [job, ...more] = await queued("session-analyzer", flightId);
    expect(more).toEqual([]);
    expect(job).toEqual({ flightId, retry: 0 });
    if (job === undefined) throw new Error("one job is queued");
    await analyzeSession(servicesWith(fakeAnthropic()), job);
    await analyzeSession(servicesWith(fakeAnthropic()), job);
    const keys = (await store().flight(pilotId, flightId)).map((e) => keyOf(e));
    expect(new Set(keys).size).toBe(keys.length);
    expect(steps(await store().flight(pilotId, flightId), "session evidence package")).toHaveLength(1);
  });

  test("for a flight whose Session Evidence Package exists but whose comparison was lost in a crash, the sweep queues the job that writes it, once, with no model call", async () => {
    const { pilotId, flightId, analysis, debrief } = await flownAndEnded();
    const crashesBeforeTheComparison = {
      ...store(),
      append: async (event: FlightEvent) => {
        if (event.step === "undeclared-help comparison") throw new Error("planted crash");
        return store().append(event);
      },
    };
    await analyzeSession(servicesWith(fakeAnthropic()), analysis);
    await expect(
      writeDebrief({ ...servicesWith(fakeAnthropic()), store: crashesBeforeTheComparison }, debrief),
    ).rejects.toThrow("planted crash");
    expect(steps(await store().flight(pilotId, flightId), "undeclared-help comparison")).toEqual([]);
    await swept(now());
    const [job] = await queued("session-analyzer", flightId);
    if (job === undefined) throw new Error("the sweep queues the job");
    const fake = fakeAnthropic();
    await analyzeSession(servicesWith(fake), job);
    expect(analyzerRequests(fake)).toEqual([]);
    expect(steps(await store().flight(pilotId, flightId), "undeclared-help comparison")).toHaveLength(1);
    await swept(now());
    expect(await queued("session-analyzer", flightId)).toEqual([]);
  });

  test("an ended flight whose job was lost gets its dropped declarations from the job the sweep queues", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    await swept(now());
    const [job] = await queued("session-analyzer", flightId);
    if (job === undefined) throw new Error("the sweep queues the job");
    await analyzeSession(servicesWith(fakeAnthropic()), job);
    expect(steps(await store().flight(pilotId, flightId), "dropped declarations")).toHaveLength(1);
  });
});
