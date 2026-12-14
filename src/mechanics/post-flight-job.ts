import { FlightEvent, type FlightRecord, type MODEL_CALL_STEPS, type Step } from "@/authored/flight-record.schema";
import type { ClockAndIds } from "./clock-and-ids";
import { jobFlight, keyAt, written, type FlightRecordStore } from "./flight-record-store";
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

export interface InRecord {
  feedbackId?: string;
}

export interface JobAt extends InRecord {
  flightId: string;
}

export type JobStands = "writing" | "shown" | "failed" | "cannot";

// flight-record.schema.ts, `KEY_PARTS`
const attemptOf = ({ feedbackId = "" }: InRecord) => feedbackId;

const calls = (form: PostFlightJob, record: FlightRecord, at: InRecord) =>
  record
    .filter((e): e is CallEvent => e.step === form.step && e.attempt === attemptOf(at))
    .sort((a, b) => a.retry - b.retry);

const made = (form: PostFlightJob, record: FlightRecord, at: InRecord) =>
  record.filter((e) => (e.step === form.step || e.step === form.failed) && e.attempt === attemptOf(at));

export const acceptedCall = (form: PostFlightJob, record: FlightRecord, at: InRecord = {}): CallEvent | undefined =>
  calls(form, record, at).find((e) => e.data.outcome === "accepted");

// IF-17, IF-25, IF-36
export function jobStands(form: PostFlightJob, record: FlightRecord, at: InRecord = {}): JobStands {
  if (acceptedCall(form, record, at) !== undefined) return "shown";
  const last = calls(form, record, at).at(-1);
  if (last?.data.outcome === "failed" && last.data.error?.retryable === false) return "cannot";
  if (made(form, record, at).at(-1)?.step === form.failed) return "failed";
  if (last !== undefined && (last.retry + 1) % MODEL_CALL_ATTEMPTS === 0) return "failed";
  return "writing";
}

// MVP §11, *The Run Harness*
export async function writeJobFailed(
  form: PostFlightJob,
  { store, clockAndIds }: { store: FlightRecordStore; clockAndIds: ClockAndIds },
  data: unknown,
): Promise<void> {
  const parsed = jobDataOf(POST_FLIGHT_DEAD_LETTERS[form.job], data);
  const { flightId, retry = 0 } = parsed;
  const at: JobAt = "feedbackId" in parsed ? { flightId, feedbackId: parsed.feedbackId } : { flightId };
  const { pilotId, record } = await jobFlight(store, flightId, `failed ${form.job}`);
  if (acceptedCall(form, record, at) !== undefined || record.some((e) => e.step === form.movedOn)) return;
  const event = FlightEvent.parse({
    ...keyAt(flightId, form.failed, { attempt: attemptOf(at), retry }),
    pilotId,
    at: clockAndIds.now(),
    data: {},
  });
  const stands = await written(store, event);
  if (!stands.ok) throw new Error(`*${form.failed}* was not written: ${stands.reasons.join("; ")}`);
}

// MVP §11, *The Run Harness*
export async function queueAgain(form: PostFlightJob, queue: JobQueue, record: FlightRecord, at: JobAt): Promise<void> {
  await queue.send(form.job, jobDataOf(form.job, { ...at, retry: nextRequest(made(form, record, at)) }));
}
