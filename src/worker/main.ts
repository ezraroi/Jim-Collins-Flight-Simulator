// MVP §11, *Where the application lives*, *How the application runs*; CODING_STANDARDS.md: the worker's start file builds the real services
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { PgBoss } from "pg-boss";
import { systemClockAndIds } from "@/mechanics/clock-and-ids";
import { loadCollins } from "@/mechanics/collins";
import { loadConfig } from "@/mechanics/config";
import { flightRecordStore } from "@/mechanics/flight-record-store";
import { queueSettings } from "@/mechanics/jobs";
import { log } from "@/mechanics/log";
import { practiceSelectionPolicy } from "@/mechanics/practice-selection-policy";
import { prepareFlight } from "@/mechanics/prepare-flight";
import { jobHandler } from "./job-handler";

const config = loadConfig();
const pool = new Pool({ connectionString: config.applicationDatabaseUrl });
const store = flightRecordStore(drizzle(pool));
const collins = loadCollins();
const services = {
  store,
  policy: practiceSelectionPolicy(store, collins),
  collins,
  clockAndIds: systemClockAndIds,
};

const boss = new PgBoss(queueSettings(config.applicationDatabaseUrl, true));
boss.on("error", () => {
  log({ level: "error", event: "queue-error" });
});
await boss.start();
await boss.work(
  "prepare-flight",
  jobHandler("prepare-flight", (data) => prepareFlight(services, data)),
);
log({ level: "info", event: "worker-started" });

for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => {
    log({ level: "info", event: "worker-stopping", signal });
    void boss.stop().then(() => pool.end());
  });
