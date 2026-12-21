import { z } from "zod/v4";
import type { EvaluationReport, OutcomeLabel } from "@/authored/evaluation-report.schema";
import type { FlightPackage } from "@/authored/flight-package.schema";
import {
  keyOf,
  MODEL_CALL_STEPS,
  type FlightEvent,
  type FlightRecord,
  type Step,
} from "@/authored/flight-record.schema";
import type { QualityGateReport } from "@/authored/quality-gate-report.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import type { SessionEvidencePackage } from "@/authored/session-evidence-package.schema";
import type { LlmComponent, Stamp } from "@/authored/stamp.schema";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { conversationReading, type ConversationReading } from "./back-office-conversation";
import { callBefore, openedStep, type OpenedStep } from "./back-office-step";
import { standsOf, type Stands } from "./flight-counts";
import type { Participant, Section } from "./flight-participants";
import { flightRecordStore, type FlightRecordStore } from "./flight-record-store";
import {
  deliveredTurns,
  endProposalOpenAtEnd,
  evaluationReports,
  flownPackage,
  qualityGateReport,
  sessionEvidencePackage,
  undeclaredHelpComparison,
  waits,
} from "./flight-record-views";
import { pilotsShown } from "./pilot-directory";
import { hasUsedReport } from "./post-flight-job";
import { isActiveFlight } from "./screen-state";
import { accountNames } from "./sign-in/better-auth-sign-in";

export interface Flags {
  refusals: { component: LlmComponent; refused: number; failed: number }[];
  sentBack: number;
  missingDebrief: boolean;
  undeclaredHelp: number[];
  packageProblems: number;
  disputes: number;
  feedback: number;
}

type Outcome = "accepted" | "delivered" | "refused" | "failed" | "stopped";

// A step of our code that did not go on as asked: a package sent back, or work that failed for good (MVP §11).
type CodeOutcome = "sent back" | "failed for good";

// One mark of a flight's map; the list shows them as the flight's map in small.
export interface Mark {
  participant: Participant;
  outcome: Outcome | null;
  codeOutcome: CodeOutcome | null;
}

// The facts an active flight shows (#177; decisions of 21 December 2026, 2).
interface KeyFacts {
  flightId: string;
  pilotId: string;
  pilot: string;
  startedAt: string;
  stands: Stands;
}

// #177; MVP §1; IF-04
export type ListedFlight =
  | (KeyFacts & { active: true })
  | (KeyFacts & {
      active: false;
      aim: string | null;
      clientName: string | null;
      turns: number | null;
      modelCalls: number;
      flags: Flags;
      shape: Mark[];
    });

// A context part's size counts the characters of its content as recorded: a text's own, or else its JSON's.
interface PartSize {
  artifact: string;
  version: string;
  size: number;
}

// #178: one step of a flight, without the text of any context.
export interface FlightStep extends Mark {
  key: string;
  step: Step;
  attempt: string;
  turnIndex: number;
  retry: number;
  section: Section;
  stamp: Stamp | null;
  timing: { at: string; firstWordAt: string | null };
  parts: PartSize[] | null;
  voice: "client" | "simulator" | null;
  declaredHelp: boolean;
  undeclaredHelp: boolean;
  retryOf: string | null;
  // The steps of this flight that a model call's recorded parts name.
  given: string[];
  // The steps a step of our code or of the pilot comes straight after, in the order the Run Harness runs them.
  follows: string[];
  passedTo: string[];
  event: FlightEvent;
}

// #178: the flight's story in plain facts, the line above the map.
export interface FlightStory {
  pilot: string;
  aim: string | null;
  clientName: string | null;
  turns: number | null;
  ended: { onTheRuntimesProposal: boolean } | null;
  debriefCame: boolean;
  classification: OutcomeLabel | null;
  waits: { from: string; to: string; seconds: number }[];
}

interface BuiltViews {
  flightPackage: FlightPackage | null;
  qualityGateReports: QualityGateReport[];
  evaluationReports: EvaluationReport[];
  sessionEvidencePackage: SessionEvidencePackage | null;
}

interface OpenedFlight {
  facts: KeyFacts & { active: boolean };
  story: FlightStory;
  views: BuiltViews;
  steps: FlightStep[];
  // #180: the same flight read as the pilot lived it.
  conversation: ConversationReading;
}

export type FlightReading =
  | { kind: "no such flight" }
  | { kind: "closed while active"; facts: KeyFacts & { active: true } }
  | { kind: "open"; flight: OpenedFlight };

// #179
type StepReading =
  | { kind: "no such flight" }
  | { kind: "closed while active"; facts: KeyFacts & { active: true } }
  | { kind: "no such step" }
  | { kind: "open"; step: OpenedStep };

