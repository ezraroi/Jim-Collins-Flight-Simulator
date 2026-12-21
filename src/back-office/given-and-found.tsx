import Link from "next/link";
import type { FlightStep } from "@/mechanics/back-office-reading";
import { foundIn, whoWasGivenWhat } from "@/mechanics/back-office-step";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { stepName } from "./flight-words";

// #179: which parts each component received, from its calls' recorded contexts, and which it never saw.
export function WhoWasGivenWhat({ steps }: { steps: readonly FlightStep[] }) {
  const given = whoWasGivenWhat(steps);
  return (
    <details className="rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer text-lg font-semibold">Who was given what</summary>
      <p className="mt-2 text-sm text-muted-foreground">
        From the parts each model call&apos;s context recorded. A part never seen is one another component received.
      </p>
      {given.length === 0 ? (
        <p className="mt-2">No model call is recorded in this flight.</p>
      ) : (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-start">
              <th className="px-2 py-1 text-start">Component</th>
              <th className="px-2 py-1 text-start">Received (in how many of its calls)</th>
              <th className="px-2 py-1 text-start">Never saw</th>
            </tr>
          </thead>
          <tbody>
            {given.map((g) => (
              <tr key={g.component} className="border-t border-border align-top">
                <td className="px-2 py-1 font-medium">{g.component}</td>
                <td className="px-2 py-1">{g.received.map((r) => `${r.artifact} (${String(r.calls)})`).join(", ")}</td>
                <td className="px-2 py-1">{g.neverSaw.length === 0 ? "none" : g.neverSaw.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}

// #179: text found within one flight.
export function FindInFlight({
  steps,
  find,
  openAnyway,
  hrefOf,
}: {
  steps: readonly FlightStep[];
  find: string;
  openAnyway: string | null;
  hrefOf: (number: number) => string;
}) {
  const found = foundIn(steps, find);
  const numberOf = new Map(steps.map((s, i) => [s.key, { number: i + 1, step: s }]));
  return (
    <section aria-label="Find in this flight" className="space-y-2 rounded-xl border border-border bg-card p-4">
      <form role="search" className="flex items-center gap-2">
        <label htmlFor="find" className="font-medium">
          Find in this flight
        </label>
        <Input id="find" name="find" defaultValue={find} className="max-w-md" dir="auto" />
        {openAnyway === null ? null : <input type="hidden" name="open-anyway" value={openAnyway} />}
        <Button type="submit" variant="outline">
          Find
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Looks in what each step recorded. A model call&apos;s context repeats the flight&apos;s text in every call, so
        it is left out here: open the step to read it.
      </p>
      {find.trim() === "" ? null : found.length === 0 ? (
        <p>Nothing in this flight holds “{find}”.</p>
      ) : (
        <ul className="space-y-1">
          {found.map((f) => {
            const at = numberOf.get(f.key);
            return at === undefined ? null : (
              <li key={f.key}>
                <Link href={hrefOf(at.number)} className="text-primary underline">
                  {String(at.number)}. {stepName(at.step)}
                </Link>{" "}
                <span dir="auto" className="text-muted-foreground">
                  {f.excerpt}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
