// MVP §11, *Errors, retries and logs*; flight-record.schema.ts, `reasons`
import assert from "node:assert/strict";

export type Result<T> = { ok: true; value: T } | { ok: false; reasons: [string, ...string[]] };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export const refuse = <T>(reason: string, ...more: string[]): Result<T> => ({ ok: false, reasons: [reason, ...more] });

export function refuseWith<T>(reasons: readonly string[]): Result<T> {
  const [first, ...rest] = reasons;
  assert(first !== undefined, "a refusal states a reason");
  return refuse(first, ...rest);
}

export function checked<T>(value: T, reasons: readonly string[]): Result<T> {
  return reasons.length === 0 ? ok(value) : refuseWith(reasons);
}

export const reasonsOf = (result: Result<unknown>): string[] => (result.ok ? [] : result.reasons);
