import Link from "next/link";
import type { ReactNode } from "react";
import type { Flags, ListedFlight } from "@/mechanics/back-office-reading";
import { Button } from "@/components/ui/button";
import { closedFlightWords, flagsInWords, startedInWords } from "../flight-words";
import { backOffice } from "../services";
import { SmallMap } from "../small-map";

const COLUMNS = [
  "Pilot",
  "Started",
  "Where it stands",
  "Aim",
  "Client",
  "Turns",
  "Model calls",
  "Flags",
  "The map in small",
];

function Unrecorded({ children }: { children: ReactNode }) {
  return (
    <td aria-disabled="true" className="px-3 py-2 align-top text-muted-foreground">
      {children}
    </td>
  );
}

function Field({ value }: { value: string | number | null }) {
  return value === null ? <Unrecorded>—</Unrecorded> : <td className="px-3 py-2 align-top">{String(value)}</td>;
}

function FlagList({ flags }: { flags: Flags }) {
  const words = flagsInWords(flags);
  if (words.length === 0) return <td className="px-3 py-2 align-top">none</td>;
  return (
    <td className="px-3 py-2 align-top">
      <ul>
        {words.map((flag) => (
          <li key={flag}>{flag}</li>
        ))}
      </ul>
    </td>
  );
}

function Row({ flight }: { flight: ListedFlight }) {
  return (
    <tr className="border-t border-border">
      <td className="px-3 py-2 align-top">{flight.pilot}</td>
      <td className="px-3 py-2 align-top whitespace-nowrap">
        <Link href={`/flights/${flight.flightId}`} className="text-primary underline">
          {startedInWords(flight.startedAt)}
        </Link>
      </td>
      <td className="px-3 py-2 align-top">
        {flight.closed ? (
          <span className="me-2 rounded-full bg-primary px-2 py-0.5 text-sm text-primary-foreground">
            {closedFlightWords(flight.stands).badge}
          </span>
        ) : null}
        {flight.stands}
      </td>
      {flight.closed ? (
        COLUMNS.slice(3).map((column) => (
          <Unrecorded key={column}>{closedFlightWords(flight.stands).closed}</Unrecorded>
        ))
      ) : (
        <>
          <Field value={flight.aim} />
          <Field value={flight.clientName} />
          <Field value={flight.turns} />
          <Field value={flight.modelCalls} />
          <FlagList flags={flight.flags} />
          <td className="px-3 py-2 align-top">
            <SmallMap shape={flight.shape} />
          </td>
        </>
      )}
    </tr>
  );
}

export default async function Flights({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { pilot } = await searchParams;
  const picked = typeof pilot === "string" ? pilot : "";
  const flights = await backOffice().flights();
  const pilots = [...new Map(flights.map((f) => [f.pilotId, f.pilot]))];
  const shown = picked === "" ? flights : flights.filter((f) => f.pilotId === picked);
  return (
    <main className="mx-auto max-w-screen-2xl p-6">
      <h1 className="mb-4 text-2xl font-semibold">Flights</h1>
      <form className="mb-4 flex items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Pilot
          <select name="pilot" defaultValue={picked} className="rounded-md border border-input bg-card px-2 py-1">
            <option value="">Every pilot</option>
            {pilots.map(([pilotId, name]) => (
              <option key={pilotId} value={pilotId}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">Show</Button>
      </form>
      {shown.length === 0 ? (
        <p>No flights.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {COLUMNS.map((column) => (
                <th key={column} scope="col" className="px-3 py-2 text-start font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((flight) => (
              <Row key={flight.flightId} flight={flight} />
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
