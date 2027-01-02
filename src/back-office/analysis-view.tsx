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
} from "@/mechanics/back-office-reading";
import { quotedEntries } from "@/mechanics/back-office-reading";
import {
  Entries,
  Entry,
  None,
  Part,
  passageId,
  passagesOfQuote,
  Quotes,
  type Recorded,
  type Shared,
} from "./analysis-entry";
import {
  ANALYSIS_WORDS,
  claimSource,
  comparisonInWords,
  countsInWords,
  LAST_TRY,
  responseInWords,
  standsWithoutAnalysis,
} from "./analysis-words";
import { ConversationPane, FollowOpenedEntry } from "./conversation-pane";
import { TurnBubble, turnLabel } from "./conversation-view";
import { ACROSS_FLIGHTS } from "./count-words";
import { entryId } from "./entry-address";
import { Fold } from "./fold";
import { SingleTurns } from "./single-turns";

type OpenedFlight = Extract<FlightReading, { kind: "open" }>["flight"];

// #203
export function AnalysisView({
  flight,
  opened,
  hrefOf,
  hrefOfStep,
  noteForm,
}: {
  flight: OpenedFlight;
  opened: string | null;
  hrefOf: (entry: EntryKey | null) => string;
  hrefOfStep: (number: number) => string;
  noteForm: (entry: EntryKey) => ReactNode;
}) {
  const { analysis, conversation, steps, story } = flight;
  if (analysis.stands !== "done") return <NoAnalysis analysis={analysis} />;
  // IF-32; IF-38
  const { lang, dir } = FLIGHT_LANGUAGES[conversation.language ?? FIRST_PICKED_LANGUAGE].page;
  const hrefOfTurn = (turnIndex: number) => {
    const { key } = conversation.turns.find((t) => t.from !== "pilot" && t.turnIndex === turnIndex) ?? {};
    return hrefOfStep(steps.findIndex((s) => s.key === key) + 1);
  };
  const shared: Shared = {
    opened,
    hrefOf,
    recorded: { lang, dir },
    notes: analysis.notes,
    noteForm,
    hrefOfTurn,
  };
  const quotes = quotedEntries(analysis).find(({ key }) => key === opened)?.quotes ?? [];
  const clientName = conversation.scene?.card.client.name ?? "The client";
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {opened === null ? null : (
        <FollowOpenedEntry entryId={entryId(opened)} passageIds={quotes.flatMap(passagesOfQuote)} />
      )}
      <section aria-label={ANALYSIS_WORDS.title} lang="en" dir="ltr" className="space-y-6">
        <WholeFlight analysis={analysis} shared={shared} />
        <SingleTurns singleTurns={analysis.singleTurns} shared={shared} />
      </section>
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
    <div className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-5">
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
          <Entry key={entry.key} entry={entry.key} summary={entry.statement} shared={shared}>
            <Interpretation entry={entry} recorded={shared.recorded} />
          </Entry>
        ))}
      </Entries>

      <Entries title={ANALYSIS_WORDS.observations}>
        {observations.map((entry) => (
          <Entry key={entry.key} entry={entry.key} summary={entry.statement} shared={shared}>
            <Quotes title={ANALYSIS_WORDS.evidence} quotes={entry.evidence} recorded={shared.recorded} />
            <CollinsClaims claims={entry.collinsClaims} />
          </Entry>
        ))}
      </Entries>

      <div className="space-y-3">
        <FoldedEntries
          title={ANALYSIS_WORDS.unknowable}
          entries={unknowable.map(({ key, text }) => ({ key, summary: text }))}
          shared={shared}
        />
        <FoldedEntries
          title={ANALYSIS_WORDS.transferTests}
          entries={transferTests.map(({ key, test, restsOn }) => ({
            key,
            summary: test,
            rests: (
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
            ),
          }))}
          shared={shared}
        />
        <FoldedEntries
          title={ANALYSIS_WORDS.collinsResponses}
          entries={collinsResponses.map((r) => ({ key: r.key, summary: responseInWords(r) }))}
          shared={shared}
        />
      </div>
    </div>
  );
}

function FoldedEntries({
  title,
  entries,
  shared,
}: {
  title: string;
  entries: { key: EntryKey; summary: string; rests?: ReactNode }[];
  shared: Shared;
}) {
  return (
    <Fold summary={`${title} (${String(entries.length)})`} open={entries.some(({ key }) => key === shared.opened)}>
      {entries.length === 0 ? (
        <None />
      ) : (
        <ul className="space-y-2">
          {entries.map(({ key, summary, rests }) => (
            <Entry key={key} entry={key} summary={summary} shared={shared}>
              {rests}
            </Entry>
          ))}
        </ul>
      )}
    </Fold>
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
