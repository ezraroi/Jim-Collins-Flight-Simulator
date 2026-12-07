// SC §8.10, §12.4, §16.1; MVP §4; MVP §5, rows 5 and 7; MVP §11, *How the application runs*, *The Run Harness*, L2, L3; IF-16; session-analyzer-role-contract.md; session-analyzer-input-contract.ts; session-evidence-checks.ts
import { z } from "zod/v4";
import { COLLINS_RESPONSE_SCHEMA_VERSION } from "@/authored/collins-response.schema";
import { EVALUATION_REPORT_SCHEMA_VERSION } from "@/authored/evaluation-report.schema";
import { FlightEvent, keyOf, type FlightRecord, type Step } from "@/authored/flight-record.schema";
import { RUNTIME_MOVE_SCHEMA_VERSION } from "@/authored/runtime-move.schema";
import { SESSION_ANALYZER_INPUT_CONTRACT } from "@/authored/session-analyzer-input-contract";
import {
  SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION,
  SessionAnalyzerOutput,
} from "@/authored/session-analyzer-output.schema";
import { SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION } from "@/authored/session-evidence-package.schema";
import { constitutionSections, ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";
import { assembleContext, type Context, type Source, type Sources } from "./context-assembler";
import type { FlightRecordStore } from "./flight-record-store";
import {
  deliveredTurns,
  evaluationReports,
  flightTranscript,
  flownPackage,
  pilotMessages,
  runtimeAttempts,
  runtimeMoves,
  runtimeMovesView,
  sessionEvidencePackage,
} from "./flight-record-views";
import { generate, type GenerateServices } from "./generate";
import { jobDataOf } from "./jobs";
import type { Models } from "./models";
import { declaredRoute } from "./post-flight-views";
import { file } from "./preparation-sources";
import { reasonsOf } from "./result";
import { retried } from "./retry";
import {
  assembleSessionEvidencePackage,
  checkSessionAnalyzerOutput,
  compareUndeclaredHelp,
  findDroppedDeclarations,
  type AnalyzerSources,
} from "./session-evidence-checks";

export interface SessionAnalyzerServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

type AnalyzerEvent = Extract<FlightEvent, { step: "session analyzer" }>;

// flight-record.schema.ts, `KEY_PARTS`
const keyAt = <S extends Step>(flightId: string, step: S, retry = 0) => ({
  flightId,
  step,
  attempt: "",
  turnIndex: 0,
  retry,
});

// INPUT_ARTIFACT_SOURCES, `scaffold-ladder-text`
const SCAFFOLD_LADDER = ["PC §14.2", "PC §14.3"] as const;

function constitution(texts: AuthoredTexts, references: readonly string[]): Source | undefined {
  const found = constitutionSections(texts, references);
  return found === undefined ? undefined : { version: found.version, content: found.text };
}

const present = (sources: Partial<Record<keyof Sources, Source | undefined>>): Sources => {
  const loaded: [string, Source | undefined][] = Object.entries(sources);
  return Object.fromEntries(loaded.filter(([, source]) => source !== undefined));
};

// MVP §11: pilot message k answers Runtime turn k
const pilotReplyCount = (record: FlightRecord) => record.filter((e) => e.step === "pilot message").length;

function flownParts(record: FlightRecord) {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  const end = record.find((e) => e.step === "end flight");
  if (pkg === null || bundle?.step !== "bundle" || end === undefined)
    throw new Error("the Session Analyzer finds no flown package, bundle or end flight in the record");
  return { pkg, bundle, end };
}

// session-analyzer-input-contract.ts; INPUT_ARTIFACT_SOURCES
function analyzerSources(texts: AuthoredTexts, record: FlightRecord): Sources {
  const { pkg, bundle, end } = flownParts(record);
  const asRecorded = keyOf(end);
  return present({
    "role-contract": file(texts, ROLE_CONTRACT_FILES["Session Analyzer"]),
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
    "session-analyzer-output-schema": {
      version: `session-analyzer-output.schema ${SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION}, evaluation-report.schema ${EVALUATION_REPORT_SCHEMA_VERSION}, collins-response.schema ${COLLINS_RESPONSE_SCHEMA_VERSION}`,
      content: z.toJSONSchema(SessionAnalyzerOutput),
    },
  });
}

// SC §6.9, §11.4
function analyzerContext(texts: AuthoredTexts, record: FlightRecord): Context {
  const context = assembleContext(SESSION_ANALYZER_INPUT_CONTRACT, analyzerSources(texts, record));
  if (!context.ok) throw new Error(`the Session Analyzer's context cannot be assembled: ${context.reasons.join("; ")}`);
  return context.value;
}

// SA-03 to SA-09, SA-15: the output's quotations and weighings are read against the delivered flight
function checkSources(record: FlightRecord): AnalyzerSources {
  const { pkg, bundle } = flownParts(record);
  return {
    pkg,
    bundle: bundle.data,
    moves: runtimeMovesView(record),
    runtimeMessages: deliveredTurns(record).map((t) => t.turn.message),
    pilotMessages: pilotMessages(record),
  };
}

// SC §8.10, §8.15: the join code makes of an output and the flight record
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

// MVP §11, *The Run Harness*: the first write at a key stands
async function writtenOnce(store: FlightRecordStore, built: Record<string, unknown>): Promise<void> {
  const event = FlightEvent.parse(built);
  const appended = await store.append(event);
  if (!appended.ok && (await store.eventAt(event.pilotId, event)) === undefined)
    throw new Error(`the record refused "${event.step}": ${appended.reasons.join("; ")}`);
}

// MVP §4; #48: a refused attempt's scaffold the delivered turn does not declare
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

// MVP §4; SC §16.1, OQ-08: once both post-flight roles' outputs exist, whichever job finds them both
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

// SC §12.4; MVP §4; MVP §11, *The Run Harness*, L2, L3: one job runs the Session Analyzer, the join and the dropped declarations; a re-run finds each write at its key
export async function analyzeSession(services: SessionAnalyzerServices, data: unknown): Promise<void> {
  const { flightId } = jobDataOf("session-analyzer", data);
  const request = await services.store.requestOf(flightId);
  if (request === undefined) throw new Error("a Session Analyzer job points at no request");
  const { pilotId } = request;
  const record = await services.store.flight(pilotId, flightId);
  await recordDroppedDeclarations(services, pilotId, record);
  const context = analyzerContext(services.texts, record);
  const sources = checkSources(record);
  const last = await retried((retry) =>
    generate(services, {
      pilotId,
      key: { ...keyAt(flightId, "session analyzer", retry), step: "session analyzer" },
      component: "Session Analyzer",
      contract: SESSION_ANALYZER_INPUT_CONTRACT,
      context,
      model: services.models["Session Analyzer"],
      output: {
        name: "SessionAnalyzerOutput",
        version: SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION,
        schema: SessionAnalyzerOutput,
        check: (output) => reasonsOf(checkSessionAnalyzerOutput(output, sources)),
      },
    }),
  );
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
