// SC §12.3; MVP §5, rows 5 and 6; MVP §8; MVP §11, *How the application runs*, *The Run Harness*, L2, L3; IF-16 to IF-19; evaluator-role-contract.md; evaluator-input-contract.ts
import { z } from "zod/v4";
import { COLLINS_RESPONSE_SCHEMA_VERSION } from "@/authored/collins-response.schema";
import { EVALUATION_REPORT_SCHEMA_VERSION, EvaluatorOutput } from "@/authored/evaluation-report.schema";
import { EVALUATOR_DEBRIEF_INPUT_CONTRACT } from "@/authored/evaluator-input-contract";
import { FlightEvent, keyOf, type FlightRecord } from "@/authored/flight-record.schema";
import { constitutionSections, ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { assembleContext, type Context, type Source, type Sources } from "./context-assembler";
import { checkEvaluationReport, pilotView, type PilotView, type ReportSources } from "./evaluation-report-checks";
import type { FlightRecordStore } from "./flight-record-store";
import {
  evaluationReports,
  flightTranscript,
  flownPackage,
  runtimeMoves,
  runtimeMovesView,
} from "./flight-record-views";
import { generate, type GenerateServices } from "./generate";
import { jobDataOf, type JobQueue } from "./jobs";
import type { Models } from "./models";
import { declaredRoute } from "./post-flight-views";
import { file } from "./preparation-sources";
import { ok, reasonsOf, refuse, refuseWith, type Result } from "./result";
import { MODEL_CALL_ATTEMPTS, retried } from "./retry";
import { SCREEN_STEPS, screenState } from "./screen-state";
import { compareWhenBothExist } from "./session-analyzer";

export interface DebriefServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

interface PilotActServices {
  store: FlightRecordStore;
  clockAndIds: ClockAndIds;
}

type EvaluatorEvent = Extract<FlightEvent, { step: "evaluator" }>;

// flight-record.schema.ts, `KEY_PARTS`
const keyAt = (
  flightId: string,
  step: "evaluator" | "debrief failed" | "debrief shown" | "debrief closed",
  retry = 0,
) => ({
  flightId,
  step,
  attempt: "",
  turnIndex: 0,
  retry,
});

// INPUT_ARTIFACT_SOURCES, `capability-text`, `scaffold-ladder-text`, `evaluation-authority-text`
const CONSTITUTION_SECTIONS = {
  "scaffold-ladder-text": ["PC §14.2", "PC §14.3"],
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

const present = (sources: Partial<Record<keyof Sources, Source | undefined>>): Sources => {
  const loaded: [string, Source | undefined][] = Object.entries(sources);
  return Object.fromEntries(loaded.filter(([, source]) => source !== undefined));
};

const ended = (record: FlightRecord) => record.find((e) => e.step === "end flight");

// MVP §11: pilot message k answers Runtime turn k
const pilotReplyCount = (record: FlightRecord) => record.filter((e) => e.step === "pilot message").length;

// evaluator-input-contract.ts, `EVALUATOR_DEBRIEF_INPUT_CONTRACT`; INPUT_ARTIFACT_SOURCES
export function debriefSources(texts: AuthoredTexts, record: FlightRecord): Sources {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  const end = ended(record);
  if (pkg === null || bundle === undefined || end === undefined)
    throw new Error("the debrief finds no flown package, bundle or end flight in the record");
  const asRecorded = keyOf(end);
  return present({
    "role-contract": file(texts, ROLE_CONTRACT_FILES.Evaluator),
    "flight-package": { version: pkg.id, content: pkg },
    "capability-text": constitution(texts, [pkg.references.capability]),
    "scaffold-ladder-text": constitution(texts, CONSTITUTION_SECTIONS["scaffold-ladder-text"]),
    "evaluation-authority-text": constitution(texts, CONSTITUTION_SECTIONS["evaluation-authority-text"]),
    "collins-evidence-bundle": { version: keyOf(bundle), content: bundle.data },
    "flight-transcript": { version: asRecorded, content: flightTranscript(record) },
    "runtime-moves-view": { version: asRecorded, content: runtimeMovesView(record) },
    "declared-route": {
      version: asRecorded,
      content: declaredRoute(runtimeMoves(record), pilotReplyCount(record), pkg),
    },
    "collins-grounding-policy": file(texts, "collins-grounding-policy.md"),
    "evaluation-report-schema": {
      version: `evaluation-report.schema ${EVALUATION_REPORT_SCHEMA_VERSION}, collins-response.schema ${COLLINS_RESPONSE_SCHEMA_VERSION}`,
      content: z.toJSONSchema(EvaluatorOutput),
    },
  });
}

// SC §6.9, §11.4: the Evaluator's debrief context, built from the flight record and the authored texts
function debriefContext(texts: AuthoredTexts, record: FlightRecord): Context {
  const context = assembleContext(EVALUATOR_DEBRIEF_INPUT_CONTRACT, debriefSources(texts, record));
  if (!context.ok)
    throw new Error(`the Evaluator's debrief context cannot be assembled: ${context.reasons.join("; ")}`);
  return context.value;
}

// EV-03, EV-05, EV-07, EV-09: the report's quotations are read against what the Evaluator was given
export function reportSources(record: FlightRecord): ReportSources {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  if (pkg === null || bundle?.step !== "bundle") throw new Error("the debrief finds no flown package or bundle");
  const said = flightTranscript(record);
  const textsFrom = (from: "pilot" | "runtime") =>
    said.flatMap((e) => ("from" in e && e.from === from ? [e.text] : [])).join("\n\n");
  return {
    pkg,
    pilotText: textsFrom("pilot"),
    runtimeText: textsFrom("runtime"),
    bundle: bundle.data,
    route: declaredRoute(runtimeMoves(record), pilotReplyCount(record), pkg),
  };
}

const isUsed = (e: EvaluatorEvent) => e.data.outcome === "accepted";
const evaluatorCalls = (record: FlightRecord) =>
  record.filter((e): e is EvaluatorEvent => e.step === "evaluator").sort((a, b) => a.retry - b.retry);

// IF-16, IF-17; MVP §11, *The Run Harness*, L2, L3: one job writes the debrief; a re-run finds each attempt at its key. MVP §4: the comparison, once both post-flight roles' outputs exist
export async function writeDebrief(services: DebriefServices, data: unknown): Promise<void> {
  const { flightId, retry: first } = jobDataOf("debrief", data);
  const request = await services.store.requestOf(flightId);
  if (request === undefined) throw new Error("a debrief job points at no request");
  const { pilotId } = request;
  const record = await services.store.flight(pilotId, flightId);
  if (evaluatorCalls(record).some(isUsed)) return compareWhenBothExist(services, pilotId, flightId);
  const context = debriefContext(services.texts, record);
  const sources = reportSources(record);
  await retried(
    (retry) =>
      generate(services, {
        pilotId,
        key: { ...keyAt(flightId, "evaluator", retry), step: "evaluator" },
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
              checkEvaluationReport({ id: keyOf(keyAt(flightId, "evaluator", retry)), flightId, ...output }, sources),
            ),
        },
      }),
    first,
  );
  await compareWhenBothExist(services, pilotId, flightId);
}

