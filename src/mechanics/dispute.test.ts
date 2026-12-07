import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { EvaluationReport } from "@/authored/evaluation-report.schema";
import { FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { beginConversation, sendPilotMessage } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import { debriefOf, recordDebriefShown, writeDebrief } from "./debrief";
import {
  decideDispute,
  DisputeOpening,
  disputesOf,
  doneAtTheDebrief,
  endTalk,
  openDispute,
  recordCorrectedDebriefShown,
  sendDisputeTurn,
  talkTurn,
  tryAgainDecision,
  type DisputeTarget,
  type TalkSink,
} from "./dispute";
import { endFlight } from "./end-flight";
import { fakeAnthropic, partsOf, TALK_TEXT, type FakeAnthropic, type ScriptedReply } from "./fake-anthropic";
import { flightRecordStore } from "./flight-record-store";
import { evaluationReports } from "./flight-record-views";
import { jobDataOf, jobQueue, queueSettings, type JobData } from "./jobs";
import { modelsOf, type Models } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { briefFor, runPreparation } from "./preparation-test-kit";
import { runtimeTurn, type TurnSink } from "./runtime-turn";

const database = migratedTestDatabase();
const collins = loadCollins();
const TEXTS = loadAuthoredTexts();
const MODELS = modelsOf(TEXTS);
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
const newPilot = () => `f0000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;
const store = () => flightRecordStore(database().application);
const now = () => clockAndIds.now();

const silent: TurnSink = { voice: () => undefined, words: () => undefined, restart: () => undefined };

const pilotActs = () => ({
  store: store(),
  clockAndIds,
  pool: database().applicationPool,
  queue: jobQueue(queue()),
});

const servicesWith = (fake: FakeAnthropic, texts: AuthoredTexts = TEXTS, models: Models = MODELS) => ({
  store: store(),
  clockAndIds,
  client: fake.client,
  texts,
  models,
  queue: jobQueue(queue()),
});

interface Heard extends TalkSink {
  said: string[];
  restarts: number;
}
const heard = (): Heard => {
  const sink: Heard = {
    said: [],
    restarts: 0,
    words: (words) => {
      sink.said.push(words);
    },
    restart: () => {
      sink.restarts++;
    },
  };
  return sink;
};

// MVP §11, *The Run Harness*: the jobs queued, fetched as the worker fetches them
async function queuedDecisions(flightId: string): Promise<JobData<"dispute-decision">[]> {
  const jobs = await queue().fetch<unknown>("dispute-decision", { batchSize: 50 });
  return jobs.map((j) => jobDataOf("dispute-decision", j.data)).filter((d) => d.flightId === flightId);
}

interface Debriefed {
  pilotId: string;
  flightId: string;
}

// IF-01 to IF-18: a pilot flies a flight, ends it, and is shown the debrief
async function debriefed(
  pilotId = newPilot(),
  { texts = TEXTS, evaluator = [] }: { texts?: AuthoredTexts; evaluator?: ScriptedReply[] } = {},
): Promise<Debriefed> {
  const asked = await askForFlight(
    { pool: database().applicationPool, queue: jobQueue(queue()), clockAndIds },
    pilotId,
  );
  const [prepare] = await queue().fetch<unknown>("prepare-flight");
  if (prepare === undefined) throw new Error("no prepare-flight job was queued");
  await store().append(briefFor(collins, pilotId, asked.flightId, now(), "BRIEF"));
  const fake = fakeAnthropic({ evaluator });
  const services = servicesWith(fake, texts);
  await runPreparation(
    { ...services, policy: practiceSelectionPolicy(store(), collins), collins, models: modelsOf(texts) },
    prepare.data,
  );
  const begun = await beginConversation(pilotActs(), pilotId);
  if (!begun.ok) throw new Error(begun.reasons.join("; "));
  await runtimeTurn(services, pilotId, asked.flightId, 1, silent);
  for (const [i, message] of ["First reply.", "Second reply."].entries()) {
    const sent = await sendPilotMessage(pilotActs(), pilotId, message);
    if (!sent.ok) throw new Error(sent.reasons.join("; "));
    await runtimeTurn(services, pilotId, asked.flightId, i + 2, silent);
  }
  const ended = await endFlight(pilotActs(), pilotId);
  if (!ended.ok) throw new Error(ended.reasons.join("; "));
  const jobs = await queue().fetch<unknown>("debrief", { batchSize: 50 });
  const job = jobs.map((j) => jobDataOf("debrief", j.data)).find((d) => d.flightId === asked.flightId);
  if (job === undefined) throw new Error("End flight queues the debrief");
  await writeDebrief(services, job);
  const shown = await recordDebriefShown(pilotActs(), pilotId);
  if (!shown.ok) throw new Error(shown.reasons.join("; "));
  return { pilotId, flightId: asked.flightId };
}

const J1: DisputeTarget = { kind: "judgment", judgmentId: "j1" };

// IF-21, IF-24: `dispute.start`, then the Evaluator's first turn streams in the same request
async function opened(
  { pilotId }: Debriefed,
  fake: FakeAnthropic = fakeAnthropic(),
  opening: Parameters<typeof openDispute>[2] = { target: J1, option: "judgment", pilotText: "I read it otherwise." },
  sink: TalkSink = heard(),
  texts: AuthoredTexts = TEXTS,
  models: Models = MODELS,
) {
  const open = await openDispute(pilotActs(), pilotId, opening);
  if (!open.ok) throw new Error(open.reasons.join("; "));
  const { flightId, feedbackId } = open.value;
  const generation = await talkTurn(servicesWith(fake, texts, models), pilotId, flightId, feedbackId, 1, sink);
  return { flightId, feedbackId, generation };
}

const disputeEvents = (record: FlightRecord, feedbackId: string) => record.filter((e) => e.attempt === feedbackId);
const threadOf = async (pilotId: string) => {
  const [thread, ...more] = (await disputesOf(store(), pilotId))?.threads ?? [];
  if (thread === undefined || more.length > 0) throw new Error("one thread was expected");
  return thread;
};
const talkRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "talk");
const decisionRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "decision");

describe("the pilot opens a conversation about a judgment, and the Evaluator's first turn streams (IF-20, IF-21, IF-24; EV-15; MVP §5)", () => {
  test("dispute.start records feedback opened about the judgment in the shown report, then the Evaluator's turn 1 streams and is accepted under the Evaluator's model and effort, its first word recorded", async () => {
    const flight = await debriefed();
    const sink = heard();
    const fake = fakeAnthropic();
    const { feedbackId, generation } = await opened(flight, fake, undefined, sink);
    expect(generation.outcome).toBe("accepted");
    expect(sink.said.join("")).toBe(TALK_TEXT);
    const record = await store().flight(flight.pilotId, flight.flightId);
    const [report] = evaluationReports(record);
    const events = disputeEvents(record, feedbackId);
    expect(events.map((e) => [e.step, e.turnIndex, e.retry])).toEqual([
      ["feedback opened", 0, 0],
      ["dispute talk", 1, 0],
    ]);
    expect(events[0]?.data).toEqual({
      option: "judgment",
      category: null,
      disputeType: "professional-judgment dispute",
      target: { kind: "judgment", evaluationReportId: report?.id, judgmentId: "j1" },
      pilotText: "I read it otherwise.",
    });
    expect(events[1]).toMatchObject({
      data: { outcome: "accepted", stamp: { component: "Evaluator", ...MODELS.Evaluator } },
    });
    expect(events[1]?.data).toHaveProperty("firstWordAt");
    expect(talkRequests(fake)[0]?.body).toMatchObject({
      model: MODELS.Evaluator.model,
      output_config: { effort: MODELS.Evaluator.effort },
      stream: true,
    });
    expect(await threadOf(flight.pilotId)).toEqual({
      feedbackId,
      target: J1,
      option: "judgment",
      pilotText: "I read it otherwise.",
      turns: [{ speaker: "evaluator", turnIndex: 1, text: TALK_TEXT }],
      stands: "pilot",
    });
  });

  test("a second dispute.start of the same option about the same judgment — a double click — opens nothing more; while one conversation is open, no other opens (IF-23, IF-24)", async () => {
    const flight = await debriefed();
    const opening = { target: J1, option: "judgment" as const };
    const first = await openDispute(pilotActs(), flight.pilotId, opening);
    const second = await openDispute(pilotActs(), flight.pilotId, opening);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(
      (await openDispute(pilotActs(), flight.pilotId, { target: { kind: "debrief" }, option: "criterion" })).ok,
    ).toBe(false);
    const record = await store().flight(flight.pilotId, flight.flightId);
    expect(record.filter((e) => e.step === "feedback opened")).toHaveLength(1);
  });

  test("an opening about a judgment the debrief does not hold, or with an experience option, is refused", async () => {
    const flight = await debriefed();
    expect(
      (
        await openDispute(pilotActs(), flight.pilotId, {
          target: { kind: "judgment", judgmentId: "j9" },
          option: "factual",
        })
      ).ok,
    ).toBe(false);
    expect(DisputeOpening.safeParse({ target: J1, option: "useful" }).success).toBe(false);
    expect(DisputeOpening.safeParse({ target: J1, option: "collins" }).success).toBe(true);
  });

  test("no conversation opens before the debrief is shown", async () => {
    const pilotId = newPilot();
    expect((await openDispute(pilotActs(), pilotId, { target: J1, option: "factual" })).ok).toBe(false);
  });
});

const correctedOf =
  (firstLayer: string) =>
  (body: unknown): object => {
    const report = EvaluationReport.parse(partsOf(body).find((p) => p.artifact === "evaluation-report")?.content);
    const { id: _id, flightId: _flightId, corrects: _corrects, ...content } = report;
    return {
      outcome: "corrected report",
      reason: "The record bears out your correction.",
      correctedReport: { ...content, debrief: { ...content.debrief, firstLayer } },
    };
  };

describe("the talk goes on until the pilot or the Evaluator ends it, and then a decision is queued (EV-15; IF-24, IF-25; MVP §11)", () => {
  test("the pilot's turn takes the next index, the Evaluator answers at the one after; I'm done records talk ended and queues the decision's job at retry 0; the thread then stands deciding", async () => {
    const flight = await debriefed();
    const fake = fakeAnthropic();
    const { flightId, feedbackId } = await opened(flight, fake);
    const sent = await sendDisputeTurn(pilotActs(), flight.pilotId, "It went to the mechanism.");
    expect(sent).toEqual({ ok: true, value: { flightId, feedbackId, turnIndex: 3 } });
    expect((await sendDisputeTurn(pilotActs(), flight.pilotId, "And again.")).ok).toBe(false);
    await talkTurn(servicesWith(fake), flight.pilotId, flightId, feedbackId, 3, heard());
    expect((await threadOf(flight.pilotId)).turns.map((t) => [t.speaker, t.turnIndex])).toEqual([
      ["evaluator", 1],
      ["pilot", 2],
      ["evaluator", 3],
    ]);
    expect(await endTalk(pilotActs(), flight.pilotId)).toEqual({ ok: true, value: { flightId, feedbackId } });
    const record = await store().flight(flight.pilotId, flightId);
    expect(disputeEvents(record, feedbackId).map((e) => e.step)).toEqual([
      "feedback opened",
      "dispute talk",
      "pilot dispute turn",
      "dispute talk",
      "talk ended",
    ]);
    expect(await queuedDecisions(flightId)).toEqual([{ flightId, feedbackId, retry: 0 }]);
    expect((await threadOf(flight.pilotId)).stands).toBe("deciding");
    expect((await sendDisputeTurn(pilotActs(), flight.pilotId, "One more.")).ok).toBe(false);
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(false);
  });

  test("the Evaluator ending the talk in its turn queues the decision, and writes no talk ended of the pilot's", async () => {
    const flight = await debriefed();
    const ends = { text: JSON.stringify({ text: "A decision follows.", endsTalk: true }) };
    const { flightId, feedbackId } = await opened(flight, fakeAnthropic({ talk: [ends] }));
    const record = await store().flight(flight.pilotId, flightId);
    expect(record.some((e) => e.step === "talk ended")).toBe(false);
    expect(await queuedDecisions(flightId)).toEqual([{ flightId, feedbackId, retry: 0 }]);
    expect((await threadOf(flight.pilotId)).stands).toBe("deciding");
  });

  test("a talk turn that fails its schema after its words streamed restarts on screen, is kept as refused, and the next attempt is the turn the pilot sees (IF-11, IF-24; MVP §11)", async () => {
    const flight = await debriefed();
    const sink = heard();
    const broken = { text: JSON.stringify({ text: "Words that streamed.", verdict: "not in the schema" }) };
    const { flightId, feedbackId } = await opened(flight, fakeAnthropic({ talk: [broken] }), undefined, sink);
    expect(sink.restarts).toBe(1);
    const calls = disputeEvents(await store().flight(flight.pilotId, flightId), feedbackId).filter(
      (e) => e.step === "dispute talk",
    );
    expect(calls.map((c) => [c.retry, "outcome" in c.data ? c.data.outcome : null])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    expect((await threadOf(flight.pilotId)).turns).toEqual([{ speaker: "evaluator", turnIndex: 1, text: TALK_TEXT }]);
  });

  test("a talk turn whose call and two retries fail stands failed; I'm done still ends the talk (IF-31; IF-25)", async () => {
    const flight = await debriefed();
    const failing = { status: 500 };
    const { flightId } = await opened(flight, fakeAnthropic({ talk: [failing, failing, failing] }));
    expect((await threadOf(flight.pilotId)).stands).toBe("talk failed");
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(true);
    expect(await queuedDecisions(flightId)).toHaveLength(1);
  });

  test("a talk reply with nothing written for longer than the model call's timeout stands failed", async () => {
    const flight = await debriefed();
    const open = await openDispute(pilotActs(), flight.pilotId, { target: J1, option: "factual" });
    expect(open.ok).toBe(true);
    const later = { now: new Date(Date.UTC(2026, 11, 8)).toISOString(), replyTimeoutMilliseconds: 1000 };
    expect((await disputesOf(store(), flight.pilotId, later))?.threads[0]?.stands).toBe("talk failed");
    expect((await disputesOf(store(), flight.pilotId))?.threads[0]?.stands).toBe("evaluator");
  });
});

describe("a second Evaluator context decides the dispute once, as a job, and the pilot sees its explanation and never its outcome (EV-17; IF-25; MVP §5, §11)", () => {
  const talkedAndEnded = async (
    option: "factual" | "collins" | "judgment" | "criterion" = "judgment",
    target: DisputeTarget = J1,
  ) => {
    const flight = await debriefed();
    const { feedbackId } = await opened(flight, fakeAnthropic(), { target, option });
    const ended = await endTalk(pilotActs(), flight.pilotId);
    if (!ended.ok) throw new Error(ended.reasons.join("; "));
    const [job, ...more] = await queuedDecisions(flight.flightId);
    if (job === undefined || more.length > 0) throw new Error("one decision job was expected");
    return { ...flight, feedbackId, job };
  };

  test("the job's decision is accepted under the Evaluator's model and effort; the thread stands decided with the reason only; the job run again adds nothing", async () => {
    const { pilotId, flightId, feedbackId, job } = await talkedAndEnded();
    const fake = fakeAnthropic();
    await decideDispute(servicesWith(fake), job);
    const record = await store().flight(pilotId, flightId);
    const calls = disputeEvents(record, feedbackId).filter((e) => e.step === "dispute decision");
    expect(calls).toEqual([
      expect.objectContaining({
        retry: 0,
        data: expect.objectContaining({ outcome: "accepted", stamp: expect.objectContaining(MODELS.Evaluator) }),
      }),
    ]);
    const thread = await threadOf(pilotId);
    expect(thread).toMatchObject({ stands: "decided", decision: "The record bears out the judgment as written." });
    expect(JSON.stringify(await disputesOf(store(), pilotId))).not.toMatch(/contested|retest|rationales|As judged/);
    await decideDispute(servicesWith(fake), job);
    expect(decisionRequests(fake)).toHaveLength(1);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  test("an outcome the dispute's type does not allow is refused, kept with its reason, and retried (EV-17; feedback-record-checks.ts)", async () => {
    const { pilotId, flightId, feedbackId, job } = await talkedAndEnded("judgment");
    const notAllowed = { decision: () => ({ outcome: "not upheld", reason: "Not upheld." }) };
    await decideDispute(servicesWith(fakeAnthropic({ decision: [notAllowed] })), job);
    const calls = disputeEvents(await store().flight(pilotId, flightId), feedbackId).filter(
      (e) => e.step === "dispute decision",
    );
    expect(calls.map((c) => [c.retry, "outcome" in c.data ? c.data.outcome : null])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    const [refused] = calls;
    expect(refused !== undefined && "reasons" in refused.data ? refused.data.reasons?.join(" ") : "").toContain(
      "is not an outcome a professional-judgment dispute may have",
    );
  });

  test("an upheld factual correction adds a corrected Evaluation Report beside the original, which stays; the corrected one stands in its place, and its showing is recorded with the dispute as its attempt (EV-17; IF-18; MVP §5)", async () => {
    const { pilotId, flightId, feedbackId, job } = await talkedAndEnded("factual");
    const before = evaluationReports(await store().flight(pilotId, flightId));
    await decideDispute(
      servicesWith(fakeAnthropic({ decision: [{ decision: correctedOf("Corrected first layer.") }] })),
      job,
    );
    const record = await store().flight(pilotId, flightId);
    const [original, corrected, ...more] = evaluationReports(record);
    expect(more).toEqual([]);
    expect(original).toEqual(before[0]);
    expect(corrected).toMatchObject({
      corrects: { evaluationReportId: original?.id, feedbackId },
      debrief: { firstLayer: "Corrected first layer." },
    });
    const view = await disputesOf(store(), pilotId);
    expect(view?.corrected).toMatchObject({ feedbackId, view: { debrief: { firstLayer: "Corrected first layer." } } });
    expect(await debriefOf(store(), pilotId)).toMatchObject({
      view: { debrief: { firstLayer: original?.debrief.firstLayer } },
    });
    expect(await recordCorrectedDebriefShown(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await recordCorrectedDebriefShown(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(
      (await store().flight(pilotId, flightId)).filter((e) => e.step === "debrief shown").map((e) => e.attempt),
    ).toEqual(["", feedbackId]);
  });

  test("a corrected report whose quotation is not in the transcript is refused and retried; nothing is added (EV-03, EV-17)", async () => {
    const { pilotId, flightId, job } = await talkedAndEnded("factual");
    const misquoted = {
      decision: (body: unknown) => ({
        ...correctedOf("Corrected.")(body),
        correctedReport: {
          ...EvaluationReport.parse(partsOf(body).find((p) => p.artifact === "evaluation-report")?.content),
          id: undefined,
          flightId: undefined,
          judgments: [
            { id: "j1", kind: "direct", claim: "A claim.", evidence: [{ from: "pilot", quote: "never written" }] },
            { id: "j2", kind: "direct", claim: "B claim.", evidence: [{ from: "pilot", quote: "nor this" }] },
          ],
        },
      }),
    };
    const notUpheld = { decision: () => ({ outcome: "not upheld", reason: "As written." }) };
    await decideDispute(servicesWith(fakeAnthropic({ decision: [misquoted, notUpheld] })), job);
    expect(evaluationReports(await store().flight(pilotId, flightId))).toHaveLength(1);
    expect((await threadOf(pilotId)).decision).toBe("As written.");
  });

  test("after a call and its two retries fail, the decision stands failed; try again writes no event and queues the job at retry 3; done still leaves (IF-25, IF-19)", async () => {
    const { pilotId, flightId, job } = await talkedAndEnded();
    const failing = { status: 500 };
    await decideDispute(servicesWith(fakeAnthropic({ decision: [failing, failing, failing] })), job);
    expect((await threadOf(pilotId)).stands).toBe("decision failed");
    const before = await store().flight(pilotId, flightId);
    expect((await tryAgainDecision(pilotActs(), pilotId)).ok).toBe(true);
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    const [next] = await queuedDecisions(flightId);
    expect(next).toMatchObject({ retry: 3 });
    expect(await doneAtTheDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId, left: true } });
  });

  test("a decision the API refuses outright is not retried, and stands failed", async () => {
    const { pilotId, job } = await talkedAndEnded();
    const fake = fakeAnthropic({ decision: [{ status: 400 }] });
    await decideDispute(servicesWith(fake), job);
    expect(decisionRequests(fake)).toHaveLength(1);
    expect((await threadOf(pilotId)).stands).toBe("decision failed");
  });
});

describe("at most one conversation of each type about one target, one at a time, until done (IF-19, IF-24, IF-26)", () => {
  test("once decided, another option about the same judgment opens, and so does one about the debrief as a whole; the same option about the same target does not", async () => {
    const flight = await debriefed();
    const decide = async () => {
      const ended = await endTalk(pilotActs(), flight.pilotId);
      if (!ended.ok) throw new Error(ended.reasons.join("; "));
      const [job] = await queuedDecisions(flight.flightId);
      if (job === undefined) throw new Error("a decision job was expected");
      await decideDispute(servicesWith(fakeAnthropic()), job);
    };
    await opened(flight, fakeAnthropic(), { target: J1, option: "judgment" });
    await decide();
    expect((await openDispute(pilotActs(), flight.pilotId, { target: J1, option: "judgment" })).ok).toBe(false);
    await opened(flight, fakeAnthropic(), { target: J1, option: "criterion" });
    await decide();
    await opened(flight, fakeAnthropic(), { target: { kind: "debrief" }, option: "criterion" });
    await decide();
    expect(
      (await openDispute(pilotActs(), flight.pilotId, { target: { kind: "debrief" }, option: "criterion" })).ok,
    ).toBe(false);
    expect((await disputesOf(store(), flight.pilotId))?.threads.map((t) => t.stands)).toEqual([
      "decided",
      "decided",
      "decided",
    ]);
  });

  test("done with a talk open first ends it, queuing its decision; a second done leaves, and nothing opens after it (IF-19)", async () => {
    const flight = await debriefed();
    await opened(flight);
    expect(await doneAtTheDebrief(pilotActs(), flight.pilotId)).toEqual({
      ok: true,
      value: { flightId: flight.flightId, left: false },
    });
    expect((await threadOf(flight.pilotId)).stands).toBe("deciding");
    expect(await doneAtTheDebrief(pilotActs(), flight.pilotId)).toEqual({
      ok: true,
      value: { flightId: flight.flightId, left: true },
    });
    expect((await store().flight(flight.pilotId, flight.flightId)).at(-1)).toMatchObject({ step: "debrief closed" });
    expect((await openDispute(pilotActs(), flight.pilotId, { target: J1, option: "factual" })).ok).toBe(false);
    const [job] = await queuedDecisions(flight.flightId);
    if (job === undefined) throw new Error("a decision job was expected");
    await decideDispute(servicesWith(fakeAnthropic()), job);
    const record = await store().flight(flight.pilotId, flight.flightId);
    expect(record.at(-1)).toMatchObject({ step: "dispute decision", data: { outcome: "accepted" } });
  });
});
