import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ConversationView } from "../../../conversation-view";
import { FlightMap } from "../../../flight-map";
import { OPEN_ANYWAY, startedInWords, storyInWords } from "../../../flight-words";
import { FindInFlight, WhoWasGivenWhat } from "../../../given-and-found";
import { mapSteps } from "../../../map-steps";
import { NOTE_WORDS } from "../../../note-words";
import { NoteForm, NoteList } from "../../../notes";
import { Legend } from "../../../marks";
import { backOffice } from "../../../services";
import { StepDetail } from "../../../step-detail";

const OPEN_ANYWAY_VALUE = "yes";
const CONVERSATION = "conversation";

// #178: a flight opens on the map; an active one only through the deliberate "open anyway" step.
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
  if (read.kind === "closed while active")
    return (
      <main className="mx-auto mt-16 max-w-xl space-y-4 rounded-xl border border-border bg-card p-8">
        <span className="rounded-full bg-primary px-2 py-0.5 text-sm text-primary-foreground">Active</span>
        <h1 className="text-xl font-semibold">{OPEN_ANYWAY.title}</h1>
        <p>
          {read.facts.pilot} started it {startedInWords(read.facts.startedAt)}; it stands {read.facts.stands}.
        </p>
        <p>{OPEN_ANYWAY.shows}</p>
        <p className="font-semibold">{OPEN_ANYWAY.own}</p>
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
  const { facts, story, steps, notes, nextNote } = read.flight;
  const findText = typeof find === "string" ? find : "";
  // #180: the map is the view a flight opens on; the conversation is the other.
  const inConversation = viewed === CONVERSATION;
  const number = typeof picked === "string" && /^[1-9]\d*$/.test(picked) ? Number(picked) : null;
  // #179: a step is opened by its place in recorded order; only then is its whole context read.
  // #180: the page's address keeps the view and the step picked, so both views share the selection.
  const addressOf = (step: number | null, conversation: boolean) => {
    const query = new URLSearchParams({
      ...(openAnyway ? { "open-anyway": OPEN_ANYWAY_VALUE } : {}),
      ...(findText === "" ? {} : { find: findText }),
      ...(conversation ? { view: CONVERSATION } : {}),
      ...(step === null ? {} : { step: String(step) }),
    });
    return `/flights/${flightId}?${query.toString()}`;
  };
  const hrefOf = (step: number) => addressOf(step, inConversation);
  // #181: a note's form comes back to the page it was written on.
  const back = addressOf(number, inConversation).split("?")[1] ?? "";
  const opened = number === null ? null : await backOffice().step(flightId, number, { openAnyway });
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
              on={opened.step.step.key}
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
        Flight started {startedInWords(facts.startedAt)}
        <span className="ms-3 text-base font-normal text-muted-foreground">
          {facts.active ? `${OPEN_ANYWAY.opened}, ` : ""}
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
          <NoteList notes={notes} hrefOf={hrefOf} />
        )}
        <details>
          <summary className="cursor-pointer text-primary">{NOTE_WORDS.write}</summary>
          <div className="pt-3">
            <NoteForm
              flightId={flightId}
              on={null}
              number={nextNote}
              openAnyway={openAnyway}
              back={back}
              label={NOTE_WORDS.onTheFlight}
            />
          </div>
        </details>
      </section>
      <nav aria-label="The flight's views" className="flex gap-1 rounded-lg border border-border p-1 w-fit">
        {[
          { name: "The map", conversation: false },
          { name: "The conversation", conversation: true },
        ].map((view) => (
          <Link
            key={view.name}
            href={addressOf(number, view.conversation)}
            aria-current={view.conversation === inConversation ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 ${view.conversation === inConversation ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
          >
            {view.name}
          </Link>
        ))}
      </nav>
      {inConversation ? (
        <ConversationView flight={read.flight} selected={selected} hrefOf={hrefOf} panel={detail} />
      ) : (
        <>
          <section aria-label="The map" className="space-y-3 rounded-xl border border-border bg-card p-4">
            <FlightMap
              steps={mapSteps(steps, notes)}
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
      <FindInFlight steps={steps} find={findText} openAnyway={openAnyway ? OPEN_ANYWAY_VALUE : null} hrefOf={hrefOf} />
      <WhoWasGivenWhat steps={steps} />
    </main>
  );
}
