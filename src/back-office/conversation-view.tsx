import Link from "next/link";
import type { ReactNode } from "react";
import { FLIGHT_LANGUAGES } from "@/authored/flight-languages";
import type {
  ConversationReading,
  ConversationTurn,
  FlightReading,
  FlightStep,
  Fold,
  Place,
  TurnMark,
} from "@/mechanics/back-office-reading";
import { endingInWords, FOLD_WORDS, markInWords, packagesInWords } from "./conversation-words";
import { stepName } from "./flight-words";
import { Readable } from "./readable";
import { ScrollToSelected } from "./scroll-to-selected";

type OpenedFlight = Extract<FlightReading, { kind: "open" }>["flight"];

// The element of a place, so the conversation can scroll to the step picked on the map.
const placeId = (place: Place) => `place-${place.replaceAll(" ", "-")}`;

const clock = (iso: string) => `${iso.slice(11, 19)} UTC`;

interface Shared {
  numberOf: ReadonlyMap<string, number>;
  // #181: how many notes are on each step.
  notesOn: ReadonlyMap<string, number>;
  byKey: ReadonlyMap<string, FlightStep>;
  selected: string | null;
  hrefOf: (number: number) => string;
}

// #180: the flight read as the pilot lived it, the step picked shown in a panel beside it.
export function ConversationView({
  flight,
  selected,
  hrefOf,
  panel,
}: {
  flight: OpenedFlight;
  selected: string | null;
  hrefOf: (number: number) => string;
  panel: ReactNode;
}) {
  const { conversation, steps, views, story, notes } = flight;
  const notesOn = new Map<string, number>();
  for (const note of notes)
    if (note.on.kind === "a step") notesOn.set(note.on.key, (notesOn.get(note.on.key) ?? 0) + 1);
  const shared: Shared = {
    numberOf: new Map(steps.map((s, i) => [s.key, i + 1])),
    notesOn,
    byKey: new Map(steps.map((s) => [s.key, s])),
    selected,
    hrefOf,
  };
  const here = selected === null ? null : (conversation.places[selected] ?? null);
  // The recorded text keeps the flight's language and direction, as the pilot read it (IF-32, IF-38).
  const { lang, dir } = FLIGHT_LANGUAGES[conversation.language].page;
  const recorded = { lang, dir };
  const report = views.evaluationReports[0];
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {here === null ? null : <ScrollToSelected id={placeId(here)} />}
      <section aria-label="The conversation" className="space-y-4">
        <FoldSection fold="before the flight" conversation={conversation} here={here} shared={shared}>
          <p>{packagesInWords(conversation.packages)}</p>
        </FoldSection>

        {conversation.scene === null ? null : (
          <Row
            place="the scene"
            label="The scene, as the pilot read it"
            here={here}
            marks={conversation.scene.marks}
            shared={shared}
            stepKey={conversation.scene.key}
          >
            <div {...recorded} className="space-y-2 rounded-xl bg-muted/60 px-5 py-4">
              <p className="text-sm text-muted-foreground" dir="ltr" lang="en">
                The scene, as the pilot read it
                {conversation.scene.at === null ? ", not yet opened" : ` · ${clock(conversation.scene.at)}`}
              </p>
              <p className="whitespace-pre-wrap leading-relaxed">{conversation.scene.card.scene}</p>
              <p className="leading-relaxed">{conversation.scene.card.pilotRole}</p>
              <p className="leading-relaxed">
                {conversation.scene.card.requested}
                {conversation.scene.card.constraint === undefined ? "" : ` ${conversation.scene.card.constraint}`}
              </p>
            </div>
          </Row>
        )}

        {conversation.turns.map((turn) => (
          <Row
            key={turn.key}
            place={turn.place}
            label={turnLabel(turn, story.pilot, conversation.scene?.card.client.name ?? "The client")}
            here={here}
            marks={turn.marks}
            shared={shared}
            stepKey={turn.key}
          >
            <TurnBubble
              turn={turn}
              recorded={recorded}
              label={turnLabel(turn, story.pilot, conversation.scene?.card.client.name ?? "The client")}
            />
          </Row>
        ))}

        <section
          id={placeId("the ending")}
          aria-label="How the conversation ended"
          aria-current={here === "the ending" ? "true" : undefined}
          className={`scroll-mt-6 space-y-1 rounded-xl px-4 py-3 text-center text-sm text-muted-foreground ${here === "the ending" ? "ring-2 ring-primary" : ""}`}
        >
          {endingInWords(conversation.ending, clock).map((line) => (
            <p key={line}>{line}</p>
          ))}
          <StepLinks
            keys={Object.keys(conversation.places).filter((k) => conversation.places[k] === "the ending")}
            shared={shared}
          />
        </section>

        <FoldSection fold="consolidation" conversation={conversation} here={here} shared={shared}>
          {conversation.consolidation === null ? (
            <p className="text-muted-foreground">No consolidation is recorded as shown.</p>
          ) : (
            <div {...recorded}>
              <Readable
                value={{
                  meaning: conversation.consolidation.meaning,
                  appearances: conversation.consolidation.appearances,
                  modelledOn: conversation.consolidation.modelledOn,
                  contrasts: conversation.consolidation.contrasts,
                }}
              />
            </div>
          )}
        </FoldSection>

        <FoldSection fold="debrief" conversation={conversation} here={here} shared={shared}>
          {report === undefined ? (
            <p className="text-muted-foreground">No Evaluation Report was accepted, so there is no debrief.</p>
          ) : (
            <div {...recorded}>
              <Readable value={{ debrief: report.debrief, classification: report.classification }} />
            </div>
          )}
          {conversation.correctedDebriefs.map((corrected) => (
            <section key={corrected.feedbackId} aria-label={`The corrected debrief after ${corrected.feedbackId}`}>
              <h3 className="font-medium">The corrected debrief the pilot read after dispute {corrected.feedbackId}</h3>
              <div {...recorded}>
                <Readable value={{ debrief: corrected.debrief, classification: corrected.classification }} />
              </div>
            </section>
          ))}
        </FoldSection>

        <FoldSection fold="session analysis" conversation={conversation} here={here} shared={shared}>
          {views.sessionEvidencePackage === null ? (
            <p className="text-muted-foreground">No Session Evidence Package is recorded.</p>
          ) : (
            <div {...recorded}>
              <Readable value={views.sessionEvidencePackage} />
            </div>
          )}
        </FoldSection>

        <FoldSection fold="disputes and feedback" conversation={conversation} here={here} shared={shared}>
          {conversation.feedback.length === 0 ? (
            <p className="text-muted-foreground">The pilot sent none.</p>
          ) : (
            <ul className="space-y-3">
              {conversation.feedback.map((item) => (
                <li key={item.key} className="space-y-1 rounded-md border border-border p-3">
                  <p className="font-medium">
                    {item.disputeType} <span className="font-normal text-muted-foreground">about the {item.about}</span>
                  </p>
                  {item.pilotText === null ? (
                    <p className="text-muted-foreground">The pilot wrote no words with it.</p>
                  ) : (
                    <p {...recorded} className="whitespace-pre-wrap">
                      <span dir="auto">{item.pilotText}</span>
                    </p>
                  )}
                  {item.decision === null ? (
                    item.about === "flight" ? null : (
                      <p className="text-muted-foreground">No decision is recorded.</p>
                    )
                  ) : (
                    <div className="space-y-0.5">
                      <p className="font-medium">Decision: {item.decision.outcome}</p>
                      <p {...recorded} className="whitespace-pre-wrap">
                        {item.decision.reason}
                      </p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </FoldSection>
      </section>
      <aside
        aria-label="The step panel"
        className="space-y-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto"
      >
        {panel ?? (
          <p className="rounded-xl border border-dashed border-border p-5 text-muted-foreground">
            Pick a turn, a mark or a step to open it here.
          </p>
        )}
      </aside>
    </div>
  );
}

const turnLabel = (turn: ConversationTurn, pilot: string, client: string) =>
  `${turn.from === "pilot" ? `${pilot}, the pilot` : turn.from === "simulator" ? "The simulator" : `${client}, the client`}, turn ${String(turn.turnIndex)}`;

function TurnBubble({
  turn,
  recorded,
  label,
}: {
  turn: ConversationTurn;
  recorded: { lang: string; dir: "ltr" | "rtl" };
  label: string;
}) {
  const look =
    turn.from === "pilot"
      ? "ms-16 border border-primary/30 bg-background"
      : turn.from === "simulator"
        ? "me-16 border-2 border-dashed border-primary/50 bg-card"
        : "me-16 border border-border bg-card shadow-sm";
  return (
    <div className={`rounded-xl px-4 py-3 ${look}`}>
      <p className="mb-1 flex gap-2 text-sm text-muted-foreground">
        <span className={turn.from === "simulator" ? "font-semibold text-primary" : "font-medium text-foreground"}>
          {label}
        </span>
        <span>{clock(turn.at)}</span>
      </p>
      <div {...recorded} className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">
        {turn.from === "pilot" ? <span dir="auto">{turn.text}</span> : turn.text}
      </div>
    </div>
  );
}

function Row({
  place,
  label,
  here,
  marks,
  shared,
  stepKey,
  children,
}: {
  place: Place;
  label: string;
  here: Place | null;
  marks: TurnMark[];
  shared: Shared;
  stepKey: string | null;
  children: ReactNode;
}) {
  const number = stepKey === null ? undefined : shared.numberOf.get(stepKey);
  const on = here === place;
  return (
    <article
      id={placeId(place)}
      aria-label={label}
      aria-current={on ? "true" : undefined}
      className="grid scroll-mt-6 grid-cols-[minmax(0,1fr)_13rem] items-start gap-4"
    >
      {number === undefined ? (
        <div>{children}</div>
      ) : (
        <Link
          href={shared.hrefOf(number)}
          scroll={false}
          className={`block rounded-xl ${on ? "ring-2 ring-primary" : "hover:ring-1 hover:ring-ring/50"}`}
        >
          {children}
        </Link>
      )}
      <Marks marks={marks} shared={shared} />
    </article>
  );
}

// #180: the quiet marks beside a turn. #181: a note on the turn is a mark with its text.
function Marks({ marks, shared }: { marks: TurnMark[]; shared: Shared }) {
  return (
    <ul aria-label="Marks" className="flex flex-wrap gap-1.5 pt-2">
      {marks.map((mark) => {
        const words = markInWords(mark);
        const quiet = "inline-flex rounded-full border px-2 py-0.5 text-xs leading-5";
        if (mark.kind === "note")
          return (
            <li
              key={mark.key}
              className="w-full space-y-0.5 rounded-md border border-hero/50 bg-background p-2 text-xs"
            >
              <p className="text-muted-foreground">{words}</p>
              <p dir="auto" className="whitespace-pre-wrap text-sm">
                {mark.text}
              </p>
            </li>
          );
        if (mark.kind !== "try not delivered")
          return (
            <li key={words} className={`${quiet} border-border text-muted-foreground`}>
              {words}
            </li>
          );
        const number = shared.numberOf.get(mark.key);
        return (
          <li key={mark.key}>
            {number === undefined ? (
              <span className={`${quiet} border-destructive/40 text-destructive`}>{words}</span>
            ) : (
              <Link
                href={shared.hrefOf(number)}
                scroll={false}
                aria-current={shared.selected === mark.key ? "true" : undefined}
                className={`${quiet} border-destructive/40 text-destructive ${shared.selected === mark.key ? "ring-1 ring-primary" : ""}`}
              >
                {words}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function StepLinks({ keys, shared }: { keys: readonly string[]; shared: Shared }) {
  if (keys.length === 0) return null;
  return (
    <ul className="flex flex-wrap justify-center gap-1.5">
      {keys.map((key) => {
        const number = shared.numberOf.get(key);
        const step = shared.byKey.get(key);
        if (number === undefined || step === undefined) return null;
        const bad = step.outcome !== null && step.outcome !== "accepted" && step.outcome !== "delivered";
        return (
          <li key={key}>
            <Link
              href={shared.hrefOf(number)}
              scroll={false}
              aria-current={shared.selected === key ? "true" : undefined}
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-sm hover:bg-muted ${bad ? "border-destructive/40 text-destructive" : "border-border"} ${shared.selected === key ? "bg-muted ring-1 ring-primary" : ""}`}
            >
              {String(number)}. {stepName(step)}
              {bad ? `, ${String(step.outcome)}` : ""}
              {(shared.notesOn.get(key) ?? 0) > 0 ? ` · ${String(shared.notesOn.get(key))} notes` : ""}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function FoldSection({
  fold,
  conversation,
  here,
  shared,
  children,
}: {
  fold: Fold;
  conversation: ConversationReading;
  here: Place | null;
  shared: Shared;
  children: ReactNode;
}) {
  const keys = conversation.folds[fold];
  const { title, seen } = FOLD_WORDS[fold];
  const on = here === fold;
  return (
    <details
      id={placeId(fold)}
      open={on}
      aria-current={on ? "true" : undefined}
      className={`scroll-mt-6 rounded-xl border border-border bg-card ${on ? "ring-2 ring-primary" : ""}`}
    >
      <summary className="cursor-pointer px-5 py-3">
        <span className="font-semibold">{title}</span>{" "}
        <span className="text-sm text-muted-foreground">
          {seen} · {keys.length === 0 ? "no step recorded" : `${String(keys.length)} steps`}
        </span>
      </summary>
      <div className="space-y-4 border-t border-border px-5 py-4">
        {children}
        <section aria-label={`The steps that made ${title.toLowerCase()}`} className="space-y-1.5">
          <h3 className="text-sm font-medium">The steps that made it</h3>
          {keys.length === 0 ? (
            <p className="text-sm text-muted-foreground">None is recorded.</p>
          ) : (
            <StepLinks keys={keys} shared={shared} />
          )}
        </section>
      </div>
    </details>
  );
}
