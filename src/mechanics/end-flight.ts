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
      await queue.send("consolidation", { flightId: view.flightId, retry: 0 }, inTransaction);
      await queue.send("debrief", { flightId: view.flightId, retry: 0 }, inTransaction);
      await queue.send("session-analyzer", { flightId: view.flightId, retry: 0 }, inTransaction);
      await queue.send("prepare-next-flight", { flightId: view.flightId }, inTransaction);
      return ok({ flightId: view.flightId });
    })
    .finally(() => {
      client.release();
    });
}

export const hasEnded = async (store: FlightRecordStore, pilotId: string, flightId: string): Promise<boolean> =>
  (await store.eventAt(pilotId, keyAt(flightId, "end flight"))) !== undefined;
