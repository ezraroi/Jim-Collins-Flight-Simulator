// IF-04, IF-05, IF-29; MVP §11, *The Run Harness* ("Worked out, not written"); #79, *Screen state*
import type { FlightRecord, Step } from "@/authored/flight-record.schema";
import type { WordId } from "@/authored/interface-words";

// IF-04
export const SCREEN_STEPS = [
  "request",
  "package loop exhausted",
  "package flown",
  "scene shown",
  "debrief closed",
] as const satisfies readonly Step[];

export type Stands = "preparing" | "ready" | "begun";

export interface ScreenState {
  current: { flightId: string; stands: Stands } | null;
  entry: Extract<WordId, "entry.start" | "entry.continue" | "entry.ready">;
}

const has = (record: FlightRecord, step: Step) => record.some((e) => e.step === step);

// IF-04
const isCurrent = (record: FlightRecord) =>
  has(record, "request") && !has(record, "package loop exhausted") && !has(record, "debrief closed");

// IF-05, IF-07
const standsOf = (record: FlightRecord): Stands =>
  has(record, "scene shown") ? "begun" : has(record, "package flown") ? "ready" : "preparing";

export function screenState(pilotFlights: readonly FlightRecord[]): ScreenState {
  const record = pilotFlights.filter(isCurrent).at(-1);
  const first = record?.[0];
  if (record === undefined || first === undefined) return { current: null, entry: "entry.start" };
  const stands = standsOf(record);
  return {
    current: { flightId: first.flightId, stands },
    entry: stands === "ready" ? "entry.ready" : "entry.continue",
  };
}
