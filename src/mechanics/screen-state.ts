// IF-04, IF-05, IF-06, IF-29; MVP §11, *The Run Harness* ("Worked out, not written"); #79, *Screen state*
import type { FlightRecord, Step } from "@/authored/flight-record.schema";
import type { WordId } from "@/authored/interface-words";

// IF-04, IF-06
export const NO_FLIGHT_STEPS = ["package loop exhausted", "preparation failed"] as const satisfies readonly Step[];

// IF-04
export const SCREEN_STEPS = [
  "request",
  ...NO_FLIGHT_STEPS,
  "package flown",
  "scene shown",
  "debrief closed",
] as const satisfies readonly Step[];

type Stands = "preparing" | "ready" | "begun";

export interface ScreenState {
  current: { flightId: string; stands: Stands } | null;
  entry: Extract<WordId, "entry.start" | "entry.continue" | "entry.ready">;
  // IF-06
  noFlight: boolean;
}

const has = (record: FlightRecord, step: Step) => record.some((e) => e.step === step);

// IF-06
const endedWithNoFlight = (record: FlightRecord) => NO_FLIGHT_STEPS.some((step) => has(record, step));

// IF-04
const isCurrent = (record: FlightRecord) =>
  has(record, "request") && !endedWithNoFlight(record) && !has(record, "debrief closed");

// IF-05, IF-07
const standsOf = (record: FlightRecord): Stands =>
  has(record, "scene shown") ? "begun" : has(record, "package flown") ? "ready" : "preparing";

export function screenState(pilotFlights: readonly FlightRecord[]): ScreenState {
  const record = pilotFlights.filter(isCurrent).at(-1);
  const first = record?.[0];
  if (record === undefined || first === undefined) {
    const last = pilotFlights.at(-1);
    return { current: null, entry: "entry.start", noFlight: last !== undefined && endedWithNoFlight(last) };
  }
  const stands = standsOf(record);
  return {
    current: { flightId: first.flightId, stands },
    entry: stands === "ready" ? "entry.ready" : "entry.continue",
    noFlight: false,
  };
}
