import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { FlightEvent, FlightRecord, type Step } from "@/authored/flight-record.schema";
import { stampGaps } from "./context-assembler";
import { flightEvents } from "./database/schema";
import type { Connection } from "./jobs";
import { ok, notOkWith, type Result } from "./result";

export type Database = PgDatabase<NodePgQueryResultHKT>;

export type Key = Pick<FlightEvent, "flightId" | "step" | "attempt" | "turnIndex" | "retry">;

export const keyAt = <S extends Step>(
  flightId: string,
  step: S,
  { attempt = "", turnIndex = 0, retry = 0 }: { attempt?: string; turnIndex?: number; retry?: number } = {},
) => ({ flightId, step, attempt, turnIndex, retry });

// MVP §11, *The Run Harness*
const FLIGHT_LOCK = 1;
const PILOT_LOCK = 2;

// MVP §11, *The Run Harness*
export type AndThen = (connection: Connection) => Promise<void>;

export interface FlightRecordStore {
  append(event: FlightEvent, andThen?: AndThen): Promise<Result<FlightEvent>>;
  flight(pilotId: string, flightId: string): Promise<FlightRecord>;
  pilotFlights(pilotId: string, steps?: readonly Step[]): Promise<FlightRecord[]>;
  eventAt(pilotId: string, key: Key): Promise<FlightEvent | undefined>;
  // SC §16.8
  requestOf(flightId: string): Promise<FlightEvent | undefined>;
  // MVP §11, *The Run Harness*
  endedFlightsOwing(): Promise<{ pilotId: string; flightId: string }[]>;
}

/** The work no pilot waits for, which every ended flight owes (MVP §9). */
const OWED_AFTER_THE_FLIGHT = [
  "session evidence package",
  "dropped declarations",
  "undeclared-help comparison",
] as const satisfies readonly Step[];

// IF-04
export async function lockPilot(database: Database, pilotId: string): Promise<void> {
  await database.execute(sql`SELECT pg_advisory_xact_lock(${PILOT_LOCK}, hashtext(${pilotId}))`);
}

// pg-boss, `db`
const connectionOf = (tx: Database): Connection => ({
  async executeSql(text, values = []) {
    const pieces = text.split(/\$(\d+)/);
    const query = sql.join(
      pieces.map((piece, i) => (i % 2 === 0 ? sql.raw(piece) : sql`${values[Number(piece) - 1]}`)),
    );
    const result = await tx.execute(query);
    return { rows: result.rows };
  },
});

const eventOf = (row: typeof flightEvents.$inferSelect): FlightEvent => {
  const { sequence, ...event } = row;
  return FlightEvent.parse(event);
};

const issuesOf = (error: { issues: readonly { path: readonly PropertyKey[]; message: string }[] }) =>
  error.issues.map((issue) => `${issue.path.map(String).join(".")}: ${issue.message}`);

function grouped(events: readonly FlightEvent[]): FlightRecord[] {
  const flights = new Map<string, FlightEvent[]>();
  for (const event of events) flights.set(event.flightId, [...(flights.get(event.flightId) ?? []), event]);
  return [...flights.values()];
}

export function flightRecordStore(database: Database): FlightRecordStore {
  const flightEventsOf = async (executor: Database, flightId: string) =>
    (
      await executor
        .select()
        .from(flightEvents)
        .where(eq(flightEvents.flightId, flightId))
        .orderBy(asc(flightEvents.sequence))
    ).map(eventOf);

  const append = (event: FlightEvent, andThen?: AndThen): Promise<Result<FlightEvent>> =>
    database.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(${FLIGHT_LOCK}, hashtext(${event.flightId}))`);
      const parsed = FlightEvent.safeParse(event);
      if (!parsed.success) return notOkWith(issuesOf(parsed.error));
      const gaps = stampGaps(parsed.data);
      if (gaps.length > 0) return notOkWith(gaps);
      const whole = FlightRecord.safeParse([...(await flightEventsOf(tx, event.flightId)), parsed.data]);
      if (!whole.success) return notOkWith(issuesOf(whole.error));
      await tx.insert(flightEvents).values(parsed.data);
      await andThen?.(connectionOf(tx));
      return ok(parsed.data);
    });

  const flight = async (pilotId: string, flightId: string) =>
    (
      await database
        .select()
        .from(flightEvents)
        .where(and(eq(flightEvents.pilotId, pilotId), eq(flightEvents.flightId, flightId)))
        .orderBy(asc(flightEvents.sequence))
    ).map(eventOf);

  const pilotFlights = async (pilotId: string, steps?: readonly Step[]) =>
    grouped(
      (
        await database
          .select()
          .from(flightEvents)
          .where(
            and(
              eq(flightEvents.pilotId, pilotId),
              steps === undefined ? undefined : inArray(flightEvents.step, [...steps]),
            ),
          )
          .orderBy(asc(flightEvents.sequence))
      ).map(eventOf),
    );

  const eventAt = async (pilotId: string, key: Key) => {
    const [row] = await database
      .select()
      .from(flightEvents)
      .where(
        and(
          eq(flightEvents.pilotId, pilotId),
          eq(flightEvents.flightId, key.flightId),
          eq(flightEvents.step, key.step),
          eq(flightEvents.attempt, key.attempt),
          eq(flightEvents.turnIndex, key.turnIndex),
          eq(flightEvents.retry, key.retry),
        ),
      );
    return row === undefined ? undefined : eventOf(row);
  };

  const requestOf = async (flightId: string) => {
    const [row] = await database
      .select()
      .from(flightEvents)
      .where(and(eq(flightEvents.flightId, flightId), eq(flightEvents.step, "request")));
    return row === undefined ? undefined : eventOf(row);
  };

  const endedFlightsOwing = async () =>
    database
      .select({ pilotId: flightEvents.pilotId, flightId: flightEvents.flightId })
      .from(flightEvents)
      .where(inArray(flightEvents.step, ["end flight", ...OWED_AFTER_THE_FLIGHT]))
      .groupBy(flightEvents.pilotId, flightEvents.flightId)
      .having(
        sql`bool_or(${flightEvents.step} = 'end flight') AND count(DISTINCT ${flightEvents.step}) < ${OWED_AFTER_THE_FLIGHT.length + 1}`,
      );

  return { append, flight, pilotFlights, eventAt, requestOf, endedFlightsOwing };
}

export interface Written {
  flightId: string;
  event: FlightEvent;
  added: boolean;
}

export async function written(
  store: FlightRecordStore,
  event: FlightEvent,
  andThen?: AndThen,
): Promise<Result<Written>> {
  const appended = await store.append(event, andThen);
  if (appended.ok) return ok({ flightId: event.flightId, event: appended.value, added: true });
  const stands = await store.eventAt(event.pilotId, event);
  return stands === undefined
    ? notOkWith(appended.reasons)
    : ok({ flightId: event.flightId, event: stands, added: false });
}

// L4; SC §16.8
export async function jobFlight(
  store: FlightRecordStore,
  flightId: string,
  job: string,
): Promise<{ pilotId: string; record: FlightRecord }> {
  const request = await store.requestOf(flightId);
  if (request === undefined) throw new Error(`a ${job} job points at no request`);
  return { pilotId: request.pilotId, record: await store.flight(request.pilotId, flightId) };
}

export const flightOf = (stands: Result<Written>): Result<{ flightId: string }> =>
  stands.ok ? ok({ flightId: stands.value.flightId }) : stands;
