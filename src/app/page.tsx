import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FLIGHT_LANGUAGES } from "@/authored/flight-languages";
import { Button } from "@/components/ui/button";
import { SCREEN_STEPS, screenState } from "@/mechanics/screen-state";
import { BeforeLanguage, InLanguage } from "./language";
import { services } from "./services";
import { StartFlight } from "./start-flight";

async function Entry() {
  const requestHeaders = await headers();
  const { signIn, store } = services();
  const pilotId = await signIn.pilotOf(requestHeaders);
  if (pilotId === undefined) redirect("/sign-in");
  const { current, entry, language } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  if (current === null) return <StartFlight last={language} word="entry.about" />;
  const { words } = FLIGHT_LANGUAGES[language];
  return (
    <InLanguage language={language}>
      <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl bg-card p-10 text-center shadow-lg">
        <p className="text-base leading-relaxed text-muted-foreground">{words["entry.about"]}</p>
        <form method="get" action="/flight" className="w-full">
          <Button type="submit" className="h-11 w-full rounded-xl" size="lg">
            {words[entry]}
          </Button>
        </form>
      </div>
    </InLanguage>
  );
}

export default function EntryScreen() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Suspense fallback={<BeforeLanguage />}>
        <Entry />
      </Suspense>
    </main>
  );
}
