import Link from "next/link";
import type { ReactNode } from "react";
import { FIRST_PICKED_LANGUAGE, FLIGHT_LANGUAGES } from "@/authored/flight-languages";
import type {
  ConversationTurn,
  EntryKey,
  FlightAnalysis,
  FlightReading,
  InterpretationEntry,
  ObservationEntry,
  Passage,
  Quote,
} from "@/mechanics/back-office-reading";
import {
  ANALYSIS_WORDS,
  claimSource,
  comparisonInWords,
  countsInWords,
  LAST_TRY,
  responseInWords,
  sourceInWords,
  spokenIn,
  standsWithoutAnalysis,
} from "./analysis-words";
import { ConversationPane, FollowOpenedEntry, ToPassage } from "./conversation-pane";
import { TurnBubble, turnLabel } from "./conversation-view";
import { ACROSS_FLIGHTS } from "./count-words";
import { Fold } from "./fold";

type OpenedFlight = Extract<FlightReading, { kind: "open" }>["flight"];

interface Recorded {
  lang: string;
  dir: "ltr" | "rtl";
}

interface Shared {
  opened: string | null;
  hrefOf: (entry: EntryKey | null) => string;
  recorded: Recorded;
}

const idOf = (...names: (string | number)[]) => names.join("-").replaceAll(/[^\p{L}\p{N}]+/gu, "-");

const entryId = (key: EntryKey) => idOf("entry", key);

const passageId = (place: string, start: number) => idOf("passage", place, start);

const passagesOfQuote = (quote: Quote) =>
  quote.turns.flatMap(({ place, at }) => at.slice(0, 1).map(({ start }) => passageId(place, start)));

// #203
export function AnalysisView({
  flight,
  opened,
  hrefOf,
  hrefOfStep,
}: {
  flight: OpenedFlight;
  opened: string | null;
  hrefOf: (entry: EntryKey | null) => string;
  hrefOfStep: (number: number) => string;
}) {
  const { analysis, conversation, steps, story } = flight;
  if (analysis.stands !== "done") return <NoAnalysis analysis={analysis} />;
  // IF-32; IF-38
  const { lang, dir } = FLIGHT_LANGUAGES[conversation.language ?? FIRST_PICKED_LANGUAGE].page;
  const shared: Shared = { opened, hrefOf, recorded: { lang, dir } };
  const quoted = [
    ...analysis.interpretations.map(({ key, evidence, against }) => ({ key, quotes: [...evidence, ...against] })),
    ...analysis.observations.map(({ key, evidence }) => ({ key, quotes: evidence })),
  ].find(({ key }) => key === opened);
  const clientName = conversation.scene?.card.client.name ?? "The client";
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {quoted === undefined ? null : (
        <FollowOpenedEntry entryId={entryId(quoted.key)} passageIds={quoted.quotes.flatMap(passagesOfQuote)} />
      )}
      <WholeFlight analysis={analysis} shared={shared} />
      <ConversationPane label="The conversation">
        {conversation.scene === null ? null : (
          <details className="rounded-xl bg-muted/60 px-4 py-3">
            <summary className="cursor-pointer text-sm text-muted-foreground">{ANALYSIS_WORDS.scene}</summary>
            <div {...shared.recorded} className="space-y-2 pt-2">
              <p className="whitespace-pre-wrap leading-relaxed">{conversation.scene.card.scene}</p>
              <p className="leading-relaxed">{conversation.scene.card.pilotRole}</p>
              <p className="leading-relaxed">
                {conversation.scene.card.requested}
                {conversation.scene.card.constraint === undefined ? "" : ` ${conversation.scene.card.constraint}`}
              </p>
            </div>
          </details>
        )}
        {conversation.turns.map((turn) => {
          const label = turnLabel(turn, story.pilot, clientName);
          const number = steps.findIndex((s) => s.key === turn.key) + 1;
          return (
            <article key={turn.key} aria-label={label}>
              <TurnBubble
                turn={turn}
                recorded={shared.recorded}
                label={
                  <Link href={hrefOfStep(number)} className="hover:underline">
                    {label}
                  </Link>
                }
              >
                <MarkedText turn={turn} passages={analysis.passages[turn.place] ?? []} shared={shared} />
              </TurnBubble>
            </article>
          );
        })}
      </ConversationPane>
    </div>
  );
}

