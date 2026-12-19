import { EVALUATION_REPORT_SCHEMA_VERSION, EvaluatorOutput } from "@/authored/evaluation-report.schema";
import { EVALUATOR_DEBRIEF_INPUT_CONTRACT } from "@/authored/evaluator-input-contract";
import { FlightEvent, keyOf, type FlightRecord } from "@/authored/flight-record.schema";
import { constitutionSections, SCAFFOLD_LADDER, type AuthoredTexts } from "./authored-texts";
import { assembleContext, present, type Context, type Source, type Sources } from "./context-assembler";
import { endedFlight } from "./conversation";
import {
  checkEvaluationReport,
  labelWordsIn,
  pilotView,
  type PilotView,
  type ReportSources,
} from "./evaluation-report-checks";
import { flightOf, jobFlight, keyAt, written, type FlightRecordStore } from "./flight-record-store";
import {
  ended,
  evaluationReports,
  flightTranscript,
  flownPackage,
  languageOf,
  runtimeMoves,
  runtimeMovesView,
} from "./flight-record-views";
import { generate, type GenerateServices } from "./generate";
import { jobDataOf, type JobQueue } from "./jobs";
import type { Models } from "./models";
import {
  DEBRIEF,
  hasUsedReport,
  jobStands,
  nextRetry,
  owesConsolidationClosed,
  queueAgain,
  writeJobFailed,
  type PilotActServices,
} from "./post-flight-job";
import { declaredRoute } from "./post-flight-views";
import { file, flightLanguageText, roleContract } from "./preparation-sources";
import { notOk, ok, reasonsOf, type Result } from "./result";
import { retried } from "./retry";
import { compareWhenBothExist } from "./session-analyzer";
import { SCHEMA_SOURCES } from "./schema-sources";
import { recordSharedQuotes } from "./shared-quotes";

export interface DebriefServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

export const CONSTITUTION_SECTIONS = {
  "evaluation-authority-text": [
    "PC §12.8",
    "PC §13.1",
    "PC §13.3",
    "PC §13.4",
    "PC §15.1",
    "PC §15.2",
    "PC §15.3",
    "PC §15.4",
    "PC §15.5",
  ],
} as const;

function constitution(texts: AuthoredTexts, references: readonly string[]): Source | undefined {
  const found = constitutionSections(texts, references);
  return found === undefined ? undefined : { version: found.version, content: found.text };
}

// MVP §11, *The flight record*
const pilotReplyCount = (record: FlightRecord) => record.filter((e) => e.step === "pilot message").length;

export function debriefSources(texts: AuthoredTexts, record: FlightRecord): Sources {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  const end = ended(record);
  if (pkg === null || bundle === undefined || end === undefined)
    throw new Error("the debrief finds no flown package, bundle or end flight in the record");
  const asRecorded = keyOf(end);
  return present({
    "role-contract": roleContract(texts, "Evaluator"),
    "force-words": file(texts, "force-words.md"),
    "flight-language-text": flightLanguageText(texts, languageOf(record)),
    "flight-package": { version: pkg.id, content: pkg },
    "capability-text": constitution(texts, [pkg.references.capability]),
    "scaffold-ladder-text": constitution(texts, SCAFFOLD_LADDER),
    "evaluation-authority-text": constitution(texts, CONSTITUTION_SECTIONS["evaluation-authority-text"]),
    "collins-evidence-bundle": { version: keyOf(bundle), content: bundle.data },
    "flight-transcript": { version: asRecorded, content: flightTranscript(record) },
    "runtime-moves-view": { version: asRecorded, content: runtimeMovesView(record) },
    "declared-route": {
      version: asRecorded,
      content: declaredRoute(runtimeMoves(record), pilotReplyCount(record), pkg),
    },
    "collins-grounding-policy": file(texts, "collins-grounding-policy.md"),
    "evaluation-report-schema": SCHEMA_SOURCES["evaluation-report-schema"],
  });
}

function debriefContext(texts: AuthoredTexts, record: FlightRecord): Context {
  const context = assembleContext(EVALUATOR_DEBRIEF_INPUT_CONTRACT, debriefSources(texts, record));
  if (!context.ok)
    throw new Error(`the Evaluator's debrief context cannot be assembled: ${context.reasons.join("; ")}`);
  return context.value;
}

