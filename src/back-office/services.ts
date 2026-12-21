import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { backOfficeReadingOf, type BackOfficeReading } from "@/mechanics/back-office-reading";
import { loadConfig } from "@/mechanics/config";

let built: BackOfficeReading | undefined;

// ADR 0002; CODING_STANDARDS.md, *Outside services, settings and logs*
export function reading(): BackOfficeReading {
  built ??= backOfficeReadingOf(drizzle(new Pool({ connectionString: loadConfig().applicationDatabaseUrl })));
  return built;
}
