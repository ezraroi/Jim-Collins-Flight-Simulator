import type { FlightNote } from "@/mechanics/back-office-reading";

// #181: with no sign-in, the command writes its notes as the coding agent (#176, *Who wrote it*).
export const CODING_AGENT = "the coding agent";

export const NOTE_WORDS = {
  title: "Notes",
  onTheFlight: "Notes on the flight",
  none: "No note is written on this flight.",
  write: "Write a note",
  writeOnStep: "Write a note on this step",
  whoWrites: "Who writes it",
  text: "The note",
  save: "Write the note",
  never: "A note is never edited: a second thought is a new note.",
  every: "Every note",
  closed: "Closed while active: the note's text and step are not shown.",
};

export const noteOnInWords = (on: FlightNote["on"]) =>
  on.kind === "the flight" ? "on the flight" : `on step ${String(on.number)}`;

export const noteHeading = (note: Pick<FlightNote, "number" | "writtenBy" | "at">) =>
  `Note ${String(note.number)}, by ${note.writtenBy}, ${note.at.slice(0, 16).replace("T", " ")} UTC`;

export const noteInWords = (note: FlightNote) =>
  [`${noteHeading(note)}, ${noteOnInWords(note.on)}`, ...note.text.split("\n").map((line) => `  ${line}`)].join("\n");