function NoAnalysis({ analysis }: { analysis: Exclude<OpenedFlight["analysis"], FlightAnalysis> }) {
  const { says, reasons, listedIn } = standsWithoutAnalysis(analysis);
  return (
    <section
      aria-label={ANALYSIS_WORDS.title}
      className="max-w-3xl space-y-3 rounded-xl border border-border bg-card p-5"
    >
      <p>{says}</p>
      {reasons.length === 0 ? null : (
        <div className="space-y-1">
          <h2 className="font-medium">{LAST_TRY}</h2>
          <ul className="list-disc space-y-1 ps-5">
            {reasons.map((reason) => (
              <li key={reason} dir="auto" className="[overflow-wrap:anywhere]">
                {reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {listedIn === null ? null : (
        <p>
          {listedIn}{" "}
          <Link href="/session-analyzer" className="text-primary underline">
            {ACROSS_FLIGHTS.outstanding}
          </Link>
        </p>
      )}
    </section>
  );
}

function WholeFlight({ analysis, shared }: { analysis: FlightAnalysis; shared: Shared }) {
  const { interpretations, observations, unknowable, transferTests, collinsResponses } = analysis;
  return (
    <section
      aria-label={ANALYSIS_WORDS.title}
      lang="en"
      dir="ltr"
      className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-5"
    >
      <h2 className="text-lg font-semibold">{ANALYSIS_WORDS.wholeFlight}</h2>
      <div className="space-y-3">
        <ul aria-label="Counts" className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {countsInWords(analysis).map(({ count, what }) => (
            <li key={what}>
              <span className="block text-2xl font-semibold">{count}</span>{" "}
              <span className="block text-sm leading-snug text-muted-foreground">{what}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">{ANALYSIS_WORDS.byCode}</p>
        <p>{comparisonInWords(analysis.comparison)}</p>
      </div>

      <Entries title={ANALYSIS_WORDS.interpretations}>
        {interpretations.map((entry) => (
          <Entry key={entry.key} entry={entry.key} words={entry.statement} shared={shared}>
            <Interpretation entry={entry} recorded={shared.recorded} />
          </Entry>
        ))}
      </Entries>

      <Entries title={ANALYSIS_WORDS.observations}>
        {observations.map((entry) => (
          <Entry key={entry.key} entry={entry.key} words={entry.statement} shared={shared}>
            <Quotes title={ANALYSIS_WORDS.evidence} quotes={entry.evidence} recorded={shared.recorded} />
            <CollinsClaims claims={entry.collinsClaims} />
          </Entry>
        ))}
      </Entries>

      <div className="space-y-3">
        <Fold summary={`${ANALYSIS_WORDS.unknowable} (${String(unknowable.length)})`} open={false}>
          <PlainList items={unknowable.map(({ key, text }) => ({ key, text }))} />
        </Fold>
        <Fold
          summary={`${ANALYSIS_WORDS.transferTests} (${String(transferTests.length)})`}
          open={transferTests.some(({ key }) => key === shared.opened)}
        >
          {transferTests.length === 0 ? (
            <None />
          ) : (
            <ul className="space-y-2">
              {transferTests.map(({ key, test, restsOn }) => (
                <Entry key={key} entry={key} words={test} shared={shared}>
                  <Part title={ANALYSIS_WORDS.restsOn}>
                    <ul className="space-y-1.5">
                      {restsOn.map((on) => (
                        <li key={on.key}>
                          <Link
                            href={`${shared.hrefOf(on.key)}#${entryId(on.key)}`}
                            scroll={false}
                            className="text-primary underline"
                          >
                            {on.statement}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Part>
                </Entry>
              ))}
            </ul>
          )}
        </Fold>
        <Fold summary={`${ANALYSIS_WORDS.collinsResponses} (${String(collinsResponses.length)})`} open={false}>
          <PlainList items={collinsResponses.map((r) => ({ key: r.key, text: responseInWords(r) }))} />
        </Fold>
      </div>
    </section>
  );
}

const None = () => <p className="text-muted-foreground">{ANALYSIS_WORDS.none}</p>;

function PlainList({ items }: { items: { key: EntryKey; text: string }[] }) {
  return items.length === 0 ? (
    <None />
  ) : (
    <ul className="list-disc space-y-1.5 ps-5">
      {items.map(({ key, text }) => (
        <li key={key}>{text}</li>
      ))}
    </ul>
  );
}

function Entries({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <section aria-label={title} className="space-y-2">
      <h3 className="font-semibold">{title}</h3>
      {children.length === 0 ? <None /> : <ul className="space-y-2">{children}</ul>}
    </section>
  );
}

function Entry({
  entry,
  words,
  shared,
  children,
}: {
  entry: EntryKey;
  words: string;
  shared: Shared;
  children: ReactNode;
}) {
  const open = shared.opened === entry;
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
        <span className="min-w-0 [overflow-wrap:anywhere]">{words}</span>
      </Link>
      {open ? <div className="space-y-4 px-3 pt-2 pb-4 ps-9">{children}</div> : null}
    </li>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-1.5">
      <h4 className="text-sm text-muted-foreground">{title}</h4>
      {children}
    </section>
  );
}

function Interpretation({ entry, recorded }: { entry: InterpretationEntry; recorded: Recorded }) {
  return (
    <>
      <Quotes title={ANALYSIS_WORDS.evidence} quotes={entry.evidence} recorded={recorded} />
      <Quotes title={ANALYSIS_WORDS.against} quotes={entry.against} recorded={recorded} />
      <Part title={ANALYSIS_WORDS.rationale}>
        <p>{entry.rationale}</p>
      </Part>
      <CollinsClaims claims={entry.collinsClaims} />
    </>
  );
}

function Quotes({ title, quotes, recorded }: { title: string; quotes: Quote[]; recorded: Recorded }) {
  return (
    <Part title={title}>
      {quotes.length === 0 ? (
        <p>{ANALYSIS_WORDS.noneAgainst}</p>
      ) : (
        <ul className="space-y-2">
          {quotes.map((quote, i) => (
            <li key={String(i)}>
              <QuoteShown quote={quote} recorded={recorded} />
            </li>
          ))}
        </ul>
      )}
    </Part>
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

// #202; CG-12
function CollinsClaims({ claims }: { claims: ObservationEntry["collinsClaims"] }) {
  if (claims.length === 0) return null;
  return (
    <Part title={ANALYSIS_WORDS.collinsClaims}>
      <ul className="space-y-2">
        {claims.map((claim) => (
          <li key={`${claim.nodeName} ${claim.section} ${claim.claim}`}>
            <p>{claim.claim}</p>
            <details className="text-sm">
              <summary className="cursor-pointer text-primary">{claimSource(claim)}</summary>
              <p className="max-h-80 overflow-y-auto whitespace-pre-wrap pt-1">{claim.text}</p>
            </details>
          </li>
        ))}
      </ul>
    </Part>
  );
}

function MarkedText({ turn, passages, shared }: { turn: ConversationTurn; passages: Passage[]; shared: Shared }) {
  const marked = passages.map((passage, i) => {
    const before = turn.text.slice(passages[i - 1]?.end ?? 0, passage.start);
    const at = passage.entries.findIndex((e) => e === shared.opened);
    const next = passage.entries[(at + 1) % passage.entries.length];
    return (
      <span key={passage.start}>
        {before}
        {next === undefined ? null : (
          <Link
            id={passageId(turn.place, passage.start)}
            href={`${shared.hrefOf(next)}#${entryId(next)}`}
            scroll={false}
            className={`underline decoration-dotted underline-offset-4 ${at === -1 ? "bg-passage hover:bg-passage-opened" : "bg-passage-opened"}`}
          >
            <mark className="bg-transparent text-inherit">{turn.text.slice(passage.start, passage.end)}</mark>
          </Link>
        )}
      </span>
    );
  });
  const words = (
    <>
      {marked}
      {turn.text.slice(passages.at(-1)?.end ?? 0)}
    </>
  );
  return turn.from === "pilot" ? <span dir="auto">{words}</span> : words;
}
