import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { PgBoss } from "pg-boss";
import { backOfficeOf, type BackOffice } from "@/mechanics/back-office-reading";
import { systemClockAndIds } from "@/mechanics/clock-and-ids";
import type { PaidBy } from "@/authored/flight-record.schema";
import { loadConfig, paidByOf } from "@/mechanics/config";
import { jobQueue, queueSettings, sessionAnalyzerExpiry, type JobQueue } from "@/mechanics/jobs";
import { log } from "@/mechanics/log";

let built: BackOffice | undefined;

// ADR 0002; CODING_STANDARDS.md, *Outside services, settings and logs*
export function backOffice(): BackOffice {
  if (built === undefined) {
    const config = loadConfig();
    const database = drizzle(new Pool({ connectionString: config.applicationDatabaseUrl }));
    let queue: Promise<JobQueue> | undefined;
    built = backOfficeOf(database, {
      clockAndIds: systemClockAndIds,
      pilotAddresses: config.signIn.pilotAddresses,
      queue: () => {
        queue ??= (async () => {
          const boss = new PgBoss(queueSettings(config.applicationDatabaseUrl, false));
          boss.on("error", () => {
            log({ level: "error", event: "queue-error" });
          });
          await boss.start();
          return jobQueue(boss, { "session-analyzer": sessionAnalyzerExpiry(config.model) });
        })();
        return queue;
      },
    });
  }
  return built;
}

export const runningOn = (): PaidBy => paidByOf(loadConfig().model);
