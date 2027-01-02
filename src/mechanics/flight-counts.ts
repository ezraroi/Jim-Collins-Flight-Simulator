import type { Step } from "@/authored/flight-record.schema";
import { NO_FLIGHT_STEPS } from "./screen-state";

interface FlightStep {
  flightId: string;
  step: Step;
}

export interface FlightCounts {
  running: number;
  ended: number;
  debriefed: number;
}

// #177
export type Stands = "waiting for its pilot" | "preparing" | "open" | "ended" | "debriefed" | "no flight prepared";

export const standsOf = (steps: ReadonlySet<Step>): Stands =>
  NO_FLIGHT_STEPS.some((step) => steps.has(step))
    ? "no flight prepared"
    : !steps.has("request")
      ? "waiting for its pilot"
      : steps.has("debrief shown")
        ? "debriefed"
        : steps.has("end flight")
          ? "ended"
          : steps.has("package flown")
            ? "open"
            : "preparing";

const COUNTED: Record<Stands, keyof FlightCounts | undefined> = {
  "waiting for its pilot": undefined,
  preparing: "running",
  open: "running",
  ended: "ended",
  debriefed: "debriefed",
  "no flight prepared": undefined,
};

export function flightCounts(events: readonly FlightStep[]): FlightCounts {
  const flights = new Map<string, Set<Step>>();
  for (const { flightId, step } of events) flights.set(flightId, (flights.get(flightId) ?? new Set()).add(step));
  const counts: FlightCounts = { running: 0, ended: 0, debriefed: 0 };
  for (const steps of flights.values()) {
    const counted = COUNTED[standsOf(steps)];
    if (counted !== undefined) counts[counted] += 1;
  }
  return counts;
}
