// SC §12.3, §16.6; MVP §5, *Disputes*; MVP §11, *How the application runs*, *The Run Harness*, L2, L3; EV-15 to EV-18; IF-19 to IF-21, IF-23 to IF-26; evaluator-input-contract.ts; feedback-record.schema.ts
import { createHash } from "node:crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { z } from "zod/v4";
import { COLLINS_RESPONSE_SCHEMA_VERSION } from "@/authored/collins-response.schema";
import { CollinsNode } from "@/authored/collins.schema";
import { EVALUATION_REPORT_SCHEMA_VERSION, type EvaluationReport } from "@/authored/evaluation-report.schema";
import {
  EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT,
  EVALUATOR_DISPUTE_TALK_INPUT_CONTRACT,
  TALK_TEXTS,
} from "@/authored/evaluator-input-contract";
import {
  DebriefAbout,
  DECISION_OUTCOMES,
  DisputeDecisionOutput,
  DisputeTalkOutput,
  FEEDBACK_RECORD_SCHEMA_VERSION,
  FeedbackOpened,
  PILOT_OPTIONS,
} from "@/authored/feedback-record.schema";
import { FlightEvent, keyOf, type FlightRecord } from "@/authored/flight-record.schema";
import type { Stamp } from "@/authored/stamp.schema";
import type { AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import type { Collins } from "./collins";
import { assembleContext, producedWithOf, type Context, type Sources } from "./context-assembler";
import { closeDebrief, debriefOf, debriefSources, reportSources } from "./debrief";
import { checkEvaluationReport, pilotView, type PilotView } from "./evaluation-report-checks";
import { checkFeedbackRecord } from "./feedback-record-checks";
import { flightOf, flightRecordStore, jobFlight, keyAt, written, type FlightRecordStore } from "./flight-record-store";
import { evaluationReports, feedbackRecord } from "./flight-record-views";
import { generate, type GenerateServices, type Generation } from "./generate";
import { jobDataOf, type JobQueue } from "./jobs";
import { firstCallChoice, type ModelChoice, type Models } from "./models";
import { notOk, ok, reasonsOf, notOkWith, type Result } from "./result";
import { MODEL_CALL_ATTEMPTS, nextRequest, retried } from "./retry";
import { holdsSection } from "./session-evidence-checks";
import { isTalking, type ThreadStands } from "./thread-stands";

export interface DisputeServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
  collins: Collins;
}

interface PilotActServices {
  store: FlightRecordStore;
  clockAndIds: ClockAndIds;
}

interface QueuedActServices {
  pool: Pool;
  queue: JobQueue;
  clockAndIds: ClockAndIds;
}

type OptionId = keyof typeof PILOT_OPTIONS;

const isOption = (option: unknown): option is OptionId => typeof option === "string" && option in PILOT_OPTIONS;

// IF-21; feedback-record.schema.ts, `PILOT_OPTIONS`: the options that open a dispute, not experience feedback
const DISPUTE_OPTIONS: OptionId[] = Object.keys(PILOT_OPTIONS)
  .filter(isOption)
  .filter((o) => PILOT_OPTIONS[o].disputeType !== "experience authority");
const DisputeOption = z.custom<OptionId>((o) => isOption(o) && DISPUTE_OPTIONS.includes(o));

// IF-20: one judgment, or the debrief as a whole, as what the pilot pressed: the route, the judged-against block, or what the debrief missed
export const DisputeTarget = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("judgment"), judgmentId: z.string().min(1) }).strict(),
  z.object({ kind: z.literal("debrief"), about: DebriefAbout }).strict(),
]);
export type DisputeTarget = z.infer<typeof DisputeTarget>;

// IF-21, IF-22: what the pilot sends with `dispute.start`
export const DisputeOpening = z
  .object({
    target: DisputeTarget,
    option: DisputeOption,
    pilotText: z.string().optional(),
    collinsEntryNodeId: z.string().min(1).optional(),
  })
  .strict();

