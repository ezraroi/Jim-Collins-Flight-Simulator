import { EVALUATION_REPORT_SCHEMA_VERSION, type EvaluationReport } from "@/authored/evaluation-report.schema";
import {
  CONSOLIDATOR_OUTPUT_SCHEMA_VERSION,
  ConsolidatorOutput,
  type SharedQuotes,
} from "@/authored/consolidator-output.schema";
import { FlightEvent, type FlightRecord, type Step } from "@/authored/flight-record.schema";
import { keyAt, written } from "./flight-record-store";
import { ended, evaluationReports } from "./flight-record-views";
import type { GenerateServices } from "./generate";
import { acceptedCall, asMovedOn, CONSOLIDATION, DEBRIEF, hasUsedReport } from "./post-flight-job";

// #121; consolidator-output.schema.ts, `SharedQuotes`
function quotesBothCite(output: ConsolidatorOutput, report: EvaluationReport): SharedQuotes["shared"] {
  const shared = new Map<string, { appearanceIndexes: Set<number>; judgmentIds: Set<string> }>();
  output.appearances.forEach((appearance, index) => {
    for (const { from, quote } of appearance.evidence) {
      if (from !== "pilot") continue;
      const found = shared.get(quote) ?? { appearanceIndexes: new Set(), judgmentIds: new Set() };
      found.appearanceIndexes.add(index);
      shared.set(quote, found);
    }
  });
  for (const judgment of report.judgments)
    for (const { from, quote } of judgment.evidence)
      if (from === "pilot") shared.get(quote)?.judgmentIds.add(judgment.id);
  return [...shared].flatMap(([quote, { appearanceIndexes, judgmentIds }]) =>
    judgmentIds.size === 0
      ? []
      : [{ quote, appearanceIndexes: [...appearanceIndexes].sort((a, b) => a - b), judgmentIds: [...judgmentIds] }],
  );
}

export const SHARED_QUOTES = "shared quotes" as const satisfies Step;

// MVP §9; MVP §11, *The Run Harness*
export const OWES_SHARED_QUOTES_STEPS = [
  "end flight",
  CONSOLIDATION.step,
  CONSOLIDATION.movedOn,
  DEBRIEF.step,
  SHARED_QUOTES,
] as const satisfies readonly Step[];

// MVP §9; MVP §11, *The Run Harness*
export const owesSharedQuotes = (record: FlightRecord): boolean =>
  ended(record) !== undefined &&
  acceptedCall(CONSOLIDATION, asMovedOn(record)) !== undefined &&
  hasUsedReport(record) &&
  !record.some((e) => e.step === SHARED_QUOTES);

// #121; MVP §5, row 6a
export async function recordSharedQuotes(
  { store, clockAndIds }: Pick<GenerateServices, "store" | "clockAndIds">,
  pilotId: string,
  flightId: string,
): Promise<void> {
  const record = await store.flight(pilotId, flightId);
  const consolidated = acceptedCall(CONSOLIDATION, asMovedOn(record));
  if (consolidated === undefined || !owesSharedQuotes(record)) return;
  const [report] = evaluationReports(record);
  if (report === undefined) throw new Error("an accepted Evaluator call gives no report");
  const stands = await written(
    store,
    FlightEvent.parse({
      ...keyAt(flightId, SHARED_QUOTES),
      pilotId,
      at: clockAndIds.now(),
      data: {
        producedWith: {
          consolidatorOutputSchema: CONSOLIDATOR_OUTPUT_SCHEMA_VERSION,
          evaluationReportSchema: EVALUATION_REPORT_SCHEMA_VERSION,
        },
        shared: quotesBothCite(ConsolidatorOutput.parse(consolidated.data.output), report),
      },
    }),
  );
  if (!stands.ok) throw new Error(`the record refused "shared quotes": ${stands.reasons.join("; ")}`);
}
