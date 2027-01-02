import { FlightEvent, type FlightRecord, type Step } from "@/authored/flight-record.schema";
import { jobFlight, keyAt, written } from "./flight-record-store";
import type { JobQueue } from "./jobs";
import { log, type WriteLine } from "./log";
import { nextFlight, type PackageStoreServices } from "./package-store";
import type { PilotDirectory } from "./pilot-directory";
import { notOk, ok, type Result } from "./result";
import { SCREEN_STEPS } from "./screen-state";
import { stampNow, type SessionAnalyzerServices } from "./session-analyzer";
import { nextRunRetry, sessionAnalyzerStands, type SessionAnalyzerStands } from "./session-analyzer-stands";
import { hasUsedReport } from "./post-flight-job";
import { OWES_SHARED_QUOTES_STEPS, owesSharedQuotes, SHARED_QUOTES } from "./shared-quotes";

export interface SweepServices extends SessionAnalyzerServices, PackageStoreServices {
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
  ...SCREEN_STEPS,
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

// MVP §9; MVP §11, *The Run Harness*
async function flightStanding(
  services: ReadServices,
  pilotId: string,
  flightId: string,
  steps: FlightRecord,
  now: string,
): Promise<Standing | undefined> {
  const light = sessionAnalyzerStands(steps, now, () => undefined);
  const record = light.stands === "failed for good" ? await services.store.flight(pilotId, flightId) : undefined;
  const read =
    record ?? (readsCalls(steps) ? await services.store.flight(pilotId, flightId, OWES_SHARED_QUOTES_STEPS) : []);
  const owes = owesSharedQuotes(read);
  if (!owes && OWED_AFTER_THE_FLIGHT.every((step) => has(steps, step))) return undefined;
  return {
    flightId,
    stands: record === undefined ? light : sessionAnalyzerStands(record, now, () => stampNow(services, record)),
    owesSharedQuotes: owes,
    lacksCodeWork:
      !has(steps, "dropped declarations") || (hasUsedReport(read) && !has(steps, "undeclared-help comparison")),
  };
}

async function pilotStanding(
  services: ReadServices,
  pilotId: string,
  flights: readonly FlightRecord[],
  now: string,
): Promise<Standing[]> {
  const standing: Standing[] = [];
  for (const [flightId, steps] of byFlight(flights)) {
    if (!has(steps, "end flight")) continue;
    const flight = await flightStanding(services, pilotId, flightId, steps, now);
    if (flight !== undefined) standing.push(flight);
  }
  return standing;
}

async function endedFlightsStanding(services: ReadServices) {
  const now = services.clockAndIds.now();
  const standing: Standing[] = [];
  const pilots: FlightRecord[][] = [];
  for (const pilotId of await services.pilots.pilotIds()) {
    const flights = await services.store.pilotFlights(pilotId, LIGHT_STEPS);
    pilots.push(flights);
    standing.push(...(await pilotStanding(services, pilotId, flights, now)));
  }
  return { now, standing, pilots };
}

// MVP §11, *The Run Harness*
export async function sweep(services: SweepServices, write?: WriteLine): Promise<void> {
  const { now, standing, pilots } = await endedFlightsStanding(services);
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
  // MVP §8
  for (const flights of pilots) {
    const next = await nextFlight(services, flights);
    if (next?.standing.stands !== "retired") continue;
    await services.queue.send("prepare-flight", { flightId: next.flightId });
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
