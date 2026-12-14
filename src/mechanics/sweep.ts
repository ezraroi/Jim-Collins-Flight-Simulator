import { FlightEvent, type FlightRecord, type Step } from "@/authored/flight-record.schema";
import { jobFlight, keyAt, written } from "./flight-record-store";
import type { JobQueue } from "./jobs";
import { log, type WriteLine } from "./log";
import type { PilotDirectory } from "./pilot-directory";
import { notOk, ok, type Result } from "./result";
import { stampNow, type SessionAnalyzerServices } from "./session-analyzer";
import { nextRunRetry, sessionAnalyzerStands, type SessionAnalyzerStands } from "./session-analyzer-stands";
import { hasUsedReport } from "./post-flight-job";
import { OWES_SHARED_QUOTES_STEPS, owesSharedQuotes, SHARED_QUOTES } from "./shared-quotes";

export interface SweepServices extends SessionAnalyzerServices {
  queue: JobQueue;
  pilots: Pick<PilotDirectory, "pilotIds">;
}

type ReadServices = Pick<SweepServices, "store" | "clockAndIds" | "texts" | "models" | "pilots">;

// MVP §9
const OWED_AFTER_THE_FLIGHT = [
  "session evidence package",
  "dropped declarations",
  "undeclared-help comparison",
] as const satisfies readonly Step[];

// MVP §11, *The Run Harness*
const LIGHT_STEPS = [
  "end flight",
  SHARED_QUOTES,
  ...OWED_AFTER_THE_FLIGHT,
  "session analyzer",
  "session analyzer failed",
  "session analyzer reopened",
] as const satisfies readonly Step[];

const has = (steps: FlightRecord, step: Step) => steps.some((e) => e.step === step);

const readsCalls = (steps: FlightRecord) =>
  !has(steps, SHARED_QUOTES) || (has(steps, "dropped declarations") && !has(steps, "undeclared-help comparison"));

const byFlight = (flights: readonly FlightRecord[]) =>
  new Map(flights.flatMap((events) => (events[0] === undefined ? [] : [[events[0].flightId, events] as const])));

interface Standing {
  flightId: string;
  stands: SessionAnalyzerStands;
  owesSharedQuotes: boolean;
  lacksCodeWork: boolean;
}

function owedJob({ stands, lacksCodeWork }: Standing, now: string): number | undefined {
  if (stands.stands === "owed") return Date.parse(stands.due) <= Date.parse(now) ? stands.retry : undefined;
  return stands.stands === "done" && lacksCodeWork ? 0 : undefined;
}

// MVP §9
async function standsOf(services: ReadServices, pilotId: string, steps: FlightRecord, now: string) {
  const light = sessionAnalyzerStands(steps, now, () => undefined);
  if (light.stands !== "failed for good") return light;
  const [first] = steps;
  if (first === undefined) throw new Error("a flight's light steps hold no event");
  const record = await services.store.flight(pilotId, first.flightId);
  return sessionAnalyzerStands(record, now, () => stampNow(services, record));
}

async function pilotStanding(services: ReadServices, pilotId: string, now: string): Promise<Standing[]> {
  const ended = [...byFlight(await services.store.pilotFlights(pilotId, LIGHT_STEPS))].filter(([, steps]) =>
    has(steps, "end flight"),
  );
  const calls = ended.some(([, steps]) => readsCalls(steps))
    ? byFlight(await services.store.pilotFlights(pilotId, OWES_SHARED_QUOTES_STEPS))
    : new Map<string, FlightRecord>();
  const standing: Standing[] = [];
  for (const [flightId, steps] of ended) {
    const read = readsCalls(steps) ? (calls.get(flightId) ?? []) : [];
    const owes = owesSharedQuotes(read);
    if (!owes && OWED_AFTER_THE_FLIGHT.every((step) => has(steps, step))) continue;
    standing.push({
      flightId,
      stands: await standsOf(services, pilotId, steps, now),
      owesSharedQuotes: owes,
      lacksCodeWork:
        !has(steps, "dropped declarations") || (hasUsedReport(read) && !has(steps, "undeclared-help comparison")),
    });
  }
  return standing;
}

async function endedFlightsStanding(services: ReadServices) {
  const now = services.clockAndIds.now();
  const standing: Standing[] = [];
  for (const pilotId of await services.pilots.pilotIds())
    standing.push(...(await pilotStanding(services, pilotId, now)));
  return { now, standing };
}

// MVP §11, *The Run Harness*
export async function sweep(services: SweepServices, write?: WriteLine): Promise<void> {
  const { now, standing } = await endedFlightsStanding(services);
  let due = 0;
  for (const flight of standing) {
    // MVP §11, *The Run Harness*
    if (flight.owesSharedQuotes) {
      await services.queue.send("consolidation", { flightId: flight.flightId, retry: 0 });
      due++;
    }
    const retry = owedJob(flight, now);
    if (retry === undefined) continue;
    await services.queue.send("session-analyzer", { flightId: flight.flightId, retry });
    due++;
  }
  log({ level: "info", event: "sweep", flights: standing.length, due }, write);
}

export interface Owing {
  flightId: string;
  stands: Exclude<SessionAnalyzerStands, { stands: "done" }>;
}

export async function sessionAnalyzerOwing(services: ReadServices): Promise<Owing[]> {
  const { standing } = await endedFlightsStanding(services);
  return standing.flatMap(({ flightId, stands }) => (stands.stands === "done" ? [] : [{ flightId, stands }]));
}

// MVP §9
export async function reopenSessionAnalyzer(
  services: Omit<ReadServices, "pilots"> & { queue: JobQueue },
  flightId: string,
  reopenedBy: string,
): Promise<Result<{ flightId: string; retry: number }>> {
  const request = await services.store.requestOf(flightId);
  if (request === undefined) return notOk(`the flight record holds no flight ${flightId}`);
  const { pilotId, record } = await jobFlight(services.store, flightId, "reopen");
  if (!record.some((e) => e.step === "end flight")) return notOk(`flight ${flightId} has not ended`);
  const stands = sessionAnalyzerStands(record, services.clockAndIds.now(), () => stampNow(services, record));
  if (stands.stands !== "failed for good")
    return notOk(`the Session Analyzer's work for flight ${flightId} is ${stands.stands}, not failed for good`);
  const retry = nextRunRetry(record);
  const event = FlightEvent.parse({
    ...keyAt(flightId, "session analyzer reopened", { retry }),
    pilotId,
    at: services.clockAndIds.now(),
    data: { reopenedBy },
  });
  const stood = await written(services.store, event);
  if (!stood.ok) return stood;
  await services.queue.send("session-analyzer", { flightId, retry });
  return ok({ flightId, retry });
}
