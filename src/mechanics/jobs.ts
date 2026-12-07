// MVP §11, *How the application runs*, *The Run Harness*, L4; MVP §11, *The guardrails*: one Zod schema for each job's data, of key fields only
import type { Pool } from "pg";
import type { ConstructorOptions, PgBoss } from "pg-boss";
import { z } from "zod/v4";
import type { ModelSettings } from "./config";
import { MODEL_CALL_ATTEMPTS, PACKAGE_ATTEMPTS } from "./retry";

const id = z.string().min(1);

// L4; flight-record.schema.ts, `KEY_PARTS`; IF-06
const SCHEMAS = {
  // IF-06: a dead-lettered package-attempt job keeps its data
  "preparation-failed": z.object({ flightId: id, attempt: z.enum(PACKAGE_ATTEMPTS).optional() }).strict(),
  "prepare-flight": z.object({ flightId: id }).strict(),
  "package-attempt": z.object({ flightId: id, attempt: z.enum(PACKAGE_ATTEMPTS) }).strict(),
  // IF-17: a dead-lettered debrief job keeps its data
  "debrief-failed": z
    .object({ flightId: id, retry: z.number().int().min(0).multipleOf(MODEL_CALL_ATTEMPTS).optional() })
    .strict(),
  // IF-16, IF-17: `retry` is the key's retry part of the request's first attempt
  debrief: z.object({ flightId: id, retry: z.number().int().min(0).multipleOf(MODEL_CALL_ATTEMPTS) }).strict(),
  // IF-25: a dead-lettered dispute-decision job keeps its data
  "decision-failed": z
    .object({ flightId: id, feedbackId: id, retry: z.number().int().min(0).multipleOf(MODEL_CALL_ATTEMPTS).optional() })
    .strict(),
  // IF-25; EV-17: `retry` is the key's retry part of the request's first attempt
  "dispute-decision": z
    .object({ flightId: id, feedbackId: id, retry: z.number().int().min(0).multipleOf(MODEL_CALL_ATTEMPTS) })
    .strict(),
  // MVP §4; SC §12.4
  "session-analyzer": z.object({ flightId: id }).strict(),
} as const;

export type JobName = keyof typeof SCHEMAS;
export type JobData<N extends JobName> = z.infer<(typeof SCHEMAS)[N]>;
const JOBS: { [N in JobName]: z.ZodType<JobData<N>> } = SCHEMAS;

export const JOB_NAMES = Object.keys(JOBS).filter((name): name is JobName => name in JOBS);

// MVP §11, *The Run Harness*, L2
const QUEUE_OPTIONS = { retryLimit: 2, retryDelay: 5, retryBackoff: true, expireInSeconds: 900 } as const;

// MVP §11, *The Run Harness*, L2, L4; IF-06, IF-17, IF-25
export const QUEUES: Record<JobName, typeof QUEUE_OPTIONS & { deadLetter?: JobName }> = {
  "preparation-failed": QUEUE_OPTIONS,
  "prepare-flight": { ...QUEUE_OPTIONS, deadLetter: "preparation-failed" },
  "package-attempt": { ...QUEUE_OPTIONS, deadLetter: "preparation-failed" },
  "debrief-failed": QUEUE_OPTIONS,
  debrief: { ...QUEUE_OPTIONS, deadLetter: "debrief-failed" },
  "decision-failed": QUEUE_OPTIONS,
  "dispute-decision": { ...QUEUE_OPTIONS, deadLetter: "decision-failed" },
  "session-analyzer": QUEUE_OPTIONS,
};

// MVP §11, *The Run Harness*: the Package Designer and the Package Quality Gate
const MODEL_STEPS_IN_A_PACKAGE_ATTEMPT = 2;
// IF-16: the Evaluator's debrief
const MODEL_STEPS_IN_A_DEBRIEF = 1;
// IF-25: the Evaluator's dispute decision
const MODEL_STEPS_IN_A_DISPUTE_DECISION = 1;
// SC §12.4: the Session Analyzer
const MODEL_STEPS_IN_A_SESSION_ANALYSIS = 1;
// @anthropic-ai/sdk: the longest wait it takes before a transport retry, a server's retry-after included
const LONGEST_TRANSPORT_WAIT_SECONDS = 60;
const MARGIN_SECONDS = 60;

// MVP §11, *The Run Harness*: a job never expires while one of its calls can still succeed
function expiry(modelSteps: number, { timeoutMilliseconds, transportRetries }: ModelSettings): number {
  const call =
    (timeoutMilliseconds / 1000) * (transportRetries + 1) + transportRetries * LONGEST_TRANSPORT_WAIT_SECONDS;
  return Math.ceil(modelSteps * MODEL_CALL_ATTEMPTS * call + MARGIN_SECONDS);
}

export const packageAttemptExpiry = (settings: ModelSettings) => expiry(MODEL_STEPS_IN_A_PACKAGE_ATTEMPT, settings);

export const debriefExpiry = (settings: ModelSettings) => expiry(MODEL_STEPS_IN_A_DEBRIEF, settings);

export const disputeDecisionExpiry = (settings: ModelSettings) => expiry(MODEL_STEPS_IN_A_DISPUTE_DECISION, settings);
export const sessionAnalyzerExpiry = (settings: ModelSettings) => expiry(MODEL_STEPS_IN_A_SESSION_ANALYSIS, settings);

// MVP §11, *How the application runs*
export const QUEUE_SCHEMA = "pgboss";

// MVP §11, *How the application runs*; #88
export const queueOwnerSettings = (ownerPool: Pool): ConstructorOptions => ({
  db: { executeSql: (text, values) => ownerPool.query(text, values) },
  schema: QUEUE_SCHEMA,
  supervise: false,
  schedule: false,
});

// MVP §11, *How the application runs*; #88
export const queueSettings = (connectionString: string, worker: boolean): ConstructorOptions => ({
  connectionString,
  schema: QUEUE_SCHEMA,
  migrate: false,
  createSchema: false,
  schedule: false,
  supervise: worker,
  reindex: false,
});

export interface Connection {
  executeSql(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface JobQueue {
  send<N extends JobName>(name: N, data: JobData<N>, connection?: Connection): Promise<void>;
}

// MVP §11, *The Run Harness*: a job's expiry, where the release's settings set it
export type Expiries = Partial<Record<JobName, number>>;

export function jobQueue(boss: PgBoss, expiries: Expiries = {}): JobQueue {
  return {
    async send(name, data, connection) {
      const checked = JOBS[name].parse(data);
      const expireInSeconds = expiries[name];
      const sent = await boss.send(name, checked, {
        ...(connection === undefined ? {} : { db: connection }),
        ...(expireInSeconds === undefined ? {} : { expireInSeconds }),
      });
      if (sent === null) throw new Error(`the queue took no "${name}" job`);
    },
  };
}

export const jobDataOf = <N extends JobName>(name: N, data: unknown): JobData<N> => JOBS[name].parse(data);
