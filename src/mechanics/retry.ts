// MVP §11, *The Run Harness*, *Errors, retries and logs*; RC-01; #79, *The retry function*
import type { Generation } from "./generate";

// MVP §11, *The Run Harness*
const MODEL_CALL_RETRIES = 2;

// MVP §11, *The Run Harness*; IF-12
export const MODEL_CALL_ATTEMPTS = MODEL_CALL_RETRIES + 1;

// MVP §11, *The Run Harness*
export const PACKAGE_ATTEMPTS = ["1", "2", "3"] as const;

// MVP §11, *The Run Harness*; IF-12, IF-17, IF-25
export const nextRequest = (made: readonly { retry: number }[]): number =>
  Math.max(0, ...made.map((e) => Math.floor(e.retry / MODEL_CALL_ATTEMPTS) + 1)) * MODEL_CALL_ATTEMPTS;

// MVP §11, *Errors, retries and logs*; IF-12
export async function retried<T>(
  attempt: (retry: number, previous: Generation<T> | undefined) => Promise<Generation<T>>,
  first = 0,
): Promise<Generation<T>> {
  let last = await attempt(first, undefined);
  for (let retry = first + 1; retry <= first + MODEL_CALL_RETRIES; retry++) {
    if (last.outcome === "accepted" || (last.outcome === "failed" && !last.error.retryable)) return last;
    last = await attempt(retry, last);
  }
  return last;
}
