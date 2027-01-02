import { z } from "zod/v4";
import type { EvaluationReport, OutcomeLabel } from "@/authored/evaluation-report.schema";
import type { FlightPackage } from "@/authored/flight-package.schema";
import {
  KEY_PARTS,
  keyOf,
  STEP_KINDS,
  type FlightEvent,
  type FlightRecord,
  type Step,
} from "@/authored/flight-record.schema";
import type { QualityGateReport } from "@/authored/quality-gate-report.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import type { SessionEvidencePackage } from "@/authored/session-evidence-package.schema";
import type { LlmComponent, Stamp } from "@/authored/stamp.schema";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  acrossFlights,
  packageProblemRecorded,
  type AcrossFlights,
  type AcrossFlightsServices,
} from "./back-office-across-flights";
import { conversationReading, type ConversationReading } from "./back-office-conversation";
import { analysisReading, type AnalysisReading } from "./back-office-analysis";
import { callBefore, openedStep, type OpenedStep } from "./back-office-step";
import { loadAuthoredTexts } from "./authored-texts";
import { standsOf, type Stands } from "./flight-counts";
import type { Participant, Section } from "./flight-participants";
import { flightRecordStore } from "./flight-record-store";
import {
  deliveredTurns,
  endProposalOpenAtEnd,
  evaluationReports,
  eventsOf,
  flownPackage,
  hasStep,
  isModelCall,
  isUsed,
  onEachPreparation,
  onItsOwnPreparations,
  onStandingPreparation,
  qualityGateReport,
  sessionEvidencePackage,
  standingPreparation,
  undeclaredHelpComparison,
  waits,
} from "./flight-record-views";
import { loadModels } from "./models";
import { pilotDirectory, pilotsShown, type PilotsShown } from "./pilot-directory";
import { hasUsedReport } from "./post-flight-job";
import { notOk, notOkWith, ok } from "./result";
import { isClosedInTheBackOffice } from "./screen-state";
import { accountNames } from "./sign-in/better-auth-sign-in";

export interface Flags {
  refusals: { component: LlmComponent; refused: number; failed: number }[];
  sentBack: number;
  missingDebrief: boolean;
  undeclaredHelp: number[];
  packageProblem: boolean;
  disputes: number;
  feedback: number;
}

type Outcome = "accepted" | "delivered" | "refused" | "failed" | "stopped";

// MVP §11
type CodeOutcome = "sent back" | "failed for good";

export interface Mark {
  participant: Participant;
  outcome: Outcome | null;
  codeOutcome: CodeOutcome | null;
}

// #177
interface KeyFacts {
  flightId: string;
  pilotId: string;
  pilot: string;
  startedAt: string;
  stands: Stands;
}

// #177; MVP §1; IF-04
export type ListedFlight =
  | (KeyFacts & { closed: true })
  | (KeyFacts & {
      closed: false;
      aim: string | null;
      clientName: string | null;
      turns: number | null;
      modelCalls: number;
      flags: Flags;
      shape: Mark[];
    });

interface PartSize {
  artifact: string;
  version: string;
  size: number;
}

// #178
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
  // ADR 0003
  packageNumber: number | null;
  given: string[];
  follows: string[];
  passedTo: string[];
  event: FlightEvent;
}

// #178; MVP §11, *The Run Harness*
export interface PreparedPackage {
  number: number;
  result: "flown" | "approved" | "sent back" | "not finished";
  steps: string[];
  designerTurns: { turnIndex: number; tries: string[] }[];
}

// #178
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

// #181
export interface FlightNote {
  key: string;
  flightId: string;
  number: number;
  writtenBy: string;
  text: string;
  at: string;
  on: { kind: "the flight" } | { kind: "a step"; key: string; number: number };
}

// #181; #177
type ListedNote =
  | (FlightNote & { closed: false; pilot: string })
  | (Pick<FlightNote, "key" | "flightId" | "number" | "writtenBy" | "at"> & { closed: true; pilot: string });

// #181
interface NewNote {
  writtenBy: string;
  text: string;
  on: number | string | null;
  number?: number;
}

// #178; MVP §1; DR-0026
type NotOpened = { kind: "no such flight" } | { kind: "closed"; facts: KeyFacts & { closed: true } };

type NoteWriting =
  | NotOpened
  | { kind: "no such step" }
  | { kind: "not written"; reasons: string[] }
  | { kind: "written"; note: FlightNote };

