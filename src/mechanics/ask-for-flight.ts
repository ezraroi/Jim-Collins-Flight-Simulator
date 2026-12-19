import type { FlightLanguage } from "@/authored/flight-languages";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import type { ClockAndIds } from "./clock-and-ids";
import { flightRecordStore, keyAt, lockPilot } from "./flight-record-store";
import type { JobQueue } from "./jobs";
import { SCREEN_STEPS, screenState } from "./screen-state";

interface Services {
  pool: Pool;
  queue: JobQueue;
  clockAndIds: ClockAndIds;
}

export type Asked = { kind: "asked"; flightId: string } | { kind: "current flight"; flightId: string };

export async function askForFlight(
  { pool, queue, clockAndIds }: Services,
  pilotId: string,
  language: FlightLanguage,
): Promise<Asked> {
  const client = await pool.connect();
  return drizzle(client)
    .transaction(async (tx): Promise<Asked> => {
      await lockPilot(tx, pilotId);
      const store = flightRecordStore(tx);
      const { current } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
      if (current !== null) return { kind: "current flight", flightId: current.flightId };
      const flightId = clockAndIds.newId();
      const written = await store.append({
        ...keyAt(flightId, "request"),
        pilotId,
        at: clockAndIds.now(),
        data: { language },
      });
      if (!written.ok) throw new Error(`the record refused a new flight's request: ${written.reasons.join("; ")}`);
      await queue.send("prepare-flight", { flightId }, { executeSql: (text, values) => client.query(text, values) });
      return { kind: "asked", flightId };
    })
    .finally(() => {
      client.release();
    });
}