// IF-24, IF-25: what the screen shows of one dispute, and nothing of its outcome
export interface Thread {
  feedbackId: string;
  target: DisputeTarget;
  option: OptionId;
  pilotText?: string;
  turns: { speaker: "pilot" | "evaluator"; turnIndex: number; text: string }[];
  stands: ThreadStands;
  decision?: string;
}

// IF-18, IF-24 to IF-26
export interface DisputesView {
  flightId: string;
  corrected?: { feedbackId: string; view: PilotView };
  threads: Thread[];
}

// IF-24
export interface TalkSink {
  words(words: string): void;
  restart(): void;
}

// IF-29; MVP §11, *How the application runs*
interface Moment {
  now: string;
  replyTimeoutMilliseconds: number;
}

type OpenedEvent = Extract<FlightEvent, { step: "feedback opened" }>;
type TalkEvent = Extract<FlightEvent, { step: "dispute talk" }>;
type DecisionEvent = Extract<FlightEvent, { step: "dispute decision" }>;

// MVP §11, *The Run Harness*
const SECOND_USED_OUTPUT = "a second used output at this turn";

// IF-23, IF-26: one feedback ID for one option about one target, so that a second open builds the same key
function feedbackIdOf(flightId: string, target: DisputeTarget, option: OptionId): string {
  const about = target.kind === "judgment" ? ["judgment", target.judgmentId] : ["debrief", target.about];
  const hex = createHash("sha256")
    .update(JSON.stringify([flightId, ...about, PILOT_OPTIONS[option].disputeType]))
    .digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join("-");
}

// feedback-record.schema.ts, `Target`: a dispute answers one report
function answeredBy(opened: OpenedEvent): string {
  const { target } = opened.data;
  if (target.kind === "flight") throw new Error("experience feedback answers no report");
  return target.evaluationReportId;
}

const isUsed = (e: { data: { outcome: string } }) => e.data.outcome === "accepted";

const openings = (record: FlightRecord) =>
  record.filter((e): e is OpenedEvent => e.step === "feedback opened" && e.data.disputeType !== "experience authority");
const talkCalls = (record: FlightRecord, feedbackId: string) =>
  record.filter((e): e is TalkEvent => e.step === "dispute talk" && e.attempt === feedbackId);
const decisionCalls = (record: FlightRecord, feedbackId: string) =>
  record
    .filter((e): e is DecisionEvent => e.step === "dispute decision" && e.attempt === feedbackId)
    .sort((a, b) => a.retry - b.retry);

// IF-13; MVP §11, *The Run Harness*: a request the API refuses outright cannot succeed on a retry
const cannotSucceed = (last: { data: { outcome: string; error?: { retryable: boolean } } } | undefined) =>
  last?.data.outcome === "failed" && last.data.error?.retryable === false;

// MVP §11, *The Run Harness*: a request of three attempts ran out, or one cannot succeed
const ranOut = (last: { retry: number; data: { outcome: string; error?: { retryable: boolean } } } | undefined) =>
  last !== undefined &&
  ((last.data.outcome === "failed" && last.data.error?.retryable === false) ||
    (last.data.outcome !== "accepted" && (last.retry + 1) % MODEL_CALL_ATTEMPTS === 0));

// EV-15: the talk ends by the pilot's *talk ended*, or by the Evaluator's `endsTalk`
const talkEnded = (record: FlightRecord, feedbackId: string) =>
  record.some((e) => e.step === "talk ended" && e.attempt === feedbackId) ||
  talkCalls(record, feedbackId).some((e) => isUsed(e) && DisputeTalkOutput.parse(e.data.output).endsTalk === true);

const decisionsMade = (record: FlightRecord, feedbackId: string) =>
  record.filter((e) => (e.step === "dispute decision" || e.step === "decision failed") && e.attempt === feedbackId);

// IF-25; MVP §11, *The Run Harness*
const decisionJobFailedSinceLastCall = (record: FlightRecord, feedbackId: string) => {
  const made = decisionsMade(record, feedbackId);
  return made.at(-1)?.step === "decision failed";
};

