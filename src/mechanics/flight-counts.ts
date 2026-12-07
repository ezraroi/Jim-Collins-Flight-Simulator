// MVP §11, *The local stack*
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

type Stands = keyof FlightCounts;

// IF-06
const standsOf = (steps: ReadonlySet<Step>): Stands | undefined =>
  NO_FLIGHT_STEPS.some((step) => steps.has(step))
    ? undefined
    : steps.has("debrief shown")
      ? "debriefed"
      : steps.has("end flight")
        ? "ended"
        : "running";

export function flightCounts(events: readonly FlightStep[]): FlightCounts {
  const flights = new Map<string, Set<Step>>();
  for (const { flightId, step } of events) flights.set(flightId, (flights.get(flightId) ?? new Set()).add(step));
  const counts: FlightCounts = { running: 0, ended: 0, debriefed: 0 };
  for (const steps of flights.values()) {
    const stands = standsOf(steps);
    if (stands !== undefined) counts[stands] += 1;
  }
  return counts;
}
