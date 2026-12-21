import type { Flags } from "@/mechanics/back-office-reading";

export const flagsInWords = (flags: Flags): string[] => [
  ...flags.refusals.map((r) => `${r.component}: ${String(r.refused)} refused, ${String(r.failed)} failed`),
  ...(flags.sentBack > 0 ? [`Packages sent back by the Gate: ${String(flags.sentBack)}`] : []),
  ...(flags.missingDebrief ? ["No debrief shown"] : []),
  ...(flags.undeclaredHelp.length > 0 ? [`Help not declared: turns ${flags.undeclaredHelp.join(", ")}`] : []),
  ...(flags.packageProblems > 0 ? [`Package problems the Evaluator recorded: ${String(flags.packageProblems)}`] : []),
  ...(flags.disputes > 0 ? [`Disputes: ${String(flags.disputes)}`] : []),
  ...(flags.feedback > 0 ? [`Feedback: ${String(flags.feedback)}`] : []),
];

export const startedInWords = (at: string) => `${at.slice(0, 16).replace("T", " ")} UTC`;

export const CLOSED_WHILE_ACTIVE = "closed while active";