export interface BackOfficeReading {
  flights(): Promise<ListedFlight[]>;
  // MVP §1; DR-0026: an active flight opens only when the caller says so, after a deliberate step.
  flight(flightId: string, options: { openAnyway: boolean }): Promise<FlightReading>;
  // #179: one step whole, found by its place in recorded order (from 1) or by its key; its full context loads only here.
  step(flightId: string, which: number | string, options: { openAnyway: boolean }): Promise<StepReading>;
}

// pilot-directory.ts, `pilotsShown`
export type PilotsShown = () => Promise<ReadonlyMap<string, string>>;

// #178: how a pilot is shown, wherever the back office and its command show one.
const pilotShown = (shown: ReadonlyMap<string, string>, pilotId: string): string => shown.get(pilotId) ?? pilotId;

const of = <S extends Step>(record: FlightRecord, step: S) =>
  record.filter((e): e is Extract<FlightRecord[number], { step: S }> => e.step === step);

const has = (record: FlightRecord, step: Step) => record.some((e) => e.step === step);

type ModelEvent = Extract<FlightEvent, { step: keyof typeof MODEL_CALL_STEPS }>;
const isModelCall = (e: FlightEvent): e is ModelEvent => e.step in MODEL_CALL_STEPS;
const isUsed = (e: ModelEvent) => e.data.outcome === "accepted" || e.data.outcome === "delivered";

function refusalsOf(record: FlightRecord): Flags["refusals"] {
  const byComponent = new Map<LlmComponent, { refused: number; failed: number }>();
  for (const e of record) {
    if (!isModelCall(e)) continue;
    const { outcome, stamp } = e.data;
    if (outcome !== "refused" && outcome !== "failed") continue;
    const counts = byComponent.get(stamp.component) ?? { refused: 0, failed: 0 };
    counts[outcome] += 1;
    byComponent.set(stamp.component, counts);
  }
  return [...byComponent].map(([component, counts]) => ({ component, ...counts }));
}

const undeclaredTurns = (record: FlightRecord): number[] => {
  if (!has(record, "undeclared-help comparison")) return [];
  const { both, evaluatorOnly, analyzerOnly } = undeclaredHelpComparison(record);
  return [...new Set([...both, ...evaluatorOnly, ...analyzerOnly])].sort((a, b) => a - b);
};

function flagsOf(record: FlightRecord): Flags {
  const opened = of(record, "feedback opened");
  const disputes = opened.filter((e) => e.data.target.kind !== "flight").length;
  return {
    refusals: refusalsOf(record),
    sentBack: of(record, "quality gate report").filter((e) => e.data.verdict !== "approve").length,
    missingDebrief: has(record, "end flight") && !has(record, "debrief shown"),
    undeclaredHelp: undeclaredTurns(record),
    packageProblems: hasUsedReport(record) ? (evaluationReports(record).at(-1)?.packageProblems.length ?? 0) : 0,
    disputes,
    feedback: opened.length - disputes,
  };
}

const PILOT_STEPS: ReadonlySet<Step> = new Set<Step>([
  "request",
  "scene shown",
  "pilot message",
  "end flight",
  "consolidation closed",
  "debrief shown",
  "feedback opened",
  "pilot dispute turn",
  "talk ended",
  "debrief closed",
]);

const participantOf = (e: FlightEvent): Participant =>
  isModelCall(e) ? e.data.stamp.component : PILOT_STEPS.has(e.step) ? "pilot" : "our code";

const FAILED_FOR_GOOD: ReadonlySet<Step> = new Set<Step>([
  "preparation failed",
  "consolidation failed",
  "debrief failed",
  "decision failed",
  "session analyzer failed",
]);

function codeOutcomeOf(e: FlightEvent): CodeOutcome | null {
  if (FAILED_FOR_GOOD.has(e.step)) return "failed for good";
  if (e.step === "package loop exhausted") return "sent back";
  if (e.step === "quality gate report" && e.data.verdict !== "approve") return "sent back";
  if (e.step === "code checks" && e.data.checks.some((c) => !c.passed)) return "sent back";
  return null;
}

const markOf = (e: FlightEvent): Mark => ({
  participant: participantOf(e),
  outcome: isModelCall(e) ? e.data.outcome : null,
  codeOutcome: codeOutcomeOf(e),
});

// flight-record-store.ts, `summarizedFlights`
const LightContext = z.object({
  parts: z.array(z.object({ artifact: z.string(), version: z.string(), size: z.number() }).strict()),
});

function sectionsOf(record: FlightRecord): (at: number) => Section {
  const scene = record.findIndex((e) => e.step === "scene shown");
  const end = record.findIndex((e) => e.step === "end flight");
  return (at) => {
    if (scene === -1 || at < scene) return "before the flight";
    return end === -1 || at <= end ? "the conversation" : "after the flight";
  };
}

