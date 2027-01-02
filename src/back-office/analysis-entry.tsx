import Link from "next/link";
import type { ReactNode } from "react";
import type { EntryKey, FlightAnalysis, Quote } from "@/mechanics/back-office-reading";
import { ANALYSIS_WORDS, sourceInWords, spokenIn } from "./analysis-words";
import { ToPassage } from "./conversation-pane";
import { entryId, idOf } from "./entry-address";
import { NOTE_WORDS, notesCount } from "./note-words";
import { NoteList } from "./notes";

export interface Recorded {
  lang: string;
  dir: "ltr" | "rtl";
}

export interface Shared {
  opened: string | null;
  hrefOf: (entry: EntryKey | null) => string;
  recorded: Recorded;
  // #206
  notes: FlightAnalysis["notes"];
  noteForm: (entry: EntryKey) => ReactNode;
  hrefOfTurn: (turnIndex: number) => string;
}

export const passageId = (place: string, start: number) => idOf("passage", place, start);

export const passagesOfQuote = (quote: Quote) =>
  quote.turns.flatMap(({ place, at }) => at.slice(0, 1).map(({ start }) => passageId(place, start)));

export const None = () => <p className="text-muted-foreground">{ANALYSIS_WORDS.none}</p>;

export function Entries({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <section aria-label={title} className="space-y-2">
      <h3 className="font-semibold">{title}</h3>
      {children.length === 0 ? <None /> : <ul className="space-y-2">{children}</ul>}
    </section>
  );
}

export function Entry({
  entry,
  summary,
  shared,
  noNoteHere = null,
  children = null,
}: {
  entry: EntryKey;
  summary: ReactNode;
  shared: Shared;
  // #206
  noNoteHere?: ReactNode;
  children?: ReactNode;
}) {
  const open = shared.opened === entry;
  const notes = shared.notes[entry] ?? [];
  return (
    <li
      id={entryId(entry)}
      className={`scroll-mt-4 rounded-lg border ${open ? "border-primary ring-1 ring-primary" : "border-border"}`}
    >
      <Link
        href={shared.hrefOf(open ? null : entry)}
        scroll={false}
        aria-expanded={open}
        className={`flex gap-3 rounded-lg px-3 py-2.5 hover:bg-muted ${open ? "font-medium" : ""}`}
      >
        <span aria-hidden="true" className="w-3 shrink-0 text-primary">
          {open ? "−" : "+"}
        </span>
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{summary}</span>
        {open || notes.length === 0 ? null : (
          <span className="h-fit shrink-0 rounded-full bg-muted px-2 text-sm">{notesCount(notes.length)}</span>
        )}
      </Link>
      {open ? (
        <div className="space-y-4 px-3 pt-2 pb-4 ps-9">
          {children}
          {noNoteHere ?? (
            <Part title={NOTE_WORDS.onEntry}>
              {notes.length === 0 ? null : <NoteList notes={notes} />}
              {shared.noteForm(entry)}
            </Part>
          )}
        </div>
      ) : null}
    </li>
  );
}

export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-1.5">
      <h4 className="text-sm text-muted-foreground">{title}</h4>
      {children}
    </section>
  );
}

export function Quotes({ title, quotes, recorded }: { title: string; quotes: Quote[]; recorded: Recorded }) {
  return (
    <Part title={title}>
      {quotes.length === 0 ? <p>{ANALYSIS_WORDS.noneAgainst}</p> : <QuoteList quotes={quotes} recorded={recorded} />}
    </Part>
  );
}

export function QuoteList({ quotes, recorded }: { quotes: readonly Quote[]; recorded: Recorded }) {
  return (
    <ul className="space-y-2">
      {quotes.map((quote, i) => (
        <li key={String(i)}>
          <QuoteShown quote={quote} recorded={recorded} />
        </li>
      ))}
    </ul>
  );
}

const QUOTE_LOOK = "block rounded-md bg-passage px-3 py-1.5";

// IF-32; IF-38
function QuoteShown({ quote, recorded }: { quote: Quote; recorded: Recorded }) {
  const inTheFlight = quote.from === "pilot" || quote.from === "runtime";
  const words = (
    <q {...(inTheFlight ? recorded : {})} className="block [overflow-wrap:anywhere]">
      <span dir={quote.from === "runtime" ? undefined : "auto"}>{quote.quote}</span>
    </q>
  );
  const [first, ...others] = quote.turns;
  const source = "block text-sm text-muted-foreground";
  if (first === undefined)
    return (
      <div className={QUOTE_LOOK}>
        {words}
        <span className={source}>{sourceInWords(quote)}</span>
      </div>
    );
  if (others.length === 0)
    return (
      <ToPassage
        passageId={passageId(first.place, first.at[0]?.start ?? 0)}
        className={`${QUOTE_LOOK} hover:bg-passage-opened`}
      >
        {words}
        <span className={source}>{sourceInWords(quote)}</span>
      </ToPassage>
    );
  return (
    <div className={QUOTE_LOOK}>
      {words}
      <ul className="flex flex-wrap gap-x-4 text-sm">
        {quote.turns.map((turn) => (
          <li key={turn.place}>
            <ToPassage passageId={passageId(turn.place, turn.at[0]?.start ?? 0)} className="text-primary underline">
              {spokenIn(turn)}
            </ToPassage>
          </li>
        ))}
      </ul>
    </div>
  );
}