interface OpenedFlight {
  facts: KeyFacts & { closed: boolean };
  // #181
  notes: FlightNote[];
  nextNote: number;
  story: FlightStory;
  views: BuiltViews;
  steps: FlightStep[];
  packages: PreparedPackage[];
  // #180
  conversation: ConversationReading;
  // #203
  analysis: AnalysisReading;
}

export type FlightReading = NotOpened | { kind: "open"; flight: OpenedFlight };

// #179
type StepReading = NotOpened | { kind: "no such step" } | { kind: "open"; step: OpenedStep };

export interface BackOfficeReading {
  flights(): Promise<ListedFlight[]>;
  // MVP §1; DR-0026
  flight(flightId: string, options: { openAnyway: boolean }): Promise<FlightReading>;
  // #179
  step(flightId: string, which: number | string, options: { openAnyway: boolean }): Promise<StepReading>;
  // #181
  notes(): Promise<ListedNote[]>;
  // #181
  addNote(flightId: string, note: NewNote, options: { openAnyway: boolean }): Promise<NoteWriting>;
}

// #178
const pilotShown = (shown: ReadonlyMap<string, string>, pilotId: string): string => shown.get(pilotId) ?? pilotId;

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
  if (!hasStep(record, "undeclared-help comparison")) return [];
  const { both, evaluatorOnly, analyzerOnly } = undeclaredHelpComparison(record);
  return [...new Set([...both, ...evaluatorOnly, ...analyzerOnly])].sort((a, b) => a - b);
};

function flagsOf(record: FlightRecord): Flags {
  const own = onItsOwnPreparations(record);
  const opened = eventsOf(record, "feedback opened");
  const disputes = opened.filter((e) => e.data.target.kind !== "flight").length;
  return {
    refusals: refusalsOf(own),
    sentBack: eventsOf(own, "quality gate report").filter((e) => e.data.verdict !== "approve").length,
    missingDebrief: hasStep(record, "end flight") && !hasStep(record, "debrief shown"),
    undeclaredHelp: undeclaredTurns(record),
    packageProblem: packageProblemRecorded(record),
    disputes,
    feedback: opened.length - disputes,
  };
}

const participantOf = (e: FlightEvent): Participant =>
  isModelCall(e) ? e.data.stamp.component : STEP_KINDS[e.step].by === "the pilot" ? "pilot" : "our code";

