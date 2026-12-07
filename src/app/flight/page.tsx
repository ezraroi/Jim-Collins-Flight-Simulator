// IF-04, IF-05, IF-06, IF-07, IF-09, IF-10, IF-12, IF-13, IF-14, IF-15, IF-16, IF-17, IF-18, IF-20 to IF-27, IF-29, IF-32
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import { collinsNames } from "@/mechanics/collins-names";
import { conversationOf } from "@/mechanics/conversation";
import { debriefOf } from "@/mechanics/debrief";
import { disputesOf } from "@/mechanics/dispute";
import { EXPERIENCE_OPTIONS, experienceFeedbackOf } from "@/mechanics/experience-feedback";
import { SCREEN_STEPS, screenState } from "@/mechanics/screen-state";
import { services } from "../services";
import { DebriefPanel } from "./debrief-panel";
import { LiveTurn } from "./live-turn";
import { OpeningCardView } from "./opening-card-view";
import { TurnView } from "./turn-view";
import { WaitForChange } from "./wait-for-change";

async function Flight() {
  const requestHeaders = await headers();
  const { signIn, store, clockAndIds, replyTimeoutMilliseconds, collins } = services();
  const pilotId = await signIn.pilotOf(requestHeaders);
  if (pilotId === undefined) redirect("/sign-in");
  const { current, noFlight } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  if (current === null && noFlight) return <NoFlight />;
  if (current === null) redirect("/");
  if (current.stands !== "preparing") {
    const conversation = await conversationOf(store, pilotId, { now: clockAndIds.now(), replyTimeoutMilliseconds });
    if (conversation === undefined) redirect("/");
    const { card, turns, awaiting } = conversation;
    const debrief = awaiting === "ended" ? await debriefOf(store, pilotId) : undefined;
    const moment = { now: clockAndIds.now(), replyTimeoutMilliseconds };
    const disputes = debrief?.stands === "shown" ? await disputesOf(store, pilotId, moment) : undefined;
    const given = debrief?.stands === "shown" ? await experienceFeedbackOf(store, pilotId) : [];
    const feedback = { options: EXPERIENCE_OPTIONS, given };
    return (
      <>
        <div role="log" className="mx-auto flex w-full max-w-3xl flex-col gap-6 self-start pt-2 pb-40">
          <OpeningCardView card={card} />
          {turns.map((turn) => (
            <TurnView
              key={`${turn.from} ${String(turn.turnIndex)}`}
              from={turn.from}
              text={turn.text}
              client={card.client}
            />
          ))}
          {awaiting === "ended" ? <Ended /> : <LiveTurn awaiting={awaiting} client={card.client} />}
        </div>
        {debrief === undefined ? null : (
          <DebriefPanel
            debrief={debrief}
            feedback={feedback}
            names={disputes === undefined ? [] : collinsNames(collins)}
            {...(disputes === undefined ? {} : { disputes })}
          />
        )}
      </>
    );
  }
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl bg-card p-10 text-center shadow-lg">
      <p role="status" className="text-base leading-relaxed text-muted-foreground">
        {WORDS["wait.preparing"]}
      </p>
      <WaitForChange stands={current.stands} />
    </div>
  );
}

// IF-15: the message box is removed, the divider marks the end, and nothing launches
function Ended() {
  return (
    <div role="separator" aria-label={WORDS["end.divider"]} className="flex items-center gap-4 text-muted-foreground">
      <span aria-hidden className="h-px flex-1 bg-border" />
      <span className="text-sm font-semibold">{WORDS["end.divider"]}</span>
      <span aria-hidden className="h-px flex-1 bg-border" />
    </div>
  );
}

// IF-06
function NoFlight() {
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl bg-card p-10 text-center shadow-lg">
      <p role="status" className="text-base leading-relaxed text-muted-foreground">
        {WORDS["wait.no-flight"]}
      </p>
      <form method="post" action="/flights" className="w-full">
        <Button type="submit" className="h-11 w-full rounded-xl" size="lg">
          {WORDS["entry.start"]}
        </Button>
      </form>
    </div>
  );
}

export default function FlightScreen() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <h1 className="sr-only">{WORDS["app.title"]}</h1>
      <Suspense>
        <Flight />
      </Suspense>
    </main>
  );
}
