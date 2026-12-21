import { parseArgs } from "node:util";

export type FlightRecordCommand = { command: "list"; json: boolean } | { command: "usage" };

const COMMANDS = ["list"] as const;

export const USAGE = [
  "usage: npm run flight-record -- <command>",
  "  list [--json]  every flight, newest first, with where it stands; an active flight shows only its key facts",
].join("\n");

export function commandOf(argv: readonly string[]): FlightRecordCommand {
  const parsed = parseArgs({
    args: [...argv],
    options: { json: { type: "boolean", default: false } },
    allowPositionals: true,
    strict: false,
  });
  const [name, ...rest] = parsed.positionals;
  const command = COMMANDS.find((c) => c === name);
  const known = Object.keys(parsed.values).every((option) => option === "json");
  if (command === undefined || !known || rest.length > 0) return { command: "usage" };
  return { command, json: parsed.values.json === true };
}
