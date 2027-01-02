import Link from "next/link";
import type { FlightAnalysis, SingleTurnEntry } from "@/mechanics/back-office-reading";
import { Entries, Entry, Part, QuoteList, type Recorded, type Shared } from "./analysis-entry";
import {
  evaluatorInWords,
  judgedInWords,
  runtimeInWords,
  SINGLE_TURN_WORDS,
  singleTurnGroups,
  typeInWords,
  type Detail,
} from "./single-turn-words";

// #204
export function SingleTurns({ singleTurns, shared }: { singleTurns: FlightAnalysis["singleTurns"]; shared: Shared }) {
  return (
    <div className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{SINGLE_TURN_WORDS.title}</h2>
        <p className="text-sm text-muted-foreground">{SINGLE_TURN_WORDS.about}</p>
      </div>
      {singleTurnGroups(singleTurns).map(({ title, entries }) => (
        <Entries key={title} title={title}>
          {entries.map((entry) => (
            <Entry
              key={entry.key}
              entry={entry.key}
              summary={<Summary entry={entry} open={shared.opened === entry.key} recorded={shared.recorded} />}
              shared={shared}
              noNoteHere={
                entry.about === "help only the Evaluator found" ? (
                  <p className="text-sm text-muted-foreground">
                    {SINGLE_TURN_WORDS.noNote}{" "}
                    <Link href={shared.hrefOfTurn(entry.turnIndex)} className="text-primary underline">
                      {SINGLE_TURN_WORDS.noteOnItsStep}
                    </Link>
                  </p>
                ) : null
              }
            >
              <Opened entry={entry} recorded={shared.recorded} />
            </Entry>
          ))}
        </Entries>
      ))}
    </div>
  );
}

// IF-32; IF-38
function Summary({ entry, open, recorded }: { entry: SingleTurnEntry; open: boolean; recorded: Recorded }) {
  return (
    <>
      <span className="block text-sm">
        <span className="font-semibold">Turn {entry.turnIndex}</span>. {typeInWords(entry)}
      </span>{" "}
      {open
        ? null
        : entry.words.map(({ quote }) => (
            <q key={quote} {...recorded} className="line-clamp-2 text-muted-foreground">
              {quote}
            </q>
          ))}
    </>
  );
}

function Opened({ entry, recorded }: { entry: SingleTurnEntry; recorded: Recorded }) {
  const evaluator = evaluatorInWords(entry);
  return (
    <>
      <Part title={SINGLE_TURN_WORDS.words}>
        <QuoteList quotes={entry.words} recorded={recorded} />
      </Part>
      <Details
        details={judgedInWords(entry)}
        recorded={recorded}
        row="gap-x-4 sm:grid sm:grid-cols-[9rem_minmax(0,1fr)]"
      />
      <div className={`grid gap-3 ${evaluator === null ? "" : "sm:grid-cols-2"}`}>
        <Beside title={SINGLE_TURN_WORDS.runtime} details={runtimeInWords(entry.runtime)} recorded={recorded} />
        {evaluator === null ? null : (
          <Beside title={SINGLE_TURN_WORDS.evaluator} details={evaluator} recorded={recorded} />
        )}
      </div>
    </>
  );
}

function Beside({ title, details, recorded }: { title: string; details: Detail[]; recorded: Recorded }) {
  return (
    <section aria-label={title} className="space-y-3 rounded-lg bg-muted px-4 py-3">
      <h4 className="font-semibold">{title}</h4>
      <Details details={details} recorded={recorded} />
    </section>
  );
}

function Details({ details, recorded, row = "" }: { details: Detail[]; recorded: Recorded; row?: string }) {
  return (
    <dl className="space-y-3">
      {details.map(({ title, says, fromThePackage = false, quotes = [] }) => (
        <div key={title} className={row}>
          <dt className="pb-1 text-sm leading-6 text-muted-foreground">{title}</dt>
          <dd className="space-y-1.5">
            <ul className={says.length > 1 ? "list-disc space-y-1.5 ps-5" : ""}>
              {says.map((words) => (
                <li key={words} dir={fromThePackage ? "auto" : undefined} className="[overflow-wrap:anywhere]">
                  {words}
                </li>
              ))}
            </ul>
            {quotes.length === 0 ? null : <QuoteList quotes={quotes} recorded={recorded} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}