// IF-24, IF-25, IF-29; MVP §11, *The Run Harness*
function threadOf(record: FlightRecord, opened: OpenedEvent, moment: Moment | undefined): Thread {
  const feedbackId = opened.attempt;
  const { target, option, pilotText } = opened.data;
  const talk = talkCalls(record, feedbackId);
  const turns = [
    ...talk.filter(isUsed).map((e) => ({
      speaker: "evaluator" as const,
      turnIndex: e.turnIndex,
      text: DisputeTalkOutput.parse(e.data.output).text,
    })),
    ...record.flatMap((e) =>
      e.step === "pilot dispute turn" && e.attempt === feedbackId
        ? [{ speaker: "pilot" as const, turnIndex: e.turnIndex, text: e.data.text }]
        : [],
    ),
  ].sort((a, b) => a.turnIndex - b.turnIndex);
  if (target.kind === "flight") throw new Error("experience feedback opens no thread");
  const thread = {
    feedbackId,
    target:
      target.kind === "judgment"
        ? { kind: "judgment" as const, judgmentId: target.judgmentId }
        : { kind: "debrief" as const, about: target.about },
    option,
    ...(pilotText === undefined ? {} : { pilotText }),
    turns,
  };
  const decided = decisionCalls(record, feedbackId);
  const used = decided.find(isUsed);
  if (used !== undefined)
    return { ...thread, stands: "decided", decision: DisputeDecisionOutput.parse(used.data.output).reason };
  if (talkEnded(record, feedbackId))
    return {
      ...thread,
      stands:
        ranOut(decided.at(-1)) || decisionJobFailedSinceLastCall(record, feedbackId) ? "decision failed" : "deciding",
    };
  const last = turns.at(-1);
  if (last?.speaker === "evaluator") return { ...thread, stands: "pilot" };
  const next = (last?.turnIndex ?? 0) + 1;
  const attempts = talk.filter((e) => e.turnIndex === next).sort((a, b) => a.retry - b.retry);
  if (cannotSucceed(attempts.at(-1))) return { ...thread, stands: "talk cannot continue" };
  if (ranOut(attempts.at(-1))) return { ...thread, stands: "talk failed" };
  if (moment === undefined) return { ...thread, stands: "evaluator" };
  const asked = record.filter(
    (e) =>
      e.attempt === feedbackId &&
      ((e.step === "pilot dispute turn" && e.turnIndex === next - 1) || (next === 1 && e.step === "feedback opened")),
  );
  const latest = Math.max(...[...asked, ...attempts].map((e) => Date.parse(e.at)));
  return {
    ...thread,
    stands: Date.parse(moment.now) - latest > moment.replyTimeoutMilliseconds ? "talk failed" : "evaluator",
  };
}

const threadsOf = (record: FlightRecord, moment?: Moment) => openings(record).map((o) => threadOf(record, o, moment));

// MVP §5: a corrected report is added beside the one it corrects; the latest stands in its place
const currentReport = (record: FlightRecord): EvaluationReport => {
  const report = evaluationReports(record).at(-1);
  if (report === undefined) throw new Error("a shown debrief gives no report");
  return report;
};

// IF-18, IF-24 to IF-26: rebuilt from the flight record
async function shownDebrief(
  store: FlightRecordStore,
  pilotId: string,
): Promise<{ flightId: string; record: FlightRecord } | undefined> {
  const debrief = await debriefOf(store, pilotId);
  if (debrief?.stands !== "shown") return undefined;
  return { flightId: debrief.flightId, record: await store.flight(pilotId, debrief.flightId) };
}

// IF-18, IF-24 to IF-26, IF-29
export async function disputesOf(
  store: FlightRecordStore,
  pilotId: string,
  moment?: Moment,
): Promise<DisputesView | undefined> {
  const shown = await shownDebrief(store, pilotId);
  if (shown === undefined) return undefined;
  const { flightId, record } = shown;
  const report = currentReport(record);
  return {
    flightId,
    ...(report.corrects === undefined
      ? {}
      : { corrected: { feedbackId: report.corrects.feedbackId, view: pilotView(report) } }),
    threads: threadsOf(record, moment),
  };
}

