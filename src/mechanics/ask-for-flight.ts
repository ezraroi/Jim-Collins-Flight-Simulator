// IF-01, IF-04; MVP §5, row 1; MVP §11, *The Run Harness*, *How the application runs*, L2, L4
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import type { ClockAndIds } from "./clock-and-ids";
import { flightRecordStore, lockPilot } from "./flight-record-store";
import type { JobQueue } from "./jobs";
import { SCREEN_STEPS, screenState } from "./screen-state";

interface Services {
  pool: Pool;
  queue: JobQueue;
  clockAndIds: ClockAndIds;
}

export type Asked = { kind: "asked"; flightId: string } | { kind: "current flight"; flightId: string };

// IF-04: one transaction holds the pilot, so a double submit writes one request; the job is queued in it (L2)
export async function askForFlight({ pool, queue, clockAndIds }: Services, pilotId: string): Promise<Asked> {
  const client = await pool.connect();
  return drizzle(client)
    .transaction(async (tx): Promise<Asked> => {
      await lockPilot(tx, pilotId);
      const store = flightRecordStore(tx);
      const { current } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
      if (current !== null) return { kind: "current flight", flightId: current.flightId };
      const flightId = clockAndIds.newId();
      const written = await store.append({
        flightId,
        step: "request",
        attempt: "",
        turnIndex: 0,
        retry: 0,
        pilotId,
        at: clockAndIds.now(),
        data: {},
      });
      if (!written.ok) throw new Error(`the record refused a new flight's request: ${written.reasons.join("; ")}`);
      await queue.send("prepare-flight", { flightId }, { executeSql: (text, values) => client.query(text, values) });
      return { kind: "asked", flightId };
    })
    .finally(() => {
      client.release();
    });
}
