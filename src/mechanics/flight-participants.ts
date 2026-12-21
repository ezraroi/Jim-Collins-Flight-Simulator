import type { LlmComponent } from "@/authored/stamp.schema";

// Imports nothing at run time, so the back office's screens in the browser can read it.
// #178: the participants, one lane each on the map, in the map's order.
export const PARTICIPANTS = [
  "pilot",
  "Runtime",
  "our code",
  "Package Designer",
  "Package Quality Gate",
  "Consolidator",
  "Evaluator",
  "Session Analyzer",
] as const satisfies readonly ("pilot" | "our code" | LlmComponent)[];
export type Participant = (typeof PARTICIPANTS)[number];

export const SECTIONS = ["before the flight", "the conversation", "after the flight"] as const;
export type Section = (typeof SECTIONS)[number];
