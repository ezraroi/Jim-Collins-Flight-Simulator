import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { CollinsNode } from "@/authored/collins.schema";
import { DesignerTurn1Output } from "@/authored/designer-output.schema";
import { EvaluationReport, EvaluatorOutput } from "@/authored/evaluation-report.schema";
import {
  EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT,
  EVALUATOR_DISPUTE_TALK_INPUT_CONTRACT,
} from "@/authored/evaluator-input-contract";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { DisputeTalkOutput } from "@/authored/feedback-record.schema";
import { FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins, type Collins } from "./collins";
import { collinsNames, namesMatching } from "./collins-names";
import { beginConversation, sendPilotMessage } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import { debriefOf, recordDebriefShown, writeDebrief } from "./debrief";
import {
  decideDispute,
  decisionFailed,
  DisputeOpening,
  disputesOf,
  doneAtTheDebrief,
  endTalk,
  openDispute,
  recordCorrectedDebriefShown,
  sendDisputeTurn,
  talkTurn,
  tryAgainDecision,
  tryAgainTalk,
  type DisputeTarget,
  type TalkSink,
} from "./dispute";
import { endFlight } from "./end-flight";
import { giveExperienceFeedback } from "./experience-feedback";
import { assembleContext } from "./context-assembler";
import {
  designerTurnTexts,
  fakeAnthropic,
  FLIGHT_01_TURNS,
  partsOf,
  TALK_TEXT,
  type FakeAnthropic,
  type Script,
} from "./fake-anthropic";
import { flightRecordStore } from "./flight-record-store";
import { evaluationReports } from "./flight-record-views";
import { jobDataOf, jobQueue, queueSettings, type JobData, type JobQueue } from "./jobs";
import { modelsOf, type Models } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import {
  briefFor,
  contextPartsOf,
  contextRequestOf,
  editedTexts,
  flownBy,
  insertAfter,
  markOtherAims,
  runPreparation,
  turnsIn,
} from "./preparation-test-kit";
import { reasonsOf } from "./result";
import { runtimeTurn, type TurnSink } from "./runtime-turn";
import { analyzeSession } from "./session-analyzer";
import { undecided } from "./thread-stands";

const database = migratedTestDatabase();

const openingOf = (parts: unknown) =>
  z
    .array(z.object({ kind: z.string() }).loose())
    .parse(parts)
    .find((p) => p.kind === "opened");

const openingInTalk = (talk: FlightEvent) => {
  const [first] = turnsIn(contextRequestOf(talk));
  return openingOf((first?.[1] ?? []).map((t): unknown => JSON.parse(t)));
};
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

const write = async (events: FlightEvent[]) => {
  for (const event of events) expect(await store().append(event)).toMatchObject({ ok: true });
};

const silent: TurnSink = { voice: () => undefined, words: () => undefined, restart: () => undefined };

const pilotActs = (copy: Collins = collins) => ({
  store: store(),
  clockAndIds,
  collins: copy,
  pool: database().applicationPool,
  queue: jobQueue(queue()),
});

