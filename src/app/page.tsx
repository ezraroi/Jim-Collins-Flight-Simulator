// IF-01, IF-02, IF-03, IF-04, IF-30, IF-32; #85, look E
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import { SCREEN_STEPS, screenState } from "@/mechanics/screen-state";
import { services } from "./services";

async function Entry() {
  const requestHeaders = await headers();
  const { signIn, store } = services();
  const pilotId = await signIn.pilotOf(requestHeaders);
  if (pilotId === undefined) redirect("/sign-in");
  const { entry } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl bg-card p-10 text-center shadow-lg">
      <p className="text-base leading-relaxed text-muted-foreground">{WORDS["entry.about"]}</p>
      <form
        method={entry === "entry.start" ? "post" : "get"}
        action={entry === "entry.start" ? "/flights" : "/flight"}
        className="w-full"
      >
        <Button type="submit" className="h-11 w-full rounded-xl" size="lg">
          {WORDS[entry]}
        </Button>
      </form>
    </div>
  );
}

export default function EntryScreen() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <h1 className="sr-only">{WORDS["app.title"]}</h1>
      <Suspense>
        <Entry />
      </Suspense>
    </main>
  );
}
