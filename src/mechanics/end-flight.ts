// IF-14, IF-15, IF-16; MVP §8; MVP §11, *The Run Harness*, L2: only the pilot ends a flight, and this module alone writes *end flight*
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { FlightEvent } from "@/authored/flight-record.schema";
import type { ClockAndIds } from "./clock-and-ids";
import { conversationOf } from "./conversation";
import { flightOf, flightRecordStore, keyAt, written, type FlightRecordStore } from "./flight-record-store";
import type { JobQueue } from "./jobs";
import { ok, notOk, type Result } from "./result";

interface Services {
  pool: Pool;
  queue: JobQueue;
  clockAndIds: ClockAndIds;
}

// IF-14: the pilot's confirmed End flight; a second one at the same key adds nothing. IF-16; L2; MVP §4; SC §12.4: the debrief job and the Session Analyzer's job are queued in the transaction that writes *end flight*
export async function endFlight(
  { pool, queue, clockAndIds }: Services,
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const client = await pool.connect();
  return drizzle(client)
    .transaction(async (tx): Promise<Result<{ flightId: string }>> => {
      const store = flightRecordStore(tx);
      const view = await conversationOf(store, pilotId);
      if (view === undefined || view.awaiting === "scene") return notOk("no flight is under way");
      if (view.awaiting === "ended") return ok({ flightId: view.flightId });
      const event = FlightEvent.parse({
        ...keyAt(view.flightId, "end flight"),
        pilotId,
        at: clockAndIds.now(),
        data: {},
      });
      const stands = await written(store, event);
      if (!stands.ok || !stands.value.added) return flightOf(stands);
      const inTransaction = { executeSql: (text: string, values?: unknown[]) => client.query(text, values) };
      await queue.send("debrief", { flightId: view.flightId, retry: 0 }, inTransaction);
      await queue.send("session-analyzer", { flightId: view.flightId }, inTransaction);
      return ok({ flightId: view.flightId });
    })
    .finally(() => {
      client.release();
    });
}

// IF-14; MVP §11, *How the application runs*: a turn learns from the record that the flight has ended
export const hasEnded = async (store: FlightRecordStore, pilotId: string, flightId: string): Promise<boolean> =>
  (await store.eventAt(pilotId, keyAt(flightId, "end flight"))) !== undefined;
