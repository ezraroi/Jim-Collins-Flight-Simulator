// IF-04, IF-05, IF-06, IF-07, IF-29, IF-32
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import { showScene } from "@/mechanics/opening-card";
import { SCREEN_STEPS, screenState } from "@/mechanics/screen-state";
import { services } from "../services";
import { OpeningCardView } from "./opening-card-view";
import { WaitForChange } from "./wait-for-change";

async function Flight() {
  const requestHeaders = await headers();
  const { signIn, store, clockAndIds } = services();
  const pilotId = await signIn.pilotOf(requestHeaders);
  if (pilotId === undefined) redirect("/sign-in");
  const { current, noFlight } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  if (current === null && noFlight) return <NoFlight />;
  if (current === null) redirect("/");
  if (current.stands !== "preparing") {
    const card = await showScene({ store, clockAndIds }, pilotId);
    if (card === undefined) redirect("/");
    return <OpeningCardView card={card} />;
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
