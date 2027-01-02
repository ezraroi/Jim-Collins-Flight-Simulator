import type { Pool } from "pg";
import type { ConstructorOptions, PgBoss } from "pg-boss";
import { z } from "zod/v4";
import type { ModelSettings } from "./config";
import { MODEL_CALL_ATTEMPTS, PACKAGE_ATTEMPTS } from "./retry";

const id = z.string().min(1);
const firstRetry = z.number().int().min(0).multipleOf(MODEL_CALL_ATTEMPTS);

// L4
const SCHEMAS = {
  "preparation-failed": z
    .object({ flightId: id, preparationId: id.optional(), attempt: z.enum(PACKAGE_ATTEMPTS).optional() })
    .strict(),
  "prepare-next-flight": z.object({ flightId: id }).strict(),
  "prepare-flight": z.object({ flightId: id }).strict(),
  // L8
  "package-attempt": z
    .object({ flightId: id, preparationId: id.optional(), attempt: z.enum(PACKAGE_ATTEMPTS) })
    .strict(),
  "consolidation-failed": z.object({ flightId: id, retry: firstRetry.optional() }).strict(),
  consolidation: z.object({ flightId: id, retry: firstRetry }).strict(),
  "debrief-failed": z.object({ flightId: id, retry: firstRetry.optional() }).strict(),
  debrief: z.object({ flightId: id, retry: firstRetry }).strict(),
  "decision-failed": z.object({ flightId: id, feedbackId: id, retry: firstRetry.optional() }).strict(),
  "dispute-decision": z.object({ flightId: id, feedbackId: id, retry: firstRetry }).strict(),
  "session-analyzer-failed": z.object({ flightId: id, retry: firstRetry.default(0) }).strict(),
  // L8
  "session-analyzer": z.object({ flightId: id, retry: firstRetry.default(0) }).strict(),
  sweep: z.object({}).strict(),
} as const;

// MVP §11, *How the application runs*; pg-boss's documentation
export const RETIRED_QUEUES = ["session-analyzer-sweep"] as const;

export type JobName = keyof typeof SCHEMAS;
export type JobData<N extends JobName> = z.infer<(typeof SCHEMAS)[N]>;
const JOBS: { [N in JobName]: z.ZodType<JobData<N>> } = SCHEMAS;

// MVP §11, *The Run Harness*; #137
export const POST_FLIGHT_DEAD_LETTERS = {
  consolidation: "consolidation-failed",
  debrief: "debrief-failed",
  "dispute-decision": "decision-failed",
} as const satisfies Partial<Record<JobName, JobName>>;

export type PostFlightJobName = keyof typeof POST_FLIGHT_DEAD_LETTERS;

export const JOB_NAMES = Object.keys(JOBS).filter((name): name is JobName => name in JOBS);

const QUEUE_OPTIONS = { retryLimit: 2, retryDelay: 5, retryBackoff: true, expireInSeconds: 900 } as const;

export const QUEUES: Record<JobName, typeof QUEUE_OPTIONS & { deadLetter?: JobName; policy?: "exclusive" }> = {
  "preparation-failed": QUEUE_OPTIONS,
  "prepare-next-flight": QUEUE_OPTIONS,
  "prepare-flight": { ...QUEUE_OPTIONS, deadLetter: "preparation-failed" },
  "package-attempt": { ...QUEUE_OPTIONS, deadLetter: "preparation-failed" },
  "consolidation-failed": QUEUE_OPTIONS,
  consolidation: { ...QUEUE_OPTIONS, deadLetter: POST_FLIGHT_DEAD_LETTERS.consolidation },
  "debrief-failed": QUEUE_OPTIONS,
  debrief: { ...QUEUE_OPTIONS, deadLetter: POST_FLIGHT_DEAD_LETTERS.debrief },
  "decision-failed": QUEUE_OPTIONS,
  "dispute-decision": { ...QUEUE_OPTIONS, deadLetter: POST_FLIGHT_DEAD_LETTERS["dispute-decision"] },
  "session-analyzer-failed": QUEUE_OPTIONS,
  // MVP §11, *The Run Harness*
  "session-analyzer": { ...QUEUE_OPTIONS, policy: "exclusive", deadLetter: "session-analyzer-failed" },
  sweep: QUEUE_OPTIONS,
};

const SINGLETON_KEYS: { [N in JobName]?: (data: JobData<N>) => string } = {
  "session-analyzer": (data) => data.flightId,
};

// MVP §11, *The Run Harness*; #165
export const PACKAGES_AT_ONCE = 3;

// #106
const MODEL_STEPS_IN_A_PACKAGE_ATTEMPT = 3;
const MODEL_STEPS_IN_A_CONSOLIDATION = 1;
const MODEL_STEPS_IN_A_DEBRIEF = 1;
const MODEL_STEPS_IN_A_DISPUTE_DECISION = 1;
const MODEL_STEPS_IN_A_SESSION_ANALYSIS = 1;
// @anthropic-ai/sdk; MVP §11, *The Run Harness*
const LONGEST_TRANSPORT_WAIT_SECONDS = 60;
const MARGIN_SECONDS = 60;

function expiry(modelSteps: number, { timeoutMilliseconds, transportRetries }: ModelSettings): number {
  const call =
    (timeoutMilliseconds / 1000) * (transportRetries + 1) + transportRetries * LONGEST_TRANSPORT_WAIT_SECONDS;
  return Math.ceil(modelSteps * MODEL_CALL_ATTEMPTS * call + MARGIN_SECONDS);
}

export const packageAttemptExpiry = (settings: ModelSettings) => expiry(MODEL_STEPS_IN_A_PACKAGE_ATTEMPT, settings);

export const consolidationExpiry = (settings: ModelSettings) => expiry(MODEL_STEPS_IN_A_CONSOLIDATION, settings);

export const debriefExpiry = (settings: ModelSettings) => expiry(MODEL_STEPS_IN_A_DEBRIEF, settings);

export const disputeDecisionExpiry = (settings: ModelSettings) => expiry(MODEL_STEPS_IN_A_DISPUTE_DECISION, settings);
export const sessionAnalyzerExpiry = (settings: ModelSettings) => expiry(MODEL_STEPS_IN_A_SESSION_ANALYSIS, settings);

export const QUEUE_SCHEMA = "pgboss";

// MVP §11, *How the application runs*
export const SWEEP_SCHEDULE = "0 * * * *";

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
  // MVP §11, *How the application runs*
  schedule: worker,
  supervise: worker,
  reindex: false,
});

export interface Connection {
  executeSql(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface JobQueue {
  send<N extends JobName>(name: N, data: JobData<N>, connection?: Connection): Promise<void>;
}

export type Expiries = Partial<Record<JobName, number>>;

export function jobQueue(boss: PgBoss, expiries: Expiries = {}): JobQueue {
  return {
    async send(name, data, connection) {
      const checked = JOBS[name].parse(data);
      const expireInSeconds = expiries[name];
      const singletonKey = SINGLETON_KEYS[name]?.(checked);
      const sent = await boss.send(name, checked, {
        ...(connection === undefined ? {} : { db: connection }),
        ...(expireInSeconds === undefined ? {} : { expireInSeconds }),
        ...(singletonKey === undefined ? {} : { singletonKey }),
      });
      if (sent === null && singletonKey === undefined) throw new Error(`the queue took no "${name}" job`);
    },
  };
}

export const jobDataOf = <N extends JobName>(name: N, data: unknown): JobData<N> => JOBS[name].parse(data);
