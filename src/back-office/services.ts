import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { PgBoss } from "pg-boss";
import { acrossFlightsOf, type AcrossFlights } from "@/mechanics/back-office-across-flights";
import { backOfficeReadingOf, type BackOfficeReading } from "@/mechanics/back-office-reading";
import { systemClockAndIds } from "@/mechanics/clock-and-ids";
import { loadConfig } from "@/mechanics/config";
import { jobQueue, queueSettings, sessionAnalyzerExpiry, type JobQueue } from "@/mechanics/jobs";
import { log } from "@/mechanics/log";

interface Services {
  reading: BackOfficeReading;
  acrossFlights: AcrossFlights;
}

let built: Services | undefined;

// ADR 0002; CODING_STANDARDS.md, *Outside services, settings and logs*
function services(): Services {
  if (built === undefined) {
    const config = loadConfig();
    const database = drizzle(new Pool({ connectionString: config.applicationDatabaseUrl }));
    let queue: Promise<JobQueue> | undefined;
    built = {
      reading: backOfficeReadingOf(database, systemClockAndIds),
      acrossFlights: acrossFlightsOf(database, {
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
      }),
    };
  }
  return built;
}

export const reading = (): BackOfficeReading => services().reading;

export const acrossFlights = (): AcrossFlights => services().acrossFlights;
