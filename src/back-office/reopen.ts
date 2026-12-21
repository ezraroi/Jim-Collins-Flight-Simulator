"use server";
import { redirect } from "next/navigation";
import { EVERY_FAILED } from "./count-words";
import { acrossFlights } from "./services";

// MVP §9; ADR 0002: the back office writes only a note or a request to run the Session Analyzer again.
export async function runSessionAnalyzerAgain(form: FormData): Promise<void> {
  const flightId = form.get("flightId");
  const by = form.get("by");
  const which =
    typeof flightId === "string" && flightId !== EVERY_FAILED ? { flightId } : { everyFailedForGood: true as const };
  const reopenings = await acrossFlights().reopenSessionAnalyzer(which, typeof by === "string" ? by : "");
  const result = new URLSearchParams();
  for (const { flightId: reopened, reopened: stands } of reopenings)
    if (stands.ok) result.append("reopened", reopened);
    else result.append("not-reopened", `${reopened}: ${stands.reasons.join("; ")}`);
  if (reopenings.length === 0) result.append("not-reopened", "no flight has failed for good");
  redirect(`/session-analyzer?${result.toString()}`);
}
