import { isDeepStrictEqual } from "node:util";
import type { FlightEvent, FlightRecord } from "@/authored/flight-record.schema";
import { InputArtifact } from "@/authored/role-input-contract.schema";
import type { Stamp } from "@/authored/stamp.schema";
import { MODEL_CALL_ATTEMPTS, isLastAttempt, nextRequest } from "./retry";

// MVP §11, *The Run Harness*
export const SESSION_ANALYZER_LIMITS = {
  firstWaitHours: 1,
  longestWaitHours: 6,
  retryableForDays: 7,
} as const;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export type SessionAnalyzerStands =
  { stands: "done" } | { stands: "owed"; due: string; retry: number } | { stands: "failed for good"; reason: string };

type AnalyzerCall = Extract<FlightEvent, { step: "session analyzer" }>;
type AnalyzerFailed = Extract<FlightEvent, { step: "session analyzer failed" }>;

const isRun = (e: FlightEvent): e is AnalyzerCall | AnalyzerFailed =>
  e.step === "session analyzer" || e.step === "session analyzer failed";

const runOf = (retry: number) => Math.floor(retry / MODEL_CALL_ATTEMPTS);
const firstRetryOf = (retry: number) => runOf(retry) * MODEL_CALL_ATTEMPTS;

const REFUSED_OUTPUT = InputArtifact.enum["refused-session-analyzer-output"];

// MVP §11, *The Run Harness*; #153
const withoutRefusedOutputs = ({ producedWith, ...stamp }: Stamp) => ({
  ...stamp,
  producedWith: Object.fromEntries(Object.entries(producedWith).filter(([artifact]) => artifact !== REFUSED_OUTPUT)),
});

const sameStamp = (a: Stamp, b: Stamp) => isDeepStrictEqual(withoutRefusedOutputs(a), withoutRefusedOutputs(b));

const plus = (at: string, milliseconds: number) => new Date(Date.parse(at) + milliseconds).toISOString();

function waitAfter(runsEnded: number): number {
  const { firstWaitHours, longestWaitHours } = SESSION_ANALYZER_LIMITS;
  return Math.min(firstWaitHours * HOUR * 2 ** Math.max(0, runsEnded - 1), longestWaitHours * HOUR);
}

const runEnded = (call: AnalyzerCall) =>
  call.data.outcome === "accepted" ||
  (call.data.outcome === "failed" && call.data.error?.retryable === false) ||
  isLastAttempt(call);

function reasonOf(call: AnalyzerCall): string {
  if (call.data.outcome === "failed")
    return `the model API refused the request, and it cannot succeed as sent: ${call.data.error?.message ?? "no message"}`;
  return `the run's last output was refused: ${(call.data.reasons ?? []).join("; ")}`;
}

export const nextRunRetry = (record: FlightRecord): number => nextRequest(record.filter(isRun));

// MVP §9; MVP §11, *The Run Harness*
export function sessionAnalyzerStands(
  record: FlightRecord,
  now: string,
  stampNow: () => Stamp | undefined,
): SessionAnalyzerStands {
  if (record.some((e) => e.step === "session evidence package")) return { stands: "done" };
  const start = record.findLastIndex((e) => e.step === "session analyzer reopened" || e.step === "end flight");
  const opened = record[start];
  if (opened === undefined) throw new Error("the Session Analyzer is owed only by an ended flight");
  const next = nextRunRetry(record);
  const since = record.slice(start + 1).filter(isRun);
  const lastEvent = since.at(-1);
  if (lastEvent === undefined)
    return { stands: "owed", due: opened.at, retry: opened.step === "end flight" ? 0 : opened.retry };
  const calls = since.filter((e): e is AnalyzerCall => e.step === "session analyzer");
  const lastCall = calls.at(-1);
  const stampChanged = () => {
    if (lastCall === undefined) return false;
    const current = stampNow();
    return current !== undefined && !sameStamp(current, lastCall.data.stamp);
  };
  const finalUnlessStampChanged = (reason: string): SessionAnalyzerStands =>
    stampChanged() ? { stands: "owed", due: lastEvent.at, retry: next } : { stands: "failed for good", reason };

  if (lastEvent.step === "session analyzer failed") return finalUnlessStampChanged(lastEvent.data.reason);
  const last = lastEvent;
  if (!runEnded(last) || last.data.outcome === "accepted")
    return { stands: "owed", due: last.at, retry: firstRetryOf(last.retry) };
  if (last.data.outcome !== "failed" || last.data.error?.retryable === false)
    return finalUnlessStampChanged(reasonOf(last));

  const series = calls.slice(calls.findLastIndex((c) => !sameStamp(c.data.stamp, last.data.stamp)) + 1);
  const [first] = series;
  if (first === undefined) throw new Error("a run that ended has a call");
  if (Date.parse(now) - Date.parse(first.at) >= SESSION_ANALYZER_LIMITS.retryableForDays * DAY)
    return finalUnlessStampChanged(
      `the model API failed for ${String(SESSION_ANALYZER_LIMITS.retryableForDays)} days from the first call of this run series: ${last.data.error?.message ?? "no message"}`,
    );
  const runsEnded = new Set(series.map((c) => runOf(c.retry))).size;
  return { stands: "owed", due: plus(last.at, waitAfter(runsEnded)), retry: next };
}
