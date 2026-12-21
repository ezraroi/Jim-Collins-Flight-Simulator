import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FlightMap } from "../../../flight-map";
import { OPEN_ANYWAY, startedInWords, storyInWords } from "../../../flight-words";
import { FindInFlight, WhoWasGivenWhat } from "../../../given-and-found";
import { mapSteps } from "../../../map-steps";
import { Legend } from "../../../marks";
import { reading } from "../../../services";
import { StepDetail } from "../../../step-detail";

const OPEN_ANYWAY_VALUE = "yes";

// #178: a flight opens on the map; an active one only through the deliberate "open anyway" step.
export default async function Flight({
  params,
  searchParams,
}: {
  params: Promise<{ flightId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { flightId } = await params;
  const { "open-anyway": anyway, step: picked, find } = await searchParams;
  const openAnyway = anyway === OPEN_ANYWAY_VALUE;
  const read = await reading().flight(flightId, { openAnyway });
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
  const { facts, story, steps } = read.flight;
  const findText = typeof find === "string" ? find : "";
  // #179: a step is opened by its place in recorded order; only then is its whole context read.
  const hrefOf = (number: number) => {
    const query = new URLSearchParams({
      ...(openAnyway ? { "open-anyway": OPEN_ANYWAY_VALUE } : {}),
      ...(findText === "" ? {} : { find: findText }),
      step: String(number),
    });
    return `/flights/${flightId}?${query.toString()}`;
  };
  const number = typeof picked === "string" && /^[1-9]\d*$/.test(picked) ? Number(picked) : null;
  const opened = number === null ? null : await reading().step(flightId, number, { openAnyway });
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
      <section aria-label="The map" className="space-y-3 rounded-xl border border-border bg-card p-4">
        <FlightMap
          steps={mapSteps(steps)}
          selected={opened?.kind === "open" ? opened.step.step.key : null}
          picked={Object.fromEntries(steps.map((s, i) => [s.key, hrefOf(i + 1)]))}
        />
        <Legend />
        <p className="text-sm text-muted-foreground">
          Steps run left to right in the order code recorded them. Point at a step to see what went into it and where
          its output went; pick it to open it in full.
        </p>
      </section>
      {opened === null ? null : opened.kind === "open" ? (
        <StepDetail opened={opened.step} hrefOf={hrefOf} />
      ) : (
        <p role="alert">This flight holds no step {String(number)}.</p>
      )}
      <FindInFlight steps={steps} find={findText} openAnyway={openAnyway ? OPEN_ANYWAY_VALUE : null} hrefOf={hrefOf} />
      <WhoWasGivenWhat steps={steps} />
    </main>
  );
}
