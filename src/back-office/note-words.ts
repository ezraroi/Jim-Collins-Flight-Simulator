import type { FlightNote, NotedList } from "@/mechanics/back-office-reading";
import { timeInWords } from "./flight-words";

// #181; #176, *Who wrote it*
export const CODING_AGENT = "the coding agent";

export const NOTE_WORDS = {
  title: "Notes",
  onTheFlight: "Notes on the flight",
  none: "No note is written on this flight.",
  write: "Write a note",
  writeOnStep: "Write a note on this step",
  onEntry: "Notes on this entry",
  writeOnEntry: "Write a note on this entry",
  whoWrites: "Who writes it",
  text: "The note",
  save: "Write the note",
  never: "A note is never edited: a second thought is a new note.",
  every: "Every note",
  closed: "Closed until its pilot leaves it: the note's text and what it is on are not shown.",
};

// SA-04, SA-06, SA-07; DR-0027
const ENTRY_WORDS: Record<NotedList, string> = {
  interpretations: "the interpretation",
  observations: "the observation",
  unknowable: "what this flight cannot show",
  transferTests: "the test for a later flight",
  collinsResponses: "the Collins concept withheld, deferred or qualified",
  declaredScaffolds: "the declared help",
  detectedHelp: "the help not declared",
  givenFacts: "the given fact",
};

export function noteOnInWords(on: FlightNote["on"]): string {
  switch (on.kind) {
    case "the flight":
      return "on the flight";
    case "a step":
      return `on step ${String(on.number)}`;
    case "an entry":
      return [
        `on ${ENTRY_WORDS[on.list]}`,
        ...(on.turnIndex === null ? [] : [`in turn ${String(on.turnIndex)}`]),
        ...(on.statement === null ? [] : [`“${on.statement}”`]),
      ].join(" ");
  }
}

export const notesCount = (n: number) => (n === 1 ? "1 note" : `${String(n)} notes`);

export const noteHeading = (note: Pick<FlightNote, "number" | "writtenBy" | "at">) =>
  `Note ${String(note.number)}, by ${note.writtenBy}, ${timeInWords(note.at)}`;

const headedText = (heading: string, { text }: FlightNote) => [heading, ...text.split("\n").map((line) => `  ${line}`)];

export const noteLinesOnEntry = (note: FlightNote) => headedText(noteHeading(note), note);

export const noteInWords = (note: FlightNote) =>
  headedText(
    `${noteHeading(note)}, ${noteOnInWords(note.on)}${note.on.kind === "an entry" ? ` (${note.on.key})` : ""}`,
    note,
  ).join("\n");
