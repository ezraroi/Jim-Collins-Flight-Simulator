import type { PaidBy } from "@/authored/flight-record.schema";

export const PAID_BY_WORDS: Record<PaidBy, string> = {
  api: "API credit",
  subscription: "Claude subscription",
};

export const paidByInWords = (call: { paidBy: PaidBy; claudeCodeVersion: string | null }): string =>
  call.claudeCodeVersion === null
    ? PAID_BY_WORDS[call.paidBy]
    : `${PAID_BY_WORDS[call.paidBy]}, through Claude Code ${call.claudeCodeVersion}`;
