// MVP §5, §11; flight-record.schema.ts
import assert from "node:assert/strict";
import type { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import { CollinsResponse } from "@/authored/collins-response.schema";
import { DesignerOutput } from "@/authored/designer-output.schema";
import { EvaluationReport, EvaluatorOutput } from "@/authored/evaluation-report.schema";
import { DisputeDecisionOutput, DisputeTalkOutput, FeedbackRecord } from "@/authored/feedback-record.schema";
import { FlightPackage } from "@/authored/flight-package.schema";
import {
  keyOf,
  MODEL_CALL_STEPS,
  type FlightEvent,
  type FlightRecord,
  type Step,
} from "@/authored/flight-record.schema";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { GateFindings, QualityGateReport } from "@/authored/quality-gate-report.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { SessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import { SessionEvidencePackage, UndeclaredHelpComparison } from "@/authored/session-evidence-package.schema";
import { field } from "./field";
import { movesView, type MoveView } from "./post-flight-views";
import { reasonsOf } from "./result";
import { assembleSessionEvidencePackage } from "./session-evidence-checks";
import type { FlightHistoryEntry } from "./select-practice";

type EventOf<S extends Step> = Extract<FlightEvent, { step: S }>;
type ModelStep = keyof typeof MODEL_CALL_STEPS;

const of = <S extends Step>(record: FlightRecord, step: S) => record.filter((e): e is EventOf<S> => e.step === step);
const only = <T>(found: T[], what: string): T => {
  const [first] = found;
  assert(found.length === 1 && first !== undefined, `expected one ${what}, found ${String(found.length)}`);
  return first;
};
const one = <S extends Step>(record: FlightRecord, step: S, where: (e: EventOf<S>) => boolean = () => true) =>
  only(of(record, step).filter(where), `"${step}" event`);
const isUsed = (e: { data: { outcome: string } }) => e.data.outcome === "accepted" || e.data.outcome === "delivered";
const isModelCall = (e: FlightEvent): e is EventOf<ModelStep> => e.step in MODEL_CALL_STEPS;
const flightIdOf = (record: FlightRecord) => only(record.slice(0, 1), "first event").flightId;

function usedCall<S extends ModelStep>(record: FlightRecord, step: S, attempt = "", turnIndex = 0): EventOf<S> {
  const found = record.filter(
    (e): e is EventOf<S> =>
      e.step === step && e.attempt === attempt && e.turnIndex === turnIndex && isModelCall(e) && isUsed(e),
  );
  return only(found, `used "${step}" call`);
}

const brief = (record: FlightRecord): PracticeBrief => one(record, "practice brief").data;
const bundle = (record: FlightRecord): CollinsEvidenceBundle => one(record, "bundle").data;

/** The Flight Package of one package attempt, as code builds it: the Designer's content, its ID from the key, its references from the Brief and the bundle (SC §8.2). */
export function builtPackage(record: FlightRecord, attempt: string): FlightPackage {
  const e = usedCall(record, "package designer", attempt);
  const b = brief(record);
  return FlightPackage.parse({
    id: keyOf(e),
    references: {
      capability: b.aim,
      flightFormat: b.flightFormat,
      practiceBriefId: b.id,
      collinsEvidenceBundleId: bundle(record).id,
    },
    ...DesignerOutput.parse(e.data.output).package,
  });
}

/** The package the pilot flew (MVP §5, row 3), or null before one is flown. */
export function flownPackage(record: FlightRecord): FlightPackage | null {
  const flown = of(record, "package flown")[0];
  return flown ? builtPackage(record, flown.data.packageAttempt) : null;
}

/** One package attempt's Quality Gate Report: the Gate's findings and stamp, the code checks, and code's verdict. */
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

/** The flight's Evaluation Reports: the debrief, then each corrected report beside it, in order (MVP §5). */
export function evaluationReports(record: FlightRecord): EvaluationReport[] {
  const flightId = flightIdOf(record);
  const debrief = usedCall(record, "evaluator");
  const first = EvaluationReport.parse({ id: keyOf(debrief), flightId, ...EvaluatorOutput.parse(debrief.data.output) });
  const corrected = of(record, "dispute decision")
    .filter(isUsed)
    .flatMap((e) => {
      const d = DisputeDecisionOutput.parse(e.data.output);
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

/** The flight's Feedback Record, built from its events in the order they were written. */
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
        const { correctedReport, ...d } = DisputeDecisionOutput.parse(e.data.output);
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
      case "bundle":
      case "package designer":
      case "code checks":
      case "package quality gate":
      case "quality gate report":
      case "package loop exhausted":
      case "package flown":
      case "scene shown":
      case "runtime":
      case "pilot message":
      case "end flight":
      case "evaluator":
      case "debrief shown":
      case "debrief closed":
      case "session analyzer":
      case "session evidence package":
      case "undeclared-help comparison":
      case "dropped declarations":
      case "design-team read":
        return [];
    }
  });
  return FeedbackRecord.parse(parts);
}

