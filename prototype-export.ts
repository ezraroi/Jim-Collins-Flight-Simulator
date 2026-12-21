// PROTOTYPE — throwaway. Reads a COPY of the local database and writes prototype-data/, which git ignores.
import { mkdirSync, writeFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { ENDINGS, keyOf, MODEL_CALL_STEPS, type FlightRecord } from "./src/authored/flight-record.schema";
import { flightRecordStore } from "./src/mechanics/flight-record-store";
import * as v from "./src/mechanics/flight-record-views";

const pool = new Pool({ connectionString: process.env["COPY_URL"] });
const store = flightRecordStore(drizzle(pool));
const { rows } = await pool.query<{ pilot_id: string }>("select pilot_id from flight_events group by 1 order by min(sequence)");
const attempt = <T>(f: () => T): T | null => { try { return f(); } catch (e) { console.log("  no view:", e instanceof Error ? e.message.slice(0, 120) : e); return null; } };
mkdirSync("prototype-data", { recursive: true });
const list: unknown[] = [];
const has = (r: FlightRecord, s: string) => r.some((e) => e.step === s);
const standsOf = (r: FlightRecord) =>
  has(r, "package loop exhausted") || has(r, "preparation failed") ? "no flight prepared"
  : has(r, "debrief closed") ? "finished" : "active";
function write(id: string, pilot: string, r: FlightRecord) {
  const events = r.map((e, i) => ({ n: i + 1, key: keyOf(e), step: e.step, attempt: e.attempt, turnIndex: e.turnIndex, retry: e.retry, at: e.at, isModelCall: e.step in MODEL_CALL_STEPS, data: e.data }));
  const packages = ["1", "2", "3"].filter((a) => r.some((e) => e.step === "package designer" && e.attempt === a)).map((a) => ({ attempt: a, package: attempt(() => v.builtPackage(r, a)), report: attempt(() => v.qualityGateReport(r, a)) }));
  const built = {
    packages,
    flownPackage: attempt(() => v.flownPackage(r)),
    transcript: attempt(() => v.flightTranscript(r)),
    evaluationReports: attempt(() => v.evaluationReports(r)),
    feedbackRecord: attempt(() => v.feedbackRecord(r)),
    sessionEvidencePackage: attempt(() => v.sessionEvidencePackage(r)),
    undeclaredHelpComparison: attempt(() => v.undeclaredHelpComparison(r)),
    waits: attempt(() => v.waits(r)),
  };
  const brief = r.find((e) => e.step === "practice brief");
  const calls = r.filter((e) => "outcome" in e.data && "stamp" in e.data);
  const summary = {
    flightId: id, pilot, startedAt: r[0]?.at, lastAt: r.at(-1)?.at, stands: standsOf(r), events: r.length,
    runtimeTurns: new Set(r.filter((e) => e.step === "runtime").map((e) => e.turnIndex)).size,
    modelCalls: calls.length,
    refused: calls.filter((e) => "outcome" in e.data && e.data.outcome === "refused").length,
    failed: calls.filter((e) => "outcome" in e.data && e.data.outcome === "failed").length,
    disputes: r.filter((e) => e.step === "feedback opened").length,
    sessionAnalyzer: has(r, "session evidence package") ? "done" : has(r, "end flight") ? "failed for good" : "not due",
    classification: (built.evaluationReports as { classification?: unknown }[] | null)?.[0]?.classification ?? null,
    brief: brief?.data ?? null,
  };
  list.push(summary);
  writeFileSync(`prototype-data/${id}.json`, JSON.stringify({ summary, events, built }));
  console.log(id.slice(0, 8), summary.stands, summary.events);
}
const labels = ["coding agent", "Roi"];
let last: { r: FlightRecord } | undefined;
for (const [i, { pilot_id }] of rows.entries())
  for (const r of await store.pilotFlights(pilot_id)) { const id = r[0]?.flightId ?? ""; write(id, labels[i] ?? `pilot ${String(i + 1)}`, r); last = { r }; }
if (last) { // MOCK: an active flight, cut from the newest one before End flight
  const cut = last.r.slice(0, last.r.findIndex((e) => e.step === "end flight"));
  write("mock-active-flight", "Roi", cut);
}
writeFileSync("prototype-data/list.json", JSON.stringify(list, null, 1));
void ENDINGS;
await pool.end();
