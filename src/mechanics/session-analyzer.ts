import { EVALUATION_REPORT_SCHEMA_VERSION } from "@/authored/evaluation-report.schema";
import type { FlightPackage } from "@/authored/flight-package.schema";
import { FlightEvent, keyOf, type FlightRecord, type Step } from "@/authored/flight-record.schema";
import type { Stamp } from "@/authored/stamp.schema";
import { RUNTIME_MOVE_SCHEMA_VERSION } from "@/authored/runtime-move.schema";
import { SESSION_ANALYZER_INPUT_CONTRACT } from "@/authored/session-analyzer-input-contract";
import {
  SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION,
  SessionAnalyzerOutput,
} from "@/authored/session-analyzer-output.schema";
import { SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION } from "@/authored/session-evidence-package.schema";
import { constitutionSections, SCAFFOLD_LADDER, type AuthoredTexts } from "./authored-texts";
import { assembleContext, present, type Context, type Source, type Sources } from "./context-assembler";
import { jobFlight, keyAt, written, type FlightRecordStore } from "./flight-record-store";
import {
  deliveredTurns,
  evaluationReports,
  flightTranscript,
  flownPackage,
  languageOf,
  pilotMessages,
  runtimeAttempts,
  runtimeMoves,
  runtimeMovesView,
  sessionEvidencePackage,
} from "./flight-record-views";
import { generate, stampOf, type GenerateServices } from "./generate";
import { jobDataOf } from "./jobs";
import type { Models } from "./models";
import { declaredRoute } from "./post-flight-views";
import { file, flightLanguageText, roleContract } from "./preparation-sources";
import { notOk, ok, reasonsOf, type Result } from "./result";
import { MODEL_CALL_ATTEMPTS, retried } from "./retry";
import {
  assembleSessionEvidencePackage,
  checkSessionAnalyzerOutput,
  compareUndeclaredHelp,
  findDroppedDeclarations,
  ownWordFieldsOf,
  type AnalyzerSources,
} from "./session-evidence-checks";
import { SCHEMA_SOURCES } from "./schema-sources";

export interface SessionAnalyzerServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

type AnalyzerEvent = Extract<FlightEvent, { step: "session analyzer" }>;

function constitution(texts: AuthoredTexts, references: readonly string[]): Source | undefined {
  const found = constitutionSections(texts, references);
  return found === undefined ? undefined : { version: found.version, content: found.text };
}

// MVP §11, *The flight record*
const pilotReplyCount = (record: FlightRecord) => record.filter((e) => e.step === "pilot message").length;

interface FlownParts {
  pkg: FlightPackage;
  bundle: Extract<FlightEvent, { step: "bundle" }>;
  end: FlightEvent;
}

function flownPartsOf(record: FlightRecord): Result<FlownParts> {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  const end = record.find((e) => e.step === "end flight");
  return pkg === null || bundle?.step !== "bundle" || end === undefined
    ? notOk("the Session Analyzer finds no flown package, bundle or end flight in the record")
    : ok({ pkg, bundle, end });
}

function flownParts(record: FlightRecord): FlownParts {
  const parts = flownPartsOf(record);
  if (!parts.ok) throw new Error(parts.reasons.join("; "));
  return parts.value;
}

// MVP §11, *The Run Harness*; SA-01
function refusedOutputs(record: FlightRecord, retry: number): Source | undefined {
  const from = retry - (retry % MODEL_CALL_ATTEMPTS);
  const refused = record
    .filter((e): e is AnalyzerEvent => e.step === "session analyzer")
    .filter((e) => e.retry >= from && e.retry < retry && e.data.outcome === "refused")
    .sort((a, b) => a.retry - b.retry);
  if (refused.length === 0) return undefined;
  return {
    version: refused.map(keyOf).join(", "),
    content: refused.map((e) => ({ output: e.data.output, reasons: e.data.reasons })),
  };
}