/** Each delivered Runtime turn, in turn order, with when it was delivered: the time on its event (MVP §11). */
export function deliveredTurns(record: FlightRecord): { turnIndex: number; turn: RuntimeTurn; deliveredAt: string }[] {
  return of(record, "runtime")
    .filter((e) => e.data.outcome === "delivered")
    .sort((a, b) => a.turnIndex - b.turnIndex)
    .map((e) => ({ turnIndex: e.turnIndex, turn: RuntimeTurn.parse(e.data.output), deliveredAt: e.at }));
}

/** The pilot's messages, in turn order; message k answers Runtime turn k. */
export const pilotMessages = (record: FlightRecord): string[] =>
  of(record, "pilot message")
    .sort((a, b) => a.turnIndex - b.turnIndex)
    .map((e) => e.data.text);

/**
 * The words the pilot saw of a refused streamed turn: the field of its whole,
 * stored output that streams, read once from there (MVP §11). A refused turn
 * whose first word never reached the pilot, or whose output has no such field,
 * gives none. A failed or stopped call stores no output, so its words are not
 * kept (MVP §9).
 */
function shownOfRefused(
  e: { data: { outcome: string; firstWordAt?: string; output?: unknown } },
  part: "message" | "text",
): string | undefined {
  if (e.data.outcome !== "refused" || e.data.firstWordAt === undefined) return undefined;
  const value = field(e.data.output, part);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * `flight-transcript`: the delivered messages, the pilot's and the Runtime's, and
 * the flight's event log, with no Runtime Move and no refused turn the pilot did
 * not see (Role Input Contract schema). Where a Runtime turn was refused after
 * its message streamed to the pilot, that message is in it, marked `replaced`,
 * where the pilot saw it (MVP §11).
 */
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

/** `runtime-moves`: each delivered turn's Move in full, the Runtime's own record of what it declared. */
export const runtimeMoves = (record: FlightRecord) => deliveredTurns(record).map((t) => t.turn.move);

/** `runtime-moves-view`: what a post-flight role sees of the Moves, with no reason and no ground (post-flight-views.ts). */
export const runtimeMovesView = (record: FlightRecord): MoveView[] => movesView(runtimeMoves(record));

/** `refused-runtime-turn`: each refused attempt at one turn index, as the Runtime produced it, with the reasons the checks gave. */
export const refusedRuntimeTurns = (record: FlightRecord, turnIndex: number) =>
  of(record, "runtime")
    .filter((e) => e.turnIndex === turnIndex && e.data.outcome === "refused")
    .sort((a, b) => a.retry - b.retry)
    .map((e) => {
      assert(e.data.reasons !== undefined);
      return { attempt: e.data.output, reasons: e.data.reasons };
    });

/** The attempts at each turn index, refused and delivered, as `findDroppedDeclarations` reads them. */
export const runtimeAttempts = (record: FlightRecord) =>
  deliveredTurns(record).map(({ turnIndex, turn }) => ({
    turnIndex,
    refused: refusedRuntimeTurns(record, turnIndex).map((r) => r.attempt),
    delivered: turn,
  }));

/** The Session Evidence Package: the Session Analyzer's output joined with the record, under the versions the join event stores. */
export function sessionEvidencePackage(record: FlightRecord): SessionEvidencePackage {
  const call = usedCall(record, "session analyzer");
  const join = one(record, "session evidence package");
  const delivered = deliveredTurns(record);
  const joined = assembleSessionEvidencePackage(
    SessionAnalyzerOutput.parse(call.data.output),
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

/** The comparison of the two post-flight roles' undeclared help, with the identifiers code reads from the keys. */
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

/** MVP §5's row 8: every Collins claim a component withheld, deferred or qualified, with the event that holds it. */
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

/** Whether the flight is still open: it was flown and the pilot has not ended it (PC §12.9). */
export const isOpen = (record: FlightRecord) =>
  of(record, "package flown").length > 0 && of(record, "end flight").length === 0;

/** Whether an end proposal was open at End flight: one is open from the Runtime turn that makes it until the pilot's next message (MVP §11). */
export function endProposalOpenAtEnd(record: FlightRecord): boolean | null {
  const end = of(record, "end flight")[0];
  if (!end) return null;
  const before = record.slice(0, record.indexOf(end));
  const lastTurn = [...before]
    .reverse()
    .find((e): e is EventOf<"runtime"> => e.step === "runtime" && e.data.outcome === "delivered");
  if (!lastTurn || !RuntimeTurn.parse(lastTurn.data.output).move.endProposal) return false;
  return !before.slice(before.indexOf(lastTurn)).some((e) => e.step === "pilot message");
}

/**
 * Each wait the pilot met, in seconds: from asking to the scene, or to being told
 * no flight could be prepared; from the scene to the first word of the client's
 * first turn; from each message to the first word of the next Runtime turn, the
 * earliest any attempt at it streamed (MVP §11); and from End flight to the
 * debrief.
 */
export function waits(record: FlightRecord): { from: string; to: string; seconds: number }[] {
  const out: { from: string; to: string; seconds: number }[] = [];
  const pair = (a: string | undefined, b: string | undefined, from: string, to: string) => {
    if (a && b) out.push({ from, to, seconds: (Date.parse(b) - Date.parse(a)) / 1000 });
  };
  const firstWord = (turnIndex: number) =>
    of(record, "runtime")
      .flatMap((e) => (e.turnIndex === turnIndex && e.data.firstWordAt !== undefined ? [e.data.firstWordAt] : []))
      .sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  const at = (e: FlightEvent | undefined) => e?.at;
  pair(at(of(record, "request")[0]), at(of(record, "scene shown")[0]), "request", "scene shown");
  pair(at(of(record, "request")[0]), at(of(record, "package loop exhausted")[0]), "request", "package loop exhausted");
  pair(at(of(record, "scene shown")[0]), firstWord(1), "scene shown", "runtime turn 1");
  for (const m of of(record, "pilot message")) {
    pair(
      m.at,
      firstWord(m.turnIndex + 1),
      `pilot message ${String(m.turnIndex)}`,
      `runtime turn ${String(m.turnIndex + 1)}`,
    );
  }
  pair(
    at(of(record, "end flight")[0]),
    at(of(record, "debrief shown").find((e) => e.attempt === "")),
    "end flight",
    "debrief shown",
  );
  return out;
}

/** One pilot's flight history for selection: every flight of theirs that reached the Runtime, in the order flown (PS-02, PS-03). */
export function flightHistory(records: readonly FlightRecord[], pilotId: string): FlightHistoryEntry[] {
  return records
    .filter((r) => r[0]?.pilotId === pilotId && of(r, "package flown").length > 0)
    .sort((a, b) => Date.parse(one(a, "package flown").at) - Date.parse(one(b, "package flown").at))
    .map((r) => {
      const pkg = flownPackage(r);
      assert(pkg !== null);
      const b = brief(r);
      return {
        aim: b.aim,
        conceptId: b.collinsRetrievalDirection.conceptId,
        industry: pkg.organization.industry,
        organizationalForm: pkg.organization.organizationalForm,
      };
    });
}

/** `last-flown-package-on-aim`: the package this pilot last flew for an aim, or null. */
export function lastFlownPackageOnAim(
  records: readonly FlightRecord[],
  pilotId: string,
  aim: string,
): FlightPackage | null {
  const flown = records
    .filter((r) => r[0]?.pilotId === pilotId && of(r, "package flown").length > 0)
    .map((r) => {
      const pkg = flownPackage(r);
      assert(pkg !== null);
      return { at: Date.parse(one(r, "package flown").at), pkg };
    })
    .filter((x) => x.pkg.references.capability === aim)
    .sort((a, b) => a.at - b.at);
  return flown.at(-1)?.pkg ?? null;
}
