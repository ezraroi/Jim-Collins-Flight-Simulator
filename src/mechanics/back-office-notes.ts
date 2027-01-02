import { z } from "zod/v4";
import { keyOf, type FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import type { RecordedSessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import { entryKey, type EntryKey } from "./back-office-entry-key";
import { hasUsedCall, sessionAnalyzerOutput, usedCall } from "./flight-record-views";

export type NoteEvent = Extract<FlightEvent, { step: "note" }>;
type NoteOn = NoteEvent["data"]["on"];
type OnAnEntry = Extract<NoteOn, { call: unknown }>;
export type NotedList = OnAnEntry["entry"]["list"];

// DR-0027
interface EntryPlace {
  kind: "an entry";
  key: EntryKey;
  list: NotedList;
  statement: string | null;
  turnIndex: number | null;
}

// DR-0027
export const NewNoteOn = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("the flight") }),
  z.strictObject({ kind: z.literal("a step"), step: z.union([z.number(), z.string()]) }),
  z.strictObject({ kind: z.literal("an entry"), entry: z.string() }),
]);
export type NewNoteOn = z.infer<typeof NewNoteOn>;

// #181; #206
export interface FlightNote {
  key: string;
  flightId: string;
  number: number;
  writtenBy: string;
  text: string;
  at: string;
  on: { kind: "the flight" } | { kind: "a step"; key: string; number: number } | EntryPlace;
}

const isNote = (e: FlightEvent): e is NoteEvent => e.step === "note";

// #181
export const stepsAndNotes = (record: FlightRecord) => ({
  steps: record.filter((e) => !isNote(e)),
  notes: record.filter(isNote),
});

export const keyPartsOf = ({ flightId, preparationId, step, attempt, turnIndex, retry }: FlightEvent) => ({
  flightId,
  ...(preparationId === undefined ? {} : { preparationId }),
  step,
  attempt,
  turnIndex,
  retry,
});

interface OutputEntry {
  entry: OnAnEntry["entry"];
  place: EntryPlace;
}

// DR-0027
function entriesOf(output: RecordedSessionAnalyzerOutput): OutputEntry[] {
  const byId = (list: "interpretations" | "observations") =>
    output[list].map(({ id, statement }): OutputEntry => ({
      entry: { list, id },
      place: { kind: "an entry", key: entryKey(list, id), list, statement, turnIndex: null },
    }));
  const byPosition = <E>(
    list: Extract<OnAnEntry["entry"], { position: number }>["list"],
    entries: readonly E[],
    about: (entry: E) => { statement: string } | { turnIndex: number },
  ) =>
    entries.map((e, i): OutputEntry => ({
      entry: { list, position: i + 1 },
      place: { kind: "an entry", key: entryKey(list, i + 1), list, statement: null, turnIndex: null, ...about(e) },
    }));
  const atItsTurn = ({ turnIndex }: { turnIndex: number }) => ({ turnIndex });
  return [
    ...byId("interpretations"),
    ...byId("observations"),
    ...byPosition("unknowable", output.unknowable, (statement) => ({ statement })),
    ...byPosition("transferTests", output.transferTests, ({ test }) => ({ statement: test })),
    ...byPosition("collinsResponses", output.collinsResponses, ({ conceptNamed }) => ({ statement: conceptNamed })),
    ...byPosition("declaredScaffolds", output.declaredScaffolds, atItsTurn),
    ...byPosition("detectedHelp", output.detectedHelp, atItsTurn),
    ...byPosition("givenFacts", output.givenFacts, atItsTurn),
  ];
}

export function onTheEntry(record: FlightRecord, key: string): OnAnEntry | null {
  if (!hasUsedCall(record, "session analyzer")) return null;
  const call = usedCall(record, "session analyzer");
  const found = entriesOf(sessionAnalyzerOutput(record)).find(({ place }) => place.key === key);
  return found === undefined ? null : { call: { ...keyPartsOf(call), step: call.step }, entry: found.entry };
}

const keyOfEntry = (entry: OnAnEntry["entry"]) => entryKey(entry.list, "id" in entry ? entry.id : entry.position);

export function notesOf(record: FlightRecord): FlightNote[] {
  const { steps, notes } = stepsAndNotes(record);
  const numberOf = new Map(steps.map((e, i) => [keyOf(e), i + 1]));
  const places = notes.some((e) => e.data.on !== "the flight" && "call" in e.data.on)
    ? new Map(entriesOf(sessionAnalyzerOutput(record)).map(({ place }) => [place.key, place]))
    : new Map<EntryKey, EntryPlace>();
  const placeOf = (on: NoteOn): FlightNote["on"] => {
    if (on === "the flight") return { kind: "the flight" };
    if (!("call" in on)) return { kind: "a step", key: keyOf(on), number: numberOf.get(keyOf(on)) ?? 0 };
    const place = places.get(keyOfEntry(on.entry));
    if (place === undefined) throw new Error("a note is on an entry the Session Analyzer Output does not hold");
    return place;
  };
  return notes
    .map((e) => ({
      key: keyOf(e),
      flightId: e.flightId,
      number: Number(e.attempt),
      writtenBy: e.data.writtenBy,
      text: e.data.text,
      at: e.at,
      on: placeOf(e.data.on),
    }))
    .sort((a, b) => a.number - b.number);
}

export const nextNoteOf = (record: FlightRecord) =>
  Math.max(0, ...record.filter(isNote).map((e) => Number(e.attempt))) + 1;
