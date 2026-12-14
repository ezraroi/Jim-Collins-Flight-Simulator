export type ThreadStands =
  | "evaluator"
  | "pilot"
  | "talk failed"
  | "talk cannot continue"
  | "deciding"
  | "decision failed"
  | "decision cannot"
  | "decided";

export const isTalking = (t: { stands: ThreadStands }) =>
  t.stands === "evaluator" || t.stands === "pilot" || t.stands === "talk failed" || t.stands === "talk cannot continue";

// IF-25, IF-29
export const undecided = (
  threads: readonly { feedbackId: string; stands: ThreadStands; nextRetry?: number }[],
): string | null => {
  const waiting = threads
    .filter((t) => t.stands !== "decided")
    .map((t) => [t.feedbackId, t.stands, ...(t.nextRetry === undefined ? [] : [String(t.nextRetry)])].join(" "));
  return waiting.length === 0 ? null : waiting.join(", ");
};
