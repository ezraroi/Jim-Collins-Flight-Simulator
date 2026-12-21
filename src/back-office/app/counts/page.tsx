import Link from "next/link";
import type { Count, CountGroup } from "@/mechanics/back-office-across-flights";
import { ACROSS_FLIGHTS, countInWords, criterionSource, criterionText, versionsInWords } from "../../count-words";
import { acrossFlights } from "../../services";

export const dynamic = "force-dynamic";

function Group({ group }: { group: CountGroup }) {
  return (
    <section aria-label={group.what} className="space-y-2">
      <h3 className="font-semibold">{group.what}</h3>
      {group.criteria.map((c) => (
        <blockquote key={c.text} className="border-s-4 border-border ps-3 text-sm">
          <p>{criterionText(c)}</p>
          <footer className="text-muted-foreground">From the {criterionSource(c)}.</footer>
        </blockquote>
      ))}
      {group.rows.length === 0 ? (
        <p aria-disabled="true" className="text-muted-foreground">
          No flight counted.
        </p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {["Pilot", "Role Contract versions", "Count", "Flights"].map((column) => (
                <th key={column} scope="col" className="px-3 py-1 text-start font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row) => (
              <tr key={`${row.pilotId} ${versionsInWords(row)}`} className="border-t border-border">
                <td className="px-3 py-1 align-top">{row.pilot}</td>
                <td className="px-3 py-1 align-top">{versionsInWords(row)}</td>
                <td className="px-3 py-1 align-top">{countInWords(row)}</td>
                <td className="px-3 py-1 align-top">
                  {row.flights.length === 0 ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <ul className="flex flex-wrap gap-x-3">
                      {row.flights.map((flightId) => (
                        <li key={flightId}>
                          <Link href={`/flights/${flightId}`} className="font-mono text-primary underline">
                            {flightId.slice(0, 8)}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function CountSection({ count }: { count: Count }) {
  return (
    <section aria-label={count.name} className="space-y-4 rounded-xl border border-border bg-card p-4">
      <h2 className="text-lg font-semibold">{count.name}</h2>
      {count.groups.length === 0 ? (
        <p aria-disabled="true" className="text-muted-foreground">
          No flight counted.
        </p>
      ) : (
        count.groups.map((group) => <Group key={group.what} group={group} />)
      )}
    </section>
  );
}

// #182; MVP §1
export default async function Counts() {
  const counts = await acrossFlights().counts();
  return (
    <main className="mx-auto max-w-screen-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">{ACROSS_FLIGHTS.counts}</h1>
      <p className="max-w-3xl text-muted-foreground">{ACROSS_FLIGHTS.countsNote}</p>
      {counts.map((count) => (
        <CountSection key={count.name} count={count} />
      ))}
    </main>
  );
}