// IF-17; MVP §11, *The Run Harness*: the debrief job's dead letter writes *debrief failed* once, never after a report was accepted or shown
export async function debriefFailed({ store, clockAndIds }: PilotActServices, data: unknown): Promise<void> {
  const { flightId } = jobDataOf("debrief-failed", data);
  const request = await store.requestOf(flightId);
  if (request === undefined) throw new Error("a failed debrief job points at no request");
  const { pilotId } = request;
  const record = await store.flight(pilotId, flightId);
  if (evaluatorCalls(record).some(isUsed) || record.some((e) => e.step === "debrief shown")) return;
  const event = FlightEvent.parse({ ...keyAt(flightId, "debrief failed"), pilotId, at: clockAndIds.now(), data: {} });
  const stands = await written(store, event);
  if (!stands.ok) throw new Error(`*debrief failed* was not written: ${stands.reasons.join("; ")}`);
}

// IF-16, IF-17, IF-18
export type DebriefView =
  | { flightId: string; stands: "writing" | "failed" | "cannot" }
  | { flightId: string; stands: "shown"; view: PilotView };

// IF-17; MVP §11, *The Run Harness*: the debrief's job failed for good, and no try again has written a call since
const jobFailedSinceLastCall = (record: FlightRecord) => {
  const failed = record.findIndex((e) => e.step === "debrief failed");
  return failed !== -1 && !record.slice(failed).some((e) => e.step === "evaluator");
};

