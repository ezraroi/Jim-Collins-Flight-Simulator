import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { PgBoss } from "pg-boss";
import { loadAuthoredTexts } from "@/mechanics/authored-texts";
import { systemClockAndIds } from "@/mechanics/clock-and-ids";
import { loadCollins } from "@/mechanics/collins";
import { loadConfig } from "@/mechanics/config";
import { consolidationFailed, writeConsolidation } from "@/mechanics/consolidation";
import { debriefFailed, writeDebrief } from "@/mechanics/debrief";
import { decideDispute, decisionFailed } from "@/mechanics/dispute";
import { flightRecordStore } from "@/mechanics/flight-record-store";
import { modelClient } from "@/mechanics/generate";
import {
  consolidationExpiry,
  debriefExpiry,
  disputeDecisionExpiry,
  jobQueue,
  packageAttemptExpiry,
  PACKAGES_AT_ONCE,
  queueSettings,
  sessionAnalyzerExpiry,
  SWEEP_SCHEDULE,
} from "@/mechanics/jobs";
import { log } from "@/mechanics/log";
import { loadModels } from "@/mechanics/models";
import { pilotDirectory } from "@/mechanics/pilot-directory";
import { practiceSelectionPolicy } from "@/mechanics/practice-selection-policy";
import { packageAttempt, preparationFailed, prepareFlight, prepareNextFlight } from "@/mechanics/prepare-flight";
import { analyzeSession, sessionAnalyzerFailed } from "@/mechanics/session-analyzer";
import { sweep } from "@/mechanics/sweep";
import { jobHandler } from "./job-handler";

const config = loadConfig();
const pool = new Pool({ connectionString: config.applicationDatabaseUrl });
const database = drizzle(pool);
const store = flightRecordStore(database);
const collins = loadCollins();
const texts = loadAuthoredTexts();
const boss = new PgBoss(queueSettings(config.applicationDatabaseUrl, true));
const services = {
  store,
  policy: practiceSelectionPolicy(store, collins, texts),
  collins,
  clockAndIds: systemClockAndIds,
  client: modelClient(config.model),
  texts,
  models: loadModels(),
  pilots: pilotDirectory(database, systemClockAndIds, config.signIn.pilotAddresses),
  queue: jobQueue(boss, {
    "package-attempt": packageAttemptExpiry(config.model),
    consolidation: consolidationExpiry(config.model),
    debrief: debriefExpiry(config.model),
    "dispute-decision": disputeDecisionExpiry(config.model),
    "session-analyzer": sessionAnalyzerExpiry(config.model),
  }),
};

boss.on("error", () => {
  log({ level: "error", event: "queue-error" });
});
await boss.start();
await boss.work(
  "prepare-next-flight",
  jobHandler("prepare-next-flight", (data) => prepareNextFlight(services, data)),
);
await boss.work(
  "prepare-flight",
  jobHandler("prepare-flight", (data) => prepareFlight(services, data)),
);
await boss.work(
  "package-attempt",
  { localConcurrency: PACKAGES_AT_ONCE },
  jobHandler("package-attempt", (data) => packageAttempt(services, data)),
);
await boss.work(
  "preparation-failed",
  jobHandler("preparation-failed", (data) => preparationFailed(services, data)),
);
await boss.work(
  "consolidation",
  jobHandler("consolidation", (data) => writeConsolidation(services, data)),
);
await boss.work(
  "consolidation-failed",
  jobHandler("consolidation-failed", (data) => consolidationFailed(services, data)),
);
await boss.work(
  "debrief",
  jobHandler("debrief", (data) => writeDebrief(services, data)),
);
await boss.work(
  "debrief-failed",
  jobHandler("debrief-failed", (data) => debriefFailed(services, data)),
);
await boss.work(
  "dispute-decision",
  jobHandler("dispute-decision", (data) => decideDispute(services, data)),
);
await boss.work(
  "decision-failed",
  jobHandler("decision-failed", (data) => decisionFailed(services, data)),
);
await boss.work(
  "session-analyzer",
  jobHandler("session-analyzer", (data) => analyzeSession(services, data)),
);
await boss.work(
  "session-analyzer-failed",
  jobHandler("session-analyzer-failed", (data) => sessionAnalyzerFailed(services, data)),
);
await boss.work(
  "sweep",
  jobHandler("sweep", () => sweep(services)),
);
await boss.schedule("sweep", SWEEP_SCHEDULE, {});
await services.queue.send("sweep", {});
log({ level: "info", event: "worker-started" });

for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => {
    log({ level: "info", event: "worker-stopping", signal });
    void boss.stop().then(() => pool.end());
  });