// IF-20, IF-21, IF-23, IF-24, IF-26: `dispute.start` records *feedback opened*; a second open builds the same key and is refused
export async function openDispute(
  { store, clockAndIds, collins }: PilotActServices & { collins: Collins },
  pilotId: string,
  opening: z.infer<typeof DisputeOpening>,
): Promise<Result<{ flightId: string; feedbackId: string }>> {
  const shown = await shownDebrief(store, pilotId);
  if (shown === undefined) return notOk("no debrief stands shown");
  const { flightId, record } = shown;
  if (threadsOf(record).some(isTalking)) return notOk("a conversation is already open");
  const report = currentReport(record);
  const { target, option, pilotText, collinsEntryNodeId } = opening;
  if (target.kind === "judgment" && !report.judgments.some((j) => j.id === target.judgmentId))
    return notOk(`judgment "${target.judgmentId}" is not in the debrief`);
  // IF-22; CG-27: a pick names a node of the copy
  if (collinsEntryNodeId !== undefined && collins.node(collinsEntryNodeId) === undefined)
    return notOk(`the picked entry "${collinsEntryNodeId}" is not in the copy`);
  const feedbackId = feedbackIdOf(flightId, target, option);
  const data = FeedbackOpened.parse({
    option,
    ...PILOT_OPTIONS[option],
    target: { ...target, evaluationReportId: report.id },
    ...(pilotText === undefined || pilotText.trim() === "" ? {} : { pilotText }),
    ...(collinsEntryNodeId === undefined ? {} : { collinsEntryNodeId }),
  });
  const at = clockAndIds.now();
  const checked = checkFeedbackRecord(
    [...feedbackRecord(record), { kind: "opened", feedbackId, flightId, pilotId, at, ...data }],
    reportsOf(evaluationReports(record)),
  );
  if (!checked.ok) return notOkWith(checked.reasons);
  const event = FlightEvent.parse({
    ...keyAt(flightId, "feedback opened", { attempt: feedbackId }),
    pilotId,
    at,
    data,
  });
  const stands = await written(store, event);
  if (!stands.ok || !stands.value.added) return notOk("the conversation is already open");
  return ok({ flightId, feedbackId });
}

// IF-24: the pilot's turn, keyed by its index in the talk's one sequence
export async function sendDisputeTurn(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
  text: string,
): Promise<Result<{ flightId: string; feedbackId: string; turnIndex: number }>> {
  if (text.trim() === "") return notOk("the turn is blank");
  const shown = await shownDebrief(store, pilotId);
  if (shown === undefined) return notOk("no debrief stands shown");
  const thread = threadsOf(shown.record).find((t) => t.stands === "pilot");
  if (thread === undefined) return notOk("it is not the pilot's turn in a conversation");
  const turnIndex = (thread.turns.at(-1)?.turnIndex ?? 0) + 1;
  const key = keyAt(shown.flightId, "pilot dispute turn", { attempt: thread.feedbackId, turnIndex });
  const event = FlightEvent.parse({ ...key, pilotId, at: clockAndIds.now(), data: { text } });
  const stands = await written(store, event);
  if (!stands.ok || !stands.value.added) return notOk("the turn is already written");
  return ok({ flightId: shown.flightId, feedbackId: thread.feedbackId, turnIndex: turnIndex + 1 });
}

// evaluator-input-contract.ts, `collins-entry-for-dispute`
const ENTRY = "collins-entry-for-dispute" as const;

const Parts = z.array(z.object({ artifact: z.string(), version: z.string(), content: z.unknown() }));

