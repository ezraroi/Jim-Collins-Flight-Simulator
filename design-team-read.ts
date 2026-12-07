// MVP §1, §5 row 10, §9; #99
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { keyOf } from "./src/authored/flight-record.schema";
import { systemClockAndIds } from "./src/mechanics/clock-and-ids";
import { loadConfig } from "./src/mechanics/config";
import { recordDesignTeamRead } from "./src/mechanics/design-team-read";
import { flightRecordStore } from "./src/mechanics/flight-record-store";

const USAGE =
  'usage: npm run design-team-read -- --flight <flightId> --read <read number> --by <reader> --why "<why>" < findings.md';

const { values } = parseArgs({
  options: {
    flight: { type: "string" },
    read: { type: "string" },
    by: { type: "string" },
    why: { type: "string" },
  },
});
const { flight, read, by, why } = values;
if (flight === undefined || read === undefined || by === undefined || why === undefined) {
  process.stderr.write(`${USAGE}\n`);
  process.exit(2);
}

const pool = new Pool({ connectionString: loadConfig().applicationDatabaseUrl });
const written = await recordDesignTeamRead(
  { store: flightRecordStore(drizzle(pool)), clockAndIds: systemClockAndIds },
  { flightId: flight, read, readBy: by, why, findings: readFileSync(0, "utf8").trim() },
);
await pool.end();
if (written.ok) process.stdout.write(`written: ${keyOf(written.value)}\n`);
else {
  process.stderr.write(`not recorded:\n${written.reasons.map((reason) => `- ${reason}`).join("\n")}\n${USAGE}\n`);
  process.exitCode = 1;
}