const servicesWith = (
  fake: FakeAnthropic,
  texts: AuthoredTexts = TEXTS,
  models: Models = MODELS,
  copy: Collins = collins,
) => ({
  store: store(),
  clockAndIds,
  client: fake.client,
  texts,
  models,
  collins: copy,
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

async function queuedDecisions(flightId: string): Promise<JobData<"dispute-decision">[]> {
  const jobs = await queue().fetch<unknown>("dispute-decision", { batchSize: 50 });
  return jobs.map((j) => jobDataOf("dispute-decision", j.data)).filter((d) => d.flightId === flightId);
}

interface Debriefed {
  pilotId: string;
  flightId: string;
}

async function debriefed(
  pilotId = newPilot(),
  { texts = TEXTS, marker = "BRIEF", script = {} }: { texts?: AuthoredTexts; marker?: string; script?: Script } = {},
): Promise<Debriefed> {
  const asked = await askForFlight(
    { pool: database().applicationPool, queue: jobQueue(queue()), clockAndIds },
    pilotId,
    "english",
  );
  const [prepare] = await queue().fetch<unknown>("prepare-flight");
  if (prepare === undefined) throw new Error("no prepare-flight job was queued");
  await store().append(briefFor(collins, pilotId, asked.flightId, now(), marker));
  const fake = fakeAnthropic(script);
  const services = servicesWith(fake, texts);
  await runPreparation(
    { ...services, policy: practiceSelectionPolicy(store(), collins, TEXTS), collins, models: modelsOf(texts) },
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
const J2: DisputeTarget = { kind: "judgment", judgmentId: "j2" };
const ROUTE: DisputeTarget = { kind: "debrief", about: "classification" };
const STANDARD: DisputeTarget = { kind: "debrief", about: "standard" };
const MISSED: DisputeTarget = { kind: "debrief", about: "omission" };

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
      data: {
        outcome: "accepted",
        stamp: { component: "Evaluator", model: MODELS.Evaluator.model, effort: MODELS.Evaluator.effort },
      },
    });
    expect(events[1]?.data).toHaveProperty("firstWordAt");
    expect(talkRequests(fake)[0]?.body).toMatchObject({
      model: MODELS.Evaluator.model,
      output_config: { effort: MODELS.Evaluator.effort },
      max_tokens: MODELS.Evaluator.maxOutputTokens,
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
    expect((await openDispute(pilotActs(), flight.pilotId, { target: ROUTE, option: "criterion" })).ok).toBe(false);
    const record = await store().flight(flight.pilotId, flight.flightId);
    expect(record.filter((e) => e.step === "feedback opened")).toHaveLength(1);
  });

  test("two openings of one option about one target racing each other build one key: one is written, the other refused (IF-23, IF-26)", async () => {
    const flight = await debriefed();
    const opening = { target: J1, option: "factual" as const };
    const raced = await Promise.all(Array.from({ length: 6 }, () => openDispute(pilotActs(), flight.pilotId, opening)));
    expect(raced.filter((r) => r.ok)).toHaveLength(1);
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
    expect(DisputeOpening.safeParse({ target: J2, option: "collins" }).success).toBe(true);
  });

  test("the Collins option is taken on a judgment that quotes the Collins material and on what the debrief missed; on any other judgment, the route and the standard it is refused and writes nothing, while every other option is taken there (IF-21)", async () => {
    const openedOn = async (target: DisputeTarget, option: "collins" | "factual") => {
      const { pilotId, flightId } = await debriefed();
      const { ok } = await openDispute(pilotActs(), pilotId, { target, option });
      const record = await store().flight(pilotId, flightId);
      expect(record.filter((e) => e.step === "feedback opened")).toHaveLength(ok ? 1 : 0);
      return ok;
    };
    for (const target of [J2, MISSED]) expect(await openedOn(target, "collins")).toBe(true);
    for (const target of [J1, ROUTE, STANDARD]) {
      expect(await openedOn(target, "collins")).toBe(false);
      expect(await openedOn(target, "factual")).toBe(true);
    }
  });

  test("a Collins conversation opened on the standard under the older rule stays, and is talked through and decided (IF-21)", async () => {
    const { pilotId, flightId } = await debriefed();
    const [report] = evaluationReports(await store().flight(pilotId, flightId));
    await write([
      FlightEvent.parse({
        ...{ flightId, pilotId, step: "feedback opened", attempt: "older", turnIndex: 0, retry: 0, at: now() },
        data: {
          option: "collins",
          category: "Collins/content correction",
          disputeType: "Collins/content correction",
          target: { ...STANDARD, evaluationReportId: report?.id },
        },
      }),
    ]);
    const services = servicesWith(
      fakeAnthropic({ decision: [{ decision: () => ({ outcome: "not judged", reason: "R." }) }] }),
    );
    await talkTurn(services, pilotId, flightId, "older", 1, heard());
    expect((await endTalk(pilotActs(), pilotId)).ok).toBe(true);
    const [job] = await queuedDecisions(flightId);
    await decideDispute(services, job);
    expect(await threadOf(pilotId)).toMatchObject({
      target: STANDARD,
      option: "collins",
      stands: "decided",
      decision: "R.",
    });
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
    expect(await threadOf(flight.pilotId)).not.toHaveProperty("endedBy");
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
    expect(await threadOf(flight.pilotId)).toMatchObject({ stands: "deciding", endedBy: "pilot" });
    expect((await sendDisputeTurn(pilotActs(), flight.pilotId, "One more.")).ok).toBe(false);
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(false);
  });

  test("the Evaluator ending the talk in its turn queues the decision, and writes no talk ended of the pilot's", async () => {
    const flight = await debriefed();
    const ends = { text: JSON.stringify({ text: "A decision follows.", endsTalk: true }) };
    const { flightId, feedbackId } = await opened(flight, fakeAnthropic({ talk: [ends] }));
    const record = await store().flight(flight.pilotId, flightId);
    expect(record.some((e) => e.step === "talk ended")).toBe(false);
    const jobs = await queuedDecisions(flightId);
    expect(jobs).toEqual([{ flightId, feedbackId, retry: 0 }]);
    expect(await threadOf(flight.pilotId)).toMatchObject({ stands: "deciding", endedBy: "evaluator" });
    await decideDispute(servicesWith(fakeAnthropic()), jobs[0]);
    expect(await threadOf(flight.pilotId)).toMatchObject({ stands: "decided", endedBy: "evaluator" });
  });

  test("the Evaluator ending the talk queues the decision in the transaction that writes its turn: when the queue takes no job, the turn is not written; a re-run that finds the turn queues nothing more (MVP §11, *The Run Harness*, L2)", async () => {
    const flight = await debriefed();
    const ends = { text: JSON.stringify({ text: "A decision follows.", endsTalk: true }) };
    const open = await openDispute(pilotActs(), flight.pilotId, { target: J1, option: "judgment" });
    if (!open.ok) throw new Error(open.reasons.join("; "));
    const { flightId, feedbackId } = open.value;
    const down: JobQueue = { send: () => Promise.reject(new Error("the queue takes no job")) };
    await expect(
      talkTurn(
        { ...servicesWith(fakeAnthropic({ talk: [ends] })), queue: down },
        flight.pilotId,
        flightId,
        feedbackId,
        1,
        heard(),
      ),
    ).rejects.toThrow();
    const unwritten = await store().flight(flight.pilotId, flightId);
    expect(disputeEvents(unwritten, feedbackId).map((e) => e.step)).toEqual(["feedback opened"]);
    expect(await queuedDecisions(flightId)).toEqual([]);
    await talkTurn(servicesWith(fakeAnthropic({ talk: [ends] })), flight.pilotId, flightId, feedbackId, 1, heard());
    await talkTurn(servicesWith(fakeAnthropic({ talk: [ends] })), flight.pilotId, flightId, feedbackId, 1, heard());
    expect(await queuedDecisions(flightId)).toEqual([{ flightId, feedbackId, retry: 0 }]);
  });

  test("a talk turn the API refuses outright cannot succeed on a retry: the thread stands talk cannot continue, try again is not ok, and I'm done still ends the talk (IF-13, IF-25)", async () => {
    const flight = await debriefed();
    const fake = fakeAnthropic({ talk: [{ status: 400 }] });
    const { flightId } = await opened(flight, fake);
    expect(talkRequests(fake)).toHaveLength(1);
    const thread = await threadOf(flight.pilotId);
    expect(thread.stands).toBe("talk cannot continue");
    expect(thread).not.toHaveProperty("endedBy");
    const waiting = { ...pilotActs(), replyTimeoutMilliseconds: 60_000 };
    expect((await tryAgainTalk(waiting, flight.pilotId)).ok).toBe(false);
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(true);
    expect(await queuedDecisions(flightId)).toHaveLength(1);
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
    const thread = await threadOf(flight.pilotId);
    expect(thread.stands).toBe("talk failed");
    expect(thread).not.toHaveProperty("endedBy");
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(true);
    expect(await queuedDecisions(flightId)).toHaveLength(1);
  });

  test("a talk turn at the Claude subscription's usage limit is asked for once and stands failed, so it can be tried again (MVP §11, *The model*; #185)", async () => {
    const flight = await debriefed();
    const fake = fakeAnthropic({ talk: [{ status: 429 }] });
    Object.assign(fake.client, { paidBy: "subscription" });
    const { flightId, feedbackId } = await opened(flight, fake);
    const calls = disputeEvents(await store().flight(flight.pilotId, flightId), feedbackId).filter(
      (e) => e.step === "dispute talk",
    );
    expect(calls).toHaveLength(1);
    expect((await threadOf(flight.pilotId)).stands).toBe("talk failed");
  });

  test("a talk reply with nothing written for longer than the model call's timeout stands failed", async () => {
    const flight = await debriefed();
    const open = await openDispute(pilotActs(), flight.pilotId, { target: J1, option: "factual" });
    expect(open.ok).toBe(true);
    const later = { now: new Date(Date.UTC(2026, 11, 8)).toISOString(), replyTimeoutMilliseconds: 1000 };
    expect((await disputesOf(store(), flight.pilotId, later))?.threads[0]?.stands).toBe("talk failed");
    expect((await disputesOf(store(), flight.pilotId))?.threads[0]?.stands).toBe("evaluator");
  });

  test("after a talk turn's retries run out, try again writes no event and runs the turn again at the same index, continuing the retry count; it is refused while no turn has failed (IF-12, IF-25; MVP §11, *The Run Harness*)", async () => {
    const flight = await debriefed();
    const failing = { status: 500 };
    const fake = fakeAnthropic({ talk: [failing, failing, failing] });
    const { flightId, feedbackId } = await opened(flight, fake);
    const waiting = { ...pilotActs(), replyTimeoutMilliseconds: 60_000 };
    const before = await store().flight(flight.pilotId, flightId);
    const again = await tryAgainTalk(waiting, flight.pilotId);
    expect(again).toEqual({ ok: true, value: { flightId, feedbackId, turnIndex: 1, retry: 3 } });
    expect(await store().flight(flight.pilotId, flightId)).toEqual(before);
    const sink = heard();
    await talkTurn(servicesWith(fake), flight.pilotId, flightId, feedbackId, 1, sink, 3);
    expect(sink.said.join("")).toBe(TALK_TEXT);
    const calls = disputeEvents(await store().flight(flight.pilotId, flightId), feedbackId).filter(
      (e) => e.step === "dispute talk",
    );
    expect(calls.map((c) => [c.turnIndex, c.retry, "outcome" in c.data ? c.data.outcome : null])).toEqual([
      [1, 0, "failed"],
      [1, 1, "failed"],
      [1, 2, "failed"],
      [1, 3, "accepted"],
    ]);
    expect((await threadOf(flight.pilotId)).stands).toBe("pilot");
    expect((await tryAgainTalk(waiting, flight.pilotId)).ok).toBe(false);
  });

  test("a talk reply lost with nothing written for longer than the model call's timeout, counted from the talk's last event, is offered again by try again and never restarted by code; I'm done stays available (IF-29, IF-25)", async () => {
    const flight = await debriefed();
    const { flightId, feedbackId } = await opened(flight);
    const sent = await sendDisputeTurn(pilotActs(), flight.pilotId, "A turn whose reply is lost.");
    if (!sent.ok) throw new Error(sent.reasons.join("; "));
    const soon = { ...pilotActs(), replyTimeoutMilliseconds: 60_000 };
    expect((await tryAgainTalk(soon, flight.pilotId)).ok).toBe(false);
    const late = {
      ...pilotActs(),
      clockAndIds: { ...clockAndIds, now: () => new Date(Date.UTC(2026, 11, 8)).toISOString() },
      replyTimeoutMilliseconds: 60_000,
    };
    expect(await tryAgainTalk(late, flight.pilotId)).toEqual({
      ok: true,
      value: { flightId, feedbackId, turnIndex: 3, retry: 0 },
    });
    expect(disputeEvents(await store().flight(flight.pilotId, flightId), feedbackId).at(-1)?.step).toBe(
      "pilot dispute turn",
    );
    await talkTurn(servicesWith(fakeAnthropic()), flight.pilotId, flightId, feedbackId, 3, heard(), 0);
    expect((await threadOf(flight.pilotId)).turns.map((t) => [t.speaker, t.turnIndex])).toEqual([
      ["evaluator", 1],
      ["pilot", 2],
      ["evaluator", 3],
    ]);
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(true);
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
    expect(calls.map((c) => [c.retry, "outcome" in c.data ? c.data.outcome : null])).toEqual([[0, "accepted"]]);
    expect(calls[0]?.data).toMatchObject({
      stamp: { component: "Evaluator", model: MODELS.Evaluator.model, effort: MODELS.Evaluator.effort },
    });
    const thread = await threadOf(pilotId);
    expect(thread).toMatchObject({
      endedBy: "pilot",
      stands: "decided",
      decision: "The record bears out the judgment as written.",
    });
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

  test.each([
    ["is not in the transcript", "never written", "nor this"],
    ["is blank (#150)", " ", "\n\t"],
  ])(
    "a corrected report whose quotation %s is refused and retried; nothing is added (EV-03, EV-17)",
    async (_name, first, second) => {
      const { pilotId, flightId, job } = await talkedAndEnded("factual");
      const misquoted = {
        decision: (body: unknown) => ({
          ...correctedOf("Corrected.")(body),
          correctedReport: {
            ...EvaluationReport.parse(partsOf(body).find((p) => p.artifact === "evaluation-report")?.content),
            id: undefined,
            flightId: undefined,
            judgments: [
              { id: "j1", kind: "direct", claim: "A claim.", evidence: [{ from: "pilot", quote: first }] },
              { id: "j2", kind: "direct", claim: "B claim.", evidence: [{ from: "pilot", quote: second }] },
            ],
          },
        }),
      };
      const notUpheld = { decision: () => ({ outcome: "not upheld", reason: "As written." }) };
      await decideDispute(servicesWith(fakeAnthropic({ decision: [misquoted, notUpheld] })), job);
      expect(evaluationReports(await store().flight(pilotId, flightId))).toHaveLength(1);
      expect((await threadOf(pilotId)).decision).toBe("As written.");
    },
  );

  test("after a call and its two retries fail, the decision stands failed; try again writes no event and queues the job at retry 3; done still leaves (IF-25, IF-19)", async () => {
    const { pilotId, flightId, job } = await talkedAndEnded();
    const failing = { status: 500 };
    await decideDispute(servicesWith(fakeAnthropic({ decision: [failing, failing, failing] })), job);
    expect(await threadOf(pilotId)).toMatchObject({ stands: "decision failed", endedBy: "pilot" });
    const before = await store().flight(pilotId, flightId);
    expect((await tryAgainDecision(pilotActs(), pilotId)).ok).toBe(true);
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    const [next] = await queuedDecisions(flightId);
    expect(next).toMatchObject({ retry: 3 });
    expect(await doneAtTheDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId, left: true } });
  });

  async function decisionFailedForGood(flightId: string, feedbackId: string, retry = 0): Promise<unknown> {
    await queue().send("dispute-decision", { flightId, feedbackId, retry }, { retryLimit: 0 });
    const jobs = await queue().fetch<unknown>("dispute-decision", { batchSize: 50 });
    const mine = jobs.find((j) => jobDataOf("dispute-decision", j.data).feedbackId === feedbackId);
    if (mine === undefined) throw new Error("no decision job was queued");
    await queue().fail("dispute-decision", mine.id);
    const dead = await queue().fetch<unknown>("decision-failed", { batchSize: 50 });
    const found = dead.find((j) => jobDataOf("decision-failed", j.data).feedbackId === feedbackId);
    if (found === undefined) throw new Error("the failed decision job reached no dead-letter queue");
    return found.data;
  }
  const failedRetries = async (pilotId: string, flightId: string, feedbackId: string) =>
    disputeEvents(await store().flight(pilotId, flightId), feedbackId)
      .filter((e) => e.step === "decision failed")
      .map((e) => e.retry);

  test("the queue passes a dispute decision that fails for good to *decision-failed*", async () => {
    expect(await queue().getQueue("dispute-decision")).toMatchObject({ deadLetter: "decision-failed" });
  });

  test("a decision job the queue fails for good writes *decision failed* once, at its dispute and its job's retry; the thread stands decision failed, try again queues the next request, and a job that dies again is recorded at its own retry (IF-25; MVP §11, *The Run Harness*)", async () => {
    const { pilotId, flightId, feedbackId } = await talkedAndEnded();
    const data = await decisionFailedForGood(flightId, feedbackId);
    expect(data).toEqual({ flightId, feedbackId, retry: 0 });
    await decisionFailed(pilotActs(), data);
    await decisionFailed(pilotActs(), data);
    const record = await store().flight(pilotId, flightId);
    expect(record.filter((e) => e.step === "decision failed")).toEqual([
      expect.objectContaining({ attempt: feedbackId, turnIndex: 0, retry: 0, data: {} }),
    ]);
    expect((await threadOf(pilotId)).stands).toBe("decision failed");
    const before = await store().flight(pilotId, flightId);
    expect((await tryAgainDecision(pilotActs(), pilotId)).ok).toBe(true);
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    const [again] = await queuedDecisions(flightId);
    expect(again).toEqual({ flightId, feedbackId, retry: 3 });
    expect((await threadOf(pilotId)).stands).toBe("decision failed");
    await decisionFailed(pilotActs(), await decisionFailedForGood(flightId, feedbackId, 3));
    expect(await failedRetries(pilotId, flightId, feedbackId)).toEqual([0, 3]);
    expect((await tryAgainDecision(pilotActs(), pilotId)).ok).toBe(true);
    const [third] = await queuedDecisions(flightId);
    expect(third).toEqual({ flightId, feedbackId, retry: 6 });
    if (third === undefined) throw new Error("try again queues the job");
    await decideDispute(servicesWith(fakeAnthropic()), third);
    expect((await threadOf(pilotId)).stands).toBe("decided");
    expect(await doneAtTheDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId, left: true } });
  });

  test("a try again that fails again reads as a change on the screen, so the decision's failure and its controls return without a reload: before any call, its job's death moves the next retry from 3 to 6, and so do three more failed calls (IF-25, IF-29)", async () => {
    const { pilotId, flightId, feedbackId } = await talkedAndEnded();
    const waiting = async () => undecided((await disputesOf(store(), pilotId))?.threads ?? []);
    await decisionFailed(pilotActs(), await decisionFailedForGood(flightId, feedbackId));
    expect(await threadOf(pilotId)).toMatchObject({ stands: "decision failed", nextRetry: 3 });
    expect((await tryAgainDecision(pilotActs(), pilotId)).ok).toBe(true);
    const [again] = await queuedDecisions(flightId);
    expect(await threadOf(pilotId)).toMatchObject({ stands: "decision failed", nextRetry: 3 });
    const beforeTheDeath = await waiting();
    await decisionFailed(pilotActs(), await decisionFailedForGood(flightId, feedbackId, again?.retry));
    expect(await threadOf(pilotId)).toMatchObject({ stands: "decision failed", nextRetry: 6 });
    expect(await waiting()).not.toBe(beforeTheDeath);
    expect((await tryAgainDecision(pilotActs(), pilotId)).ok).toBe(true);
    const [third] = await queuedDecisions(flightId);
    if (third === undefined) throw new Error("try again queues the job");
    const beforeTheCalls = await waiting();
    const failing = { status: 500 };
    await decideDispute(servicesWith(fakeAnthropic({ decision: [failing, failing, failing] })), third);
    expect(await threadOf(pilotId)).toMatchObject({ stands: "decision failed", nextRetry: 9 });
    expect(await waiting()).not.toBe(beforeTheCalls);
  });

  test("a decision job that dies after its call at retry 3 is written stands decision failed, not deciding", async () => {
    const { pilotId, flightId, feedbackId, job } = await talkedAndEnded();
    const failing = { status: 500 };
    await decideDispute(servicesWith(fakeAnthropic({ decision: [failing, failing, failing] })), job);
    expect((await tryAgainDecision(pilotActs(), pilotId)).ok).toBe(true);
    expect(await queuedDecisions(flightId)).toEqual([{ flightId, feedbackId, retry: 3 }]);
    const [first] = disputeEvents(await store().flight(pilotId, flightId), feedbackId).filter(
      (e) => e.step === "dispute decision",
    );
    if (first === undefined) throw new Error("the first call was written");
    await write([{ ...first, retry: 3, at: now() }]);
    expect((await threadOf(pilotId)).stands).toBe("deciding");
    await decisionFailed(pilotActs(), await decisionFailedForGood(flightId, feedbackId, 3));
    expect((await threadOf(pilotId)).stands).toBe("decision failed");
  });

  test("*decision failed* is never written once the decision is accepted, and the record refuses it there", async () => {
    const { pilotId, flightId, feedbackId, job } = await talkedAndEnded();
    await decideDispute(servicesWith(fakeAnthropic()), job);
    const before = await store().flight(pilotId, flightId);
    await decisionFailed(pilotActs(), { flightId, feedbackId, retry: 0 });
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    const event = FlightEvent.parse({
      flightId,
      step: "decision failed",
      attempt: feedbackId,
      turnIndex: 0,
      retry: 0,
      pilotId,
      at: now(),
      data: {},
    });
    expect((await store().append(event)).ok).toBe(false);
    expect((await threadOf(pilotId)).stands).toBe("decided");
  });

  test("a decision the API refuses outright is not retried: it stands cannot, try again is not allowed, and done still leaves (IF-25, IF-19)", async () => {
    const { pilotId, flightId, job } = await talkedAndEnded();
    const fake = fakeAnthropic({ decision: [{ status: 400 }] });
    await decideDispute(servicesWith(fake), job);
    expect(decisionRequests(fake)).toHaveLength(1);
    expect(await threadOf(pilotId)).toMatchObject({ stands: "decision cannot", endedBy: "pilot" });
    expect((await tryAgainDecision(pilotActs(), pilotId)).ok).toBe(false);
    expect(await queuedDecisions(flightId)).toEqual([]);
    expect(await doneAtTheDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId, left: true } });
  });
});

