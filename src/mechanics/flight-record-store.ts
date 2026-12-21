import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { FLIGHT_RECORD_SCHEMA_VERSION, FlightEvent, FlightRecord, type Step } from "@/authored/flight-record.schema";
import { stampGaps } from "./context-assembler";
import { flightEvents } from "./database/schema";
import { storedStepsOf, upgraded } from "./flight-record-upgrades";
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
  // #181: the event is made from the flight as it stands under the flight's lock, so it can take the next free number.
  appendTo(flightId: string, eventFor: (record: FlightRecord) => Result<FlightEvent>): Promise<Result<FlightEvent>>;
  flight(pilotId: string, flightId: string, steps?: readonly Step[]): Promise<FlightRecord>;
  pilotFlights(pilotId: string, steps?: readonly Step[]): Promise<FlightRecord[]>;
  eventAt(pilotId: string, key: Key): Promise<FlightEvent | undefined>;
  // SC §16.8
  requestOf(flightId: string): Promise<FlightEvent | undefined>;
  // ADR 0002; #176, *Loading*
  summarizedFlights(where?: { steps?: readonly Step[]; flightId?: string }): Promise<FlightRecord[]>;
}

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

type Row = Omit<typeof flightEvents.$inferSelect, "sequence"> & { sequence?: bigint | number };

const eventOf = (row: Row): FlightEvent => {
  const { sequence, schemaVersion, ...event } = row;
  return FlightEvent.parse(upgraded({ ...event, ...(schemaVersion === null ? {} : { schemaVersion }) }));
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

  const appendTo = (
    flightId: string,
    eventFor: (record: FlightRecord) => Result<FlightEvent>,
    andThen?: AndThen,
  ): Promise<Result<FlightEvent>> =>
    database.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(${FLIGHT_LOCK}, hashtext(${flightId}))`);
      const record = await flightEventsOf(tx, flightId);
      const event = eventFor(record);
      if (!event.ok) return event;
      if (event.value.flightId !== flightId) return notOkWith(["the event is of another flight"]);
      const parsed = FlightEvent.safeParse({ ...event.value, schemaVersion: FLIGHT_RECORD_SCHEMA_VERSION });
      if (!parsed.success) return notOkWith(issuesOf(parsed.error));
      const gaps = stampGaps(parsed.data);
      if (gaps.length > 0) return notOkWith(gaps);
      const whole = FlightRecord.safeParse([...record, parsed.data]);
      if (!whole.success) return notOkWith(issuesOf(whole.error));
      await tx.insert(flightEvents).values(parsed.data);
      await andThen?.(connectionOf(tx));
      return ok(parsed.data);
    });

  const append = (event: FlightEvent, andThen?: AndThen) => appendTo(event.flightId, () => ok(event), andThen);

  const flight = async (pilotId: string, flightId: string, steps?: readonly Step[]) =>
    (
      await database
        .select()
        .from(flightEvents)
        .where(
          and(
            eq(flightEvents.pilotId, pilotId),
            eq(flightEvents.flightId, flightId),
            steps === undefined ? undefined : inArray(flightEvents.step, storedStepsOf(steps)),
          ),
        )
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
              steps === undefined ? undefined : inArray(flightEvents.step, storedStepsOf(steps)),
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
          inArray(flightEvents.step, storedStepsOf([key.step])),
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

  const summarizedFlights = async ({ steps, flightId }: { steps?: readonly Step[]; flightId?: string } = {}) =>
    grouped(
      (
        await database
          .select({
            flightId: flightEvents.flightId,
            step: flightEvents.step,
            attempt: flightEvents.attempt,
            turnIndex: flightEvents.turnIndex,
            retry: flightEvents.retry,
            pilotId: flightEvents.pilotId,
            at: flightEvents.at,
            schemaVersion: flightEvents.schemaVersion,
            data: sql<unknown>`CASE WHEN ${flightEvents.data}::jsonb ? 'context' THEN jsonb_set(
              ${flightEvents.data}::jsonb,
              '{context}',
              jsonb_build_object('parts', CASE WHEN jsonb_typeof(${flightEvents.data}::jsonb #> '{context,parts}') = 'array'
                THEN (SELECT coalesce(jsonb_agg(jsonb_build_object(
                    'artifact', p -> 'artifact',
                    'version', p -> 'version',
                    'size', CASE WHEN json_typeof(p -> 'content') = 'string' THEN length(p ->> 'content') ELSE length((p -> 'content')::text) END
                  ) ORDER BY n), '[]'::jsonb)
                  FROM json_array_elements(${flightEvents.data} #> '{context,parts}') WITH ORDINALITY AS part(p, n))
                ELSE '[]'::jsonb END)
            ) ELSE ${flightEvents.data}::jsonb END`,
          })
          .from(flightEvents)
          .where(
            and(
              steps === undefined ? undefined : inArray(flightEvents.step, storedStepsOf(steps)),
              flightId === undefined ? undefined : eq(flightEvents.flightId, flightId),
            ),
          )
          .orderBy(asc(flightEvents.sequence))
      ).map(eventOf),
    );

  return { append, appendTo, flight, pilotFlights, eventAt, requestOf, summarizedFlights };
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
