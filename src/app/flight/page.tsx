import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FLIGHT_LANGUAGES } from "@/authored/flight-languages";
import { collinsNames } from "@/mechanics/collins-names";
import { consolidationScreenOf } from "@/mechanics/consolidation";
import { conversationOf } from "@/mechanics/conversation";
import { debriefOf } from "@/mechanics/debrief";
import { disputesOf } from "@/mechanics/dispute";
import { EXPERIENCE_OPTIONS, experienceFeedbackOf } from "@/mechanics/experience-feedback";
import { SCREEN_STEPS, screenState } from "@/mechanics/screen-state";
import { BeforeLanguage, InLanguage } from "../language";
import { services } from "../services";
import { StartFlight } from "../start-flight";
import { ConsolidationPanel } from "./consolidation-panel";
import { DebriefPanel } from "./debrief-panel";
import { Ended } from "./ended";
import { LiveTurn } from "./live-turn";
import { OpeningCardView } from "./opening-card-view";
import { PulsingDots } from "./pulsing-dots";
import { TurnView } from "./turn-view";
import { WaitForChange } from "./wait-for-change";

async function Flight() {
  const requestHeaders = await headers();
  const { signIn, store, clockAndIds, replyTimeoutMilliseconds, collins, client } = services();
  const pilotId = await signIn.pilotOf(requestHeaders);
  if (pilotId === undefined) redirect("/sign-in");
  const { active, noFlight, language } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  if (active === null && noFlight)
    return <StartFlight last={language} ready={undefined} word="wait.no-flight" paidBy={client.paidBy} />;
  if (active === null) redirect("/");
  if (active.stands !== "preparing") {
    const conversation = await conversationOf(store, pilotId, { now: clockAndIds.now(), replyTimeoutMilliseconds });
    if (conversation === undefined) redirect("/");
    const { card, turns, awaiting } = conversation;
    const consolidation = awaiting === "ended" ? await consolidationScreenOf(store, pilotId) : undefined;
    const debrief = consolidation?.movedOn === true ? await debriefOf(store, pilotId) : undefined;
    const moment = { now: clockAndIds.now(), replyTimeoutMilliseconds };
    const disputes = debrief?.stands === "shown" ? await disputesOf(store, pilotId, moment) : undefined;
    const given = debrief?.stands === "shown" ? await experienceFeedbackOf(store, pilotId) : [];
    const feedback = { options: EXPERIENCE_OPTIONS, given };
    return (
      <InLanguage language={language}>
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
        {consolidation === undefined ? null : debrief === undefined ? (
          <ConsolidationPanel screen={consolidation} />
        ) : (
          <DebriefPanel
            debrief={debrief}
            feedback={feedback}
            names={disputes === undefined ? [] : collinsNames(collins)}
            consolidation={consolidation.view}
            {...(disputes === undefined ? {} : { disputes })}
          />
        )}
      </InLanguage>
    );
  }
  const { words } = FLIGHT_LANGUAGES[language];
  return (
    <InLanguage language={language}>
      <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl bg-card p-10 text-center shadow-lg">
        <div className="flex flex-col gap-2">
          <p role="status" className="text-lg leading-relaxed font-semibold">
            {words["wait.preparing"]}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">{words["wait.how-long"]}</p>
        </div>
        <PulsingDots />
        <WaitForChange stands={active.stands} />
      </div>
    </InLanguage>
  );
}

export default function FlightScreen() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Suspense fallback={<BeforeLanguage />}>
        <Flight />
      </Suspense>
    </main>
  );
}
