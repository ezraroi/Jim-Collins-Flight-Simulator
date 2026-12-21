import type { FlightNote, FlightStep } from "@/mechanics/back-office-reading";
import type { Section } from "@/mechanics/flight-participants";
import { stepName, stepSentence } from "./flight-words";
import type { MarkLook } from "./marks";

// #178: what the map draws of one step, and the words its hover card shows.
export interface MapStep extends MarkLook {
  key: string;
  section: Section;
  talk: boolean;
  voice: "client" | "simulator" | null;
  name: string;
  sentence: string;
  at: string;
  model: string | null;
  parts: { count: number; stepsNamed: number } | null;
  retryOf: string | null;
  given: string[];
  follows: string[];
  passedTo: string[];
  // #181: the notes on the step, shown beside its mark.
  notes: { number: number; writtenBy: string; text: string }[];
}

export const mapSteps = (steps: readonly FlightStep[], notes: readonly FlightNote[] = []): MapStep[] =>
  steps.map((s) => ({
    key: s.key,
    participant: s.participant,
    outcome: s.outcome,
    codeOutcome: s.codeOutcome,
    declaredHelp: s.declaredHelp,
    undeclaredHelp: s.undeclaredHelp,
    section: s.section,
    talk: s.step === "runtime" || s.step === "pilot message",
    voice: s.voice,
    name: stepName(s),
    sentence: stepSentence(s),
    at: s.timing.at,
    model: s.stamp === null ? null : `${s.stamp.model}, ${s.stamp.effort}`,
    parts: s.parts === null ? null : { count: s.parts.length, stepsNamed: s.given.length },
    retryOf: s.retryOf,
    given: s.given,
    follows: s.follows,
    passedTo: s.passedTo,
    notes: notes
      .filter((n) => n.on.kind === "a step" && n.on.key === s.key)
      .map(({ number, writtenBy, text }) => ({ number, writtenBy, text })),
  }));
