import assert from "node:assert/strict";
import { z } from "zod/v4";
import type { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import { CollinsResponse } from "@/authored/collins-response.schema";
import {
  DesignerOutput,
  DesignerTurn1Output,
  DesignerTurn2Output,
  joinedDesignerOutput,
} from "@/authored/designer-output.schema";
import { EvaluationReport, RecordedEvaluatorOutput } from "@/authored/evaluation-report.schema";
import { DisputeTalkOutput, FeedbackRecord, RecordedDisputeDecisionOutput } from "@/authored/feedback-record.schema";
import type { FlightLanguage } from "@/authored/flight-languages";
import { FlightPackage, RecordedPackageContent } from "@/authored/flight-package.schema";
import {
  KEY_PARTS,
  keyOf,
  MODEL_CALL_STEPS,
  type FlightEvent,
  type FlightRecord,
  type Step,
} from "@/authored/flight-record.schema";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { GateFindings, QualityGateReport } from "@/authored/quality-gate-report.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { RecordedSessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import { SessionEvidencePackage, UndeclaredHelpComparison } from "@/authored/session-evidence-package.schema";
import type { Turn } from "./context-assembler";
import { field } from "./field";
import { movesView, type MoveView } from "./post-flight-views";
import { reasonsOf } from "./result";
import { assembleSessionEvidencePackage } from "./session-evidence-checks";
import type { FlightHistoryEntry } from "./select-practice";

type EventOf<S extends Step> = Extract<FlightEvent, { step: S }>;
type ModelStep = keyof typeof MODEL_CALL_STEPS;
export type ModelCallEvent = EventOf<ModelStep>;

export const eventsOf = <S extends Step>(record: FlightRecord, step: S) =>
  record.filter((e): e is EventOf<S> => e.step === step);
export const hasStep = (record: FlightRecord, step: Step) => record.some((e) => e.step === step);
const only = <T>(found: T[], what: string): T => {
  const [first] = found;
  assert(found.length === 1 && first !== undefined, `expected one ${what}, found ${String(found.length)}`);
  return first;
};
const one = <S extends Step>(record: FlightRecord, step: S, where: (e: EventOf<S>) => boolean = () => true) =>
  only(eventsOf(record, step).filter(where), `"${step}" event`);
export const isUsed = (e: { data: { outcome: string } }) =>
  e.data.outcome === "accepted" || e.data.outcome === "delivered";
export const isModelCall = (e: FlightEvent): e is EventOf<ModelStep> => e.step in MODEL_CALL_STEPS;
const flightIdOf = (record: FlightRecord) => only(record.slice(0, 1), "first event").flightId;

export function usedCall<S extends ModelStep>(record: FlightRecord, step: S, attempt = "", turnIndex = 0): EventOf<S> {
  const found = record.filter(
    (e): e is EventOf<S> =>
      e.step === step && e.attempt === attempt && e.turnIndex === turnIndex && isModelCall(e) && isUsed(e),
  );
  return only(found, `used "${step}" call`);
}

export const hasUsedCall = (record: FlightRecord, step: ModelStep, attempt = "") =>
  record.some((e) => e.step === step && e.attempt === attempt && isModelCall(e) && isUsed(e));

/** IF-38 */
export const languageOf = (record: FlightRecord): FlightLanguage => one(record, "request").data.language;

/** MVP §11, *The Run Harness*; ADR 0003 */
export const standingPreparation = (record: FlightRecord): string | undefined =>
  eventsOf(record, "preparation chosen").at(-1)?.data.preparationId;

/** ADR 0003 */
export function onStandingPreparation(record: FlightRecord): FlightRecord {
  const standing = standingPreparation(record);
  return record.filter((e) => e.preparationId === undefined || e.preparationId === standing);
}

/** ADR 0003 */
export function onItsOwnPreparations(record: FlightRecord): FlightRecord {
  const stored = eventsOf(record, "preparation chosen").filter((e) => e.data.from === "the package store");
  return record.filter((e) => !stored.some((chosen) => chosen.data.preparationId === e.preparationId));
}

/** ADR 0003 */
export const onEachPreparation = (record: FlightRecord): FlightRecord[] =>
  [...new Set(record.filter((e) => KEY_PARTS[e.step].attempt === "package").map((e) => e.preparationId))].map((id) =>
    record.filter((e) => e.preparationId === undefined || e.preparationId === id),
  );

/** MVP §5; ADR 0003 */
const madeFor = (record: FlightRecord): PracticeBrief =>
  eventsOf(record, "practice brief").find((e) => e.preparationId !== undefined)?.data ??
  one(record, "practice brief").data;
const bundle = (record: FlightRecord): CollinsEvidenceBundle => one(record, "bundle").data;

export const usedDesignerTurn = (record: FlightRecord, attempt: string, turn: 1 | 2) =>
  usedCall(record, "package designer", attempt, turn);

/** #106 */
export function designerOutput(record: FlightRecord, attempt: string): { key: string; output: DesignerOutput } {
  const first = DesignerTurn1Output.parse(usedDesignerTurn(record, attempt, 1).data.output);
  const second = usedDesignerTurn(record, attempt, 2);
  return {
    key: keyOf(second),
    output: DesignerOutput.parse(joinedDesignerOutput(first, DesignerTurn2Output.parse(second.data.output))),
  };
}

const WrittenPart = z
  .looseObject({ collinsResponses: z.unknown() })
  .transform(({ collinsResponses: _, ...part }) => part);

export function builtPackage(record: FlightRecord, attempt: string): FlightPackage {
  const first = usedDesignerTurn(record, attempt, 1);
  const second = usedDesignerTurn(record, attempt, 2);
  const b = madeFor(record);
  const content = RecordedPackageContent.parse({
    ...WrittenPart.parse(first.data.output),
    ...WrittenPart.parse(second.data.output),
  });
  return FlightPackage.parse({
    id: keyOf(second),
    references: {
      capability: b.aim,
      flightFormat: b.flightFormat,
      practiceBriefId: b.id,
      collinsEvidenceBundleId: bundle(record).id,
    },
    ...content,
    scenarioWorld: {
      ...content.scenarioWorld,
      // PS-13
      simulatedClient: {
        name: b.scenarioVariationConstraints.simulatedClientName,
        ...content.scenarioWorld.simulatedClient,
      },
    },
  });
}

export function flownPackage(record: FlightRecord): FlightPackage | null {
  const flown = eventsOf(record, "package flown")[0];
  return flown ? builtPackage(record, flown.data.packageAttempt) : null;
}

export function qualityGateReport(record: FlightRecord, attempt: string): QualityGateReport {
  const gate = usedCall(record, "package quality gate", attempt);
  const verdict = one(record, "quality gate report", (e) => e.attempt === attempt);
  return QualityGateReport.parse({
    id: keyOf(verdict),
    producedWith: verdict.data.producedWith,
    flightPackageId: builtPackage(record, attempt).id,
    codeChecks: one(record, "code checks", (e) => e.attempt === attempt).data.checks,
    findings: GateFindings.parse(gate.data.output).findings,
    findingsStamp: gate.data.stamp,
    verdict: verdict.data.verdict,
    blockingReasons: verdict.data.blockingReasons,
    recommendedChanges: verdict.data.recommendedChanges,
  });
}

export function evaluationReports(record: FlightRecord): EvaluationReport[] {
  const flightId = flightIdOf(record);
  const debrief = usedCall(record, "evaluator");
  const first = EvaluationReport.parse({
    id: keyOf(debrief),
    flightId,
    ...RecordedEvaluatorOutput.parse(debrief.data.output),
  });
  const corrected = eventsOf(record, "dispute decision")
    .filter(isUsed)
    .flatMap((e) => {
      const d = RecordedDisputeDecisionOutput.parse(e.data.output);
      if (!d.correctedReport) return [];
      const opened = one(record, "feedback opened", (o) => o.attempt === e.attempt).data;
      const corrects = "evaluationReportId" in opened.target ? opened.target.evaluationReportId : first.id;
      return [
        EvaluationReport.parse({
          id: keyOf(e),
          flightId,
          corrects: { evaluationReportId: corrects, feedbackId: e.attempt },
          ...d.correctedReport,
        }),
      ];
    });
  return [first, ...corrected];
}

export function feedbackRecord(record: FlightRecord): FeedbackRecord {
  const parts = record.flatMap((e): unknown[] => {
    const base = { feedbackId: e.attempt, at: e.at };
    switch (e.step) {
      case "feedback opened":
        return [{ kind: "opened", ...base, flightId: e.flightId, pilotId: e.pilotId, ...e.data }];
      case "pilot dispute turn":
        return [{ kind: "turn", ...base, index: e.turnIndex, speaker: "pilot", text: e.data.text }];
      case "dispute talk": {
        if (!isUsed(e)) {
          const shown = shownOfRefused(e, "text");
          return shown === undefined
            ? []
            : [
                {
                  kind: "turn",
                  ...base,
                  index: e.turnIndex,
                  speaker: "evaluator",
                  text: shown,
                  stamp: e.data.stamp,
                  replaced: true,
                },
              ];
        }
        const t = DisputeTalkOutput.parse(e.data.output);
        return [
          { kind: "turn", ...base, index: e.turnIndex, speaker: "evaluator", text: t.text, stamp: e.data.stamp },
          ...(t.typeReading ? [{ kind: "type reading", ...base, ...t.typeReading }] : []),
          ...(t.endsTalk ? [{ kind: "talk ended", ...base, by: "evaluator" }] : []),
        ];
      }
      case "talk ended":
        return [{ kind: "talk ended", ...base, by: "pilot" }];
      case "dispute decision": {
        if (!isUsed(e)) return [];
        const { correctedReport, ...d } = RecordedDisputeDecisionOutput.parse(e.data.output);
        return [
          {
            kind: "decision",
            ...base,
            stamp: e.data.stamp,
            ...d,
            ...(correctedReport ? { correctedReportId: keyOf(e) } : {}),
          },
        ];
      }
      case "acknowledgment":
        return [{ kind: "acknowledgment", ...base, text: e.data.text }];
      case "request":
      case "practice brief":
      case "preparation chosen":
      case "preparation opened":
      case "bundle":
      case "package designer":
      case "code checks":
      case "package quality gate":
      case "quality gate report":
      case "package loop exhausted":
      case "preparation failed":
      case "package flown":
      case "scene shown":
      case "runtime":
      case "pilot message":
      case "end flight":
      case "consolidator":
      case "consolidation failed":
      case "consolidation closed":
      case "evaluator":
      case "debrief failed":
      case "decision failed":
      case "debrief shown":
      case "debrief closed":
      case "session analyzer":
      case "session analyzer failed":
      case "session analyzer reopened":
      case "session evidence package":
      case "undeclared-help comparison":
      case "dropped declarations":
      case "shared quotes":
      case "note":
        return [];
    }
  });
  return FeedbackRecord.parse(parts);
}

export function deliveredTurns(record: FlightRecord): { turnIndex: number; turn: RuntimeTurn; deliveredAt: string }[] {
  return eventsOf(record, "runtime")
    .filter((e) => e.data.outcome === "delivered")
    .sort((a, b) => a.turnIndex - b.turnIndex)
    .map((e) => ({ turnIndex: e.turnIndex, turn: RuntimeTurn.parse(e.data.output), deliveredAt: e.at }));
}

export const pilotMessages = (record: FlightRecord): string[] =>
  eventsOf(record, "pilot message")
    .sort((a, b) => a.turnIndex - b.turnIndex)
    .map((e) => e.data.text);

function shownOfRefused(
  e: { data: { outcome: string; firstWordAt?: string; output?: unknown } },
  part: "message" | "text",
): string | undefined {
  if (e.data.outcome !== "refused" || e.data.firstWordAt === undefined) return undefined;
  const value = field(e.data.output, part);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function flightTranscript(record: FlightRecord) {
  const inFlight: Step[] = ["scene shown", "pilot message", "runtime", "end flight"];
  const shown = (e: FlightEvent) =>
    e.step !== "runtime" || e.data.outcome === "delivered" || shownOfRefused(e, "message") !== undefined;
  return record
    .filter((e) => inFlight.includes(e.step) && shown(e))
    .map((e) => {
      if (e.step === "runtime" && e.data.outcome !== "delivered") {
        const text = shownOfRefused(e, "message");
        assert(text !== undefined);
        return { from: "runtime" as const, turnIndex: e.turnIndex, at: e.at, text, replaced: true as const };
      }
      if (e.step === "runtime")
        return {
          from: "runtime" as const,
          turnIndex: e.turnIndex,
          at: e.at,
          text: RuntimeTurn.parse(e.data.output).message,
        };
      if (e.step === "pilot message")
        return { from: "pilot" as const, turnIndex: e.turnIndex, at: e.at, text: e.data.text };
      return { event: e.step, at: e.at };
    });
}

const turnOf = (role: Turn["role"], texts: string[]): Turn => ({ role, texts });

export function runtimeConversation(record: FlightRecord, turnIndex: number): { turns: Turn[]; replaced: string[] } {
  const transcript = flightTranscript(record);
  const replacedAt = (k: number) =>
    transcript.flatMap((e) => ("replaced" in e && e.turnIndex === k ? [JSON.stringify(e)] : []));
  const said = new Map(eventsOf(record, "pilot message").map((e) => [e.turnIndex, e.data.text]));
  const turns = eventsOf(record, "runtime")
    .filter((e) => e.data.outcome === "delivered" && e.turnIndex < turnIndex)
    .sort((a, b) => a.turnIndex - b.turnIndex)
    .flatMap((e) => {
      const reply = said.get(e.turnIndex);
      return [
        turnOf("assistant", [...replacedAt(e.turnIndex), JSON.stringify(e.data.output)]),
        ...(reply === undefined ? [] : [turnOf("user", [reply])]),
      ];
    });
  return { turns, replaced: replacedAt(turnIndex) };
}

export function talkConversation(
  record: FlightRecord,
  feedbackId: string,
  turnIndex: number,
): { turns: Turn[]; replaced: string[] } {
  const parts = feedbackRecord(record).filter((p) => p.feedbackId === feedbackId);
  const replacedAt = (k: number) =>
    parts.flatMap((p) =>
      p.kind === "turn" && p.speaker === "evaluator" && p.replaced === true && p.index === k ? [JSON.stringify(p)] : [],
    );
  const opening = parts.filter((p) => p.kind === "opened").map((p) => turnOf("user", [JSON.stringify(p)]));
  const talk = eventsOf(record, "dispute talk")
    .filter((e) => e.attempt === feedbackId && isUsed(e) && e.turnIndex < turnIndex)
    .map((e) => ({
      turnIndex: e.turnIndex,
      turn: turnOf("assistant", [...replacedAt(e.turnIndex), JSON.stringify(e.data.output)]),
    }));
  const pilot = eventsOf(record, "pilot dispute turn")
    .filter((e) => e.attempt === feedbackId && e.turnIndex < turnIndex)
    .map((e) => ({ turnIndex: e.turnIndex, turn: turnOf("user", [e.data.text]) }));
  const turns = [...talk, ...pilot].sort((a, b) => a.turnIndex - b.turnIndex).map((t) => t.turn);
  return { turns: [...opening, ...turns], replaced: replacedAt(turnIndex) };
}

export const runtimeMoves = (record: FlightRecord) => deliveredTurns(record).map((t) => t.turn.move);

export const runtimeMovesView = (record: FlightRecord): MoveView[] => movesView(runtimeMoves(record));

export const refusedRuntimeTurns = (record: FlightRecord, turnIndex: number) =>
  eventsOf(record, "runtime")
    .filter((e) => e.turnIndex === turnIndex && e.data.outcome === "refused")
    .sort((a, b) => a.retry - b.retry)
    .map((e) => {
      assert(e.data.reasons !== undefined);
      return { attempt: e.data.output, reasons: e.data.reasons };
    });

export const runtimeAttempts = (record: FlightRecord) =>
  deliveredTurns(record).map(({ turnIndex, turn }) => ({
    turnIndex,
    refused: refusedRuntimeTurns(record, turnIndex).map((r) => r.attempt),
    delivered: turn,
  }));

export const sessionAnalyzerOutput = (record: FlightRecord): RecordedSessionAnalyzerOutput =>
  RecordedSessionAnalyzerOutput.parse(usedCall(record, "session analyzer").data.output);

export function sessionEvidencePackage(record: FlightRecord): SessionEvidencePackage {
  const call = usedCall(record, "session analyzer");
  const join = one(record, "session evidence package");
  const delivered = deliveredTurns(record);
  const joined = assembleSessionEvidencePackage(
    sessionAnalyzerOutput(record),
    {
      flightId: flightIdOf(record),
      turns: delivered.map((d) => d.turn),
      pilotMessages: pilotMessages(record),
      deliveredAt: delivered.map((d) => d.deliveredAt),
    },
    call.data.stamp,
    keyOf(join),
  );
  assert(joined.ok, reasonsOf(joined).join("; "));
  return SessionEvidencePackage.parse({ ...joined.value, producedWith: join.data.producedWith });
}

export function undeclaredHelpComparison(record: FlightRecord): UndeclaredHelpComparison {
  const { both, evaluatorOnly, analyzerOnly } = one(record, "undeclared-help comparison").data;
  return UndeclaredHelpComparison.parse({
    flightId: flightIdOf(record),
    evaluationReportId: keyOf(usedCall(record, "evaluator")),
    sessionEvidencePackageId: keyOf(one(record, "session evidence package")),
    both,
    evaluatorOnly,
    analyzerOnly,
    callsForDesignTeamRead: evaluatorOnly.length + analyzerOnly.length > 0,
  });
}

export function collinsResponses(record: FlightRecord) {
  return record.flatMap((e) => {
    if (!isModelCall(e) || !isUsed(e)) return [];
    const output = e.data.output;
    const found =
      field(output, "collinsResponses") ??
      field(field(output, "move"), "collinsResponses") ??
      field(field(output, "correctedReport"), "collinsResponses") ??
      [];
    return CollinsResponse.array()
      .parse(found)
      .map((r) => ({ key: keyOf(e), component: e.data.stamp.component, ...r }));
  });
}

export const isOpen = (record: FlightRecord) =>
  eventsOf(record, "package flown").length > 0 && eventsOf(record, "end flight").length === 0;

export function endProposalOpenAtEnd(record: FlightRecord): boolean | null {
  const end = eventsOf(record, "end flight")[0];
  if (!end) return null;
  const before = record.slice(0, record.indexOf(end));
  const lastTurn = [...before]
    .reverse()
    .find((e): e is EventOf<"runtime"> => e.step === "runtime" && e.data.outcome === "delivered");
  if (!lastTurn || !RuntimeTurn.parse(lastTurn.data.output).move.endProposal) return false;
  return !before.slice(before.indexOf(lastTurn)).some((e) => e.step === "pilot message");
}

export function waits(record: FlightRecord): { from: string; to: string; seconds: number }[] {
  const out: { from: string; to: string; seconds: number }[] = [];
  const pair = (a: string | undefined, b: string | undefined, from: string, to: string) => {
    if (a && b) out.push({ from, to, seconds: (Date.parse(b) - Date.parse(a)) / 1000 });
  };
  const firstWord = (turnIndex: number) =>
    eventsOf(record, "runtime")
      .flatMap((e) => (e.turnIndex === turnIndex && e.data.firstWordAt !== undefined ? [e.data.firstWordAt] : []))
      .sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  const at = (e: FlightEvent | undefined) => e?.at;
  pair(at(eventsOf(record, "request")[0]), at(eventsOf(record, "scene shown")[0]), "request", "scene shown");
  pair(
    at(eventsOf(record, "request")[0]),
    at(eventsOf(record, "package loop exhausted")[0]),
    "request",
    "package loop exhausted",
  );
  pair(
    at(eventsOf(record, "request")[0]),
    at(eventsOf(record, "preparation failed")[0]),
    "request",
    "preparation failed",
  );
  pair(at(eventsOf(record, "scene shown")[0]), firstWord(1), "scene shown", "runtime turn 1");
  for (const m of eventsOf(record, "pilot message")) {
    pair(
      m.at,
      firstWord(m.turnIndex + 1),
      `pilot message ${String(m.turnIndex)}`,
      `runtime turn ${String(m.turnIndex + 1)}`,
    );
  }
  pair(
    at(eventsOf(record, "end flight")[0]),
    at(eventsOf(record, "debrief shown").find((e) => e.attempt === "")),
    "end flight",
    "debrief shown",
  );
  return out;
}

/** PS-03 */
const reachedTheRuntime = (record: FlightRecord) => hasStep(record, "scene shown") && hasStep(record, "package flown");

export function flightHistory(records: readonly FlightRecord[], pilotId: string): FlightHistoryEntry[] {
  return records
    .filter((r) => r[0]?.pilotId === pilotId && reachedTheRuntime(r))
    .sort((a, b) => Date.parse(one(a, "scene shown").at) - Date.parse(one(b, "scene shown").at))
    .map((r) => {
      const pkg = flownPackage(r);
      assert(pkg !== null);
      const b = madeFor(r);
      return {
        aim: b.aim,
        conceptId: b.collinsRetrievalDirection.conceptId,
        industry: pkg.organization.industry,
        organizationalForm: pkg.organization.organizationalForm,
      };
    });
}

export function lastFlownPackageOnAim(
  records: readonly FlightRecord[],
  pilotId: string,
  aim: string,
): FlightPackage | null {
  const flown = records
    .filter((r) => r[0]?.pilotId === pilotId && reachedTheRuntime(r))
    .map((r) => {
      const pkg = flownPackage(r);
      assert(pkg !== null);
      return { at: Date.parse(one(r, "scene shown").at), pkg };
    })
    .filter((x) => x.pkg.references.capability === aim)
    .sort((a, b) => a.at - b.at);
  return flown.at(-1)?.pkg ?? null;
}

export const ended = (record: FlightRecord) => record.find((e) => e.step === "end flight");
