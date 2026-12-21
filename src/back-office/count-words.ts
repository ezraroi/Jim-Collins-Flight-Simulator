import type { CountRow, Outstanding, QuotedCriterion } from "@/mechanics/back-office-reading";
import { CLOSED_WHILE_ACTIVE } from "./flight-words";

// #182: a count is shown as it stands, never as passed or failed.
export const countInWords = (row: CountRow): string =>
  row.outOf === null ? String(row.count) : `${String(row.count)} of ${String(row.outOf)}`;

export const versionsInWords = (row: CountRow): string => {
  const versions = Object.entries(row.versions);
  return versions.length === 0
    ? "no Role Contract version recorded"
    : versions.map(([component, version]) => `${component} ${version}`).join(", ");
};

export const criterionSource = (c: QuotedCriterion): string =>
  `${c.component}'s Role Contract, version ${c.version ?? "unstated"}`;

// The criterion's bullet without its Markdown emphasis.
export const criterionText = (c: QuotedCriterion): string => c.text.replaceAll("**", "");

export const ACROSS_FLIGHTS = {
  counts: "Counts across flights",
  countsNote:
    "Each count is made from the record when the page opens, split by pilot and by the Role Contract version each flight ran under. A criterion is quoted from its contract beside its count; nothing here says whether it is met. An active flight is counted once it closes.",
  outstanding: "The Session Analyzer's outstanding work",
  outstandingNote:
    "Every ended flight whose Session Analyzer work is owed or failed for good, with each reason as the sweep reads it. Running it again writes a request with who asked, and queues one job.",
  noOutstanding: "No ended flight owes Session Analyzer work.",
  whoAsks: "Who asks",
  runAgain: "Run it again",
  runEveryFailed: "Run every flight that failed for good again",
};

// The form's value that asks for every flight whose Session Analyzer work failed for good.
export const EVERY_FAILED = "every flight failed for good";

export const standsInWords = (outstanding: Outstanding): string => {
  if (outstanding.active) return `${outstanding.stands.stands}: ${CLOSED_WHILE_ACTIVE}`;
  const { stands } = outstanding;
  return stands.stands === "owed"
    ? `owed: next run due ${stands.due.slice(0, 16).replace("T", " ")} UTC, from retry ${String(stands.retry)}`
    : `failed for good: ${stands.reason}`;
};