function codeOutcomeOf(e: FlightEvent): CodeOutcome | null {
  if (STEP_KINDS[e.step].failedForGood === true) return "failed for good";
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

const FOLLOWS: Partial<Record<Step, Step[][]>> = {
  request: [],
  "practice brief": [["request"]],
  "preparation chosen": [["practice brief"]],
  "preparation opened": [["preparation chosen"]],
  bundle: [["practice brief"]],
  "code checks": [["package designer"]],
  "quality gate report": [["package quality gate"], ["code checks"]],
  "package flown": [["quality gate report"]],
  "package loop exhausted": [["quality gate report"]],
  "scene shown": [["package flown"]],
  "pilot message": [["runtime"]],
  "end flight": [["runtime"]],
  "dropped declarations": [["end flight"]],
  "shared quotes": [["consolidator"], ["evaluator"]],
  "session evidence package": [["session analyzer"]],
  "undeclared-help comparison": [["session evidence package"], ["evaluator"]],
  "consolidation closed": [["consolidator"]],
  "debrief shown": [["evaluator", "dispute decision"]],
  "feedback opened": [["debrief shown"]],
  "debrief closed": [["debrief shown", "consolidation closed"]],
};

const FOLLOWS_IN_A_PREPARATION: Step[][] = [["preparation opened"]];

type PackagePlace = Pick<FlightEvent, "preparationId" | "attempt">;

const samePlace = (a: PackagePlace, b: PackagePlace) => a.preparationId === b.preparationId && a.attempt === b.attempt;

function followsOf(record: FlightRecord, at: number): FlightEvent[] {
  const e = record[at];
  if (e === undefined) return [];
  const before = record.slice(0, at);
  const done = (x: FlightEvent) => !isModelCall(x) || isUsed(x);
  const ofItsPreparation = e.step === "practice brief" && e.preparationId !== undefined;
  const rules = ofItsPreparation ? FOLLOWS_IN_A_PREPARATION : FOLLOWS[e.step];
  if (rules === undefined) {
    const previous = before.findLast((x) => e.attempt !== "" && samePlace(x, e)) ?? before.at(-1);
    return previous === undefined ? [] : [previous];
  }
  const samePackage = KEY_PARTS[e.step].attempt === "package";
  return rules.flatMap((after) => {
    const found = before.findLast((x) => after.includes(x.step) && done(x) && (!samePackage || samePlace(x, e)));
    return found === undefined ? [] : [found];
  });
}

function packagePlaces(record: FlightRecord): PackagePlace[] {
  const places: PackagePlace[] = [];
  for (const e of record)
    if (KEY_PARTS[e.step].attempt === "package" && packageNumberOf(places, e) === null)
      places.push({ preparationId: e.preparationId, attempt: e.attempt });
  return places;
}

function packageNumberOf(places: readonly PackagePlace[], e: FlightEvent): number | null {
  if (KEY_PARTS[e.step].attempt !== "package") return null;
  const at = places.findIndex((p) => samePlace(p, e));
  return at === -1 ? null : at + 1;
}

function stepOf(record: FlightRecord) {
  const sectionOf = sectionsOf(record);
  const undeclared = new Set(undeclaredTurns(record));
  const keys = new Set(record.map(keyOf));
  const packages = packagePlaces(record);
  return (e: FlightEvent, at: number): FlightStep => {
    const model = isModelCall(e);
    const parts = model ? LightContext.parse(e.data.context).parts : null;
    const previous =
      model && e.retry > 0
        ? record.slice(0, at).findLast((x) => x.step === e.step && samePlace(x, e) && x.turnIndex === e.turnIndex)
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
      packageNumber: packageNumberOf(packages, e),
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

function packagesOf(record: FlightRecord): PreparedPackage[] {
  const flown = eventsOf(record, "package flown")[0]?.data.packageAttempt;
  const standing = standingPreparation(record);
  return packagePlaces(record).map(({ preparationId, attempt }, at) => {
    const events = record.filter(
      (e) => KEY_PARTS[e.step].attempt === "package" && samePlace(e, { preparationId, attempt }),
    );
    const turns = eventsOf(events, "package designer");
    const [report] = eventsOf(events, "quality gate report");
    const isFlown = preparationId === standing && attempt === flown;
    return {
      number: at + 1,
      result: isFlown
        ? "flown"
        : report === undefined
          ? "not finished"
          : report.data.verdict === "approve"
            ? "approved"
            : "sent back",
      steps: events.map(keyOf),
      designerTurns: [...new Set(turns.map((e) => e.turnIndex))].map((turnIndex) => ({
        turnIndex,
        tries: turns.filter((e) => e.turnIndex === turnIndex).map(keyOf),
      })),
    };
  });
}

const usedCallAt = (record: FlightRecord, step: Step, attempt = "") =>
  record.some((e) => isModelCall(e) && e.step === step && e.attempt === attempt && isUsed(e));

function viewsOf(record: FlightRecord): BuiltViews {
  return {
    flightPackage: flownPackage(onStandingPreparation(record)),
    qualityGateReports: onEachPreparation(record).flatMap((prepared) =>
      eventsOf(prepared, "quality gate report")
        .filter(
          (e) =>
            usedCallAt(prepared, "package quality gate", e.attempt) &&
            prepared.some((c) => c.step === "code checks" && c.attempt === e.attempt),
        )
        .map((e) => qualityGateReport(prepared, e.attempt)),
    ),
    evaluationReports: hasUsedReport(record) ? evaluationReports(record) : [],
    sessionEvidencePackage:
      hasStep(record, "session evidence package") && usedCallAt(record, "session analyzer")
        ? sessionEvidencePackage(record)
        : null,
  };
}

function flightAtAGlance(record: FlightRecord): Pick<FlightStory, "aim" | "clientName" | "turns"> {
  const brief = eventsOf(onStandingPreparation(record), "practice brief").at(-1)?.data;
  return {
    aim: brief?.aim ?? null,
    clientName: brief?.scenarioVariationConstraints.simulatedClientName ?? null,
    turns: hasStep(record, "package flown") ? deliveredTurns(record).length : null,
  };
}

function storyOf(record: FlightRecord, pilot: string): FlightStory {
  const onProposal = endProposalOpenAtEnd(record);
  return {
    pilot,
    ...flightAtAGlance(record),
    ended: onProposal === null ? null : { onTheRuntimesProposal: onProposal },
    debriefCame: hasStep(record, "debrief shown"),
    classification: hasUsedReport(record) ? (evaluationReports(record).at(-1)?.classification.label ?? null) : null,
    waits: waits(record),
  };
}

function factsOf(record: FlightRecord, shown: ReadonlyMap<string, string>): KeyFacts {
  const began = eventsOf(record, "request")[0] ?? record[0];
  if (began === undefined) throw new Error("a flight in the record has no event");
  return {
    flightId: began.flightId,
    pilotId: began.pilotId,
    pilot: pilotShown(shown, began.pilotId),
    startedAt: began.at,
    stands: standsOf(new Set(record.map((e) => e.step))),
  };
}

function listedFlight(record: FlightRecord, shown: ReadonlyMap<string, string>): ListedFlight {
  const facts = factsOf(record, shown);
  if (isClosedInTheBackOffice(record)) return { ...facts, closed: true };
  return {
    ...facts,
    closed: false,
    ...flightAtAGlance(record),
    modelCalls: onItsOwnPreparations(record).filter(isModelCall).length,
    flags: flagsOf(record),
    shape: stepsAndNotes(record).steps.map(markOf),
  };
}

type NoteEvent = Extract<FlightEvent, { step: "note" }>;
const isNote = (e: FlightEvent): e is NoteEvent => e.step === "note";

// #181
const stepsAndNotes = (record: FlightRecord) => ({
  steps: record.filter((e) => !isNote(e)),
  notes: record.filter(isNote),
});

function notesOf(record: FlightRecord): FlightNote[] {
  const { steps, notes } = stepsAndNotes(record);
  const numberOf = new Map(steps.map((e, i) => [keyOf(e), i + 1]));
  return notes
    .map((e) => {
      const { on } = e.data;
      const key = on === "the flight" ? null : keyOf(on);
      return {
        key: keyOf(e),
        flightId: e.flightId,
        number: Number(e.attempt),
        writtenBy: e.data.writtenBy,
        text: e.data.text,
        at: e.at,
        on:
          key === null
            ? { kind: "the flight" as const }
            : { kind: "a step" as const, key, number: numberOf.get(key) ?? 0 },
      };
    })
    .sort((a, b) => a.number - b.number);
}

const nextNoteOf = (record: FlightRecord) => Math.max(0, ...record.filter(isNote).map((e) => Number(e.attempt))) + 1;

// ADR 0002; #176
export function backOfficeReading({
  store,
  shownPilots,
  clockAndIds,
  texts,
  models,
}: Pick<AcrossFlightsServices, "store" | "shownPilots" | "clockAndIds" | "texts" | "models">): BackOfficeReading {
  return {
    flights: async () => {
      const shown = await shownPilots();
      return (await store.summarizedFlights()).map((record) => listedFlight(record, shown)).reverse();
    },
    notes: async () => {
      const shown = await shownPilots();
      return (await store.summarizedFlights())
        .flatMap((record): ListedNote[] => {
          const pilot = factsOf(record, shown).pilot;
          return notesOf(record).map((note) =>
            isClosedInTheBackOffice(record)
              ? {
                  closed: true,
                  pilot,
                  key: note.key,
                  flightId: note.flightId,
                  number: note.number,
                  writtenBy: note.writtenBy,
                  at: note.at,
                }
              : { ...note, closed: false, pilot },
          );
        })
        .sort((a, b) => (a.at === b.at ? b.number - a.number : a.at < b.at ? 1 : -1));
    },
    addNote: async (flightId, { writtenBy, text, on, number }, { openAnyway }) => {
      const unwritten: Exclude<NoteWriting, { kind: "written" } | { kind: "not written" }>[] = [];
      const written = await store.appendTo(flightId, (record) => {
        const [first] = record;
        if (first === undefined) {
          unwritten.push({ kind: "no such flight" });
          return notOk("no such flight");
        }
        if (isClosedInTheBackOffice(record) && !openAnyway) {
          unwritten.push({ kind: "closed", facts: { ...factsOf(record, new Map()), closed: true } });
          return notOk("closed");
        }
        const { steps } = stepsAndNotes(record);
        const step = on === null ? null : typeof on === "number" ? steps[on - 1] : steps.find((e) => keyOf(e) === on);
        if (step === undefined) {
          unwritten.push({ kind: "no such step" });
          return notOk("no such step");
        }
        const next = nextNoteOf(record);
        if (number !== undefined && number !== next)
          return notOkWith([`note ${String(number)} is taken: this flight's next note is ${String(next)}`]);
        return ok({
          flightId,
          step: "note" as const,
          attempt: String(next),
          turnIndex: 0,
          retry: 0,
          pilotId: first.pilotId,
          at: clockAndIds.now(),
          data: {
            writtenBy,
            text,
            on:
              step === null
                ? ("the flight" as const)
                : {
                    flightId,
                    ...(step.preparationId === undefined ? {} : { preparationId: step.preparationId }),
                    step: step.step,
                    attempt: step.attempt,
                    turnIndex: step.turnIndex,
                    retry: step.retry,
                  },
          },
        });
      });
      const [why] = unwritten;
      if (why !== undefined) {
        if (why.kind !== "closed") return why;
        const shown = await shownPilots();
        return { ...why, facts: { ...why.facts, pilot: pilotShown(shown, why.facts.pilotId) } };
      }
      if (!written.ok) return { kind: "not written", reasons: written.reasons };
      const [record] = await store.summarizedFlights({ flightId });
      const note = notesOf(record ?? []).find((n) => n.key === keyOf(written.value));
      if (note === undefined) throw new Error("a note written is not in the record");
      return { kind: "written", note };
    },
    flight: async (flightId, { openAnyway }) => {
      const [record] = await store.summarizedFlights({ flightId });
      if (record === undefined) return { kind: "no such flight" };
      const facts = factsOf(record, await shownPilots());
      if (isClosedInTheBackOffice(record) && !openAnyway) return { kind: "closed", facts: { ...facts, closed: true } };
      const { steps } = stepsAndNotes(record);
      const notes = notesOf(record);
      const views = viewsOf(steps);
      return {
        kind: "open",
        flight: {
          facts: { ...facts, closed: isClosedInTheBackOffice(record) },
          notes,
          nextNote: nextNoteOf(record),
          story: storyOf(steps, facts.pilot),
          views,
          steps: stepsOf(steps),
          packages: packagesOf(steps),
          conversation: conversationReading(steps, notes),
          analysis: analysisReading({ texts, models }, steps, views.sessionEvidencePackage, clockAndIds.now()),
        },
      };
    },
    step: async (flightId, which, { openAnyway }) => {
      const [record] = await store.summarizedFlights({ flightId });
      if (record === undefined) return { kind: "no such flight" };
      const facts = factsOf(record, await shownPilots());
      if (isClosedInTheBackOffice(record) && !openAnyway) return { kind: "closed", facts: { ...facts, closed: true } };
      const { steps: events } = stepsAndNotes(record);
      const steps = stepsOf(events);
      const at = typeof which === "number" ? which - 1 : steps.findIndex((s) => s.key === which);
      const found = steps[at];
      if (found === undefined) return { kind: "no such step" };
      const readWhole = async (e: FlightEvent) => {
        const read = await store.eventAt(e.pilotId, e);
        if (read === undefined) throw new Error("a step of the flight is not in the record");
        return read;
      };
      const before = callBefore(steps, at);
      return {
        kind: "open",
        step: openedStep({
          record: onStandingPreparation(events),
          steps,
          at,
          event: await readWhole(found.event),
          before: before === undefined ? undefined : await readWhole(before.event),
          built: viewsOf(events),
        }),
      };
    },
  };
}

export type { Count, CountGroup, CountRow, Outstanding, QuotedCriterion } from "./back-office-across-flights";
export type {
  AnalysisReading,
  EntryKey,
  FlightAnalysis,
  InterpretationEntry,
  ObservationEntry,
  Passage,
  Quote,
  SingleTurnEntry,
} from "./back-office-analysis";
export { quotedEntries } from "./back-office-analysis";
export type { ConversationReading, Ending, Fold, TurnMark, ConversationTurn, Place } from "./back-office-conversation";
export type { ComparedPart, Link, OpenedStep } from "./back-office-step";
export { foundIn, whoWasGivenWhat } from "./back-office-step";

export interface BackOffice extends BackOfficeReading, AcrossFlights {}

// #176, *The command*
export function backOfficeOf(
  database: NodePgDatabase,
  {
    clockAndIds,
    pilotAddresses,
    queue,
  }: Pick<AcrossFlightsServices, "clockAndIds" | "queue"> & { pilotAddresses: readonly string[] },
): BackOffice {
  const store = flightRecordStore(database);
  const shownPilots: PilotsShown = async () => pilotsShown(database, await accountNames(database));
  const texts = loadAuthoredTexts();
  const models = loadModels();
  return {
    ...backOfficeReading({ store, shownPilots, clockAndIds, texts, models }),
    ...acrossFlights({
      store,
      shownPilots,
      texts,
      models,
      clockAndIds,
      pilots: pilotDirectory(database, clockAndIds, pilotAddresses),
      queue,
    }),
  };
}
