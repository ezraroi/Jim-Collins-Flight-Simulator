import { parseArgs } from "node:util";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { PgBoss } from "pg-boss";
import { loadAuthoredTexts } from "./src/mechanics/authored-texts";
import { systemClockAndIds } from "./src/mechanics/clock-and-ids";
import { loadConfig } from "./src/mechanics/config";
import { flightRecordStore } from "./src/mechanics/flight-record-store";
import { jobQueue, queueSettings, sessionAnalyzerExpiry } from "./src/mechanics/jobs";
import { modelsOf } from "./src/mechanics/models";
import { pilotDirectory } from "./src/mechanics/pilot-directory";
import { reopenSessionAnalyzer, sessionAnalyzerOwing } from "./src/mechanics/session-analyzer-owed";

const USAGE = [
  "usage: npm run session-analyzer                                   lists every ended flight whose Session Analyzer work is owed or failed for good",
  "       npm run session-analyzer -- --reopen <flightId> --by <who>    the Session Analyzer runs that failed flight again",
  "       npm run session-analyzer -- --reopen all-failed --by <who>    the Session Analyzer runs every failed flight again",
].join("\n");

const { values } = parseArgs({ options: { reopen: { type: "string" }, by: { type: "string" } } });
const { reopen, by } = values;
if ((reopen === undefined) !== (by === undefined)) {
  process.stderr.write(`${USAGE}\n`);
  process.exit(2);
}

const config = loadConfig();
const pool = new Pool({ connectionString: config.applicationDatabaseUrl });
const database = drizzle(pool);
const texts = loadAuthoredTexts();
const services = {
  store: flightRecordStore(database),
  pilots: pilotDirectory(database, systemClockAndIds, config.signIn.pilotAddresses),
  clockAndIds: systemClockAndIds,
  texts,
  models: modelsOf(texts),
};

if (reopen === undefined || by === undefined) {
  const owing = await sessionAnalyzerOwing(services);
  for (const { flightId, stands } of owing)
    process.stdout.write(
      stands.stands === "owed"
        ? `${flightId}  owed: next run due ${stands.due}, from retry ${String(stands.retry)}\n`
        : `${flightId}  failed for good: ${stands.reason}\n`,
    );
  if (owing.length === 0) process.stdout.write("no ended flight owes Session Analyzer work\n");
} else {
  const boss = new PgBoss(queueSettings(config.applicationDatabaseUrl, false));
  await boss.start();
  const queue = jobQueue(boss, { "session-analyzer": sessionAnalyzerExpiry(config.model) });
  const flights =
    reopen === "all-failed"
      ? (await sessionAnalyzerOwing(services))
          .filter((o) => o.stands.stands === "failed for good")
          .map((o) => o.flightId)
      : [reopen];
  for (const flightId of flights) {
    const reopened = await reopenSessionAnalyzer({ ...services, queue }, flightId, by);
    if (reopened.ok) process.stdout.write(`${flightId}  reopened: queued from retry ${String(reopened.value.retry)}\n`);
    else {
      process.stderr.write(`${flightId}  not reopened: ${reopened.reasons.join("; ")}\n`);
      process.exitCode = 1;
    }
  }
  if (flights.length === 0) process.stdout.write("no flight's Session Analyzer work has failed for good\n");
  await boss.stop();
}
await pool.end();
