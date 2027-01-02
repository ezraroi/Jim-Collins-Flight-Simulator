import Link from "next/link";
import type { FlightNote } from "@/mechanics/back-office-reading";
import { Button } from "@/components/ui/button";
import { NOTE_WORDS, noteHeading, noteOnInWords } from "./note-words";
import { WhoAsks } from "./who-asks";
import { writeNote } from "./write-note";

type PlaceOfNote = Exclude<FlightNote["on"], { kind: "the flight" }>;
type HrefOfPlace = (on: PlaceOfNote) => string;

// #181; #206
export function NotePlace({ on, hrefOf }: { on: FlightNote["on"]; hrefOf: HrefOfPlace }) {
  return on.kind === "the flight" ? (
    noteOnInWords(on)
  ) : (
    <Link href={hrefOf(on)} scroll={on.kind === "an entry"} className="text-primary underline">
      {noteOnInWords(on)}
    </Link>
  );
}

// #181; #206
function NoteItem({ note, hrefOf }: { note: FlightNote; hrefOf?: HrefOfPlace }) {
  return (
    <li className="space-y-1 rounded-md border border-border bg-background p-3">
      <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
        {noteHeading(note)}
        {hrefOf === undefined ? (
          note.on.kind === "an entry" ? null : (
            `, ${noteOnInWords(note.on)}`
          )
        ) : (
          <>
            {", "}
            <NotePlace on={note.on} hrefOf={hrefOf} />
          </>
        )}
      </p>
      <p dir="auto" className="whitespace-pre-wrap">
        {note.text}
      </p>
    </li>
  );
}

export function NoteList({ notes, hrefOf }: { notes: readonly FlightNote[]; hrefOf?: HrefOfPlace }) {
  return (
    <ul className="space-y-2">
      {notes.map((note) => (
        <NoteItem key={note.key} note={note} hrefOf={hrefOf} />
      ))}
    </ul>
  );
}

// #181; #206
export function NoteForm({
  flightId,
  on,
  entry,
  number,
  openAnyway,
  back,
  label,
}: {
  flightId: string;
  on: string | null;
  entry?: string;
  number: number;
  openAnyway: boolean;
  back: string;
  label: string;
}) {
  const id = `note-${entry !== undefined ? "entry" : on === null ? "flight" : "step"}`;
  return (
    <form action={writeNote} aria-label={label} className="space-y-2">
      <input type="hidden" name="flightId" value={flightId} />
      <input type="hidden" name="on" value={on ?? ""} />
      <input type="hidden" name="entry" value={entry ?? ""} />
      <input type="hidden" name="number" value={String(number)} />
      <input type="hidden" name="back" value={back} />
      {openAnyway ? <input type="hidden" name="open-anyway" value="yes" /> : null}
      <WhoAsks id={`${id}-by`} label={NOTE_WORDS.whoWrites} />
      <label htmlFor={`${id}-text`} className="flex flex-col gap-1 text-sm">
        {NOTE_WORDS.text}
        <textarea
          id={`${id}-text`}
          name="text"
          required
          rows={3}
          dir="auto"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-base"
        />
      </label>
      <p className="text-sm text-muted-foreground">{NOTE_WORDS.never}</p>
      <Button type="submit">{NOTE_WORDS.save}</Button>
    </form>
  );
}
