import Link from "next/link";
import { ACROSS_FLIGHTS } from "./count-words";
import { NOTE_WORDS } from "./note-words";

export function BackOfficeNav() {
  return (
    <nav aria-label="The back office" className="flex gap-4 border-b border-border px-6 py-3 text-sm">
      <Link href="/" className="text-primary underline">
        Flights
      </Link>
      <Link href="/counts" className="text-primary underline">
        {ACROSS_FLIGHTS.counts}
      </Link>
      <Link href="/session-analyzer" className="text-primary underline">
        {ACROSS_FLIGHTS.outstanding}
      </Link>
      <Link href="/notes" className="text-primary underline">
        {NOTE_WORDS.every}
      </Link>
    </nav>
  );
}
