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
import { acrossFlights, type AcrossFlights, type AcrossFlightsServices } from "./back-office-across-flights";
import { conversationReading, type ConversationReading } from "./back-office-conversation";
import { callBefore, openedStep, type OpenedStep } from "./back-office-step";
import { loadAuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { standsOf, type Stands } from "./flight-counts";
import type { Participant, Section } from "./flight-participants";
import { flightRecordStore, type FlightRecordStore } from "./flight-record-store";
import {
  deliveredTurns,
  endProposalOpenAtEnd,
  evaluationReports,
  eventsOf,
  flownPackage,
  hasStep,
  isModelCall,
  isUsed,
  qualityGateReport,
  sessionEvidencePackage,
  undeclaredHelpComparison,
  waits,
} from "./flight-record-views";
import { modelsOf } from "./models";
import { pilotDirectory, pilotsShown, type PilotsShown } from "./pilot-directory";
import { hasUsedReport } from "./post-flight-job";
import { notOk, notOkWith, ok } from "./result";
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

// #181: a note the design team wrote, on the whole flight or on one step of it, by its number on the map.
export interface FlightNote {
  key: string;
  flightId: string;
  number: number;
  writtenBy: string;
  text: string;
  at: string;
  on: { kind: "the flight" } | { kind: "a step"; key: string; number: number };
}

// #181: every note across flights; an active flight's notes withhold their text and step (decisions of 21 December 2026, 2).
type ListedNote =
  | (FlightNote & { active: false; pilot: string })
  | (Pick<FlightNote, "key" | "flightId" | "number" | "writtenBy" | "at"> & { active: true; pilot: string });

// #181: a note to write. `on` is a step's number on the map or its key, or null for the whole flight;
// `number` is the note's number the writer's form was opened with, so a double submit writes one note.
interface NewNote {
  writtenBy: string;
  text: string;
  on: number | string | null;
  number?: number;
}

// #178; MVP §1; DR-0026
type NotOpened = { kind: "no such flight" } | { kind: "closed while active"; facts: KeyFacts & { active: true } };

type NoteWriting =
  | NotOpened
  | { kind: "no such step" }
  | { kind: "not written"; reasons: string[] }
  | { kind: "written"; note: FlightNote };

interface OpenedFlight {
  facts: KeyFacts & { active: boolean };
  // #181: the flight's notes, oldest first, and the number the next one takes.
  notes: FlightNote[];
  nextNote: number;
  story: FlightStory;
  views: BuiltViews;
  steps: FlightStep[];
  // #180: the same flight read as the pilot lived it.
  conversation: ConversationReading;
}

export type FlightReading = NotOpened | { kind: "open"; flight: OpenedFlight };

// #179
type StepReading = NotOpened | { kind: "no such step" } | { kind: "open"; step: OpenedStep };

export interface BackOfficeReading {
  flights(): Promise<ListedFlight[]>;
  // MVP §1; DR-0026: an active flight opens only when the caller says so, after a deliberate step.
  flight(flightId: string, options: { openAnyway: boolean }): Promise<FlightReading>;
  // #179: one step whole, found by its place in recorded order (from 1) or by its key; its full context loads only here.
  step(flightId: string, which: number | string, options: { openAnyway: boolean }): Promise<StepReading>;
  // #181: every note, newest first.
  notes(): Promise<ListedNote[]>;
  // #181: one note, written under the flight's lock at the next free number; never edited.
  addNote(flightId: string, note: NewNote, options: { openAnyway: boolean }): Promise<NoteWriting>;
}

// #178: how a pilot is shown, wherever the back office and its command show one.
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
  const opened = eventsOf(record, "feedback opened");
  const disputes = opened.filter((e) => e.data.target.kind !== "flight").length;
  return {
    refusals: refusalsOf(record),
    sentBack: eventsOf(record, "quality gate report").filter((e) => e.data.verdict !== "approve").length,
    missingDebrief: hasStep(record, "end flight") && !hasStep(record, "debrief shown"),
    undeclaredHelp: undeclaredTurns(record),
    packageProblems: hasUsedReport(record) ? (evaluationReports(record).at(-1)?.packageProblems.length ?? 0) : 0,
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

// The step or steps that a step of our code or of the pilot comes straight after, in the Run Harness's order:
// for each step, the steps it waits for, in the order tried; a step named in none follows the step before it.
const FOLLOWS: Partial<Record<Step, Step[][]>> = {
  "practice brief": [["request"]],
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
  const samePackage = KEY_PARTS[e.step].attempt === "package";
  return rules.flatMap((after) => {
    const found = before.findLast(
      (x) => after.includes(x.step) && done(x) && (!samePackage || x.attempt === e.attempt),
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
    qualityGateReports: eventsOf(record, "quality gate report")
      .filter(
        (e) =>
          usedCallAt(record, "package quality gate", e.attempt) &&
          record.some((c) => c.step === "code checks" && c.attempt === e.attempt),
      )
      .map((e) => qualityGateReport(record, e.attempt)),
    evaluationReports: hasUsedReport(record) ? evaluationReports(record) : [],
    sessionEvidencePackage:
      hasStep(record, "session evidence package") && usedCallAt(record, "session analyzer")
        ? sessionEvidencePackage(record)
        : null,
  };
}

function flightAtAGlance(record: FlightRecord): Pick<FlightStory, "aim" | "clientName" | "turns"> {
  const brief = eventsOf(record, "practice brief")[0]?.data;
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
  const request = eventsOf(record, "request")[0];
  if (request === undefined) throw new Error("a flight in the record has no request");
  return {
    flightId: request.flightId,
    pilotId: request.pilotId,
    pilot: pilotShown(shown, request.pilotId),
    startedAt: request.at,
    stands: standsOf(new Set(record.map((e) => e.step))),
  };
}

function listedFlight(record: FlightRecord, shown: ReadonlyMap<string, string>): ListedFlight {
  const facts = factsOf(record, shown);
  if (isActiveFlight(record)) return { ...facts, active: true };
  return {
    ...facts,
    active: false,
    ...flightAtAGlance(record),
    modelCalls: record.filter(isModelCall).length,
    flags: flagsOf(record),
    shape: stepsAndNotes(record).steps.map(markOf),
  };
}

type NoteEvent = Extract<FlightEvent, { step: "note" }>;
const isNote = (e: FlightEvent): e is NoteEvent => e.step === "note";

// #181: a flight's notes stand beside its steps and are none of them, so a note never moves a step's number.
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
}: {
  store: FlightRecordStore;
  shownPilots: PilotsShown;
  clockAndIds: ClockAndIds;
}): BackOfficeReading {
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
            isActiveFlight(record)
              ? {
                  active: true,
                  pilot,
                  key: note.key,
                  flightId: note.flightId,
                  number: note.number,
                  writtenBy: note.writtenBy,
                  at: note.at,
                }
              : { ...note, active: false, pilot },
          );
        })
        .sort((a, b) => (a.at === b.at ? b.number - a.number : a.at < b.at ? 1 : -1));
    },
    addNote: async (flightId, { writtenBy, text, on, number }, { openAnyway }) => {
      const unwritten: Exclude<NoteWriting, { kind: "written" } | { kind: "not written" }>[] = [];
      const written = await store.appendTo(flightId, (record) => {
        const request = eventsOf(record, "request")[0];
        if (request === undefined) {
          unwritten.push({ kind: "no such flight" });
          return notOk("no such flight");
        }
        if (isActiveFlight(record) && !openAnyway) {
          unwritten.push({ kind: "closed while active", facts: { ...factsOf(record, new Map()), active: true } });
          return notOk("closed while active");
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
          pilotId: request.pilotId,
          at: clockAndIds.now(),
          data: {
            writtenBy,
            text,
            on:
              step === null
                ? ("the flight" as const)
                : {
                    flightId,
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
        if (why.kind !== "closed while active") return why;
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
      if (isActiveFlight(record) && !openAnyway)
        return { kind: "closed while active", facts: { ...facts, active: true } };
      const { steps } = stepsAndNotes(record);
      const notes = notesOf(record);
      return {
        kind: "open",
        flight: {
          facts: { ...facts, active: isActiveFlight(record) },
          notes,
          nextNote: nextNoteOf(record),
          story: storyOf(steps, facts.pilot),
          views: viewsOf(steps),
          steps: stepsOf(steps),
          conversation: conversationReading(steps, notes),
        },
      };
    },
    step: async (flightId, which, { openAnyway }) => {
      const [record] = await store.summarizedFlights({ flightId });
      if (record === undefined) return { kind: "no such flight" };
      const facts = factsOf(record, await shownPilots());
      if (isActiveFlight(record) && !openAnyway)
        return { kind: "closed while active", facts: { ...facts, active: true } };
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
          record: events,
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
  return {
    ...backOfficeReading({ store, shownPilots, clockAndIds }),
    ...acrossFlights({
      store,
      shownPilots,
      texts,
      models: modelsOf(texts),
      clockAndIds,
      pilots: pilotDirectory(database, clockAndIds, pilotAddresses),
      queue,
    }),
  };
}
