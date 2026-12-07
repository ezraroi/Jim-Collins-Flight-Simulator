// PS-01, PS-02, PS-03; SC §9.1; MVP §3, §7; practice-selection-strategy.md
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import type { Step } from "@/authored/flight-record.schema";
import type { Collins } from "./collins";
import type { FlightRecordStore } from "./flight-record-store";
import { flightHistory } from "./flight-record-views";
import { selectPractice } from "./select-practice";

export interface PracticeSelectionPolicy {
  briefFor(pilotId: string, flightId: string): Promise<PracticeBrief>;
}

// PS-02, PS-03
const HISTORY_STEPS = [
  "practice brief",
  "bundle",
  "package designer",
  "package flown",
] as const satisfies readonly Step[];

// PS-08: the flight is the seed
export function practiceSelectionPolicy(store: FlightRecordStore, collins: Collins): PracticeSelectionPolicy {
  return {
    async briefFor(pilotId, flightId) {
      const history = flightHistory(await store.pilotFlights(pilotId, HISTORY_STEPS), pilotId);
      return selectPractice(collins, history, flightId);
    },
  };
}
