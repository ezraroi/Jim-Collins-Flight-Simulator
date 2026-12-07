// CODING_STANDARDS.md: one module of the web service builds the real services; MVP §11, L6
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { PgBoss } from "pg-boss";
import { loadAuthoredTexts, type AuthoredTexts } from "@/mechanics/authored-texts";
import { systemClockAndIds, type ClockAndIds } from "@/mechanics/clock-and-ids";
import { loadCollins, type Collins } from "@/mechanics/collins";
import { loadConfig } from "@/mechanics/config";
import { flightRecordStore, type FlightRecordStore } from "@/mechanics/flight-record-store";
import { modelClient, type ModelClient } from "@/mechanics/generate";
import {
  debriefExpiry,
  disputeDecisionExpiry,
  jobQueue,
  queueSettings,
  sessionAnalyzerExpiry,
  type JobQueue,
} from "@/mechanics/jobs";
import { log } from "@/mechanics/log";
import { modelsOf, type Models } from "@/mechanics/models";
import { pilotDirectory } from "@/mechanics/pilot-directory";
import { betterAuthSignIn } from "@/mechanics/sign-in/better-auth-sign-in";
import type { SignIn } from "@/mechanics/sign-in/sign-in";

interface Services {
  signIn: SignIn;
  localSignIn: boolean;
  googleSignIn: boolean;
  pool: Pool;
  store: FlightRecordStore;
  clockAndIds: ClockAndIds;
  queue: () => Promise<JobQueue>;
  client: ModelClient;
  texts: AuthoredTexts;
  models: Models;
  collins: Collins;
  replyTimeoutMilliseconds: number;
}

let built: Services | undefined;

export function services(): Services {
  if (built === undefined) {
    const config = loadConfig();
    const pool = new Pool({ connectionString: config.applicationDatabaseUrl });
    const database = drizzle(pool);
    const directory = pilotDirectory(database, systemClockAndIds, config.signIn.pilotAddresses);
    let queue: Promise<JobQueue> | undefined;
    const texts = loadAuthoredTexts();
    built = {
      client: modelClient(config.model),
      texts,
      models: modelsOf(texts),
      collins: loadCollins(),
      replyTimeoutMilliseconds: config.model.timeoutMilliseconds,
      signIn: betterAuthSignIn(database, config.signIn, directory),
      localSignIn: config.signIn.local,
      googleSignIn: config.signIn.google !== undefined,
      pool,
      store: flightRecordStore(database),
      clockAndIds: systemClockAndIds,
      queue: () => {
        queue ??= (async () => {
          const boss = new PgBoss(queueSettings(config.applicationDatabaseUrl, false));
          boss.on("error", () => {
            log({ level: "error", event: "queue-error" });
          });
          await boss.start();
          return jobQueue(boss, {
            debrief: debriefExpiry(config.model),
            "dispute-decision": disputeDecisionExpiry(config.model),
            "session-analyzer": sessionAnalyzerExpiry(config.model),
          });
        })();
        return queue;
      },
    };
  }
  return built;
}
