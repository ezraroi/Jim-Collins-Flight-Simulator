// IF-24 to IF-26, IF-29
export type ThreadStands =
  "evaluator" | "pilot" | "talk failed" | "talk cannot continue" | "deciding" | "decision failed" | "decided";

// IF-24, IF-26
export const isTalking = (t: { stands: ThreadStands }) =>
  t.stands === "evaluator" || t.stands === "pilot" || t.stands === "talk failed" || t.stands === "talk cannot continue";

// IF-29
export const undecided = (threads: readonly { feedbackId: string; stands: ThreadStands }[]): string | null => {
  const waiting = threads.filter((t) => t.stands !== "decided").map((t) => `${t.feedbackId} ${t.stands}`);
  return waiting.length === 0 ? null : waiting.join(", ");
};