function analyzerSources(
  texts: AuthoredTexts,
  { pkg, bundle, end }: FlownParts,
  record: FlightRecord,
  retry: number,
): Sources {
  const asRecorded = keyOf(end);
  return present({
    "role-contract": roleContract(texts, "Session Analyzer"),
    "force-words": file(texts, "force-words.md"),
    "flight-language-text": flightLanguageText(texts, languageOf(record)),
    "flight-package": { version: pkg.id, content: pkg },
    "capability-text": constitution(texts, [pkg.references.capability]),
    "scaffold-ladder-text": constitution(texts, SCAFFOLD_LADDER),
    "collins-evidence-bundle": { version: keyOf(bundle), content: bundle.data },
    "collins-grounding-policy": file(texts, "collins-grounding-policy.md"),
    "flight-transcript": { version: asRecorded, content: flightTranscript(record) },
    "runtime-moves-view": { version: asRecorded, content: runtimeMovesView(record) },
    "declared-route": {
      version: asRecorded,
      content: declaredRoute(runtimeMoves(record), pilotReplyCount(record), pkg),
    },
    "session-analyzer-output-schema": SCHEMA_SOURCES["session-analyzer-output-schema"],
    "refused-session-analyzer-output": refusedOutputs(record, retry),
  });
}

function analyzerContextOf(texts: AuthoredTexts, record: FlightRecord, retry: number): Result<Context> {
  const parts = flownPartsOf(record);
  if (!parts.ok) return parts;
  const context = assembleContext(SESSION_ANALYZER_INPUT_CONTRACT, analyzerSources(texts, parts.value, record, retry));
  return context.ok
    ? context
    : notOk(`the Session Analyzer's context cannot be assembled: ${context.reasons.join("; ")}`);
}

function analyzerContext(texts: AuthoredTexts, record: FlightRecord, retry: number): Context {
  const context = analyzerContextOf(texts, record, retry);
  if (!context.ok) throw new Error(context.reasons.join("; "));
  return context.value;
}

function checkSources(texts: AuthoredTexts, record: FlightRecord): AnalyzerSources {
  const { pkg, bundle } = flownParts(record);
  return {
    pkg,
    bundle: bundle.data,
    moves: runtimeMovesView(record),
    runtimeMessages: deliveredTurns(record).map((t) => t.turn.message),
    pilotMessages: pilotMessages(record),
    ownWordFields: ownWordFieldsOf(texts),
  };
}

function joined(
  record: FlightRecord,
  flightId: string,
  output: SessionAnalyzerOutput,
  stamp: AnalyzerEvent["data"]["stamp"],
) {
  const delivered = deliveredTurns(record);
  return assembleSessionEvidencePackage(
    output,
    {
      flightId,
      turns: delivered.map((d) => d.turn),
      pilotMessages: pilotMessages(record),
      deliveredAt: delivered.map((d) => d.deliveredAt),
    },
    stamp,
    keyOf(keyAt(flightId, "session evidence package")),
  );
}

async function writtenOnce(store: FlightRecordStore, built: Record<string, unknown>): Promise<void> {
  const event = FlightEvent.parse(built);
  const stands = await written(store, event);
  if (!stands.ok) throw new Error(`the record refused "${event.step}": ${stands.reasons.join("; ")}`);
}

async function recordDroppedDeclarations(services: SessionAnalyzerServices, pilotId: string, record: FlightRecord) {
  const [first] = record;
  if (first === undefined) return;
  await writtenOnce(services.store, {
    ...keyAt(first.flightId, "dropped declarations"),
    pilotId,
    at: services.clockAndIds.now(),
    data: {
      producedWith: {
        sessionEvidencePackageSchema: SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION,
        runtimeMoveSchema: RUNTIME_MOVE_SCHEMA_VERSION,
      },
      dropped: findDroppedDeclarations(runtimeAttempts(record)),
    },
  });
}

