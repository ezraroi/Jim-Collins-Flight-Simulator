// MVP §1, §5 row 10, §9; MVP §11, *The Run Harness*; flight-record.schema.ts, "design-team read"
import { FlightEvent } from "@/authored/flight-record.schema";
import type { ClockAndIds } from "./clock-and-ids";
import type { FlightRecordStore } from "./flight-record-store";
import { refuse, refuseWith, type Result } from "./result";

interface Services {
  store: FlightRecordStore;
  clockAndIds: ClockAndIds;
}

export interface DesignTeamRead {
  flightId: string;
  // MVP §11, *The Run Harness*: the key's attempt part
  read: string;
  readBy: string;
  why: string;
  findings: string;
}

export async function recordDesignTeamRead(
  { store, clockAndIds }: Services,
  { flightId, read, readBy, why, findings }: DesignTeamRead,
): Promise<Result<FlightEvent>> {
  // MVP §9: which pilot flew the Flight Package
  const request = await store.requestOf(flightId);
  if (request === undefined) return refuse(`the flight record holds no flight ${flightId}`);
  const event = FlightEvent.safeParse({
    flightId,
    step: "design-team read",
    attempt: read,
    turnIndex: 0,
    retry: 0,
    pilotId: request.pilotId,
    at: clockAndIds.now(),
    data: { readBy, why, findings },
  });
  if (!event.success)
    return refuseWith(event.error.issues.map((issue) => `${issue.path.map(String).join(".")}: ${issue.message}`));
  return store.append(event.data);
}
