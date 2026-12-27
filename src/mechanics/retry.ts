import type { Generation } from "./generate";

// MVP §11, *The Run Harness*
const MODEL_CALL_RETRIES = 2;

export const MODEL_CALL_ATTEMPTS = MODEL_CALL_RETRIES + 1;

// MVP §11, *The Run Harness*
export const PACKAGE_ATTEMPTS = ["1", "2", "3"] as const;

export const nextRequest = (made: readonly { retry: number }[]): number =>
  Math.max(0, ...made.map((e) => Math.floor(e.retry / MODEL_CALL_ATTEMPTS) + 1)) * MODEL_CALL_ATTEMPTS;

export const firstRetryOf = (retry: number): number => retry - (retry % MODEL_CALL_ATTEMPTS);

// MVP §11, *The Run Harness*; RC-01, SA-01
export const refusedSoFar = <C extends { retry: number; data: { outcome: string } }>(
  calls: readonly C[],
  retry: number,
): C[] =>
  calls
    .filter((c) => c.retry >= firstRetryOf(retry) && c.retry < retry && c.data.outcome === "refused")
    .sort((a, b) => a.retry - b.retry);

interface Attempt {
  retry: number;
  data: { error?: { atUsageLimit?: true | undefined } | undefined };
}

// MVP §11, *The model*, *The Run Harness*
export const isLastAttempt = ({ retry, data }: Attempt): boolean =>
  (retry + 1) % MODEL_CALL_ATTEMPTS === 0 || data.error?.atUsageLimit === true;

export async function retried<T>(
  attempt: (retry: number, previous: Generation<T> | undefined) => Promise<Generation<T>>,
  first = 0,
): Promise<Generation<T>> {
  let last = await attempt(first, undefined);
  for (let retry = first + 1; retry <= first + MODEL_CALL_RETRIES; retry++) {
    if (last.outcome === "accepted") return last;
    if (last.outcome === "failed" && (!last.error.retryable || last.error.atUsageLimit === true)) return last;
    last = await attempt(retry, last);
  }
  return last;
}
