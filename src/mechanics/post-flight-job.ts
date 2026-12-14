import { FlightEvent, type FlightRecord, type MODEL_CALL_STEPS, type Step } from "@/authored/flight-record.schema";
import type { ClockAndIds } from "./clock-and-ids";
import { jobFlight, keyAt, written, type FlightRecordStore } from "./flight-record-store";
import type { GenerateServices } from "./generate";
import { jobDataOf, POST_FLIGHT_DEAD_LETTERS, type JobQueue, type PostFlightJobName } from "./jobs";
import { MODEL_CALL_ATTEMPTS, nextRequest } from "./retry";

type ModelStep = keyof typeof MODEL_CALL_STEPS;
type CallEvent = Extract<FlightEvent, { step: ModelStep }>;

// MVP §11, *The Run Harness*
export interface PostFlightJob {
  job: PostFlightJobName;
  step: ModelStep;
  failed: Step;
  movedOn?: Step;
}

export interface DisputeKey {
  feedbackId?: string;
}

export interface JobAt extends DisputeKey {
  flightId: string;
}

export interface PilotActServices {
  store: FlightRecordStore;
  clockAndIds: ClockAndIds;
}

export type JobStands = "writing" | "shown" | "failed" | "cannot";

// MVP §11, *The Run Harness*; IF-17
export const DEBRIEF = {
  job: "debrief",
  step: "evaluator",
  failed: "debrief failed",
  movedOn: "debrief shown",
} as const satisfies PostFlightJob;

// MVP §11, *The Run Harness*; IF-35, IF-36
export const CONSOLIDATION = {
  job: "consolidation",
  step: "consolidator",
  failed: "consolidation failed",
  movedOn: "consolidation closed",
} as const satisfies PostFlightJob;

// flight-record.schema.ts, `KEY_PARTS`
const keyAttempt = ({ feedbackId = "" }: DisputeKey) => feedbackId;

const calls = (form: PostFlightJob, record: FlightRecord, at: DisputeKey) =>
  record
    .filter((e): e is CallEvent => e.step === form.step && e.attempt === keyAttempt(at))
    .sort((a, b) => a.retry - b.retry);

const callsAndFailures = (form: PostFlightJob, record: FlightRecord, at: DisputeKey) =>
  record.filter((e) => (e.step === form.step || e.step === form.failed) && e.attempt === keyAttempt(at));

export const acceptedCall = (form: PostFlightJob, record: FlightRecord, at: DisputeKey = {}): CallEvent | undefined =>
  calls(form, record, at).find((e) => e.data.outcome === "accepted");

// IF-17, IF-25, IF-36
export function jobStands(form: PostFlightJob, record: FlightRecord, at: DisputeKey = {}): JobStands {
  if (acceptedCall(form, record, at) !== undefined) return "shown";
  const last = calls(form, record, at).at(-1);
  if (last?.data.outcome === "failed" && last.data.error?.retryable === false) return "cannot";
  if (callsAndFailures(form, record, at).at(-1)?.step === form.failed) return "failed";
  if (last !== undefined && (last.retry + 1) % MODEL_CALL_ATTEMPTS === 0) return "failed";
  return "writing";
}

// MVP §11, *The Run Harness*
export async function writeJobFailed(
  form: PostFlightJob,
  { store, clockAndIds }: Pick<GenerateServices, "store" | "clockAndIds">,
  data: unknown,
): Promise<void> {
  const parsed = jobDataOf(POST_FLIGHT_DEAD_LETTERS[form.job], data);
  const { flightId, retry = 0 } = parsed;
  const at: JobAt = "feedbackId" in parsed ? { flightId, feedbackId: parsed.feedbackId } : { flightId };
  const { pilotId, record } = await jobFlight(store, flightId, `failed ${form.job}`);
  if (acceptedCall(form, record, at) !== undefined || record.some((e) => e.step === form.movedOn)) return;
  const event = FlightEvent.parse({
    ...keyAt(flightId, form.failed, { attempt: keyAttempt(at), retry }),
    pilotId,
    at: clockAndIds.now(),
    data: {},
  });
  const stands = await written(store, event);
  if (!stands.ok) throw new Error(`*${form.failed}* was not written: ${stands.reasons.join("; ")}`);
}

// MVP §11, *The Run Harness*; IF-29
export const nextRetry = (form: PostFlightJob, record: FlightRecord, at: DisputeKey = {}): number =>
  nextRequest(callsAndFailures(form, record, at));

// MVP §11, *The Run Harness*
export async function queueAgain(form: PostFlightJob, queue: JobQueue, record: FlightRecord, at: JobAt): Promise<void> {
  await queue.send(form.job, jobDataOf(form.job, { ...at, retry: nextRetry(form, record, at) }));
}

export const hasUsedReport = (record: FlightRecord): boolean => acceptedCall(DEBRIEF, record) !== undefined;

// IF-35, IF-36
export function asMovedOn(record: FlightRecord): FlightRecord {
  const closed = record.findIndex((e) => e.step === CONSOLIDATION.movedOn);
  return closed === -1 ? record : record.slice(0, closed + 1);
}

// IF-35; the flight-record schema
export const owesConsolidationClosed = (record: FlightRecord): boolean =>
  !record.some((e) => e.step === CONSOLIDATION.movedOn) &&
  record.some((e) => e.step === CONSOLIDATION.step || e.step === CONSOLIDATION.failed);
