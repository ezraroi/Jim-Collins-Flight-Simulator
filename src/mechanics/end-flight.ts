// IF-14, IF-15; MVP §8; MVP §11, *The Run Harness*: only the pilot ends a flight, and this module alone writes *end flight*
import { FlightEvent } from "@/authored/flight-record.schema";
import type { ClockAndIds } from "./clock-and-ids";
import { conversationOf } from "./conversation";
import type { FlightRecordStore } from "./flight-record-store";
import { ok, refuse, refuseWith, type Result } from "./result";

interface Services {
  store: FlightRecordStore;
  clockAndIds: ClockAndIds;
}

// flight-record.schema.ts, `KEY_PARTS`
export const endFlightKey = (flightId: string) => ({
  flightId,
  step: "end flight" as const,
  attempt: "",
  turnIndex: 0,
  retry: 0,
});

// IF-14: the pilot's confirmed End flight; a second one at the same key adds nothing
export async function endFlight(
  { store, clockAndIds }: Services,
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const view = await conversationOf(store, pilotId);
  if (view === undefined || view.awaiting === "scene") return refuse("no flight is under way");
  if (view.awaiting === "ended") return ok({ flightId: view.flightId });
  const event = FlightEvent.parse({ ...endFlightKey(view.flightId), pilotId, at: clockAndIds.now(), data: {} });
  const written = await store.append(event);
  if (!written.ok && !(await hasEnded(store, pilotId, view.flightId))) return refuseWith(written.reasons);
  return ok({ flightId: view.flightId });
}

// IF-14; MVP §11, *How the application runs*: a turn learns from the record that the flight has ended
export const hasEnded = async (store: FlightRecordStore, pilotId: string, flightId: string): Promise<boolean> =>
  (await store.eventAt(pilotId, endFlightKey(flightId))) !== undefined;
