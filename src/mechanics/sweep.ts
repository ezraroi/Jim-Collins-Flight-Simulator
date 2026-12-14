import { FlightEvent, type FlightRecord, type Step } from "@/authored/flight-record.schema";
import { jobFlight, keyAt, written } from "./flight-record-store";
import type { JobQueue } from "./jobs";
import { log, type WriteLine } from "./log";
import type { PilotDirectory } from "./pilot-directory";
import { notOk, ok, type Result } from "./result";
import { stampNow, type SessionAnalyzerServices } from "./session-analyzer";
import { nextRunRetry, sessionAnalyzerStands, type SessionAnalyzerStands } from "./session-analyzer-stands";
import { OWES_SHARED_QUOTES_STEPS, owesSharedQuotes } from "./shared-quotes";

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

const SWEEP_READS: readonly Step[] = [...new Set<Step>([...OWED_AFTER_THE_FLIGHT, ...OWES_SHARED_QUOTES_STEPS])];

const owesWork = (steps: FlightRecord) =>
  steps.some((e) => e.step === "end flight") &&
  (OWED_AFTER_THE_FLIGHT.some((step) => !steps.some((e) => e.step === step)) || owesSharedQuotes(steps));

const lacksCodeWork = (record: FlightRecord) =>
  !record.some((e) => e.step === "dropped declarations") ||
  (record.some((e) => e.step === "evaluator" && e.data.outcome === "accepted") &&
    !record.some((e) => e.step === "undeclared-help comparison"));

function owedJob(record: FlightRecord, stands: SessionAnalyzerStands, now: string): number | undefined {
  if (stands.stands === "owed") return Date.parse(stands.due) <= Date.parse(now) ? stands.retry : undefined;
  return stands.stands === "done" && lacksCodeWork(record) ? 0 : undefined;
}

async function endedFlightsStanding(services: ReadServices) {
  const now = services.clockAndIds.now();
  const standing = [];
  for (const pilotId of await services.pilots.pilotIds())
    for (const steps of await services.store.pilotFlights(pilotId, SWEEP_READS)) {
      const [first] = steps;
      if (first === undefined || !owesWork(steps)) continue;
      const record = await services.store.flight(pilotId, first.flightId);
      standing.push({
        flightId: first.flightId,
        record,
        stands: sessionAnalyzerStands(record, now, () => stampNow(services, record)),
      });
    }
  return { now, standing };
}

// MVP §11, *The Run Harness*
export async function sweep(services: SweepServices, write?: WriteLine): Promise<void> {
  const { now, standing } = await endedFlightsStanding(services);
  let due = 0;
  for (const { flightId, record, stands } of standing) {
    // MVP §11, *The Run Harness*
    if (owesSharedQuotes(record)) {
      await services.queue.send("consolidation", { flightId, retry: 0 });
      due++;
    }
    const retry = owedJob(record, stands, now);
    if (retry === undefined) continue;
    await services.queue.send("session-analyzer", { flightId, retry });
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
