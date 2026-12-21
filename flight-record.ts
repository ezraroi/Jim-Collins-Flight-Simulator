import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { CLOSED_WHILE_ACTIVE, flagsInWords, startedInWords } from "./src/back-office/flight-words";
import { backOfficeReading, type ListedFlight } from "./src/mechanics/back-office-reading";
import { loadConfig } from "./src/mechanics/config";
import { flightRecordStore } from "./src/mechanics/flight-record-store";
import { commandOf, USAGE } from "./flight-record-command";

const orDash = (value: string | number | null) => (value === null ? "-" : String(value));

function inWords(flight: ListedFlight): string {
  const head = `${flight.flightId}  ${flight.active ? "Active, " : ""}${flight.stands}  pilot ${flight.pilotId}  started ${startedInWords(flight.startedAt)}`;
  if (flight.active) return `${head}\n  ${CLOSED_WHILE_ACTIVE}`;
  const flags = flagsInWords(flight.flags);
  return [
    head,
    `  aim ${orDash(flight.aim)}  client ${orDash(flight.clientName)}  turns ${orDash(flight.turns)}  model calls ${String(flight.modelCalls)}`,
    `  flags: ${flags.length === 0 ? "none" : flags.join("; ")}`,
  ].join("\n");
}

const command = commandOf(process.argv.slice(2));
if (command.command === "usage") {
  process.stderr.write(`${USAGE}\n`);
  process.exitCode = 2;
} else {
  const pool = new Pool({ connectionString: loadConfig().applicationDatabaseUrl });
  const flights = await backOfficeReading({ store: flightRecordStore(drizzle(pool)) }).flights();
  await pool.end();
  process.stdout.write(
    command.json ? `${JSON.stringify(flights, null, 2)}\n` : `${flights.map(inWords).join("\n\n") || "no flights"}\n`,
  );
}
