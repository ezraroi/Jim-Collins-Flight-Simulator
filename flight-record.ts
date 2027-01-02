import { text as streamText } from "node:stream/consumers";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  flagsInWords,
  closedFlightWords,
  OPEN_ANYWAY,
  PARTICIPANT_WORDS,
  sizeInWords,
  startedInWords,
  stepName,
  stepSentence,
  storyInWords,
} from "./src/back-office/flight-words";
import {
  backOfficeOf,
  type Count,
  type FlightReading,
  type FlightStep,
  type ListedFlight,
} from "./src/mechanics/back-office-reading";
import { systemClockAndIds } from "./src/mechanics/clock-and-ids";
import { analysisInWords } from "./src/back-office/analysis-words";
import { openedStepInWords } from "./src/back-office/step-words";
import { loadConfig } from "./src/mechanics/config";
import { countInWords, criterionSource, criterionText, versionsInWords } from "./src/back-office/count-words";
import { CODING_AGENT, noteInWords } from "./src/back-office/note-words";
import { commandOf, USAGE } from "./flight-record-command";

const orDash = (value: string | number | null) => (value === null ? "-" : String(value));

function listedInWords(flight: ListedFlight): string {
  const head = `${flight.flightId}  ${flight.closed ? `${closedFlightWords(flight.stands).badge}, ` : ""}${flight.stands}  pilot ${flight.pilot}  started ${startedInWords(flight.startedAt)}`;
  if (flight.closed) return `${head}\n  ${closedFlightWords(flight.stands).closed}`;
  const flags = flagsInWords(flight.flags);
  return [
    head,
    `  aim ${orDash(flight.aim)}  client ${orDash(flight.clientName)}  turns ${orDash(flight.turns)}  model calls ${String(flight.modelCalls)}`,
    `  flags: ${flags.length === 0 ? "none" : flags.join("; ")}`,
  ].join("\n");
}

function stepInWords(s: FlightStep, n: number): string {
  const stamp = s.stamp === null ? "" : `  ${s.stamp.model}, ${s.stamp.effort}`;
  const parts =
    s.parts === null
      ? []
      : [
          `given ${String(s.parts.length)} parts: ${s.parts.map((p) => `${p.artifact} ${p.version} (${sizeInWords(p.size)})`).join("; ")}`,
        ];
  const trace = [
    ...parts,
    ...(s.retryOf === null ? [] : [`retry of ${s.retryOf}`]),
    ...(s.follows.length === 0 ? [] : [`follows ${s.follows.join("; ")}`]),
    ...(s.passedTo.length === 0 ? [] : [`passed to ${s.passedTo.join("; ")}`]),
  ];
  return [
    `  ${String(n + 1)}. ${s.timing.at}  ${PARTICIPANT_WORDS[s.participant].name}: ${stepSentence(s)}${stamp}`,
    `      ${s.key}`,
    ...trace.map((t) => `      ${t}`),
  ].join("\n");
}

const closedFlightInWords = (facts: Extract<FlightReading, { kind: "closed" }>["facts"]) =>
  [
    `${facts.flightId}  ${closedFlightWords(facts.stands).badge}, ${facts.stands}  pilot ${facts.pilot}  started ${startedInWords(facts.startedAt)}`,
    `  ${closedFlightWords(facts.stands).shows}`,
    `  ${closedFlightWords(facts.stands).own}`,
    "  To open it anyway, add --open-anyway.",
  ].join("\n");

function flightInWords(read: FlightReading): string {
  if (read.kind === "no such flight") return "no such flight";
  if (read.kind === "closed") return closedFlightInWords(read.facts);
  const { facts, story, steps, notes } = read.flight;
  return [
    `${facts.flightId}  ${facts.closed ? `${closedFlightWords(facts.stands).badge}, ${OPEN_ANYWAY.opened}, ` : ""}${facts.stands}  started ${startedInWords(facts.startedAt)}`,
    `  ${storyInWords(story).join("  |  ")}`,
    "",
    ...(notes.length === 0 ? [] : [...notes.map(noteInWords), ""]),
    ...steps.map(stepInWords),
  ].join("\n");
}

