import { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import { CONSOLIDATOR_INPUT_CONTRACT } from "@/authored/consolidator-input-contract";
import {
  CONSOLIDATOR_OUTPUT_SCHEMA_VERSION,
  Consolidation,
  ConsolidatorOutput,
} from "@/authored/consolidator-output.schema";
import { FlightEvent, keyOf, type FlightRecord } from "@/authored/flight-record.schema";
import type { AuthoredTexts } from "./authored-texts";
import { checkConsolidatorOutput, consolidationCheckSources } from "./consolidation-checks";
import { assembleContext, present, type Context, type Sources } from "./context-assembler";
import { endedFlight } from "./conversation";
import { flightOf, jobFlight, keyAt, written, type FlightRecordStore } from "./flight-record-store";
import { ended, flightTranscript, flownPackage, languageOf } from "./flight-record-views";
import { generate, type GenerateServices } from "./generate";
import { jobDataOf, type JobQueue } from "./jobs";
import type { Models } from "./models";
import {
  acceptedCall,
  asMovedOn,
  CONSOLIDATION,
  jobStands,
  nextRetry,
  queueAgain,
  writeJobFailed,
  type JobStands,
  type PilotActServices,
} from "./post-flight-job";
import { file, flightLanguageText, roleContract } from "./preparation-sources";
import { notOk, ok, type Result } from "./result";
import { retried } from "./retry";
import { SCHEMA_SOURCES } from "./schema-sources";
import { recordSharedQuotes } from "./shared-quotes";

export interface ConsolidationServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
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
    "flight-language-text": flightLanguageText(texts, languageOf(record)),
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
        key: keyAt(flightId, CONSOLIDATION.step, { retry }),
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

export function consolidationStands(flightId: string, record: FlightRecord): ConsolidationStands {
  const stands = jobStands(CONSOLIDATION, asMovedOn(record));
  return stands === "shown"
    ? { flightId, stands, consolidation: consolidationIn(flightId, record) }
    : { flightId, stands };
}

// IF-35, IF-36
export async function closeConsolidation(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const flight = await endedFlight(store, pilotId);
  if (flight === undefined) return notOk("no consolidation is open");
  if (jobStands(CONSOLIDATION, asMovedOn(flight.record)) === "writing")
    return notOk("the consolidation is still being written");
  return flightOf(
    await written(
      store,
      FlightEvent.parse({
        ...keyAt(flight.flightId, CONSOLIDATION.movedOn),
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
  sections: { heading: { text: string; main: boolean } | null; text: string }[];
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

// IF-34
export function collinsTextView({
  name,
  sections,
}: Pick<Consolidation["concept"], "name" | "sections">): CollinsTextView {
  const mainLevel = Math.min(...sections.filter((s) => s.heading !== null).map((s) => s.level));
  return {
    name,
    sections: sections.map(({ heading, level, text }) => ({
      heading: heading === null ? null : { text: heading, main: level === mainLevel },
      text,
    })),
  };
}

// IF-34: what of the Consolidation the pilot sees; the back office shows the same (#180).
export function consolidationPilotView({ output, concept, cases }: Consolidation): ConsolidationPilotView {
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

// IF-29, IF-36
export type ConsolidationScreen = { movedOn: boolean; view: ConsolidationPilotView | null } & (
  { stands: Exclude<JobStands, "failed"> } | { stands: "failed"; nextRetry: number }
);

// IF-15, IF-35
export async function consolidationScreenOf(
  store: FlightRecordStore,
  pilotId: string,
): Promise<ConsolidationScreen | undefined> {
  const flight = await endedFlight(store, pilotId);
  if (flight === undefined) return undefined;
  const consolidation = consolidationStands(flight.flightId, flight.record);
  const movedOn = flight.record.some((e) => e.step === CONSOLIDATION.movedOn);
  if (consolidation.stands === "failed")
    return {
      movedOn,
      stands: "failed",
      nextRetry: nextRetry(CONSOLIDATION, asMovedOn(flight.record)),
      view: null,
    };
  return {
    movedOn,
    stands: consolidation.stands,
    view: consolidation.stands === "shown" ? consolidationPilotView(consolidation.consolidation) : null,
  };
}

// IF-36; MVP §11, *The Run Harness*
export const consolidationFailed = (
  services: Pick<GenerateServices, "store" | "clockAndIds">,
  data: unknown,
): Promise<void> => writeJobFailed(CONSOLIDATION, services, data);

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