// MVP §11, *How the application runs*: an open talk keeps its texts (evaluator-input-contract.ts, `TALK_TEXTS`), and the model and effort of its first call
function firstTalkCall(record: FlightRecord, feedbackId: string): { kept: Sources; model: ModelChoice } | undefined {
  const [first] = talkCalls(record, feedbackId);
  if (first === undefined) return undefined;
  const parsed = Parts.safeParse(Reflect.get(Object(first.data.context), "parts"));
  if (!parsed.success) throw new Error("the talk's first call keeps no context parts");
  const kept: Sources = {};
  for (const part of parsed.data) {
    const artifact = [...TALK_TEXTS, ENTRY].find((a) => a === part.artifact);
    if (artifact !== undefined) kept[artifact] = { version: part.version, content: part.content };
  }
  return { kept, model: firstCallChoice(first.data) };
}

const CONVERSATION_STEPS = ["feedback opened", "pilot dispute turn", "dispute talk", "talk ended"];

// CG-27; collins-grounding-policy.md, Part 4: the entry the pilot picked, loaded whole where the bundle holds no entry for it; as recorded, from the talk's first call once it has one
function pickedEntry(record: FlightRecord, feedbackId: string, collins: Collins): Sources {
  const kept = firstTalkCall(record, feedbackId)?.kept[ENTRY];
  if (kept !== undefined) return { [ENTRY]: kept };
  const nodeId = openings(record).find((o) => o.attempt === feedbackId)?.data.collinsEntryNodeId;
  if (nodeId === undefined) return {};
  const bundle = record.find((e) => e.step === "bundle");
  if (bundle?.step !== "bundle") throw new Error("the dispute finds no bundle in the record");
  if (bundle.data.entries.some((e) => e.nodeId === nodeId)) return {};
  const node = collins.node(nodeId);
  if (node === undefined) throw new Error(`the picked entry ${nodeId} is not in the copy`);
  return { [ENTRY]: { version: `collins copy ${String(collins.manifest.version)}, node ${nodeId}`, content: node } };
}

// evaluator-input-contract.ts, `DISPUTE`; INPUT_ARTIFACT_SOURCES
function disputeSources(record: FlightRecord, feedbackId: string): Sources {
  const opened = openings(record).find((o) => o.attempt === feedbackId);
  if (opened === undefined) throw new Error("no dispute is opened at this feedback ID");
  const answered = evaluationReports(record).find((r) => r.id === answeredBy(opened));
  if (answered === undefined) throw new Error("the dispute answers no report in the record");
  const conversation = record.filter((e) => e.attempt === feedbackId && CONVERSATION_STEPS.includes(e.step));
  const last = conversation.at(-1);
  if (last === undefined) throw new Error("the dispute holds no conversation");
  return {
    "evaluation-report": { version: answered.id, content: answered },
    "dispute-conversation": {
      version: keyOf(last),
      content: feedbackRecord(record).filter((p) => p.feedbackId === feedbackId),
    },
    "feedback-record-schema": {
      version: `feedback-record.schema ${FEEDBACK_RECORD_SCHEMA_VERSION}, evaluation-report.schema ${EVALUATION_REPORT_SCHEMA_VERSION}, collins-response.schema ${COLLINS_RESPONSE_SCHEMA_VERSION}`,
      content: {
        disputeTalkOutput: z.toJSONSchema(DisputeTalkOutput),
        disputeDecisionOutput: z.toJSONSchema(DisputeDecisionOutput),
        decisionOutcomes: DECISION_OUTCOMES,
      },
    },
  };
}

// SC §6.9, §11.4: the dispute talk's context for one turn
function talkContext(
  { texts, models, collins }: Pick<DisputeServices, "texts" | "models" | "collins">,
  record: FlightRecord,
  feedbackId: string,
): { context: Context; model: ModelChoice } {
  const { "evaluation-report-schema": _schema, ...flight } = debriefSources(texts, record);
  const first = firstTalkCall(record, feedbackId);
  const context = assembleContext(EVALUATOR_DISPUTE_TALK_INPUT_CONTRACT, {
    ...flight,
    ...first?.kept,
    ...disputeSources(record, feedbackId),
    ...pickedEntry(record, feedbackId, collins),
  });
  if (!context.ok) throw new Error(`the dispute talk's context cannot be assembled: ${context.reasons.join("; ")}`);
  return { context: context.value, model: first?.model ?? models.Evaluator };
}

