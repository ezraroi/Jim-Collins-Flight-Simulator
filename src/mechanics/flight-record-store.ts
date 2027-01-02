import { and, asc, eq, inArray, notExists, sql, type SQL } from "drizzle-orm";
import { alias, type PgDatabase } from "drizzle-orm/pg-core";
import type { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import {
  FLIGHT_RECORD_SCHEMA_VERSION,
  FlightEvent,
  FlightRecord,
  type Key,
  PREPARATION_STEPS,
  type Step,
} from "@/authored/flight-record.schema";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { stampGaps } from "./context-assembler";
import { flightEvents, packageEvents } from "./database/schema";
import { storedStepsOf, upgraded } from "./flight-record-upgrades";
import type { Connection } from "./jobs";
import { ok, notOkWith, type Result } from "./result";

export type Database = PgDatabase<NodePgQueryResultHKT>;

export const keyAt = <S extends Step>(
  flightId: string,
  step: S,
  {
    attempt = "",
    turnIndex = 0,
    retry = 0,
    preparationId,
  }: { attempt?: string; turnIndex?: number; retry?: number; preparationId?: string | undefined } = {},
) => ({
  flightId,
  step,
  attempt,
  turnIndex,
  retry,
  ...(preparationId === undefined ? {} : { preparationId }),
});

// MVP §11, *The Run Harness*
const FLIGHT_LOCK = 1;
const PILOT_LOCK = 2;

// MVP §11, *The Run Harness*
export type AndThen = (connection: Connection) => Promise<void>;

export interface FlightRecordStore {
  append(event: FlightEvent, andThen?: AndThen): Promise<Result<FlightEvent>>;
  // #181
  appendTo(flightId: string, eventFor: (record: FlightRecord) => Result<FlightEvent>): Promise<Result<FlightEvent>>;
  flight(pilotId: string, flightId: string, steps?: readonly Step[]): Promise<FlightRecord>;
  // ADR 0003
  preparationOf(event: Pick<FlightEvent, "pilotId" | "flightId" | "preparationId">): Promise<FlightRecord>;
  pilotFlights(pilotId: string, steps?: readonly Step[]): Promise<FlightRecord[]>;
  eventAt(pilotId: string, key: Key): Promise<FlightEvent | undefined>;
  // SC §16.8
  pilotOf(flightId: string): Promise<string | undefined>;
  requestOf(flightId: string): Promise<FlightEvent | undefined>;
  // ADR 0002; #176, *Loading*
  summarizedFlights(where?: { steps?: readonly Step[]; flightId?: string }): Promise<FlightRecord[]>;
  // MVP §8; ADR 0003
  storedPreparations(
    readInto: { pilotId: string; flightId: string },
    need: Pick<PracticeBrief, "aim" | "collinsRetrievalDirection">,
  ): Promise<FlightRecord[]>;
  // IF-04
  underPilotLock<T>(
    pilotId: string,
    work: (store: FlightRecordStore, connection: Connection) => Promise<T>,
  ): Promise<T>;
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

interface Row {
  flightId: string;
  preparationId?: string;
  step: string;
  attempt: string;
  turnIndex: number;
  retry: number;
  pilotId: string;
  at: string;
  data: unknown;
  schemaVersion: string | null;
}

const eventOf = ({ schemaVersion, ...event }: Row): FlightEvent =>
  FlightEvent.parse(upgraded({ ...event, ...(schemaVersion === null ? {} : { schemaVersion }) }));

type Data = typeof flightEvents.data | typeof packageEvents.data;

// ADR 0002; #176, *Loading*
const summarized = (data: Data) => sql<unknown>`CASE WHEN ${data}::jsonb ? 'context' THEN jsonb_set(
  ${data}::jsonb,
  '{context}',
  jsonb_build_object('parts', CASE WHEN jsonb_typeof(${data}::jsonb #> '{context,parts}') = 'array'
    THEN (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'artifact', p -> 'artifact',
        'version', p -> 'version',
        'size', CASE WHEN json_typeof(p -> 'content') = 'string' THEN length(p ->> 'content') ELSE length((p -> 'content')::text) END
      ) ORDER BY n), '[]'::jsonb)
      FROM json_array_elements(${data} #> '{context,parts}') WITH ORDINALITY AS part(p, n))
    ELSE '[]'::jsonb END)
) ELSE ${data}::jsonb END`;

const whole = (data: Data) => sql<unknown>`${data}`;

const flightColumns = (dataOf: (data: Data) => SQL<unknown>) => ({
  flightId: flightEvents.flightId,
  step: flightEvents.step,
  attempt: flightEvents.attempt,
  turnIndex: flightEvents.turnIndex,
  retry: flightEvents.retry,
  pilotId: flightEvents.pilotId,
  at: flightEvents.at,
  schemaVersion: flightEvents.schemaVersion,
  data: dataOf(flightEvents.data),
});

const packageColumns = (dataOf: (data: Data) => SQL<unknown>) => ({
  preparationId: packageEvents.preparationId,
  step: packageEvents.step,
  attempt: packageEvents.attempt,
  turnIndex: packageEvents.turnIndex,
  retry: packageEvents.retry,
  at: packageEvents.at,
  schemaVersion: packageEvents.schemaVersion,
  data: dataOf(packageEvents.data),
});

const CHOSEN = "preparation chosen" satisfies Step;

const isOfChosen = and(
  eq(flightEvents.step, CHOSEN),
  sql`${flightEvents.data} ->> 'preparationId' = ${packageEvents.preparationId}`,
);

interface Reading {
  // ADR 0003
  preparations: "the one that stands" | "every one";
  data: (data: Data) => SQL<unknown>;
}

// MVP §5; ADR 0003
async function flightsWhere(
  database: Database,
  where: SQL | undefined,
  steps: readonly Step[] | undefined,
  { preparations, data }: Reading,
): Promise<FlightRecord[]> {
  const own = await database
    .select({ place: flightEvents.sequence, ...flightColumns(data) })
    .from(flightEvents)
    .where(and(where, steps === undefined ? undefined : inArray(flightEvents.step, storedStepsOf(steps))))
    .orderBy(asc(flightEvents.sequence));
  const later = alias(flightEvents, "later");
  const stands = notExists(
    database
      .select({ sequence: later.sequence })
      .from(later)
      .where(
        and(
          eq(later.flightId, flightEvents.flightId),
          eq(later.step, CHOSEN),
          sql`${later.sequence} > ${flightEvents.sequence}`,
        ),
      ),
  );
  const prepared = await database
    .select({
      place: flightEvents.sequence,
      flightId: flightEvents.flightId,
      pilotId: flightEvents.pilotId,
      ...packageColumns(data),
    })
    .from(packageEvents)
    .innerJoin(flightEvents, isOfChosen)
    .where(
      and(
        where,
        preparations === "every one" ? undefined : stands,
        steps === undefined ? undefined : inArray(packageEvents.step, storedStepsOf(steps)),
      ),
    )
    .orderBy(asc(packageEvents.sequence));
  return grouped(
    [...own, ...prepared].sort((a, b) => a.place - b.place).map(({ place: _, ...row }) => eventOf(row)),
    (e) => e.flightId,
  );
}

const WHOLE: Reading = { preparations: "the one that stands", data: whole };

const issuesOf = (error: { issues: readonly { path: readonly PropertyKey[]; message: string }[] }) =>
  error.issues.map((issue) => `${issue.path.map(String).join(".")}: ${issue.message}`);

function grouped(events: readonly FlightEvent[], by: (e: FlightEvent) => string | undefined): FlightRecord[] {
  const records = new Map<string | undefined, FlightEvent[]>();
  for (const event of events) {
    const record = records.get(by(event));
    if (record === undefined) records.set(by(event), [event]);
    else record.push(event);
  }
  return [...records.values()];
}

// ADR 0003
const opensIt = (record: FlightRecord, preparationId: string) =>
  record.some((e) => e.step === CHOSEN && e.data.preparationId === preparationId && e.data.from === "generation");

async function inserted(tx: Database, { preparationId, ...event }: FlightEvent): Promise<void> {
  if (preparationId === undefined) {
    await tx.insert(flightEvents).values(event);
    return;
  }
  const { flightId: _flight, pilotId: _pilot, ...ofThePreparation } = event;
  await tx
    .insert(packageEvents)
    .values({ ...ofThePreparation, preparationId, schemaVersion: FLIGHT_RECORD_SCHEMA_VERSION });
}

export function flightRecordStore(database: Database): FlightRecordStore {
  const appendTo = (
    flightId: string,
    eventFor: (record: FlightRecord) => Result<FlightEvent>,
    andThen?: AndThen,
  ): Promise<Result<FlightEvent>> =>
    database.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(${FLIGHT_LOCK}, hashtext(${flightId}))`);
      const [record = []] = await flightsWhere(tx, eq(flightEvents.flightId, flightId), undefined, {
        ...WHOLE,
        preparations: "every one",
      });
      const event = eventFor(record);
      if (!event.ok) return event;
      if (event.value.flightId !== flightId) return notOkWith(["the event is of another flight"]);
      const parsed = FlightEvent.safeParse({ ...event.value, schemaVersion: FLIGHT_RECORD_SCHEMA_VERSION });
      if (!parsed.success) return notOkWith(issuesOf(parsed.error));
      const { preparationId } = parsed.data;
      if (preparationId !== undefined && !opensIt(record, preparationId))
        return notOkWith(["the event is of a preparation this flight did not open"]);
      const gaps = stampGaps(parsed.data);
      if (gaps.length > 0) return notOkWith(gaps);
      const extended = FlightRecord.safeParse([...record, parsed.data]);
      if (!extended.success) return notOkWith(issuesOf(extended.error));
      await inserted(tx, parsed.data);
      await andThen?.(connectionOf(tx));
      return ok(parsed.data);
    });

  const append = (event: FlightEvent, andThen?: AndThen) => appendTo(event.flightId, () => ok(event), andThen);

  const flight = async (pilotId: string, flightId: string, steps?: readonly Step[]) => {
    const where = and(eq(flightEvents.pilotId, pilotId), eq(flightEvents.flightId, flightId));
    const [record = []] = await flightsWhere(database, where, steps, WHOLE);
    return record;
  };

  const preparationOf: FlightRecordStore["preparationOf"] = async ({ pilotId, flightId, preparationId }) => {
    if (preparationId === undefined) return flight(pilotId, flightId);
    const where = and(eq(flightEvents.pilotId, pilotId), eq(flightEvents.flightId, flightId));
    const [record = []] = await flightsWhere(database, where, PREPARATION_STEPS, {
      ...WHOLE,
      preparations: "every one",
    });
    return record.filter((e) => e.preparationId === preparationId);
  };

  const pilotFlights = (pilotId: string, steps?: readonly Step[]) =>
    flightsWhere(database, eq(flightEvents.pilotId, pilotId), steps, WHOLE);

  const eventAt = async (pilotId: string, { flightId, preparationId, step, attempt, turnIndex, retry }: Key) => {
    const ofTheFlight = and(eq(flightEvents.pilotId, pilotId), eq(flightEvents.flightId, flightId));
    const at = (table: typeof flightEvents | typeof packageEvents) =>
      and(
        inArray(table.step, storedStepsOf([step])),
        eq(table.attempt, attempt),
        eq(table.turnIndex, turnIndex),
        eq(table.retry, retry),
      );
    const [row] =
      preparationId === undefined
        ? await database
            .select(flightColumns(whole))
            .from(flightEvents)
            .where(and(ofTheFlight, at(flightEvents)))
        : await database
            .select({ flightId: flightEvents.flightId, pilotId: flightEvents.pilotId, ...packageColumns(whole) })
            .from(packageEvents)
            .innerJoin(flightEvents, isOfChosen)
            .where(and(ofTheFlight, eq(packageEvents.preparationId, preparationId), at(packageEvents)))
            .limit(1);
    return row === undefined ? undefined : eventOf(row);
  };

  const pilotOf = async (flightId: string) => {
    const [row] = await database
      .select({ pilotId: flightEvents.pilotId })
      .from(flightEvents)
      .where(eq(flightEvents.flightId, flightId))
      .limit(1);
    return row?.pilotId;
  };

  const requestOf = async (flightId: string) => {
    const [row] = await database
      .select(flightColumns(whole))
      .from(flightEvents)
      .where(and(eq(flightEvents.flightId, flightId), eq(flightEvents.step, "request")));
    return row === undefined ? undefined : eventOf(row);
  };

  const summarizedFlights = ({ steps, flightId }: { steps?: readonly Step[]; flightId?: string } = {}) =>
    flightsWhere(database, flightId === undefined ? undefined : eq(flightEvents.flightId, flightId), steps, {
      preparations: "every one",
      data: summarized,
    });

  const storedPreparations: FlightRecordStore["storedPreparations"] = async (readInto, need) => {
    const brief = alias(packageEvents, "brief");
    const ofTheNeed = database
      .select({ preparationId: brief.preparationId })
      .from(brief)
      .where(
        and(
          eq(brief.step, "practice brief"),
          sql`${brief.data} ->> 'aim' = ${need.aim}`,
          sql`${brief.data} #>> '{collinsRetrievalDirection,conceptId}' = ${need.collinsRetrievalDirection.conceptId}`,
        ),
      );
    const rows = await database
      .select(packageColumns(summarized))
      .from(packageEvents)
      .where(inArray(packageEvents.preparationId, ofTheNeed))
      .orderBy(asc(packageEvents.sequence));
    return grouped(
      rows.map((row) => eventOf({ ...row, ...readInto })),
      (e) => e.preparationId,
    );
  };

  const underPilotLock: FlightRecordStore["underPilotLock"] = (pilotId, work) =>
    database.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(${PILOT_LOCK}, hashtext(${pilotId}))`);
      return work(flightRecordStore(tx), connectionOf(tx));
    });

  return {
    append,
    appendTo,
    flight,
    preparationOf,
    pilotFlights,
    eventAt,
    pilotOf,
    requestOf,
    summarizedFlights,
    storedPreparations,
    underPilotLock,
  };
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

export async function appendOrThrow(store: FlightRecordStore, event: unknown, andThen?: AndThen): Promise<FlightEvent> {
  const parsed = FlightEvent.parse(event);
  const stands = await written(store, parsed, andThen);
  if (!stands.ok) throw new Error(`the record refused "${parsed.step}": ${stands.reasons.join("; ")}`);
  return stands.value.event;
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