// The step or steps that a step of our code or of the pilot comes straight after, in the Run Harness's order:
// for each step, the steps it waits for, in the order tried; a step named in none follows the step before it.
const FOLLOWS: Partial<Record<Step, { after: Step[]; samePackage?: true }[]>> = {
  "practice brief": [{ after: ["request"] }],
  bundle: [{ after: ["practice brief"] }],
  "code checks": [{ after: ["package designer"], samePackage: true }],
  "quality gate report": [
    { after: ["package quality gate"], samePackage: true },
    { after: ["code checks"], samePackage: true },
  ],
  "package flown": [{ after: ["quality gate report"] }],
  "package loop exhausted": [{ after: ["quality gate report"] }],
  "scene shown": [{ after: ["package flown"] }],
  "pilot message": [{ after: ["runtime"] }],
  "end flight": [{ after: ["runtime"] }],
  "dropped declarations": [{ after: ["end flight"] }],
  "shared quotes": [{ after: ["consolidator"] }, { after: ["evaluator"] }],
  "session evidence package": [{ after: ["session analyzer"] }],
  "undeclared-help comparison": [{ after: ["session evidence package"] }, { after: ["evaluator"] }],
  "consolidation closed": [{ after: ["consolidator"] }],
  "debrief shown": [{ after: ["evaluator", "dispute decision"] }],
  "feedback opened": [{ after: ["debrief shown"] }],
  "debrief closed": [{ after: ["debrief shown", "consolidation closed"] }],
};

function followsOf(record: FlightRecord, at: number): FlightEvent[] {
  const e = record[at];
  if (e === undefined) return [];
  const before = record.slice(0, at);
  const done = (x: FlightEvent) => !isModelCall(x) || isUsed(x);
  const rules = FOLLOWS[e.step];
  if (rules === undefined) {
    const previous = before.findLast((x) => e.attempt !== "" && x.attempt === e.attempt) ?? before.at(-1);
    return previous === undefined ? [] : [previous];
  }
  return rules.flatMap(({ after, samePackage }) => {
    const found = before.findLast(
      (x) => after.includes(x.step) && done(x) && (samePackage !== true || x.attempt === e.attempt),
    );
    return found === undefined ? [] : [found];
  });
}

function stepOf(record: FlightRecord) {
  const sectionOf = sectionsOf(record);
  const undeclared = new Set(undeclaredTurns(record));
  const keys = new Set(record.map(keyOf));
  return (e: FlightEvent, at: number): FlightStep => {
    const model = isModelCall(e);
    const parts = model ? LightContext.parse(e.data.context).parts : null;
    const previous =
      model && e.retry > 0
        ? record
            .slice(0, at)
            .findLast((x) => x.step === e.step && x.attempt === e.attempt && x.turnIndex === e.turnIndex)
        : undefined;
    const turn = e.step === "runtime" ? RuntimeTurn.safeParse(e.data.output) : undefined;
    const move = turn?.success === true ? turn.data.move : null;
    return {
      key: keyOf(e),
      step: e.step,
      attempt: e.attempt,
      turnIndex: e.turnIndex,
      retry: e.retry,
      ...markOf(e),
      section: sectionOf(at),
      stamp: model ? e.data.stamp : null,
      timing: { at: e.at, firstWordAt: model ? (e.data.firstWordAt ?? null) : null },
      parts,
      voice: move?.voice ?? null,
      declaredHelp: move !== null && move.scaffold !== null,
      undeclaredHelp: e.step === "runtime" && e.data.outcome === "delivered" && undeclared.has(e.turnIndex),
      retryOf: previous === undefined ? null : keyOf(previous),
      given: parts === null ? [] : [...new Set(parts.map((p) => p.version).filter((v) => keys.has(v)))],
      follows: model ? [] : followsOf(record, at).map(keyOf),
      passedTo: [],
      event: e,
    };
  };
}

function stepsOf(record: FlightRecord): FlightStep[] {
  const steps = record.map(stepOf(record));
  const byKey = new Map(steps.map((s) => [s.key, s]));
  for (const s of steps) {
    for (const from of [...s.given, ...s.follows, ...(s.retryOf === null ? [] : [s.retryOf])]) {
      const source = byKey.get(from);
      if (source !== undefined && !source.passedTo.includes(s.key)) source.passedTo.push(s.key);
    }
  }
  return steps;
}

const usedCallAt = (record: FlightRecord, step: Step, attempt = "") =>
  record.some((e) => isModelCall(e) && e.step === step && e.attempt === attempt && isUsed(e));