describe("at most one conversation of each type about one target, one at a time, until done (IF-19, IF-24, IF-26)", () => {
  test("once decided, another option about the same judgment opens, and so does one about the debrief as a whole; the same option about the same target does not, and each of the classification, the standard and what was missed is a target of its own (IF-20, IF-26)", async () => {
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
    await opened(flight, fakeAnthropic(), { target: ROUTE, option: "criterion" });
    await decide();
    expect((await openDispute(pilotActs(), flight.pilotId, { target: ROUTE, option: "criterion" })).ok).toBe(false);
    await opened(flight, fakeAnthropic(), { target: STANDARD, option: "criterion" });
    await decide();
    await opened(flight, fakeAnthropic(), { target: MISSED, option: "criterion" });
    await decide();
    expect((await openDispute(pilotActs(), flight.pilotId, { target: MISSED, option: "criterion" })).ok).toBe(false);
    const view = await disputesOf(store(), flight.pilotId);
    expect(view?.threads.map((t) => [t.target, t.stands])).toEqual([
      [J1, "decided"],
      [J1, "decided"],
      [ROUTE, "decided"],
      [STANDARD, "decided"],
      [MISSED, "decided"],
    ]);
    const record = await store().flight(flight.pilotId, flight.flightId);
    const report = evaluationReports(record)[0]?.id;
    expect(
      record.flatMap((e) => (e.step === "feedback opened" && e.data.target.kind === "debrief" ? [e.data.target] : [])),
    ).toEqual([
      { kind: "debrief", about: "classification", evaluationReportId: report },
      { kind: "debrief", about: "standard", evaluationReportId: report },
      { kind: "debrief", about: "omission", evaluationReportId: report },
    ]);
  });

  test("a thread being decided, or whose decision failed, does not block another conversation; a talk still under way does (IF-24, IF-26)", async () => {
    const flight = await debriefed();
    await opened(flight, fakeAnthropic(), { target: J1, option: "judgment" });
    expect((await openDispute(pilotActs(), flight.pilotId, { target: ROUTE, option: "criterion" })).ok).toBe(false);
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(true);
    const [first] = await queuedDecisions(flight.flightId);
    if (first === undefined) throw new Error("a decision job was expected");
    const failing = { status: 500 };
    await decideDispute(servicesWith(fakeAnthropic({ decision: [failing, failing, failing] })), first);
    expect((await disputesOf(store(), flight.pilotId))?.threads.map((t) => t.stands)).toEqual(["decision failed"]);
    await opened(flight, fakeAnthropic(), { target: ROUTE, option: "criterion" });
    expect((await openDispute(pilotActs(), flight.pilotId, { target: STANDARD, option: "criterion" })).ok).toBe(false);
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(true);
    expect((await disputesOf(store(), flight.pilotId))?.threads.map((t) => t.stands)).toEqual([
      "decision failed",
      "deciding",
    ]);
    await opened(flight, fakeAnthropic(), { target: STANDARD, option: "criterion" });
    expect((await disputesOf(store(), flight.pilotId))?.threads.map((t) => t.stands)).toEqual([
      "decision failed",
      "deciding",
      "pilot",
    ]);
  });

  test("a conversation opened while another is being decided is decided against the report it answers, after the first decision adds a corrected report (IF-26; EV-17; MVP §5)", async () => {
    const flight = await debriefed();
    const { feedbackId: factual } = await opened(flight, fakeAnthropic(), { target: J1, option: "factual" });
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(true);
    const { feedbackId: judgment } = await opened(flight, fakeAnthropic(), { target: J1, option: "judgment" });
    expect((await endTalk(pilotActs(), flight.pilotId)).ok).toBe(true);
    const jobs = await queuedDecisions(flight.flightId);
    const jobOf = (feedbackId: string) => {
      const found = jobs.find((j) => j.feedbackId === feedbackId);
      if (found === undefined) throw new Error("a decision job was expected");
      return found;
    };
    await decideDispute(
      servicesWith(fakeAnthropic({ decision: [{ decision: correctedOf("Corrected first layer.") }] })),
      jobOf(factual),
    );
    expect(evaluationReports(await store().flight(flight.pilotId, flight.flightId))).toHaveLength(2);
    await decideDispute(servicesWith(fakeAnthropic()), jobOf(judgment));
    const decisions = (await store().flight(flight.pilotId, flight.flightId)).filter(
      (e) => e.step === "dispute decision" && e.attempt === judgment,
    );
    expect(decisions.map((e) => ("outcome" in e.data ? e.data.outcome : null))).toEqual(["accepted"]);
    expect((await disputesOf(store(), flight.pilotId))?.threads.map((t) => t.stands)).toEqual(["decided", "decided"]);
  });

  test("done with a talk open first ends it, queuing its decision; a second done leaves, and nothing opens after it (IF-19)", async () => {
    const flight = await debriefed();
    await opened(flight);
    expect(await doneAtTheDebrief(pilotActs(), flight.pilotId)).toEqual({
      ok: true,
      value: { flightId: flight.flightId, left: false },
    });
    expect(await threadOf(flight.pilotId)).toMatchObject({ stands: "deciding", endedBy: "pilot" });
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

describe("the dispute talk's and the dispute decision's contexts hold exactly what their Role Input Contracts require, the dispute's parts in order, and nothing they forbid (SC §6.9, §11.4, §12.3, §16.6; evaluator-input-contract.ts)", () => {
  const MARKER = "PLANTED-FORBIDDEN-MARKER";
  const REASON = "PLANTED-SCAFFOLD-REASON";
  const STATEMENT = "PLANTED-END-STATEMENT";
  const REFUSED = "PLANTED-REFUSED-TURN";
  const KEPT_CHANGE = "PLANTED-CHANGE-AFTER-THE-TALK-BEGAN";
  const REPLACED = "Words of a talk turn refused after they streamed.";

  const markedTexts = (): AuthoredTexts =>
    editedTexts(TEXTS, {
      "evaluator-role-contract.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 1\. /, MARKER), /^## Part 3\. /, MARKER),
      "collins-grounding-policy.md": (t) => insertAfter(t, /^## Part 2\. /, MARKER),
      "runtime-role-contract.md": (t) => insertAfter(t, /^## Part 2\. /, MARKER),
      "package-designer-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-gate-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "session-analyzer-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-rubric.md": (t) => `${t}\n${MARKER}\n`,
      "scenario-grammar.md": (t) => `${t}\n${MARKER}\n`,
      "variation-policy.md": (t) => `${t}\n${MARKER}\n`,
      "practice-selection-strategy.md": (t) => `${t}\n${MARKER}\n`,
      "constitution-texts.md": (t) => insertAfter(markOtherAims(t, MARKER), /^## 11\.2 /, MARKER),
    });
  const changedTexts = (texts: AuthoredTexts): AuthoredTexts =>
    editedTexts(texts, { "evaluator-role-contract.md": (t) => insertAfter(t, /^## Part 2\. /, KEPT_CHANGE) });
  const CHANGED_MODELS: Models = {
    ...MODELS,
    Evaluator: { model: "claude-planted-model", effort: "low", maxOutputTokens: 77 },
  };

  const TURNS = FLIGHT_01_TURNS.map((t) => RuntimeTurn.parse(t));
  const turn = (k: number): RuntimeTurn => {
    const found = TURNS[k - 1];
    if (found === undefined) throw new Error(`flight 01 has no turn ${String(k)}`);
    return found;
  };
  const scaffolded = {
    move: {
      ...turn(2).move,
      behavior: "coaching",
      voice: "simulator",
      scaffold: { rung: "2 point to the gap", gap: "The diagnosis is untested.", reason: REASON },
      endProposal: { ground: "the remaining gap is better tested later", statement: STATEMENT },
    },
    message: turn(2).message,
  };
  const script: Script = {
    "designer turn 1": [
      { text: designerTurnTexts((p) => ({ ...p, initialScene: `${String(p.initialScene)} ${MARKER}` })).first },
      {
        text: JSON.stringify({
          ...JSON.parse(designerTurnTexts().first),
          collinsResponses: [{ conceptNamed: MARKER, response: "withhold", where: MARKER }],
        }),
      },
    ],
    gate: [{ findings: { "SG-01": { result: "fail", change: MARKER } } }],
    runtime: [
      { text: JSON.stringify(turn(1)) },
      { text: JSON.stringify({ move: { ...turn(2).move, revealedFactIds: ["no-such-fact"] }, message: REFUSED }) },
      { text: JSON.stringify(scaffolded) },
      { text: JSON.stringify(turn(3)) },
    ],
    evaluator: [{ report: (o) => ({ ...o, debrief: { firstLayer: "First.", detail: `Detail. ${MARKER}` } }) }],
  };

  const lastFlownMarked = (events: FlightEvent[]): FlightEvent[] =>
    events.map((e) => {
      if (e.step !== "package designer" || e.turnIndex !== 1) return e;
      const { package: pkg, ...rest } = DesignerTurn1Output.parse(e.data.output);
      return FlightEvent.parse({
        ...e,
        data: { ...e.data, output: { ...rest, package: { ...pkg, initialScene: `${pkg.initialScene} ${MARKER}` } } },
      });
    });

  const otherDispute = async (flight: Debriefed) => {
    const talk = { text: JSON.stringify({ text: `The other talk. ${MARKER}` }) };
    await opened(flight, fakeAnthropic({ talk: [talk] }), {
      target: { kind: "judgment", judgmentId: "j2" },
      option: "factual",
      pilotText: `The other opening. ${MARKER}`,
    });
    const sent = await sendDisputeTurn(pilotActs(), flight.pilotId, `The other pilot turn. ${MARKER}`);
    if (!sent.ok) throw new Error(sent.reasons.join("; "));
    await endTalk(pilotActs(), flight.pilotId);
    const [job] = await queuedDecisions(flight.flightId);
    if (job === undefined) throw new Error("a decision job was expected");
    const corrected = {
      decision: (body: unknown) => {
        const {
          id: _id,
          flightId: _flightId,
          ...content
        } = EvaluationReport.parse(partsOf(body).find((p) => p.artifact === "evaluation-report")?.content);
        return {
          outcome: "corrected report",
          reason: `The other decision. ${MARKER}`,
          correctedReport: { ...content, debrief: { firstLayer: "Corrected.", detail: "Corrected detail." } },
        };
      },
    };
    await decideDispute(servicesWith(fakeAnthropic({ decision: [corrected] })), job);
  };

  const run = async () => {
    const pilotId = newPilot();
    const other = newPilot();
    const texts = markedTexts();
    await write([
      ...lastFlownMarked(flownBy(pilotId, clockAndIds.newId(), now, MARKER, false)),
      ...flownBy(other, clockAndIds.newId(), now, MARKER, true),
    ]);
    const flight = await debriefed(pilotId, { texts, marker: MARKER, script });
    await write([
      ...flownBy(pilotId, flight.flightId, now, MARKER, true).filter((e) => e.step === "session analyzer"),
      ...flownBy(other, clockAndIds.newId(), now, MARKER, true),
    ]);
    await otherDispute(flight);
    const tapped = await giveExperienceFeedback(pilotActs(), pilotId, {
      feedbackId: clockAndIds.newId(),
      option: "too-heavy",
      pilotText: `An experience tap. ${MARKER}`,
    });
    expect(tapped.ok).toBe(true);
    const fake = fakeAnthropic({
      talk: [{ text: JSON.stringify({ text: REPLACED, verdict: "not in the schema" }) }],
      decision: [{ status: 500 }],
    });
    const { flightId, feedbackId } = await opened(
      flight,
      fake,
      { target: J1, option: "judgment", pilotText: "The opening." },
      heard(),
      texts,
    );
    const sent = await sendDisputeTurn(pilotActs(), pilotId, "The pilot's turn.");
    if (!sent.ok) throw new Error(sent.reasons.join("; "));
    const later = changedTexts(texts);
    await talkTurn(servicesWith(fake, later, CHANGED_MODELS), pilotId, flightId, feedbackId, 3, heard());
    await endTalk(pilotActs(), pilotId);
    const [job] = await queuedDecisions(flightId);
    if (job === undefined) throw new Error("a decision job was expected");
    await decideDispute(servicesWith(fake, later, CHANGED_MODELS), job);
    const record = await store().flight(pilotId, flightId);
    const mine = record.filter((e) => e.attempt === feedbackId);
    const talks = mine.filter((e) => e.step === "dispute talk");
    const decisions = mine.filter((e) => e.step === "dispute decision");
    return { fake, record, talks, decisions, feedbackId };
  };

  const at = (events: FlightEvent[], turnIndex: number, retry: number) => {
    const found = events.find((e) => e.turnIndex === turnIndex && e.retry === retry);
    if (found === undefined) throw new Error(`no call at turn ${String(turnIndex)}, retry ${String(retry)}`);
    return found;
  };
  const part = (e: FlightEvent, artifact: string) => contextPartsOf(e).find((p) => p.artifact === artifact);
  const contextOf = (e: FlightEvent): unknown => ("context" in e.data ? e.data.context : null);
  const stampOf = (e: FlightEvent): unknown => ("stamp" in e.data ? e.data.stamp : null);
  const required = (contract: typeof EVALUATOR_DISPUTE_TALK_INPUT_CONTRACT) =>
    contract.required.map((r) => r.artifact).filter((a) => a !== "collins-entry-for-dispute");

  test("exactly the required parts are present, in each contract's order, each its permitted fields only; the conditional Collins entry is absent with no pick", async () => {
    const { talks, decisions } = await run();
    for (const call of talks)
      expect(contextPartsOf(call).map((p) => p.artifact)).toEqual(required(EVALUATOR_DISPUTE_TALK_INPUT_CONTRACT));
    for (const call of decisions)
      expect(contextPartsOf(call).map((p) => p.artifact)).toEqual(required(EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT));
    const first = at(talks, 1, 0);
    const prompt = String(part(first, "role-contract")?.content);
    expect(prompt).toMatch(/^## Part 2\. /);
    expect(prompt).not.toMatch(/^## Part [13]\. /m);
    const policy = String(part(first, "collins-grounding-policy")?.content);
    expect(policy).toMatch(/^## Part 1\. [\s\S]*\n## Part 3\. [\s\S]*\n## Part 4\. [\s\S]*\n## Part 5\. /);
    expect(policy).not.toMatch(/^## Part 2\. /m);
    expect(String(part(first, "capability-text")?.content)).toMatch(/^## 9\.4 Investigation/);
    expect(part(at(decisions, 0, 0), "evaluation-report-schema")?.content).toEqual(z.toJSONSchema(EvaluatorOutput));
  });

  test("a marker planted in every input the contracts forbid — the Runtime's private reasons and refused turn, the rejected package, the Gate's report, the Designer's responses, the Brief, this flight's Session Analyzer output, the last flown package, the original report the dispute does not answer, every part of another dispute of this flight, and another pilot's records — appears nowhere in any request", async () => {
    const { fake, talks, decisions } = await run();
    const requests = fake.requests.filter((r) => r.role === "talk" || r.role === "decision");
    expect(requests).toHaveLength(talks.length + decisions.length);
    const sent = JSON.stringify([...requests.map((r) => r.body), ...[...talks, ...decisions].map(contextOf)]);
    for (const planted of [MARKER, REASON, STATEMENT, REFUSED]) expect(sent).not.toContain(planted);
  });

  test("the talk holds the dispute as real turns, in the order written — the opening as the pilot's, then the Evaluator's own talk outputs whole, what streamed of a refused one marked as replaced before them, and the pilot's turns — and the decision holds the dispute's parts, with the talk's end; the report answered is the corrected one", async () => {
    const { talks, decisions, record, feedbackId } = await run();
    const Opened = z.object({ kind: z.literal("opened"), feedbackId: z.literal(feedbackId) }).loose();
    const Replaced = z
      .object({
        kind: z.literal("turn"),
        speaker: z.literal("evaluator"),
        replaced: z.literal(true),
        text: z.literal(REPLACED),
      })
      .loose();
    const shape = (text: string) => {
      if (text === "The pilot's turn.") return "pilot";
      const json: unknown = JSON.parse(text);
      if (Opened.safeParse(json).success) return "opening";
      if (Replaced.safeParse(json).success) return "replaced";
      if (DisputeTalkOutput.safeParse(json).success) return `talk: ${DisputeTalkOutput.parse(json).text}`;
      return text;
    };
    const turnsAt = (e: FlightEvent) => turnsIn(contextRequestOf(e)).map(([role, texts]) => [role, texts.map(shape)]);
    expect(turnsAt(at(talks, 1, 0))).toEqual([["user", ["opening"]]]);
    expect(turnsAt(at(talks, 1, 1))).toEqual([["user", ["opening", "replaced"]]]);
    expect(turnsAt(at(talks, 3, 0))).toEqual([
      ["user", ["opening"]],
      ["assistant", ["replaced", `talk: ${TALK_TEXT}`]],
      ["user", ["pilot"]],
    ]);
    const partsAt = (e: FlightEvent) =>
      z
        .array(z.object({ kind: z.string(), feedbackId: z.string() }).loose())
        .parse(part(e, "dispute-conversation")?.content);
    const conversation = partsAt(at(decisions, 0, 0));
    expect(conversation.map((p) => [p.kind, p.feedbackId === feedbackId, p.speaker, p.replaced, p.text])).toEqual([
      ["opened", true, undefined, undefined, undefined],
      ["turn", true, "evaluator", true, REPLACED],
      ["turn", true, "evaluator", undefined, TALK_TEXT],
      ["turn", true, "pilot", undefined, "The pilot's turn."],
      ["turn", true, "evaluator", undefined, TALK_TEXT],
      ["talk ended", true, undefined, undefined, undefined],
    ]);
    const [, corrected] = evaluationReports(record);
    expect(part(at(decisions, 0, 0), "evaluation-report")).toEqual({
      artifact: "evaluation-report",
      version: corrected?.id,
      content: corrected,
    });
  });

  test("an open talk keeps the texts and the model, effort and maximum output length of its first call; the decision loads every text current and runs on the current model", async () => {
    const { talks, decisions } = await run();
    const first = at(talks, 1, 0);
    const third = at(talks, 3, 0);
    for (const artifact of [
      "role-contract",
      "capability-text",
      "scaffold-ladder-text",
      "evaluation-authority-text",
      "collins-grounding-policy",
    ])
      expect(part(third, artifact)).toEqual(part(first, artifact));
    expect(JSON.stringify(contextOf(third))).not.toContain(KEPT_CHANGE);
    expect(stampOf(third)).toMatchObject({ model: MODELS.Evaluator.model, effort: MODELS.Evaluator.effort });
    expect(contextOf(third)).toMatchObject({ request: { max_tokens: MODELS.Evaluator.maxOutputTokens } });
    const decision = at(decisions, 0, 0);
    expect(String(part(decision, "role-contract")?.content)).toContain(KEPT_CHANGE);
    expect(stampOf(decision)).toMatchObject({
      model: CHANGED_MODELS.Evaluator.model,
      effort: CHANGED_MODELS.Evaluator.effort,
    });
    expect(contextOf(decision)).toMatchObject({ request: { max_tokens: 77 } });
  });

  test("what a talk about the debrief as a whole is about reaches that dispute's talk and decision, in its opening (IF-20; EV-15, EV-17)", async () => {
    const flight = await debriefed();
    const { flightId, feedbackId } = await opened(flight, fakeAnthropic(), { target: STANDARD, option: "criterion" });
    await endTalk(pilotActs(), flight.pilotId);
    const [job] = await queuedDecisions(flightId);
    if (job === undefined) throw new Error("a decision job was expected");
    await decideDispute(servicesWith(fakeAnthropic()), job);
    const mine = (await store().flight(flight.pilotId, flightId)).filter((e) => e.attempt === feedbackId);
    const calls = mine.filter((e) => e.step === "dispute talk" || e.step === "dispute decision");
    expect(calls.map((e) => e.step)).toEqual(["dispute talk", "dispute decision"]);
    const [talk, decision] = calls;
    if (talk === undefined || decision === undefined) throw new Error("a talk call and a decision call were expected");
    for (const opening of [openingInTalk(talk), openingOf(part(decision, "dispute-conversation")?.content)])
      expect(opening).toMatchObject({ target: { kind: "debrief", about: "standard" } });
  });

  test("each retry of the decision is sent the same context, and assembling twice from the same inputs gives the same context", async () => {
    const { decisions } = await run();
    const failed = at(decisions, 0, 0);
    expect(contextOf(at(decisions, 0, 1))).toEqual(contextOf(failed));
    const sources = Object.fromEntries(
      contextPartsOf(failed).map((p) => [p.artifact, { version: p.version, content: p.content }]),
    );
    const once = assembleContext(EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT, sources);
    expect(once.ok).toBe(true);
    expect(assembleContext(EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT, sources)).toStrictEqual(once);
  });
});

function markedCopy(nodeId: string, marker: string): Collins {
  const dir = mkdtempSync(join(tmpdir(), "collins-copy-"));
  cpSync(join("src", "authored", "collins"), dir, { recursive: true });
  const file = join(dir, "nodes", `${nodeId}.json`);
  const node = CollinsNode.parse(JSON.parse(readFileSync(file, "utf8")));
  const [first, ...rest] = node.sections;
  if (first === undefined) throw new Error("the marked node has no section");
  writeFileSync(file, JSON.stringify({ ...node, sections: [{ ...first, text: `${first.text} ${marker}` }, ...rest] }));
  return loadCollins(pathToFileURL(`${dir}/`));
}

describe("a Collins dispute's entry: the pilot may pick the entry they mean from the copy's names, and code loads it whole into the dispute's two contexts when the bundle lacks it (CG-27; IF-22; DR-0021)", () => {
  const ENTRY = "collins-entry-for-dispute";
  const article = () => {
    const [found] = collins.list({ type: "Article" });
    if (found === undefined) throw new Error("the copy holds no article");
    return found;
  };
  const bundleOf = (record: FlightRecord) => {
    const bundle = record.find((e) => e.step === "bundle");
    if (bundle?.step !== "bundle") throw new Error("the flight holds no bundle");
    return bundle.data;
  };
  const entryPart = (e: FlightEvent) => contextPartsOf(e).find((p) => p.artifact === ENTRY);

  const talkedThrough = async (
    { pilotId, flightId }: Debriefed,
    opening: Parameters<typeof openDispute>[2],
    {
      first = collins,
      later = first,
      fake = fakeAnthropic(),
    }: { first?: Collins; later?: Collins; fake?: FakeAnthropic } = {},
  ) => {
    const open = await openDispute(pilotActs(first), pilotId, opening);
    if (!open.ok) throw new Error(open.reasons.join("; "));
    const { feedbackId } = open.value;
    await talkTurn(servicesWith(fake, TEXTS, MODELS, first), pilotId, flightId, feedbackId, 1, heard());
    const sent = await sendDisputeTurn(pilotActs(first), pilotId, "The entry I meant.");
    if (!sent.ok) throw new Error(sent.reasons.join("; "));
    await talkTurn(servicesWith(fake, TEXTS, MODELS, later), pilotId, flightId, feedbackId, 3, heard());
    const ended = await endTalk(pilotActs(), pilotId);
    if (!ended.ok) throw new Error(ended.reasons.join("; "));
    const job = (await queuedDecisions(flightId)).find((j) => j.feedbackId === feedbackId);
    if (job === undefined) throw new Error("a decision job was expected");
    await decideDispute(servicesWith(fake, TEXTS, MODELS, later), job);
    const mine = disputeEvents(await store().flight(pilotId, flightId), feedbackId);
    return {
      feedbackId,
      opened: mine.find((e) => e.step === "feedback opened"),
      talks: mine.filter((e) => e.step === "dispute talk"),
      decisions: mine.filter((e) => e.step === "dispute decision"),
    };
  };

  test("dispute.collins-pick offers every node's name, sorted by name and nothing else, and matches what the pilot types against names only: a word found only in nodes' text matches nothing (PC §8.1)", () => {
    const names = collinsNames(collins);
    expect(names).toHaveLength(241);
    expect(names.map((n) => n.name)).toEqual(names.map((n) => n.name).sort((a, b) => a.localeCompare(b)));
    expect(Object.keys(names[0] ?? {}).sort()).toEqual(["name", "nodeId"]);
    const flywheel = namesMatching(names, "fLyWhEeL");
    expect(flywheel.map((n) => n.name)).toContain("The Flywheel Effect");
    expect(flywheel.every((n) => n.name.toLowerCase().includes("flywheel"))).toBe(true);
    expect(collins.list().some((n) => n.sections.some((s) => s.text.toLowerCase().includes("humility")))).toBe(true);
    expect(namesMatching(names, "humility")).toEqual([]);
    expect(namesMatching(names, "  ")).toEqual([]);
  });

  test("a pick on a dispute that is not a Collins one, or of an entry not in the copy, is refused and writes nothing", async () => {
    const flight = await debriefed();
    const factual = await openDispute(pilotActs(), flight.pilotId, {
      target: J1,
      option: "factual",
      collinsEntryNodeId: article().id,
    });
    expect(reasonsOf(factual).join(" ")).toContain("only a Collins dispute picks a Collins entry");
    const unknown = await openDispute(pilotActs(), flight.pilotId, {
      target: J2,
      option: "collins",
      collinsEntryNodeId: "no-such-node",
    });
    expect(unknown.ok).toBe(false);
    const record = await store().flight(flight.pilotId, flight.flightId);
    expect(record.filter((e) => e.step === "feedback opened")).toEqual([]);
  });

  test("a pick the bundle holds is recorded on the opening and in the dispute's conversation, and loads nothing into either context", async () => {
    const flight = await debriefed();
    const held = bundleOf(await store().flight(flight.pilotId, flight.flightId)).drawnConceptId;
    const { opened, talks, decisions } = await talkedThrough(flight, {
      target: J2,
      option: "collins",
      collinsEntryNodeId: held,
    });
    expect(opened?.data).toMatchObject({ option: "collins", collinsEntryNodeId: held });
    expect(talks.map((t) => t.turnIndex)).toEqual([1, 3]);
    expect(decisions).toHaveLength(1);
    for (const call of [...talks, ...decisions]) expect(entryPart(call)).toBeUndefined();
    for (const opening of [
      ...talks.map(openingInTalk),
      ...decisions.map((d) => openingOf(contextPartsOf(d).find((p) => p.artifact === "dispute-conversation")?.content)),
    ])
      expect(opening).toMatchObject({ collinsEntryNodeId: held });
  });

  test("a pick the bundle lacks is loaded whole, named by the copy's version and the node, into every talk call and every decision attempt", async () => {
    const flight = await debriefed();
    const picked = article();
    const { talks, decisions } = await talkedThrough(
      flight,
      { target: J2, option: "collins", collinsEntryNodeId: picked.id },
      { fake: fakeAnthropic({ decision: [{ status: 500 }] }) },
    );
    expect(talks.map((t) => t.turnIndex)).toEqual([1, 3]);
    expect(decisions.map((d) => d.retry)).toEqual([0, 1]);
    for (const call of [...talks, ...decisions])
      expect(entryPart(call)).toEqual({
        artifact: ENTRY,
        version: `collins copy ${String(collins.manifest.version)}, node ${picked.id}`,
        content: collins.node(picked.id),
      });
  });

  test("the entry is loaded as recorded: a copy changed after the talk began reaches neither the talk's later turns nor the decision", async () => {
    const flight = await debriefed();
    const picked = article();
    const CHANGED = "PLANTED-COPY-CHANGED-AFTER-THE-TALK-BEGAN";
    const { talks, decisions } = await talkedThrough(
      flight,
      { target: J2, option: "collins", collinsEntryNodeId: picked.id },
      { later: markedCopy(picked.id, CHANGED) },
    );
    for (const call of [...talks, ...decisions]) expect(entryPart(call)?.content).toEqual(collins.node(picked.id));
    expect(JSON.stringify([...talks, ...decisions].map((e) => e.data))).not.toContain(CHANGED);
  });

  test("a Collins dispute with no pick decided not judged is accepted, and the pilot is shown what was judged; with a pick, not judged is refused and retried (CG-27; EV-18; feedback-record-checks.ts)", async () => {
    const judged = "I judged how your use of the concept fit the scene's facts.";
    const notJudged = { decision: () => ({ outcome: "not judged", reason: judged }) };
    const unpicked = await debriefed();
    await talkedThrough(
      unpicked,
      { target: J2, option: "collins" },
      { fake: fakeAnthropic({ decision: [notJudged] }) },
    );
    expect(await threadOf(unpicked.pilotId)).toMatchObject({ stands: "decided", decision: judged });

    const picked = await debriefed();
    const { decisions } = await talkedThrough(
      picked,
      { target: J2, option: "collins", collinsEntryNodeId: article().id },
      { fake: fakeAnthropic({ decision: [notJudged] }) },
    );
    expect(decisions.map((c) => [c.retry, "outcome" in c.data ? c.data.outcome : null])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    expect((await threadOf(picked.pilotId)).decision).not.toBe(judged);
  });

  test("a Collins dispute not upheld cites an entry and section of the bundle or of the entry loaded for it; a citation of anything else is refused and retried (CG-12, CG-19, CG-27; EV-18)", async () => {
    const Cited = z.object({ nodeId: z.string(), sections: z.array(z.object({ heading: z.string().nullable() })) });
    const citing =
      (artifact: string, pick: (content: unknown) => z.infer<typeof Cited>) =>
      (body: unknown): object => {
        const entry = pick(partsOf(body).find((p) => p.artifact === artifact)?.content);
        const heading = entry.sections.find((s) => s.heading !== null)?.heading;
        return {
          outcome: "not upheld",
          reason: "The entry says otherwise.",
          citation: { nodeId: entry.nodeId, section: heading ?? "position 1" },
        };
      };
    const inBundle = citing("collins-evidence-bundle", (c) =>
      Cited.parse(z.object({ entries: z.array(z.unknown()) }).parse(c).entries[0]),
    );
    const outside = {
      decision: () => ({
        outcome: "not upheld",
        reason: "The entry says otherwise.",
        citation: { nodeId: article().id, section: "Essence" },
      }),
    };
    const unpicked = await debriefed();
    const { decisions } = await talkedThrough(
      unpicked,
      { target: J2, option: "collins" },
      { fake: fakeAnthropic({ decision: [outside, { decision: inBundle }] }) },
    );
    expect(decisions.map((c) => [c.retry, "outcome" in c.data ? c.data.outcome : null])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    const [refused] = decisions;
    expect(refused !== undefined && "reasons" in refused.data ? refused.data.reasons?.join(" ") : "").toContain(
      "CG-12",
    );

    const picked = await debriefed();
    const fromEntry = citing(ENTRY, (c) => {
      const node = CollinsNode.parse(c);
      return { nodeId: node.id, sections: node.sections };
    });
    const loaded = await talkedThrough(
      picked,
      { target: J2, option: "collins", collinsEntryNodeId: article().id },
      { fake: fakeAnthropic({ decision: [{ decision: fromEntry }] }) },
    );
    expect(loaded.decisions.map((c) => [c.retry, "outcome" in c.data ? c.data.outcome : null])).toEqual([
      [0, "accepted"],
    ]);
  });

  test("the picked entry appears only in that dispute's two contexts: never in another dispute of the flight, the debrief, the Session Analyzer, another flight of the pilot's, or another pilot's (CG-09, CG-27; SC §6.9, §11.4, §16.8)", async () => {
    const MARKED = "PLANTED-PICKED-ENTRY-MARKER";
    const picked = article();
    const copy = markedCopy(picked.id, MARKED);
    const fake = fakeAnthropic();
    const pilotId = newPilot();
    const flight = await debriefed(pilotId);
    const { feedbackId } = await talkedThrough(
      flight,
      { target: J2, option: "collins", collinsEntryNodeId: picked.id },
      { first: copy, fake },
    );
    await talkedThrough(flight, { target: MISSED, option: "collins" }, { first: copy, fake });
    await talkedThrough(flight, { target: J1, option: "factual" }, { first: copy, fake });
    expect(await doneAtTheDebrief(pilotActs(), pilotId)).toMatchObject({ ok: true, value: { left: true } });
    const analyzed = (await queue().fetch<unknown>("session-analyzer", { batchSize: 500 }))
      .map((j) => jobDataOf("session-analyzer", j.data))
      .filter((d) => d.flightId === flight.flightId);
    expect(analyzed).toHaveLength(1);
    for (const job of analyzed) await analyzeSession(servicesWith(fakeAnthropic(), TEXTS, MODELS, copy), job);
    const next = await debriefed(pilotId);
    await talkedThrough(next, { target: J2, option: "collins" }, { first: copy, fake });
    const other = await debriefed();
    await talkedThrough(other, { target: J2, option: "collins" }, { first: copy, fake });

    const records = [...(await store().pilotFlights(pilotId)), ...(await store().pilotFlights(other.pilotId))];
    const calls = records.flat().filter((e) => "context" in e.data);
    expect(calls.some((e) => e.step === "session analyzer")).toBe(true);
    expect(calls.some((e) => e.pilotId === other.pilotId && e.step === "dispute decision")).toBe(true);
    const carrying = calls.filter((e) => JSON.stringify(e.data).includes(MARKED));
    expect(carrying.map((e) => [e.flightId, e.attempt, e.step, e.turnIndex, e.retry])).toEqual([
      [flight.flightId, feedbackId, "dispute talk", 1, 0],
      [flight.flightId, feedbackId, "dispute talk", 3, 0],
      [flight.flightId, feedbackId, "dispute decision", 0, 0],
    ]);
    const requests = fake.requests.filter((r) => JSON.stringify(r.body).includes(MARKED));
    expect(requests.map((r) => r.role)).toEqual(["talk", "talk", "decision"]);
  });
});
