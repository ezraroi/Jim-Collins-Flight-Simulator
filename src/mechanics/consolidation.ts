import { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import { EVALUATION_REPORT_SCHEMA_VERSION, type EvaluationReport } from "@/authored/evaluation-report.schema";
import { CONSOLIDATOR_INPUT_CONTRACT } from "@/authored/consolidator-input-contract";
import {
  CONSOLIDATOR_OUTPUT_SCHEMA_VERSION,
  Consolidation,
  ConsolidatorOutput,
  type SharedQuotes,
} from "@/authored/consolidator-output.schema";
import { FlightEvent, keyOf, type FlightRecord, type Step } from "@/authored/flight-record.schema";
import type { AuthoredTexts } from "./authored-texts";
import { checkConsolidatorOutput, consolidationCheckSources } from "./consolidation-checks";
import { assembleContext, type Context, type Sources } from "./context-assembler";
import { hasUsedReport } from "./debrief";
import { flightOf, jobFlight, keyAt, written, type FlightRecordStore } from "./flight-record-store";
import { evaluationReports, flightTranscript, flownPackage } from "./flight-record-views";
import { generate, type GenerateServices } from "./generate";
import { jobDataOf, type JobQueue } from "./jobs";
import type { Models } from "./models";
import {
  acceptedCall,
  ended,
  endedFlight,
  jobStands,
  nextRetry,
  present,
  queueAgain,
  writeJobFailed,
  type JobStands,
  type PilotActServices,
  type PostFlightJob,
} from "./post-flight-job";
import { file, roleContract } from "./preparation-sources";
import { notOk, ok, type Result } from "./result";
import { retried } from "./retry";
import { SCHEMA_SOURCES } from "./schema-sources";

export interface ConsolidationServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

// MVP §11, *The Run Harness*; IF-35, IF-36
const CONSOLIDATION = {
  job: "consolidation",
  step: "consolidator",
  failed: "consolidation failed",
  movedOn: "consolidation closed",
} as const satisfies PostFlightJob;

// IF-35, IF-36
function asMovedOn(record: FlightRecord): FlightRecord {
  const closed = record.findIndex((e) => e.step === CONSOLIDATION.movedOn);
  return closed === -1 ? record : record.slice(0, closed + 1);
}

// consolidator-input-contract.ts
function consolidationSources(texts: AuthoredTexts, record: FlightRecord): Sources {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  const end = ended(record);
  if (pkg === null || bundle === undefined || end === undefined)
    throw new Error("the consolidation finds no flown package, bundle or end flight in the record");
  return present({
    "role-contract": roleContract(texts, "Consolidator"),
    "force-words": file(texts, "force-words.md"),
    "flight-package": { version: pkg.id, content: pkg },
    "collins-evidence-bundle": { version: keyOf(bundle), content: bundle.data },
    "collins-grounding-policy": file(texts, "collins-grounding-policy.md"),
    "flight-transcript": { version: keyOf(end), content: flightTranscript(record) },
    "consolidator-output-schema": SCHEMA_SOURCES["consolidator-output-schema"],
  });
}

function consolidationContext(texts: AuthoredTexts, record: FlightRecord): Context {
  const context = assembleContext(CONSOLIDATOR_INPUT_CONTRACT, consolidationSources(texts, record));
  if (!context.ok) throw new Error(`the Consolidator's context cannot be assembled: ${context.reasons.join("; ")}`);
  return context.value;
}

export async function writeConsolidation(services: ConsolidationServices, data: unknown): Promise<void> {
  const { flightId, retry: first } = jobDataOf("consolidation", data);
  const { pilotId, record } = await jobFlight(services.store, flightId, "consolidation");
  if (acceptedCall(CONSOLIDATION, record) !== undefined) return recordSharedQuotes(services, pilotId, flightId);
  // IF-36
  if (record.some((e) => e.step === CONSOLIDATION.movedOn)) return;
  const context = consolidationContext(services.texts, record);
  const sources = consolidationCheckSources(record, context);
  await retried(
    (retry) =>
      generate(services, {
        pilotId,
        key: keyAt(flightId, "consolidator", { retry }),
        component: "Consolidator",
        contract: CONSOLIDATOR_INPUT_CONTRACT,
        context,
        model: services.models.Consolidator,
        output: {
          name: "ConsolidatorOutput",
          version: CONSOLIDATOR_OUTPUT_SCHEMA_VERSION,
          schema: ConsolidatorOutput,
          check: (output) => checkConsolidatorOutput(output, sources),
        },
      }),
    first,
  );
  await recordSharedQuotes(services, pilotId, flightId);
}

// SC §8.18; MVP §5; IF-34
function consolidationIn(flightId: string, record: FlightRecord): Consolidation {
  const call = acceptedCall(CONSOLIDATION, asMovedOn(record));
  const pkg = flownPackage(record);
  const bundleEvent = record.find((e) => e.step === "bundle");
  if (call === undefined || pkg === null || bundleEvent === undefined)
    throw new Error("the Consolidation finds no accepted Consolidator output, flown package or bundle");
  const bundle = CollinsEvidenceBundle.parse(bundleEvent.data);
  const link = (nodeId: string) => {
    const entry = bundle.entries.find((e) => e.nodeId === nodeId);
    if (entry === undefined) throw new Error(`the flight's bundle holds no entry for ${nodeId}`);
    return { nodeId, name: entry.nodeName, sections: entry.sections };
  };
  return Consolidation.parse({
    id: keyOf(call),
    flightId,
    output: call.data.output,
    concept: link(bundle.drawnConceptId),
    cases: (pkg.sceneSource.modelledOn ?? []).map(link),
  });
}

type ConsolidationStands =
  | { flightId: string; stands: Exclude<JobStands, "shown"> }
  | { flightId: string; stands: "shown"; consolidation: Consolidation };

function consolidationStands(flightId: string, record: FlightRecord): ConsolidationStands {
  const stands = jobStands(CONSOLIDATION, asMovedOn(record));
  return stands === "shown"
    ? { flightId, stands, consolidation: consolidationIn(flightId, record) }
    : { flightId, stands };
}

export async function consolidationOf(
  store: FlightRecordStore,
  pilotId: string,
): Promise<ConsolidationStands | undefined> {
  const flight = await endedFlight(store, pilotId);
  return flight === undefined ? undefined : consolidationStands(flight.flightId, flight.record);
}

// IF-35; the flight-record schema
export const owesConsolidationClosed = (record: FlightRecord): boolean =>
  !record.some((e) => e.step === CONSOLIDATION.movedOn) &&
  record.some((e) => e.step === "consolidator" || e.step === "consolidation failed");

// IF-35, IF-36
export async function closeConsolidation(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const consolidation = await consolidationOf(store, pilotId);
  if (consolidation === undefined) return notOk("no consolidation is open");
  if (consolidation.stands === "writing") return notOk("the consolidation is still being written");
  return flightOf(
    await written(
      store,
      FlightEvent.parse({
        ...keyAt(consolidation.flightId, CONSOLIDATION.movedOn),
        pilotId,
        at: clockAndIds.now(),
        data: {},
      }),
    ),
  );
}

// IF-34
export interface CollinsTextView {
  name: string;
  sections: { heading: string | null; kind: "source text" | "generated report"; text: string }[];
}

// IF-34; CO-12
export interface ConsolidationPilotView {
  concept: CollinsTextView;
  meaning: string;
  appearances: { part: string; statement: string; quotes: string[] }[];
  modelledOn: string | null;
  cases: CollinsTextView[];
  contrasts: { conceptNamed: string; statement: string }[];
}

// IF-34; CG-08
function collinsTextView({ name, sections }: Consolidation["concept"]): CollinsTextView {
  return {
    name,
    sections: sections.map(({ heading, kind, text }) => {
      if (kind === "not classified")
        throw new Error(`${name} opens a section not classified, which IF-34 has no words for`);
      return { heading, kind, text };
    }),
  };
}

function consolidationPilotView({ output, concept, cases }: Consolidation): ConsolidationPilotView {
  return {
    concept: collinsTextView(concept),
    meaning: output.concept.meaning,
    appearances: output.appearances.map((a) => ({
      part: a.part,
      statement: a.statement,
      quotes: a.evidence.map((e) => e.quote),
    })),
    modelledOn: output.modelledOn?.statement ?? null,
    cases: cases.map(collinsTextView),
    contrasts: output.contrasts.map((c) => ({ conceptNamed: c.conceptNamed, statement: c.statement })),
  };
}

export interface ConsolidationScreen {
  movedOn: boolean;
  stands: JobStands;
  nextRetry: number;
  view: ConsolidationPilotView | null;
}

// IF-15, IF-35
export async function consolidationScreenOf(
  store: FlightRecordStore,
  pilotId: string,
): Promise<ConsolidationScreen | undefined> {
  const flight = await endedFlight(store, pilotId);
  if (flight === undefined) return undefined;
  const consolidation = consolidationStands(flight.flightId, flight.record);
  return {
    movedOn: flight.record.some((e) => e.step === CONSOLIDATION.movedOn),
    stands: consolidation.stands,
    nextRetry: nextRetry(CONSOLIDATION, asMovedOn(flight.record)),
    view: consolidation.stands === "shown" ? consolidationPilotView(consolidation.consolidation) : null,
  };
}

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

// MVP §9; MVP §11, *The Run Harness*
export const OWES_SHARED_QUOTES_STEPS = [
  "end flight",
  "consolidator",
  "evaluator",
  "consolidation closed",
  "shared quotes",
] as const satisfies readonly Step[];

// MVP §9; MVP §11, *The Run Harness*
export const owesSharedQuotes = (record: FlightRecord): boolean =>
  ended(record) !== undefined &&
  acceptedCall(CONSOLIDATION, asMovedOn(record)) !== undefined &&
  hasUsedReport(record) &&
  !record.some((e) => e.step === "shared quotes");

// #121; MVP §5, row 6a
export async function recordSharedQuotes(
  { store, clockAndIds }: PilotActServices,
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
      ...keyAt(flightId, "shared quotes"),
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

// IF-36; MVP §11, *The Run Harness*
export const consolidationFailed = (services: PilotActServices, data: unknown): Promise<void> =>
  writeJobFailed(CONSOLIDATION, services, data);

// IF-36
export async function tryAgainConsolidation(
  { store, queue }: { store: FlightRecordStore; queue: JobQueue },
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const flight = await endedFlight(store, pilotId);
  if (flight === undefined) return notOk("no consolidation is open");
  const { flightId, record } = flight;
  if (record.some((e) => e.step === CONSOLIDATION.movedOn))
    return notOk("the pilot has moved on from the consolidation");
  if (jobStands(CONSOLIDATION, record) !== "failed") return notOk("the consolidation has not failed");
  await queueAgain(CONSOLIDATION, queue, record, { flightId });
  return ok({ flightId });
}
