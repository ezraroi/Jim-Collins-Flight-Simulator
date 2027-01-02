import { FIRST_PICKED_LANGUAGE, type FlightLanguage } from "@/authored/flight-languages";
import type { FlightRecord, Step } from "@/authored/flight-record.schema";
import type { WordId } from "@/authored/interface-words";
import { languageOf } from "./flight-record-views";

export const NO_FLIGHT_STEPS = ["package loop exhausted", "preparation failed"] as const satisfies readonly Step[];

export const SCREEN_STEPS = [
  "request",
  "practice brief",
  ...NO_FLIGHT_STEPS,
  "package flown",
  "scene shown",
  "debrief closed",
] as const satisfies readonly Step[];

type Stands = "preparing" | "ready" | "begun";

export interface ScreenState {
  active: { flightId: string; stands: Stands } | null;
  entry: Extract<WordId, "entry.start" | "entry.continue" | "entry.ready">;
  noFlight: boolean;
  // IF-38
  language: FlightLanguage;
}

const has = (record: FlightRecord, step: Step) => record.some((e) => e.step === step);

const endedWithNoFlight = (record: FlightRecord) => NO_FLIGHT_STEPS.some((step) => has(record, step));

// IF-04
export const isActiveFlight = (record: FlightRecord) =>
  has(record, "request") && !endedWithNoFlight(record) && !has(record, "debrief closed");

// MVP §8
export const isNextFlight = (record: FlightRecord) =>
  !has(record, "request") && has(record, "practice brief") && !endedWithNoFlight(record);

// MVP §1; ADR 0002
export const isClosedInTheBackOffice = (record: FlightRecord) => isActiveFlight(record) || isNextFlight(record);

const standsOf = (record: FlightRecord): Stands =>
  has(record, "scene shown") ? "begun" : has(record, "package flown") ? "ready" : "preparing";

export function screenState(pilotFlights: readonly FlightRecord[]): ScreenState {
  const last = pilotFlights.filter((record) => has(record, "request")).at(-1);
  const record = pilotFlights.filter(isActiveFlight).at(-1);
  const recorded = record ?? last;
  const language = recorded === undefined ? FIRST_PICKED_LANGUAGE : languageOf(recorded);
  const first = record?.[0];
  if (record === undefined || first === undefined) {
    return {
      active: null,
      entry: "entry.start",
      noFlight: last !== undefined && endedWithNoFlight(last),
      language,
    };
  }
  const stands = standsOf(record);
  return {
    active: { flightId: first.flightId, stands },
    entry: stands === "ready" ? "entry.ready" : "entry.continue",
    noFlight: false,
    language,
  };
}
