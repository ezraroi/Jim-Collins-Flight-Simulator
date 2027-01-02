import { parseArgs } from "node:util";
import type { NewNoteOn } from "./src/mechanics/back-office-reading";

export type FlightRecordCommand =
  | { command: "list"; json: boolean }
  | { command: "show"; flightId: string; json: boolean; openAnyway: boolean }
  | { command: "analysis"; flightId: string; json: boolean; openAnyway: boolean }
  | { command: "counts"; json: boolean }
  | { command: "step"; flightId: string; step: number | string; json: boolean; openAnyway: boolean }
  | {
      command: "note";
      flightId: string;
      on: NewNoteOn;
      json: boolean;
      openAnyway: boolean;
    }
  | { command: "usage" };

export const USAGE = [
  "usage: npm run flight-record -- <command>",
  "  list [--json]                            every flight, newest first, with where it stands; an active flight shows only its key facts",
  "  show <flight> [--json] [--open-anyway]   one flight: its story and its steps; an active flight opens only with --open-anyway",
  "  analysis <flight> [--json] [--open-anyway]   the Session Analyzer's analysis of one flight, as the back office shows it, or where its work stands",
  "  counts [--json]                          the counts across flights, each with the flights it counts, by pilot and Role Contract version",
  "  step <flight> <step> [--json] [--open-anyway]   one step whole, named by its number in show or by its key",
  "  note <flight> [<step> | --entry <entry>] [--json] [--open-anyway] < note.md   a note as the coding agent, on the flight, on one step, or on one entry of its analysis, named by its key in analysis; never edited",
].join("\n");

const stepNamed = (step: string) => (/^[1-9]\d*$/.test(step) ? Number(step) : step);

const OPTIONS = { json: { type: "boolean" }, "open-anyway": { type: "boolean" } } as const;
const NOTE_OPTIONS = { ...OPTIONS, entry: { type: "string" } } as const;

export function commandOf(argv: readonly string[]): FlightRecordCommand {
  const parsed = parseArgs({ args: [...argv], options: NOTE_OPTIONS, allowPositionals: true, strict: false });
  const [name, ...rest] = parsed.positionals;
  const options = Object.keys(parsed.values);
  const json = parsed.values.json === true;
  if (name === "list" && rest.length === 0 && options.every((o) => o === "json")) return { command: "list", json };
  if (name === "counts" && rest.length === 0 && options.every((o) => o === "json")) return { command: "counts", json };
  const [flightId, ...more] = rest;
  if (
    (name === "show" || name === "analysis") &&
    flightId !== undefined &&
    more.length === 0 &&
    options.every((o) => o in OPTIONS)
  )
    return { command: name, flightId, json, openAnyway: parsed.values["open-anyway"] === true };
  const [step, ...extra] = more;
  const { entry } = parsed.values;
  if (
    name === "note" &&
    flightId !== undefined &&
    extra.length === 0 &&
    options.every((o) => o in NOTE_OPTIONS) &&
    (entry === undefined || (typeof entry === "string" && step === undefined))
  )
    return {
      command: "note",
      flightId,
      on:
        entry !== undefined
          ? { kind: "an entry", entry }
          : step !== undefined
            ? { kind: "a step", step: stepNamed(step) }
            : { kind: "the flight" },
      json,
      openAnyway: parsed.values["open-anyway"] === true,
    };
  if (
    name === "step" &&
    flightId !== undefined &&
    step !== undefined &&
    extra.length === 0 &&
    options.every((o) => o in OPTIONS)
  )
    return {
      command: "step",
      flightId,
      step: stepNamed(step),
      json,
      openAnyway: parsed.values["open-anyway"] === true,
    };
  return { command: "usage" };
}