// SC §6.9, §11.4: the dispute decision's context, every text current
function decisionContext(
  { texts, collins }: Pick<DisputeServices, "texts" | "collins">,
  record: FlightRecord,
  feedbackId: string,
): Context {
  const context = assembleContext(EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT, {
    ...debriefSources(texts, record),
    ...disputeSources(record, feedbackId),
    ...pickedEntry(record, feedbackId, collins),
  });
  if (!context.ok) throw new Error(`the dispute decision's context cannot be assembled: ${context.reasons.join("; ")}`);
  return context.value;
}

// EV-15, EV-16; IF-12, IF-24; MVP §11, *How the application runs*: a talk turn streams in the request that asked for it, and a turn that ends the talk queues the decision; try again starts at a later retry
export async function talkTurn(
  services: DisputeServices & { queue: JobQueue },
  pilotId: string,
  flightId: string,
  feedbackId: string,
  turnIndex: number,
  sink: TalkSink,
  first = 0,
): Promise<Generation<DisputeTalkOutput>> {
  let shown = false;
  const taken = async () =>
    talkCalls(await services.store.flight(pilotId, flightId), feedbackId).some(
      (e) => e.turnIndex === turnIndex && isUsed(e),
    );
  return retried<DisputeTalkOutput>(async (retry, previous) => {
    if (previous !== undefined && (await taken())) return previous;
    if (shown) sink.restart();
    shown = false;
    const record = await services.store.flight(pilotId, flightId);
    const { context, model } = talkContext(services, record, feedbackId);
    return generate(services, {
      pilotId,
      key: keyAt(flightId, "dispute talk", { attempt: feedbackId, turnIndex, retry }),
      component: "Evaluator",
      contract: EVALUATOR_DISPUTE_TALK_INPUT_CONTRACT,
      context,
      model,
      output: { name: "DisputeTalkOutput", version: FEEDBACK_RECORD_SCHEMA_VERSION, schema: DisputeTalkOutput },
      whenUsed: async (output, connection) => {
        if (output.endsTalk === true)
          await services.queue.send("dispute-decision", { flightId, feedbackId, retry: 0 }, connection);
      },
      streamed: {
        words: "text",
        sendWords: (words) => {
          shown = true;
          sink.words(words);
        },
        taken: { check: taken, reason: SECOND_USED_OUTPUT },
      },
    });
  }, first);
}

// IF-12, IF-29: try again writes no event; the next talk attempt, at the same turn under a new key, is its trace
export async function tryAgainTalk(
  { store, clockAndIds, replyTimeoutMilliseconds }: PilotActServices & { replyTimeoutMilliseconds: number },
  pilotId: string,
): Promise<Result<{ flightId: string; feedbackId: string; turnIndex: number; retry: number }>> {
  const shown = await shownDebrief(store, pilotId);
  if (shown === undefined) return notOk("no debrief stands shown");
  const { flightId, record } = shown;
  const thread = threadsOf(record, { now: clockAndIds.now(), replyTimeoutMilliseconds }).find(
    (t) => t.stands === "talk failed",
  );
  if (thread === undefined) return notOk("no talk turn waits for the pilot to try again");
  const { feedbackId } = thread;
  const turnIndex = (thread.turns.at(-1)?.turnIndex ?? 0) + 1;
  const retry = nextRequest(talkCalls(record, feedbackId).filter((e) => e.turnIndex === turnIndex));
  return ok({ flightId, feedbackId, turnIndex, retry });
}

