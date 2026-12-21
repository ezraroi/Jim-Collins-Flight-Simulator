import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { backOfficeReading, type BackOfficeReading } from "@/mechanics/back-office-reading";
import { loadConfig } from "@/mechanics/config";
import { flightRecordStore } from "@/mechanics/flight-record-store";

let built: BackOfficeReading | undefined;

// ADR 0002; CODING_STANDARDS.md, *Outside services, settings and logs*
export function reading(): BackOfficeReading {
  built ??= backOfficeReading({
    store: flightRecordStore(drizzle(new Pool({ connectionString: loadConfig().applicationDatabaseUrl }))),
  });
  return built;
}
