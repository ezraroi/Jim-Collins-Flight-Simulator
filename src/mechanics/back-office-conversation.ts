import type { EvaluationReport } from "@/authored/evaluation-report.schema";
import type { FlightLanguage } from "@/authored/flight-languages";
import { keyOf, STEP_KINDS, type FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { RuntimeTurn, type RuntimeMove } from "@/authored/runtime-move.schema";
import { consolidationPilotView, consolidationStands, type ConsolidationPilotView } from "./consolidation";
import { shownTurnEvents } from "./conversation";
import {
  endProposalOpenAtEnd,
  evaluationReports,
  eventsOf,
  feedbackRecord,
  flownPackage,
  hasStep,
  languageOf,
  undeclaredHelpComparison,
} from "./flight-record-views";
import { openingCard, type OpeningCard } from "./opening-card";
import { hasUsedReport } from "./post-flight-job";
import { NO_FLIGHT_STEPS } from "./screen-state";

// #180: the folded sections around the conversation, in the order they are shown.
const FOLDS = ["before the flight", "consolidation", "debrief", "session analysis", "disputes and feedback"] as const;
export type Fold = (typeof FOLDS)[number];

type TurnPlace = `${"runtime" | "pilot"} turn ${string}`;

// Where a step sits in the conversation.
export type Place = Fold | "the scene" | "the ending" | TurnPlace;

// #180: a quiet mark beside a turn, each read from the record and the existing views; the back office judges nothing.
// #181: a note on the step is a mark beside its turn or the scene, the note's text with it.
export type TurnMark =
  | {
      kind: "try not delivered";
      key: string;
      turnIndex: number;
      retry: number;
      outcome: "accepted" | "refused" | "failed" | "stopped";
    }
  | { kind: "help"; rung: NonNullable<RuntimeMove["scaffold"]>["rung"] }
  | { kind: "facts revealed"; factIds: string[] }
  | { kind: "pressure added"; perturbationId: string }
  | { kind: "proposed to end"; ground: NonNullable<RuntimeMove["endProposal"]>["ground"] }
  | { kind: "help not declared"; noticedBy: ("Evaluator" | "Session Analyzer")[] }
  | { kind: "note"; key: string; number: number; writtenBy: string; text: string };

// back-office-reading.ts, `FlightNote`
interface NoteOnAStep {
  key: string;
  number: number;
  writtenBy: string;
  text: string;
  on: { kind: "the flight" } | { kind: "a step"; key: string };
}

export interface ConversationTurn {
  from: "client" | "simulator" | "pilot";
  turnIndex: number;
  text: string;
  key: string;
  at: string;
  place: TurnPlace;
  marks: TurnMark[];
}

// Why no debrief came, only as the record states it.
type DebriefFacts =
  { came: true } | { came: false; evaluatorTries: { refused: number; failed: number }; debriefFailed: boolean };

export type Ending =
  | { kind: "no flight prepared" }
  | { kind: "preparing" }
  | { kind: "open" }
  | { kind: "ended"; at: string; onTheRuntimesProposal: boolean; pilotReplies: number; debrief: DebriefFacts };

interface Feedback {
  key: string;
  attempt: string;
  disputeType: string;
  about: string;
  pilotText: string | null;
  decision: { outcome: string; reason: string } | null;
}

interface CorrectedDebrief {
  feedbackId: string;
  debrief: EvaluationReport["debrief"];
  classification: EvaluationReport["classification"];
}

export interface ConversationReading {
  language: FlightLanguage;
  // The scene as the pilot read it, on the opening card (IF-07).
  scene: { card: OpeningCard; key: string | null; at: string | null; marks: TurnMark[] } | null;
  turns: ConversationTurn[];
  ending: Ending;
  // Every step's key, with its one place.
  places: Record<string, Place>;
  // The keys of the steps that made each folded section, in recorded order.
  folds: Record<Fold, string[]>;
  packages: { written: number; sentBack: number };
  consolidation: ConsolidationPilotView | null;
  feedback: Feedback[];
  correctedDebriefs: CorrectedDebrief[];
}

function moveMarks(move: RuntimeMove): TurnMark[] {
  return [
    ...(move.scaffold === null ? [] : [{ kind: "help" as const, rung: move.scaffold.rung }]),
    ...(move.revealedFactIds.length === 0 ? [] : [{ kind: "facts revealed" as const, factIds: move.revealedFactIds }]),
    ...(move.perturbationId === undefined
      ? []
      : [{ kind: "pressure added" as const, perturbationId: move.perturbationId }]),
    ...(move.endProposal === undefined ? [] : [{ kind: "proposed to end" as const, ground: move.endProposal.ground }]),
  ];
}

function noticedBy(record: FlightRecord): (turnIndex: number) => ("Evaluator" | "Session Analyzer")[] {
  if (!hasStep(record, "undeclared-help comparison")) return () => [];
  const { both, evaluatorOnly, analyzerOnly } = undeclaredHelpComparison(record);
  return (turnIndex) =>
    both.includes(turnIndex)
      ? ["Evaluator", "Session Analyzer"]
      : evaluatorOnly.includes(turnIndex)
        ? ["Evaluator"]
        : analyzerOnly.includes(turnIndex)
          ? ["Session Analyzer"]
          : [];
}

function endingOf(record: FlightRecord, pilotReplies: number): Ending {
  if (NO_FLIGHT_STEPS.some((step) => hasStep(record, step))) return { kind: "no flight prepared" };
  if (!hasStep(record, "package flown")) return { kind: "preparing" };
  const end = record.find((e) => e.step === "end flight");
  if (end === undefined) return { kind: "open" };
  const tries = record.filter((e) => e.step === "evaluator" && e.attempt === "");
  return {
    kind: "ended",
    at: end.at,
    onTheRuntimesProposal: endProposalOpenAtEnd(record) === true,
    pilotReplies,
    debrief: hasStep(record, "debrief shown")
      ? { came: true }
      : {
          came: false,
          evaluatorTries: {
            refused: tries.filter((e) => e.step === "evaluator" && e.data.outcome === "refused").length,
            failed: tries.filter((e) => e.step === "evaluator" && e.data.outcome === "failed").length,
          },
          debriefFailed: hasStep(record, "debrief failed"),
        },
  };
}

function feedbackOf(record: FlightRecord): Feedback[] {
  const decisions = new Map(
    feedbackRecord(record).flatMap((p) =>
      p.kind === "decision" ? [[p.feedbackId, { outcome: p.outcome, reason: p.reason }] as const] : [],
    ),
  );
  return record.flatMap((e) =>
    e.step === "feedback opened"
      ? [
          {
            key: keyOf(e),
            attempt: e.attempt,
            disputeType: e.data.disputeType,
            about: e.data.target.kind,
            pilotText: e.data.pilotText ?? null,
            decision: decisions.get(e.attempt) ?? null,
          },
        ]
      : [],
  );
}

function correctedDebriefsOf(record: FlightRecord): CorrectedDebrief[] {
  if (!hasUsedReport(record)) return [];
  const shown = new Set(eventsOf(record, "debrief shown").map((e) => e.attempt));
  return evaluationReports(record).flatMap((r) =>
    r.corrects !== undefined && shown.has(r.corrects.feedbackId)
      ? [{ feedbackId: r.corrects.feedbackId, debrief: r.debrief, classification: r.classification }]
      : [],
  );
}

// #180: the flight read as the pilot lived it, each step of the record given its one place.
export function conversationReading(record: FlightRecord, notes: readonly NoteOnAStep[] = []): ConversationReading {
  const shown = shownTurnEvents(record);
  const helpNoticedBy = noticedBy(record);
  const turns: ConversationTurn[] = shown.map(({ from, turnIndex, text, event }) => {
    const move = event.step === "runtime" ? RuntimeTurn.parse(event.data.output).move : null;
    const notDeclared = event.step === "runtime" ? helpNoticedBy(turnIndex) : [];
    return {
      from,
      turnIndex,
      text,
      key: keyOf(event),
      at: event.at,
      place: `${from === "pilot" ? "pilot" : "runtime"} turn ${String(turnIndex)}`,
      marks: [
        ...(move === null ? [] : moveMarks(move)),
        ...(notDeclared.length === 0 ? [] : [{ kind: "help not declared" as const, noticedBy: notDeclared }]),
      ],
    };
  });
  const pkg = flownPackage(record);
  const sceneShown = record.find((e) => e.step === "scene shown");
  const sceneMarks: TurnMark[] = [];
  const scene =
    pkg === null
      ? null
      : {
          card: openingCard(pkg),
          key: sceneShown === undefined ? null : keyOf(sceneShown),
          at: sceneShown?.at ?? null,
          marks: sceneMarks,
        };

  // A Runtime try not delivered is marked on its turn; a turn never delivered marks it on what that turn answered.
  const placeOfTry = (turnIndex: number): TurnPlace | "the scene" => {
    if (turns.some((t) => t.from !== "pilot" && t.turnIndex === turnIndex)) return `runtime turn ${String(turnIndex)}`;
    return turnIndex > 1 && turns.some((t) => t.from === "pilot" && t.turnIndex === turnIndex - 1)
      ? `pilot turn ${String(turnIndex - 1)}`
      : "the scene";
  };
  const sceneAt = record.findIndex((e) => e.step === "scene shown");
  const places: Record<string, Place> = {};
  record.forEach((e: FlightEvent, at) => {
    const key = keyOf(e);
    if (sceneAt === -1 || at < sceneAt) places[key] = "before the flight";
    else if (e.step === "scene shown") places[key] = "the scene";
    else if (e.step === "end flight") places[key] = "the ending";
    else if (e.step === "pilot message") places[key] = `pilot turn ${String(e.turnIndex)}`;
    else if (e.step === "runtime") {
      const place = placeOfTry(e.turnIndex);
      places[key] = place;
      if (e.data.outcome !== "delivered") {
        const mark: TurnMark = {
          kind: "try not delivered",
          key,
          turnIndex: e.turnIndex,
          retry: e.retry,
          outcome: e.data.outcome,
        };
        const marks = place === "the scene" ? scene?.marks : turns.find((t) => t.place === place)?.marks;
        marks?.push(mark);
      }
    } else if (e.step === "debrief shown") places[key] = e.attempt === "" ? "debrief" : "disputes and feedback";
    else places[key] = STEP_KINDS[e.step].afterTheFlight ?? "before the flight";
  });
  for (const note of notes) {
    if (note.on.kind === "the flight") continue;
    const place = places[note.on.key];
    const mark: TurnMark = {
      kind: "note",
      key: note.key,
      number: note.number,
      writtenBy: note.writtenBy,
      text: note.text,
    };
    if (place === "the scene") scene?.marks.push(mark);
    else turns.find((t) => t.place === place)?.marks.push(mark);
  }
  const folds: Record<Fold, string[]> = {
    "before the flight": [],
    consolidation: [],
    debrief: [],
    "session analysis": [],
    "disputes and feedback": [],
  };
  for (const e of record) {
    const fold = FOLDS.find((f) => f === places[keyOf(e)]);
    if (fold !== undefined) folds[fold].push(keyOf(e));
  }
  const consolidation = hasStep(record, "end flight") ? consolidationStands(record[0]?.flightId ?? "", record) : null;
  return {
    language: languageOf(record),
    scene,
    turns,
    ending: endingOf(record, turns.filter((t) => t.from === "pilot").length),
    places,
    folds,
    packages: {
      written: new Set(record.filter((e) => e.step === "package designer").map((e) => e.attempt)).size,
      sentBack: record.filter((e) => e.step === "quality gate report" && e.data.verdict !== "approve").length,
    },
    consolidation: consolidation?.stands === "shown" ? consolidationPilotView(consolidation.consolidation) : null,
    feedback: feedbackOf(record),
    correctedDebriefs: correctedDebriefsOf(record),
  };
}