function viewsOf(record: FlightRecord): BuiltViews {
  return {
    flightPackage: flownPackage(record),
    qualityGateReports: of(record, "quality gate report")
      .filter(
        (e) =>
          usedCallAt(record, "package quality gate", e.attempt) &&
          record.some((c) => c.step === "code checks" && c.attempt === e.attempt),
      )
      .map((e) => qualityGateReport(record, e.attempt)),
    evaluationReports: hasUsedReport(record) ? evaluationReports(record) : [],
    sessionEvidencePackage:
      has(record, "session evidence package") && usedCallAt(record, "session analyzer")
        ? sessionEvidencePackage(record)
        : null,
  };
}

const briefOf = (record: FlightRecord) => of(record, "practice brief")[0]?.data;

function storyOf(record: FlightRecord, pilot: string): FlightStory {
  const brief = briefOf(record);
  const onProposal = endProposalOpenAtEnd(record);
  return {
    pilot,
    aim: brief?.aim ?? null,
    clientName: brief?.scenarioVariationConstraints.simulatedClientName ?? null,
    turns: has(record, "package flown") ? deliveredTurns(record).length : null,
    ended: onProposal === null ? null : { onTheRuntimesProposal: onProposal },
    debriefCame: has(record, "debrief shown"),
    classification: hasUsedReport(record) ? (evaluationReports(record).at(-1)?.classification.label ?? null) : null,
    waits: waits(record),
  };
}

function factsOf(record: FlightRecord, shown: ReadonlyMap<string, string>): KeyFacts {
  const request = of(record, "request")[0];
  if (request === undefined) throw new Error("a flight in the record has no request");
  return {
    flightId: request.flightId,
    pilotId: request.pilotId,
    pilot: pilotShown(shown, request.pilotId),
    startedAt: request.at,
    stands: standsOf(new Set(record.map((e) => e.step))),
  };
}

function listed(record: FlightRecord, shown: ReadonlyMap<string, string>): ListedFlight {
  const facts = factsOf(record, shown);
  if (isActiveFlight(record)) return { ...facts, active: true };
  const brief = briefOf(record);
  return {
    ...facts,
    active: false,
    aim: brief?.aim ?? null,
    clientName: brief?.scenarioVariationConstraints.simulatedClientName ?? null,
    turns: has(record, "package flown") ? deliveredTurns(record).length : null,
    modelCalls: record.filter(isModelCall).length,
    flags: flagsOf(record),
    shape: record.map(markOf),
  };
}

// ADR 0002; #176
export function backOfficeReading({
  store,
  shownPilots,
}: {
  store: FlightRecordStore;
  shownPilots: PilotsShown;
}): BackOfficeReading {
  return {
    flights: async () => {
      const shown = await shownPilots();
      return (await store.summarizedFlights()).map((record) => listed(record, shown)).reverse();
    },
    flight: async (flightId, { openAnyway }) => {
      const [record] = await store.summarizedFlights({ flightId });
      if (record === undefined) return { kind: "no such flight" };
      const facts = factsOf(record, await shownPilots());
      if (isActiveFlight(record) && !openAnyway)
        return { kind: "closed while active", facts: { ...facts, active: true } };
      return {
        kind: "open",
        flight: {
          facts: { ...facts, active: isActiveFlight(record) },
          story: storyOf(record, facts.pilot),
          views: viewsOf(record),
          steps: stepsOf(record),
          conversation: conversationReading(record),
        },
      };
    },
    step: async (flightId, which, { openAnyway }) => {
      const [record] = await store.summarizedFlights({ flightId });
      if (record === undefined) return { kind: "no such flight" };
      const facts = factsOf(record, await shownPilots());
      if (isActiveFlight(record) && !openAnyway)
        return { kind: "closed while active", facts: { ...facts, active: true } };
      const steps = stepsOf(record);
      const at = typeof which === "number" ? which - 1 : steps.findIndex((s) => s.key === which);
      const light = steps[at];
      if (light === undefined) return { kind: "no such step" };
      const whole = async (e: FlightEvent) => {
        const read = await store.eventAt(e.pilotId, e);
        if (read === undefined) throw new Error("a step of the flight is not in the record");
        return read;
      };
      const before = callBefore(steps, at);
      return {
        kind: "open",
        step: openedStep({
          record,
          steps,
          at,
          event: await whole(light.event),
          before: before === undefined ? undefined : await whole(before.event),
          built: viewsOf(record),
        }),
      };
    },
  };
}

// The back office and its command read through this one reading (#176, *The command*).
export const backOfficeReadingOf = (database: NodePgDatabase): BackOfficeReading =>
  backOfficeReading({
    store: flightRecordStore(database),
    shownPilots: async () => pilotsShown(database, await accountNames(database)),
  });
