import { PILOT_OPTIONS } from "@/authored/feedback-record.schema";
import type { DisputeTarget } from "./dispute";
import type { PilotView } from "./evaluation-report-checks";

export type DisputeOption = keyof typeof PILOT_OPTIONS;

const isOption = (option: string): option is DisputeOption => option in PILOT_OPTIONS;

export const DISPUTE_OPTIONS: readonly DisputeOption[] = Object.keys(PILOT_OPTIONS)
  .filter(isOption)
  .filter((o) => PILOT_OPTIONS[o].disputeType !== "experience authority");

const takesCollins = (target: DisputeTarget, judgments: PilotView["judgments"]) =>
  target.kind === "judgment"
    ? judgments.some((j) => j.id === target.judgmentId && j.quotesCollins)
    : target.about === "omission";

// IF-21
export const offeredOptions = (target: DisputeTarget, judgments: PilotView["judgments"]): readonly DisputeOption[] =>
  DISPUTE_OPTIONS.filter((o) => o !== "collins" || takesCollins(target, judgments));
