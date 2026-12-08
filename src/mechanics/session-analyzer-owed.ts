import { FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { jobFlight, keyAt, written } from "./flight-record-store";
import type { JobQueue } from "./jobs";
import { log, type WriteLine } from "./log";
import { notOk, ok, type Result } from "./result";
import { stampNow, type SessionAnalyzerServices } from "./session-analyzer";
import { nextRunRetry, sessionAnalyzerStands, type SessionAnalyzerStands } from "./session-analyzer-stands";

export interface SweepServices extends SessionAnalyzerServices {
  queue: JobQueue;
}

type ReadServices = Pick<SessionAnalyzerServices, "store" | "clockAndIds" | "texts" | "models">;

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
  for (const { pilotId, flightId } of await services.store.endedFlightsOwing()) {
    const record = await services.store.flight(pilotId, flightId);
    standing.push({ flightId, record, stands: sessionAnalyzerStands(record, now, () => stampNow(services, record)) });
  }
  return { now, standing };
}

// MVP §11, *The Run Harness*
export async function sweep(services: SweepServices, write?: WriteLine): Promise<void> {
  const { now, standing } = await endedFlightsStanding(services);
  let due = 0;
  for (const { flightId, record, stands } of standing) {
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
  services: ReadServices & { queue: JobQueue },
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