// #203
function analysisOfInWords(read: FlightReading): string {
  if (read.kind === "no such flight") return read.kind;
  if (read.kind === "closed") return closedFlightInWords(read.facts);
  const { facts, analysis } = read.flight;
  return [
    `${facts.flightId}  ${facts.closed ? `${closedFlightWords(facts.stands).badge}, ${OPEN_ANYWAY.opened}, ` : ""}${facts.stands}  pilot ${facts.pilot}  started ${startedInWords(facts.startedAt)}`,
    "",
    analysisInWords(analysis),
  ].join("\n");
}

function countInLines(count: Count): string {
  return [
    count.name,
    ...count.groups.flatMap((group) => [
      `  ${group.what}`,
      ...group.criteria.map((c) => `    criterion, from the ${criterionSource(c)}: ${criterionText(c)}`),
      ...(group.rows.length === 0 ? ["    no flight counted"] : []),
      ...group.rows.map(
        (row) =>
          `    pilot ${row.pilot}, ${versionsInWords(row)}: ${countInWords(row)}${row.flights.length === 0 ? "" : `  flights ${row.flights.join(", ")}`}`,
      ),
    ]),
  ].join("\n");
}

const command = commandOf(process.argv.slice(2));
if (command.command === "usage") {
  process.stderr.write(`${USAGE}\n`);
  process.exitCode = 2;
} else {
  const config = loadConfig();
  const pool = new Pool({ connectionString: config.applicationDatabaseUrl });
  const reading = backOfficeOf(drizzle(pool), {
    clockAndIds: systemClockAndIds,
    pilotAddresses: config.signIn.pilotAddresses,
    queue: () => Promise.reject(new Error("the command runs nothing again (MVP §1)")),
  });
  if (command.command === "counts") {
    const counts = await reading.counts();
    process.stdout.write(
      command.json ? `${JSON.stringify(counts, null, 2)}\n` : `${counts.map(countInLines).join("\n\n")}\n`,
    );
  } else if (command.command === "list") {
    const flights = await reading.flights();
    process.stdout.write(
      command.json
        ? `${JSON.stringify(flights, null, 2)}\n`
        : `${flights.map(listedInWords).join("\n\n") || "no flights"}\n`,
    );
  } else if (command.command === "note") {
    // #181
    const text = (await streamText(process.stdin)).trim();
    const note = await reading.addNote(
      command.flightId,
      {
        writtenBy: CODING_AGENT,
        text,
        on: command.entry === undefined ? command.step : { entry: command.entry },
      },
      { openAnyway: command.openAnyway },
    );
    process.stdout.write(
      command.json
        ? `${JSON.stringify(note, null, 2)}\n`
        : `${
            note.kind === "written"
              ? noteInWords(note.note)
              : note.kind === "closed"
                ? closedFlightInWords(note.facts)
                : note.kind === "not written"
                  ? `not written: ${note.reasons.join("; ")}`
                  : note.kind
          }\n`,
    );
    if (note.kind !== "written") process.exitCode = 1;
  } else if (command.command === "step") {
    const read = await reading.step(command.flightId, command.step, { openAnyway: command.openAnyway });
    process.stdout.write(
      command.json
        ? `${JSON.stringify(read, null, 2)}\n`
        : `${
            read.kind === "open"
              ? openedStepInWords(read.step, (key) => {
                  const linked = read.step.linked[key];
                  return linked === undefined ? key : `${String(linked.number)}. ${stepName(linked.step)}`;
                })
              : read.kind === "closed"
                ? closedFlightInWords(read.facts)
                : read.kind
          }\n`,
    );
    if (read.kind !== "open") process.exitCode = 1;
  } else if (command.command === "analysis") {
    const read = await reading.flight(command.flightId, { openAnyway: command.openAnyway });
    process.stdout.write(
      command.json
        ? `${JSON.stringify(read.kind === "open" ? { kind: read.kind, facts: read.flight.facts, analysis: read.flight.analysis } : read, null, 2)}\n`
        : `${analysisOfInWords(read)}\n`,
    );
    if (read.kind !== "open") process.exitCode = 1;
  } else {
    const read = await reading.flight(command.flightId, { openAnyway: command.openAnyway });
    process.stdout.write(command.json ? `${JSON.stringify(read, null, 2)}\n` : `${flightInWords(read)}\n`);
    if (read.kind !== "open") process.exitCode = 1;
  }
  await pool.end();
}
