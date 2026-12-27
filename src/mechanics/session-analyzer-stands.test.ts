import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { FlightRecord, type FlightEvent } from "@/authored/flight-record.schema";
import type { Stamp } from "@/authored/stamp.schema";
import { SESSION_ANALYZER_LIMITS, sessionAnalyzerStands, type SessionAnalyzerStands } from "./session-analyzer-stands";

const record01 = FlightRecord.parse(
  JSON.parse(readFileSync(new URL("fixtures/flight-01-record.json", import.meta.url), "utf8")),
);
type AnalyzerCall = Extract<FlightEvent, { step: "session analyzer" }>;
const defined = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error("flight 01 holds it");
  return value;
};
const accepted = defined(record01.find((e): e is AnalyzerCall => e.step === "session analyzer"));
const ended = record01.filter(
  (e) =>
    !["session analyzer", "session evidence package", "undeclared-help comparison", "dropped declarations"].includes(
      e.step,
    ),
);
const endedAt = defined(ended.find((e) => e.step === "end flight")).at;
const firstEvent = defined(ended[0]);
const STAMP = accepted.data.stamp;
const NEW_STAMP: Stamp = { ...STAMP, producedWith: { ...STAMP.producedWith, sessionAnalyzerRoleContract: "0.2" } };

const at = (base: string, minutes: number) => new Date(Date.parse(base) + minutes * 60_000).toISOString();
const T0 = "2026-12-05T10:00:00.000Z";

type Outcome = "accepted" | "refused" | "retryable" | "not retryable";
function call(retry: number, outcome: Outcome, when: string, stamp: Stamp = STAMP): AnalyzerCall {
  const data = { ...accepted.data, stamp };
  if (outcome === "accepted") return { ...accepted, retry, at: when, data };
  const { output: _output, ...rest } = data;
  if (outcome === "refused")
    return { ...accepted, retry, at: when, data: { ...data, outcome: "refused", reasons: ["SA-04 planted"] } };
  return {
    ...accepted,
    retry,
    at: when,
    data: {
      ...rest,
      outcome: "failed",
      error: { message: outcome === "retryable" ? "overloaded" : "too long", retryable: outcome === "retryable" },
    },
  };
}
const run = (first: number, outcome: Outcome, when: string, stamp?: Stamp) =>
  [0, 1, 2].map((k) => call(first + k, outcome, at(when, k), stamp));
const failed = (retry: number, when: string, reason = "its context could not be assembled"): FlightEvent => ({
  ...firstEvent,
  step: "session analyzer failed",
  attempt: "",
  turnIndex: 0,
  retry,
  at: when,
  data: { reason },
});
const reopened = (retry: number, when: string): FlightEvent => ({
  ...firstEvent,
  step: "session analyzer reopened",
  attempt: "",
  turnIndex: 0,
  retry,
  at: when,
  data: { reopenedBy: "Roi" },
});
const record = (...events: FlightEvent[]) => FlightRecord.parse([...ended, ...events]);
const reasonOf = (s: SessionAnalyzerStands) => (s.stands === "failed for good" ? s.reason : `not failed: ${s.stands}`);
const stands = (events: FlightEvent[], now: string, stampNow: Stamp | undefined = STAMP) =>
  sessionAnalyzerStands(record(...events), now, () => stampNow);

