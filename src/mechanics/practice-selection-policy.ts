import type { PracticeBrief } from "@/authored/practice-brief.schema";
import type { Step } from "@/authored/flight-record.schema";
import type { AuthoredTexts } from "./authored-texts";
import type { Collins } from "./collins";
import type { FlightRecordStore } from "./flight-record-store";
import { flightHistory } from "./flight-record-views";
import { selectPractice, strategyOf } from "./select-practice";

export interface PracticeSelectionPolicy {
  briefFor(pilotId: string, seed: string): Promise<PracticeBrief>;
}

const HISTORY_STEPS = [
  "practice brief",
  "bundle",
  "package designer",
  "package flown",
  "scene shown",
] as const satisfies readonly Step[];

export function practiceSelectionPolicy(
  store: FlightRecordStore,
  collins: Collins,
  texts: AuthoredTexts,
): PracticeSelectionPolicy {
  const strategy = strategyOf(texts);
  return {
    async briefFor(pilotId, seed) {
      const history = flightHistory(await store.pilotFlights(pilotId, HISTORY_STEPS), pilotId);
      return selectPractice(collins, strategy, history, seed);
    },
  };
}