// IF-25; EV-15: `dispute.im-done` records *talk ended*, and the decision's job is queued in the same transaction
export async function endTalk(
  { pool, queue, clockAndIds }: QueuedActServices,
  pilotId: string,
): Promise<Result<{ flightId: string; feedbackId: string }>> {
  const client = await pool.connect();
  return drizzle(client)
    .transaction(async (tx): Promise<Result<{ flightId: string; feedbackId: string }>> => {
      const store = flightRecordStore(tx);
      const shown = await shownDebrief(store, pilotId);
      if (shown === undefined) return notOk("no debrief stands shown");
      const thread = threadsOf(shown.record).find(isTalking);
      if (thread === undefined) return notOk("no conversation is being talked through");
      const { flightId } = shown;
      const { feedbackId } = thread;
      const event = FlightEvent.parse({
        ...keyAt(flightId, "talk ended", { attempt: feedbackId }),
        pilotId,
        at: clockAndIds.now(),
        data: {},
      });
      if (!(await store.append(event)).ok) return ok({ flightId, feedbackId });
      await queue.send(
        "dispute-decision",
        { flightId, feedbackId, retry: 0 },
        { executeSql: (text, values) => client.query(text, values) },
      );
      return ok({ flightId, feedbackId });
    })
    .finally(() => {
      client.release();
    });
}

// IF-19: `debrief.done` first ends an open talk, and shows its decision; a second `debrief.done` leaves
export async function doneAtTheDebrief(
  services: QueuedActServices & { store: FlightRecordStore },
  pilotId: string,
): Promise<Result<{ flightId: string; left: boolean }>> {
  const shown = await shownDebrief(services.store, pilotId);
  if (shown !== undefined && threadsOf(shown.record).some(isTalking)) {
    const ended = await endTalk(services, pilotId);
    return ended.ok ? ok({ flightId: ended.value.flightId, left: false }) : ended;
  }
  const closed = await closeDebrief(services, pilotId);
  return closed.ok ? ok({ ...closed.value, left: true }) : closed;
}

// feedback-record-checks.ts, `FeedbackSources`
const reportsOf = (reports: readonly EvaluationReport[]) => ({
  reports: new Map(
    reports.map((r) => [
      r.id,
      {
        judgmentIds: new Set(r.judgments.map((j) => j.id)),
        ...(r.corrects === undefined ? {} : { correctsFeedbackId: r.corrects.feedbackId }),
      },
    ]),
  ),
});

// EV-17, EV-18; MVP §5: the outcomes the type allows, a Collins citation, and a corrected report that passes every check a debrief does
function decisionReasons(
  decision: DisputeDecisionOutput,
  record: FlightRecord,
  feedbackId: string,
  at: { key: string; now: string; stamp: Stamp },
  cited: readonly { nodeId: string; sections: readonly { heading: string | null }[] }[],
): string[] {
  const opened = openings(record).find((o) => o.attempt === feedbackId);
  if (opened === undefined) throw new Error("no dispute is opened at this feedback ID");
  const { correctedReport, ...decided } = decision;
  const reports = evaluationReports(record);
  const flightId = opened.flightId;
  const reasons: string[] = [];
  const { citation } = decided;
  if (citation !== undefined) {
    const entry = cited.find((e) => e.nodeId === citation.nodeId);
    if (entry === undefined)
      reasons.push(
        `EV-18: the citation's entry "${citation.nodeId}" is neither in the bundle nor the entry loaded (CG-12, CG-27)`,
      );
    else if (!holdsSection(entry.sections, citation.section))
      reasons.push(`EV-18: the cited entry holds no section "${citation.section}" (CG-12, CG-19)`);
  }
  if (correctedReport !== undefined) {
    const report = {
      id: at.key,
      flightId,
      corrects: { evaluationReportId: answeredBy(opened), feedbackId },
      ...correctedReport,
    };
    const checked = checkEvaluationReport(report, reportSources(record));
    reasons.push(...reasonsOf(checked));
    if (checked.ok) reports.push(checked.value);
  }
  const part = {
    kind: "decision",
    feedbackId,
    at: at.now,
    stamp: at.stamp,
    ...decided,
    ...(correctedReport === undefined ? {} : { correctedReportId: at.key }),
  };
  reasons.push(...reasonsOf(checkFeedbackRecord([...feedbackRecord(record), part], reportsOf(reports))));
  return reasons;
}