describe("where a flight's Session Analyzer work stands is read from its record (MVP §9; MVP §11, *The Run Harness*)", () => {
  test("a flight with a Session Evidence Package is done", () => {
    expect(sessionAnalyzerStands(record01, T0, () => STAMP)).toEqual({ stands: "done" });
  });

  test("an ended flight with no call is owed at once, from retry 0", () => {
    expect(stands([], T0)).toEqual({ stands: "owed", due: endedAt, retry: 0 });
  });

  test("a run cut short, or an accepted output not yet joined, is owed at once from that run's first retry", () => {
    expect(stands([call(0, "retryable", T0), call(1, "retryable", at(T0, 1))], T0)).toEqual({
      stands: "owed",
      due: at(T0, 1),
      retry: 0,
    });
    expect(stands([call(0, "refused", T0), call(1, "accepted", at(T0, 1))], T0)).toMatchObject({
      stands: "owed",
      retry: 0,
    });
  });

  test("a run that ends on a retryable failure stays owed: the next run is due after the first wait, its retries continuing at 3", () => {
    expect(stands(run(0, "retryable", T0), at(T0, 3))).toEqual({
      stands: "owed",
      due: at(T0, 2 + SESSION_ANALYZER_LIMITS.firstWaitHours * 60),
      retry: 3,
    });
  });

  test("a run that met the Claude subscription's usage limit ends at that call and stays owed after the first wait (MVP §11, *The model*; #185)", () => {
    const limited = call(0, "retryable", T0);
    limited.data.error = { message: "the usage limit", retryable: true, atUsageLimit: true };
    expect(stands([limited], T0)).toEqual({
      stands: "owed",
      due: at(T0, SESSION_ANALYZER_LIMITS.firstWaitHours * 60),
      retry: 3,
    });
  });

  test("each further such run doubles the wait, up to the longest", () => {
    const second = at(T0, 180);
    expect(stands([...run(0, "retryable", T0), ...run(3, "retryable", second)], second)).toEqual({
      stands: "owed",
      due: at(second, 2 + 2 * SESSION_ANALYZER_LIMITS.firstWaitHours * 60),
      retry: 6,
    });
    const many = Array.from({ length: 8 }, (_, k) => run(3 * k, "retryable", at(T0, 600 * k))).flat();
    const last = many.at(-1)?.at ?? "";
    expect(stands(many, last)).toEqual({
      stands: "owed",
      due: at(last, SESSION_ANALYZER_LIMITS.longestWaitHours * 60),
      retry: 24,
    });
  });

  test("a retryable failure still owed seven days after the first call of its run series fails for good", () => {
    const week = SESSION_ANALYZER_LIMITS.retryableForDays * 24 * 60;
    expect(stands(run(0, "retryable", T0), at(T0, week - 1))).toMatchObject({ stands: "owed" });
    expect(reasonOf(stands(run(0, "retryable", T0), at(T0, week)))).toContain("overloaded");
  });

  test("a request the API refuses outright, or an output refused on all three attempts, fails for good with its reason", () => {
    expect(reasonOf(stands([call(0, "not retryable", T0)], T0))).toContain("too long");
    expect(reasonOf(stands(run(0, "refused", T0), T0))).toContain("SA-04 planted");
  });

  test("a job that failed for good fails for good with the reason it records", () => {
    expect(stands([failed(0, T0)], T0)).toEqual({
      stands: "failed for good",
      reason: "its context could not be assembled",
    });
  });

  test("a failure is owed again, at the next run, when the stamp a new run would carry differs from the last call's", () => {
    expect(stands(run(0, "refused", T0), at(T0, 5), NEW_STAMP)).toEqual({
      stands: "owed",
      due: at(T0, 2),
      retry: 3,
    });
    expect(stands([call(0, "refused", T0), failed(0, at(T0, 1))], at(T0, 5), NEW_STAMP)).toEqual({
      stands: "owed",
      due: at(T0, 1),
      retry: 3,
    });
  });

  test("an unchanged stamp, or one that cannot be built now, leaves a failure failed for good; a failure with no call is owed again only by hand", () => {
    expect(stands(run(0, "refused", T0), at(T0, 5), STAMP)).toMatchObject({ stands: "failed for good" });
    expect(stands(run(0, "refused", T0), at(T0, 5), undefined)).toMatchObject({ stands: "failed for good" });
    expect(stands([failed(0, T0)], at(T0, 5), NEW_STAMP)).toMatchObject({ stands: "failed for good" });
  });

  const afterRefusals = (stamp: Stamp): Stamp => ({
    ...stamp,
    producedWith: {
      "refused-session-analyzer-output": "flight-01 | session analyzer |  | 0 | 0",
      ...stamp.producedWith,
    },
  });
  const correcting = (first: number, when: string, stamp: Stamp = STAMP) => [
    call(first, "refused", when, stamp),
    call(first + 1, "refused", at(when, 1), afterRefusals(stamp)),
    call(first + 2, "refused", at(when, 2), afterRefusals(stamp)),
  ];

  test("the refused outputs a retry was given are no change of stamp: the flight stays failed for good until another version changes (#153)", () => {
    expect(stands(correcting(0, T0), at(T0, 5))).toMatchObject({ stands: "failed for good" });
    expect(stands(correcting(0, T0), at(T0, 5), NEW_STAMP)).toEqual({ stands: "owed", due: at(T0, 2), retry: 3 });
  });

  test("the refused outputs a retry was given start no new run series (#153)", () => {
    const week = SESSION_ANALYZER_LIMITS.retryableForDays * 24 * 60;
    const mixed = [
      call(0, "refused", T0),
      call(1, "retryable", at(T0, 1), afterRefusals(STAMP)),
      call(2, "retryable", at(T0, 2), afterRefusals(STAMP)),
    ];
    expect(stands(mixed, at(T0, week - 1))).toMatchObject({ stands: "owed" });
    expect(stands(mixed, at(T0, week))).toMatchObject({ stands: "failed for good" });
  });

  test("a reopened failure is owed at once from the retry the reopening names, and a run after it stands on its own", () => {
    const fails = run(0, "refused", T0);
    expect(stands([...fails, reopened(3, at(T0, 60))], at(T0, 61))).toEqual({
      stands: "owed",
      due: at(T0, 60),
      retry: 3,
    });
    expect(stands([...fails, reopened(3, at(T0, 60)), ...run(3, "refused", at(T0, 61))], at(T0, 70))).toMatchObject({
      stands: "failed for good",
    });
  });

  test("a changed stamp starts a new run series, with seven days of its own", () => {
    const week = SESSION_ANALYZER_LIMITS.retryableForDays * 24 * 60;
    const old = run(0, "retryable", T0);
    const later = at(T0, week + 60);
    const fresh = run(3, "retryable", later, NEW_STAMP);
    expect(stands([...old, ...fresh], at(later, 3), NEW_STAMP)).toEqual({
      stands: "owed",
      due: at(later, 2 + SESSION_ANALYZER_LIMITS.firstWaitHours * 60),
      retry: 6,
    });
  });
});
