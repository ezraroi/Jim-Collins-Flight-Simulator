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
export type Stands = "preparing" | "active" | "ended" | "debriefed" | "no flight prepared";

export const STANDS_STEPS = [
  ...NO_FLIGHT_STEPS,
  "package flown",
  "end flight",
  "debrief shown",
] as const satisfies readonly Step[];

export const standsOf = (steps: ReadonlySet<Step>): Stands =>
  NO_FLIGHT_STEPS.some((step) => steps.has(step))
    ? "no flight prepared"
    : steps.has("debrief shown")
      ? "debriefed"
      : steps.has("end flight")
        ? "ended"
        : steps.has("package flown")
          ? "active"
          : "preparing";

const COUNTED: Record<Stands, keyof FlightCounts | undefined> = {
  preparing: "running",
  active: "running",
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
