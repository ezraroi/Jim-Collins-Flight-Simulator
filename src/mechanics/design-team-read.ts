import { FlightEvent } from "@/authored/flight-record.schema";
import type { ClockAndIds } from "./clock-and-ids";
import { keyAt, type FlightRecordStore } from "./flight-record-store";
import { notOk, notOkWith, type Result } from "./result";

interface Services {
  store: FlightRecordStore;
  clockAndIds: ClockAndIds;
}

export interface DesignTeamRead {
  flightId: string;
  read: string;
  readBy: string;
  why: string;
  findings: string;
}

export async function recordDesignTeamRead(
  { store, clockAndIds }: Services,
  { flightId, read, readBy, why, findings }: DesignTeamRead,
): Promise<Result<FlightEvent>> {
  const request = await store.requestOf(flightId);
  if (request === undefined) return notOk(`the flight record holds no flight ${flightId}`);
  const event = FlightEvent.safeParse({
    ...keyAt(flightId, "design-team read", { attempt: read }),
    pilotId: request.pilotId,
    at: clockAndIds.now(),
    data: { readBy, why, findings },
  });
  if (!event.success)
    return notOkWith(event.error.issues.map((issue) => `${issue.path.map(String).join(".")}: ${issue.message}`));
  return store.append(event.data);
}
