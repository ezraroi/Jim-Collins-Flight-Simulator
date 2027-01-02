import Link from "next/link";
import { entryAddress } from "../../entry-address";
import { NOTE_WORDS, noteHeading } from "../../note-words";
import { NotePlace } from "../../notes";
import { backOffice } from "../../services";

export const dynamic = "force-dynamic";

// #181; #206
export default async function EveryNote() {
  const notes = await backOffice().notes();
  return (
    <main className="mx-auto max-w-screen-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">{NOTE_WORDS.every}</h1>
      {notes.length === 0 ? (
        <p className="text-muted-foreground">No note is written on any flight.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((note) => (
            <li key={note.key} className="space-y-1 rounded-md border border-border bg-card p-3">
              <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {noteHeading(note)}, flight{" "}
                <Link href={`/flights/${note.flightId}`} className="font-mono text-primary underline">
                  {note.flightId}
                </Link>{" "}
                of {note.pilot}
                {note.closed ? null : (
                  <>
                    {", "}
                    <NotePlace
                      on={note.on}
                      hrefOf={(on) =>
                        on.kind === "a step"
                          ? `/flights/${note.flightId}?step=${String(on.number)}`
                          : entryAddress(note.flightId, on.key)
                      }
                    />
                  </>
                )}
              </p>
              {note.closed ? (
                <p aria-disabled="true" className="text-muted-foreground">
                  Active. {NOTE_WORDS.closed}
                </p>
              ) : (
                <p dir="auto" className="whitespace-pre-wrap">
                  {note.text}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
