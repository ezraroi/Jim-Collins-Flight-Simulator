import Link from "next/link";
import type { FlightNote } from "@/mechanics/back-office-reading";
import { Button } from "@/components/ui/button";
import { NOTE_WORDS, noteHeading } from "./note-words";
import { WhoAsks } from "./who-asks";
import { writeNote } from "./write-note";

// #181: a note as written: who wrote it and when, what it is on, and its text in the writer's own direction.
function NoteItem({ note, hrefOf }: { note: FlightNote; hrefOf?: (number: number) => string }) {
  return (
    <li className="space-y-1 rounded-md border border-border bg-background p-3">
      <p className="text-sm text-muted-foreground">
        {noteHeading(note)}
        {note.on.kind === "a step" ? (
          <>
            {", on "}
            {hrefOf === undefined ? (
              `step ${String(note.on.number)}`
            ) : (
              <Link href={hrefOf(note.on.number)} scroll={false} className="text-primary underline">
                step {String(note.on.number)}
              </Link>
            )}
          </>
        ) : (
          ", on the flight"
        )}
      </p>
      <p dir="auto" className="whitespace-pre-wrap">
        {note.text}
      </p>
    </li>
  );
}

export function NoteList({ notes, hrefOf }: { notes: readonly FlightNote[]; hrefOf?: (number: number) => string }) {
  return (
    <ul className="space-y-2">
      {notes.map((note) => (
        <NoteItem key={note.key} note={note} hrefOf={hrefOf} />
      ))}
    </ul>
  );
}

// #181: the note form. It asks for the writer's name, which the browser remembers, and writes the note once.
export function NoteForm({
  flightId,
  on,
  number,
  openAnyway,
  back,
  label,
}: {
  flightId: string;
  on: string | null;
  number: number;
  openAnyway: boolean;
  back: string;
  label: string;
}) {
  const id = `note-${on === null ? "flight" : "step"}`;
  return (
    <form action={writeNote} aria-label={label} className="space-y-2">
      <input type="hidden" name="flightId" value={flightId} />
      <input type="hidden" name="on" value={on ?? ""} />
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
