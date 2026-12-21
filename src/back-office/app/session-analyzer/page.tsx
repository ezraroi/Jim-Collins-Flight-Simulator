import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ACROSS_FLIGHTS, EVERY_FAILED, standsInWords } from "../../count-words";
import { runSessionAnalyzerAgain } from "../../reopen";
import { backOffice } from "../../services";
import { WhoAsks } from "../../who-asks";

const listed = (value: string | string[] | undefined) => (value === undefined ? [] : [value].flat());

// #182; MVP §9; MVP §11, *The Run Harness*
export default async function SessionAnalyzerOutstanding({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { reopened, "not-reopened": notReopened } = await searchParams;
  const outstanding = await backOffice().sessionAnalyzerOutstanding();
  const failed = outstanding.filter((o) => o.stands.stands === "failed for good");
  return (
    <main className="mx-auto max-w-screen-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">{ACROSS_FLIGHTS.outstanding}</h1>
      <p className="max-w-3xl text-muted-foreground">{ACROSS_FLIGHTS.outstandingNote}</p>
      {listed(reopened).length + listed(notReopened).length === 0 ? null : (
        <ul role="status" className="space-y-1 rounded-xl border border-border bg-card p-4">
          {listed(reopened).map((flightId) => (
            <li key={flightId}>Asked to run again: flight {flightId}</li>
          ))}
          {listed(notReopened).map((why) => (
            <li key={why}>Not run again: {why}</li>
          ))}
        </ul>
      )}
      {failed.length > 1 ? (
        <form action={runSessionAnalyzerAgain} className="flex items-end gap-3">
          <input type="hidden" name="flightId" value={EVERY_FAILED} />
          <WhoAsks id="who-asks-every" />
          <Button type="submit">{ACROSS_FLIGHTS.runEveryFailed}</Button>
        </form>
      ) : null}
      {outstanding.length === 0 ? (
        <p>{ACROSS_FLIGHTS.noOutstanding}</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {["Flight", "Pilot", "Where its work stands", "Run it again"].map((column) => (
                <th key={column} scope="col" className="px-3 py-2 text-start font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {outstanding.map((o) => (
              <tr key={o.flightId} className="border-t border-border">
                <td className="px-3 py-2 align-top">
                  <Link href={`/flights/${o.flightId}`} className="font-mono text-primary underline">
                    {o.flightId}
                  </Link>
                </td>
                <td className="px-3 py-2 align-top">{o.pilot}</td>
                <td className="px-3 py-2 align-top">
                  {o.active ? (
                    <span className="me-2 rounded-full bg-primary px-2 py-0.5 text-sm text-primary-foreground">
                      Active
                    </span>
                  ) : null}
                  {standsInWords(o)}
                </td>
                {o.stands.stands === "failed for good" ? (
                  <td className="px-3 py-2 align-top">
                    <form action={runSessionAnalyzerAgain} className="flex items-end gap-3">
                      <input type="hidden" name="flightId" value={o.flightId} />
                      <WhoAsks id={`who-asks-${o.flightId}`} />
                      <Button type="submit">{ACROSS_FLIGHTS.runAgain}</Button>
                    </form>
                  </td>
                ) : (
                  <td aria-disabled="true" className="px-3 py-2 align-top text-muted-foreground">
                    the sweep runs it
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
