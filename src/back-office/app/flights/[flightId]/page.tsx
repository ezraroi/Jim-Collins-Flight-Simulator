import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AnalysisView } from "../../../analysis-view";
import { ANALYSIS_WORDS } from "../../../analysis-words";
import { ConversationView } from "../../../conversation-view";
import { entryId } from "../../../entry-address";
import { FlightMap } from "../../../flight-map";
import { closedFlightWords, OPEN_ANYWAY, timeInWords, storyInWords } from "../../../flight-words";
import { FindInFlight, WhoWasGivenWhat } from "../../../given-and-found";
import { mapSteps } from "../../../map-steps";
import { NOTE_WORDS } from "../../../note-words";
import { NoteForm, NoteList } from "../../../notes";
import { Legend } from "../../../marks";
import { backOffice } from "../../../services";
import { StepDetail } from "../../../step-detail";

const OPEN_ANYWAY_VALUE = "yes";

// #178; #180; #203
const VIEWS = { map: "The map", conversation: "The conversation", analysis: ANALYSIS_WORDS.title };
type View = keyof typeof VIEWS;

const isView = (name: unknown): name is View => typeof name === "string" && Object.hasOwn(VIEWS, name);

// #178
export default async function Flight({
  params,
  searchParams,
}: {
  params: Promise<{ flightId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { flightId } = await params;
  const {
    "open-anyway": anyway,
    step: picked,
    find,
    view: viewed,
    entry,
    noted,
    "not-written": notWritten,
  } = await searchParams;
  const openAnyway = anyway === OPEN_ANYWAY_VALUE;
  const read = await backOffice().flight(flightId, { openAnyway });
  if (read.kind === "no such flight")
    return (
      <main className="mx-auto max-w-screen-2xl space-y-4 p-6">
        <h1 className="text-2xl font-semibold">No such flight</h1>
        <Link href="/" className="text-primary underline">
          Every flight
        </Link>
      </main>
    );
  if (read.kind === "closed")
    return (
      <main className="mx-auto mt-16 max-w-xl space-y-4 rounded-xl border border-border bg-card p-8">
        <span className="rounded-full bg-primary px-2 py-0.5 text-sm text-primary-foreground">
          {closedFlightWords(read.facts.stands).badge}
        </span>
        <h1 className="text-xl font-semibold">{closedFlightWords(read.facts.stands).title}</h1>
        <p>
          {read.facts.pilot}, {timeInWords(read.facts.startedAt)}: {read.facts.stands}.
        </p>
        <p>{closedFlightWords(read.facts.stands).shows}</p>
        <p className="font-semibold">{closedFlightWords(read.facts.stands).own}</p>
        <form className="flex gap-2">
          <Link href="/" className="rounded-md border border-border px-3 py-1.5">
            {OPEN_ANYWAY.notNow}
          </Link>
          <Button type="submit" name="open-anyway" value={OPEN_ANYWAY_VALUE}>
            {OPEN_ANYWAY.open}
          </Button>
        </form>
      </main>
    );
  const { facts, story, steps, packages, notes, nextNote } = read.flight;
  const findText = typeof find === "string" ? find : "";
  const number = typeof picked === "string" && /^[1-9]\d*$/.test(picked) ? Number(picked) : null;
  const view: View = isView(viewed)
    ? viewed
    : picked === undefined && read.flight.analysis.stands === "done"
      ? "analysis"
      : "map";
  // #179; #180; #203
  const addressOf = (to: View, place: { step?: number | null; entry?: string | null } = {}) => {
    const query = new URLSearchParams({
      ...(openAnyway ? { "open-anyway": OPEN_ANYWAY_VALUE } : {}),
      ...(findText === "" ? {} : { find: findText }),
      view: to,
      ...(typeof place.step === "number" ? { step: String(place.step) } : {}),
      ...(typeof place.entry === "string" ? { entry: place.entry } : {}),
    });
    return `/flights/${flightId}?${query.toString()}`;
  };
  const stepView = view === "analysis" ? "map" : view;
  const hrefOf = (step: number) => addressOf(stepView, { step });
  const openedEntry = typeof entry === "string" ? entry : null;
  // #181
  const back = addressOf(view, { step: number, entry: openedEntry }).split("?")[1] ?? "";
  const opened =
    number === null || view === "analysis" ? null : await backOffice().step(flightId, number, { openAnyway });
  const stepNotes = (key: string) => notes.filter((n) => n.on.kind === "a step" && n.on.key === key);
  const detail =
    opened === null ? null : opened.kind === "open" ? (
      <StepDetail
        opened={opened.step}
        hrefOf={hrefOf}
        notes={
          <>
            {stepNotes(opened.step.step.key).length === 0 ? null : <NoteList notes={stepNotes(opened.step.step.key)} />}
            <NoteForm
              flightId={flightId}
              on={{ kind: "a step", step: opened.step.step.key }}
              number={nextNote}
              openAnyway={openAnyway}
              back={back}
              label={NOTE_WORDS.writeOnStep}
            />
          </>
        }
      />
    ) : (
      <p role="alert">This flight holds no step {String(number)}.</p>
    );
  const selected = opened?.kind === "open" ? opened.step.step.key : null;
  return (
    <main className="mx-auto max-w-screen-2xl space-y-4 p-6">
      <Link href="/" className="text-primary underline">
        Every flight
      </Link>
      <h1 className="text-2xl font-semibold">
        Flight of {timeInWords(facts.startedAt)}
        <span className="ms-3 text-base font-normal text-muted-foreground">
          {facts.closed ? `${closedFlightWords(facts.stands).badge}, ${OPEN_ANYWAY.opened}, ` : ""}
          {facts.stands}
        </span>
      </h1>
      <ul aria-label="The flight's story" className="flex flex-wrap gap-x-6 gap-y-1">
        {storyInWords(story).map((fact) => (
          <li key={fact} dir="auto">
            {fact}
          </li>
        ))}
      </ul>
      <section aria-label={NOTE_WORDS.title} className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h2 className="text-lg font-semibold">{NOTE_WORDS.title}</h2>
        {typeof noted === "string" ? <p role="status">Note {noted} is written.</p> : null}
        {typeof notWritten === "string" ? (
          <p role="alert" className="text-destructive">
            No note was written: {notWritten}
          </p>
        ) : null}
        {notes.length === 0 ? (
          <p className="text-muted-foreground">{NOTE_WORDS.none}</p>
        ) : (
          <NoteList
            notes={notes}
            hrefOf={(on) =>
              on.kind === "a step"
                ? hrefOf(on.number)
                : `${addressOf("analysis", { step: number, entry: on.key })}#${entryId(on.key)}`
            }
          />
        )}
        <details>
          <summary className="cursor-pointer text-primary">{NOTE_WORDS.write}</summary>
          <div className="pt-3">
            <NoteForm
              flightId={flightId}
              on={{ kind: "the flight" }}
              number={nextNote}
              openAnyway={openAnyway}
              back={back}
              label={NOTE_WORDS.onTheFlight}
            />
          </div>
        </details>
      </section>
      <nav aria-label="The flight's views" className="flex gap-1 rounded-lg border border-border p-1 w-fit">
        {Object.entries(VIEWS).map(([to, name]) =>
          isView(to) ? (
            <Link
              key={to}
              href={addressOf(to, { step: number })}
              aria-current={to === view ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 ${to === view ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {name}
            </Link>
          ) : null,
        )}
      </nav>
      {view === "analysis" ? (
        <AnalysisView
          flight={read.flight}
          opened={openedEntry}
          hrefOf={(to) => addressOf("analysis", { step: number, entry: to })}
          hrefOfStep={(step) => addressOf("conversation", { step })}
          noteForm={(to) => (
            <NoteForm
              flightId={flightId}
              on={{ kind: "an entry", entry: to }}
              number={nextNote}
              openAnyway={openAnyway}
              back={back}
              label={NOTE_WORDS.writeOnEntry}
            />
          )}
        />
      ) : view === "conversation" ? (
        <ConversationView
          flight={read.flight}
          selected={selected}
          hrefOf={hrefOf}
          analysisHref={addressOf("analysis", { step: number })}
          panel={detail}
        />
      ) : (
        <>
          <section aria-label="The map" className="space-y-3 rounded-xl border border-border bg-card p-4">
            <FlightMap
              steps={mapSteps(steps, notes)}
              packages={packages}
              selected={selected}
              picked={Object.fromEntries(steps.map((s, i) => [s.key, hrefOf(i + 1)]))}
            />
            <Legend />
            <p className="text-sm text-muted-foreground">
              Steps run left to right in the order code recorded them. Point at a step to see what went into it and
              where its output went; pick it to open it in full.
            </p>
          </section>
          {detail}
        </>
      )}
      <FindInFlight
        steps={steps}
        find={findText}
        kept={{ view, ...(openAnyway ? { "open-anyway": OPEN_ANYWAY_VALUE } : {}) }}
        hrefOf={hrefOf}
      />
      <WhoWasGivenWhat steps={steps} />
    </main>
  );
}