// EV-17; IF-25; MVP §11, *The Run Harness*, L2, L3: one job decides a dispute once; a re-run finds each attempt at its key
export async function decideDispute(services: DisputeServices, data: unknown): Promise<void> {
  const { flightId, feedbackId, retry: first } = jobDataOf("dispute-decision", data);
  const { pilotId, record } = await jobFlight(services.store, flightId, "dispute-decision");
  if (decisionCalls(record, feedbackId).some(isUsed)) return;
  if (!talkEnded(record, feedbackId)) throw new Error("a dispute-decision job points at a talk that has not ended");
  const context = decisionContext(services, record, feedbackId);
  const bundle = record.find((e) => e.step === "bundle");
  if (bundle?.step !== "bundle") throw new Error("the dispute finds no bundle in the record");
  const loaded = CollinsNode.safeParse(pickedEntry(record, feedbackId, services.collins)[ENTRY]?.content);
  const cited = [
    ...bundle.data.entries,
    ...(loaded.success ? [{ nodeId: loaded.data.id, sections: loaded.data.sections }] : []),
  ];
  const model = services.models.Evaluator;
  const stamp: Stamp = {
    component: "Evaluator",
    model: model.model,
    effort: model.effort,
    producedWith: producedWithOf(EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT, context.parts),
  };
  await retried(
    (retry) =>
      generate(services, {
        pilotId,
        key: keyAt(flightId, "dispute decision", { attempt: feedbackId, retry }),
        component: "Evaluator",
        contract: EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT,
        context,
        model,
        output: {
          name: "DisputeDecisionOutput",
          version: FEEDBACK_RECORD_SCHEMA_VERSION,
          schema: DisputeDecisionOutput,
          check: (decision) =>
            decisionReasons(
              decision,
              record,
              feedbackId,
              {
                key: keyOf(keyAt(flightId, "dispute decision", { attempt: feedbackId, retry })),
                now: services.clockAndIds.now(),
                stamp,
              },
              cited,
            ),
        },
      }),
    first,
  );
}

// IF-25; MVP §11, *The Run Harness*: the decision job's dead letter writes *decision failed* once for each job, never after the decision was accepted
export async function decisionFailed({ store, clockAndIds }: PilotActServices, data: unknown): Promise<void> {
  const { flightId, feedbackId, retry = 0 } = jobDataOf("decision-failed", data);
  const { pilotId, record } = await jobFlight(store, flightId, "failed dispute-decision");
  if (decisionCalls(record, feedbackId).some(isUsed)) return;
  const event = FlightEvent.parse({
    ...keyAt(flightId, "decision failed", { attempt: feedbackId, retry }),
    pilotId,
    at: clockAndIds.now(),
    data: {},
  });
  const stands = await written(store, event);
  if (!stands.ok) throw new Error(`*decision failed* was not written: ${stands.reasons.join("; ")}`);
}

// IF-25: `failure.try-again` writes no event; the job continues the retry count at the same step under a new key
export async function tryAgainDecision(
  { store, queue }: { store: FlightRecordStore; queue: JobQueue },
  pilotId: string,
): Promise<Result<{ flightId: string; feedbackId: string }>> {
  const shown = await shownDebrief(store, pilotId);
  if (shown === undefined) return notOk("no debrief stands shown");
  const thread = threadsOf(shown.record).find((t) => t.stands === "decision failed");
  if (thread === undefined) return notOk("no decision has failed");
  const retry = nextRequest(decisionsMade(shown.record, thread.feedbackId));
  await queue.send("dispute-decision", { flightId: shown.flightId, feedbackId: thread.feedbackId, retry });
  return ok({ flightId: shown.flightId, feedbackId: thread.feedbackId });
}

// IF-18; flight-record.schema.ts, `debrief shown`: the corrected debrief, with its dispute as the attempt; a second call at the same key adds nothing
export async function recordCorrectedDebriefShown(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const view = await disputesOf(store, pilotId);
  if (view?.corrected === undefined) return notOk("no corrected debrief stands");
  const key = keyAt(view.flightId, "debrief shown", { attempt: view.corrected.feedbackId });
  return flightOf(await written(store, FlightEvent.parse({ ...key, pilotId, at: clockAndIds.now(), data: {} })));
}