// IF-16, IF-17, IF-18; MVP §11, *The Run Harness*: a request of three attempts ran out, or one cannot succeed, or the job failed for good
function debriefStands(flightId: string, record: FlightRecord): DebriefView {
  const calls = evaluatorCalls(record);
  if (calls.some(isUsed)) {
    const [report] = evaluationReports(record);
    if (report === undefined) throw new Error("a used Evaluator call gives no report");
    return { flightId, stands: "shown", view: pilotView(report) };
  }
  const last = calls.at(-1);
  if (last?.data.outcome === "failed" && last.data.error?.retryable === false) return { flightId, stands: "cannot" };
  if (jobFailedSinceLastCall(record)) return { flightId, stands: "failed" };
  if (last !== undefined && (last.retry + 1) % MODEL_CALL_ATTEMPTS === 0) return { flightId, stands: "failed" };
  return { flightId, stands: "writing" };
}

// IF-04, IF-29: the pilot's current flight, once it has ended
async function endedFlight(store: FlightRecordStore, pilotId: string): Promise<FlightRecord | undefined> {
  const { current } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  if (current === null) return undefined;
  const record = await store.flight(pilotId, current.flightId);
  return ended(record) === undefined ? undefined : record;
}

// IF-29: the debrief is rebuilt from the flight record
export async function debriefOf(store: FlightRecordStore, pilotId: string): Promise<DebriefView | undefined> {
  const record = await endedFlight(store, pilotId);
  const first = record?.[0];
  return record === undefined || first === undefined ? undefined : debriefStands(first.flightId, record);
}

async function written(store: FlightRecordStore, event: FlightEvent): Promise<Result<{ flightId: string }>> {
  const appended = await store.append(event);
  if (appended.ok || (await store.eventAt(event.pilotId, event)) !== undefined) return ok({ flightId: event.flightId });
  return refuseWith(appended.reasons);
}

// IF-18; MVP §11, *The Run Harness*: *debrief shown*, once the screen shows it; a second call at the same key adds nothing
export async function recordDebriefShown(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const debrief = await debriefOf(store, pilotId);
  if (debrief?.stands !== "shown") return refuse("no debrief stands ready to show");
  return written(
    store,
    FlightEvent.parse({ ...keyAt(debrief.flightId, "debrief shown"), pilotId, at: clockAndIds.now(), data: {} }),
  );
}

// IF-19: `debrief.done` records *debrief closed*
export async function closeDebrief(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const debrief = await debriefOf(store, pilotId);
  if (debrief === undefined) return refuse("no debrief is open");
  return written(
    store,
    FlightEvent.parse({ ...keyAt(debrief.flightId, "debrief closed"), pilotId, at: clockAndIds.now(), data: {} }),
  );
}

// IF-17: `failure.try-again` writes no event; the job continues the retry count at the same step under a new key
export async function tryAgainDebrief(
  { store, queue }: { store: FlightRecordStore; queue: JobQueue },
  pilotId: string,
): Promise<Result<{ flightId: string }>> {
  const record = await endedFlight(store, pilotId);
  const first = record?.[0];
  if (record === undefined || first === undefined) return refuse("no debrief is open");
  if (debriefStands(first.flightId, record).stands !== "failed") return refuse("the debrief has not failed");
  const last = evaluatorCalls(record).at(-1);
  const retry = last === undefined ? 0 : (Math.floor(last.retry / MODEL_CALL_ATTEMPTS) + 1) * MODEL_CALL_ATTEMPTS;
  await queue.send("debrief", { flightId: first.flightId, retry });
  return ok({ flightId: first.flightId });
}