export async function compareWhenBothExist(
  { store, clockAndIds }: Pick<GenerateServices, "store" | "clockAndIds">,
  pilotId: string,
  flightId: string,
): Promise<void> {
  const record = await store.flight(pilotId, flightId);
  const has = (step: Step) => record.some((e) => e.step === step);
  const evaluated = record.some((e) => e.step === "evaluator" && e.data.outcome === "accepted");
  if (!evaluated || !has("session evidence package") || has("undeclared-help comparison")) return;
  const [report] = evaluationReports(record);
  if (report === undefined) throw new Error("a used Evaluator call gives no report");
  const { both, evaluatorOnly, analyzerOnly } = compareUndeclaredHelp(report, sessionEvidencePackage(record));
  await writtenOnce(store, {
    ...keyAt(flightId, "undeclared-help comparison"),
    pilotId,
    at: clockAndIds.now(),
    data: {
      producedWith: {
        sessionEvidencePackageSchema: SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION,
        evaluationReportSchema: EVALUATION_REPORT_SCHEMA_VERSION,
      },
      both,
      evaluatorOnly,
      analyzerOnly,
    },
  });
}

const done = (record: FlightRecord) => record.some((e) => e.step === "session evidence package");

// MVP §11, *The Run Harness*
export function stampNow(
  { texts, models }: Pick<SessionAnalyzerServices, "texts" | "models">,
  record: FlightRecord,
): Stamp | undefined {
  const context = analyzerContextOf(texts, record, 0);
  return context.ok
    ? stampOf({
        component: "Session Analyzer",
        contract: SESSION_ANALYZER_INPUT_CONTRACT,
        context: context.value,
        model: models["Session Analyzer"],
      })
    : undefined;
}

export async function analyzeSession(services: SessionAnalyzerServices, data: unknown): Promise<void> {
  const { flightId, retry: first } = jobDataOf("session-analyzer", data);
  const { pilotId, record } = await jobFlight(services.store, flightId, "Session Analyzer");
  await recordDroppedDeclarations(services, pilotId, record);
  if (done(record)) return compareWhenBothExist(services, pilotId, flightId);
  const sources = checkSources(services.texts, record);
  const last = await retried(
    async (retry) =>
      generate(services, {
        pilotId,
        key: keyAt(flightId, "session analyzer", { retry }),
        component: "Session Analyzer",
        contract: SESSION_ANALYZER_INPUT_CONTRACT,
        context: analyzerContext(services.texts, await services.store.flight(pilotId, flightId), retry),
        model: services.models["Session Analyzer"],
        output: {
          name: "SessionAnalyzerOutput",
          version: SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION,
          schema: SessionAnalyzerOutput,
          check: (output) => reasonsOf(checkSessionAnalyzerOutput(output, sources)),
        },
      }),
    first,
  );
  // MVP §11, *The Run Harness*
  if (last.outcome !== "accepted") return;
  const { output, stamp } = last.generated;
  const join = joined(record, flightId, output, stamp);
  if (!join.ok) throw new Error(`a checked Session Analyzer output does not join: ${join.reasons.join("; ")}`);
  await writtenOnce(services.store, {
    ...keyAt(flightId, "session evidence package"),
    pilotId,
    at: services.clockAndIds.now(),
    data: { producedWith: join.value.producedWith },
  });
  await compareWhenBothExist(services, pilotId, flightId);
}

const JOB_FAILED = "its job failed for good: the queue retries it no more, or it expired";

export async function sessionAnalyzerFailed(services: SessionAnalyzerServices, data: unknown): Promise<void> {
  const { flightId, retry } = jobDataOf("session-analyzer-failed", data);
  const { pilotId, record } = await jobFlight(services.store, flightId, "failed Session Analyzer");
  if (done(record)) return;
  const context = analyzerContextOf(services.texts, record, retry);
  const reason = context.ok ? JOB_FAILED : context.reasons.join("; ");
  await writtenOnce(services.store, {
    ...keyAt(flightId, "session analyzer failed", { retry }),
    pilotId,
    at: services.clockAndIds.now(),
    data: { reason },
  });
}
