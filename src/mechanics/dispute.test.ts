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