export function reportSources(texts: AuthoredTexts, record: FlightRecord): ReportSources {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  if (pkg === null || bundle?.step !== "bundle") throw new Error("the debrief finds no flown package or bundle");
  const languageText = flightLanguageText(texts, languageOf(record))?.content;
  if (typeof languageText !== "string") throw new Error("the debrief finds no text for the flight's language");
  const said = flightTranscript(record);
  const textsFrom = (from: "pilot" | "runtime") =>
    said.flatMap((e) => ("from" in e && e.from === from ? [e.text] : [])).join("\n\n");
  return {
    pkg,
    pilotText: textsFrom("pilot"),
    runtimeText: textsFrom("runtime"),
    bundle: bundle.data,
    route: declaredRoute(runtimeMoves(record), pilotReplyCount(record), pkg),
    labelWords: labelWordsIn(languageText),
    earlierJudgmentIds: hasUsedReport(record)
      ? evaluationReports(record).flatMap((r) => r.judgments.map((j) => j.id))
      : [],
  };
}

export async function writeDebrief(services: DebriefServices, data: unknown): Promise<void> {
  const { flightId, retry: first } = jobDataOf("debrief", data);
  const { pilotId, record } = await jobFlight(services.store, flightId, "debrief");
  if (hasUsedReport(record)) {
    await compareWhenBothExist(services, pilotId, flightId);
    return recordSharedQuotes(services, pilotId, flightId);
  }
  const context = debriefContext(services.texts, record);
  const sources = reportSources(services.texts, record);
  await retried(
    (retry) =>
      generate(services, {
        pilotId,
        key: keyAt(flightId, DEBRIEF.step, { retry }),
        component: "Evaluator",
        contract: EVALUATOR_DEBRIEF_INPUT_CONTRACT,
        context,
        model: services.models.Evaluator,
        output: {
          name: "EvaluatorOutput",
          version: EVALUATION_REPORT_SCHEMA_VERSION,
          schema: EvaluatorOutput,
          check: (output) =>
            reasonsOf(
              checkEvaluationReport(
                { id: keyOf(keyAt(flightId, DEBRIEF.step, { retry })), flightId, ...output },
                sources,
              ),
            ),
        },
      }),
    first,
  );
  await compareWhenBothExist(services, pilotId, flightId);
  await recordSharedQuotes(services, pilotId, flightId);
}

export const debriefFailed = (
  services: Pick<GenerateServices, "store" | "clockAndIds">,
  data: unknown,
): Promise<void> => writeJobFailed(DEBRIEF, services, data);

// IF-17, IF-29
export type DebriefView =
  | { flightId: string; stands: "writing" | "cannot" }
  | { flightId: string; stands: "failed"; nextRetry: number }
  | { flightId: string; stands: "shown"; view: PilotView };

function debriefStands(flightId: string, record: FlightRecord): DebriefView {
  const stands = jobStands(DEBRIEF, record);
  if (stands === "failed") return { flightId, stands, nextRetry: nextRetry(DEBRIEF, record) };
  if (stands !== "shown") return { flightId, stands };
  const [report] = evaluationReports(record);
  if (report === undefined) throw new Error("a used Evaluator call gives no report");
  return { flightId, stands: "shown", view: pilotView(report) };
}

export async function debriefOf(store: FlightRecordStore, pilotId: string): Promise<DebriefView | undefined> {
  const flight = await endedFlight(store, pilotId);
  return flight === undefined ? undefined : debriefStands(flight.flightId, flight.record);
}

export async function recordDebriefShown(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const flight = await endedFlight(store, pilotId);
  if (flight === undefined) return notOk("no debrief stands ready to show");
  const debrief = debriefStands(flight.flightId, flight.record);
  if (debrief.stands !== "shown") return notOk("no debrief stands ready to show");
  if (owesConsolidationClosed(flight.record)) return notOk("the pilot has not moved on from the consolidation");
  return flightOf(
    await written(
      store,
      FlightEvent.parse({ ...keyAt(debrief.flightId, DEBRIEF.movedOn), pilotId, at: clockAndIds.now(), data: {} }),
    ),
  );
}

export async function closeDebrief(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const debrief = await debriefOf(store, pilotId);
  if (debrief === undefined) return notOk("no debrief is open");
  return flightOf(
    await written(
      store,
      FlightEvent.parse({ ...keyAt(debrief.flightId, "debrief closed"), pilotId, at: clockAndIds.now(), data: {} }),
    ),
  );
}

export async function tryAgainDebrief(
  { store, queue }: { store: FlightRecordStore; queue: JobQueue },
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const flight = await endedFlight(store, pilotId);
  if (flight === undefined) return notOk("no debrief is open");
  const { flightId, record } = flight;
  if (debriefStands(flightId, record).stands !== "failed") return notOk("the debrief has not failed");
  await queueAgain(DEBRIEF, queue, record, { flightId });
  return ok({ flightId });
}
