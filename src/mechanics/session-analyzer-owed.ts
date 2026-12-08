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

/** The Session Analyzer job a flight is owed now, if any: its run, or the code's work a done flight lacks. */
function owedJob(record: FlightRecord, stands: SessionAnalyzerStands, now: string): number | undefined {
  if (stands.stands === "owed") return Date.parse(stands.due) <= Date.parse(now) ? stands.retry : undefined;
  return stands.stands === "done" && lacksCodeWork(record) ? 0 : undefined;
}

/** MVP §11, *The Run Harness*: the sweep queues the job for what each ended flight still owes; the job writes it. */
export async function sweep(services: SweepServices, write?: WriteLine): Promise<void> {
  const now = services.clockAndIds.now();
  const flights = await services.store.endedFlightsOwing();
  let due = 0;
  for (const { pilotId, flightId } of flights) {
    const record = await services.store.flight(pilotId, flightId);
    const retry = owedJob(
      record,
      sessionAnalyzerStands(record, now, () => stampNow(services, record)),
      now,
    );
    if (retry === undefined) continue;
    await services.queue.send("session-analyzer", { flightId, retry });
    due++;
  }
  log({ level: "info", event: "sweep", flights: flights.length, due }, write);
}

export interface Owing {
  flightId: string;
  stands: Exclude<SessionAnalyzerStands, { stands: "done" }>;
}

/** Every ended flight whose Session Analyzer work is owed or failed for good. Changes nothing. */
export async function sessionAnalyzerOwing(services: ReadServices): Promise<Owing[]> {
  const now = services.clockAndIds.now();
  const owing: Owing[] = [];
  for (const { pilotId, flightId } of await services.store.endedFlightsOwing()) {
    const record = await services.store.flight(pilotId, flightId);
    const stands = sessionAnalyzerStands(record, now, () => stampNow(services, record));
    if (stands.stands !== "done") owing.push({ flightId, stands });
  }
  return owing;
}

/** The Session Analyzer's work, failed for good, owed again because someone asked (MVP §9). */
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
