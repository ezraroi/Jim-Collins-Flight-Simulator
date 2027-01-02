import type { BundleEntry } from "@/authored/collins-evidence-bundle.schema";
import type { CollinsResponse } from "@/authored/collins-response.schema";
import type { Evidence } from "@/authored/evaluation-report.schema";
import type { FlightRecord } from "@/authored/flight-record.schema";
import type { RuntimeMove } from "@/authored/runtime-move.schema";
import type { RecordedSessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import type {
  AssistanceProfileEntry,
  FactFinding,
  SessionEvidencePackage,
} from "@/authored/session-evidence-package.schema";
import type { TurnPlace } from "./back-office-conversation";
import type { FlightNote } from "./back-office-notes";
import { shownTurnEvents } from "./conversation";
import {
  deliveredTurns,
  evaluationReports,
  eventsOf,
  flownPackage,
  hasStep,
  onStandingPreparation,
  sessionAnalyzerOutput,
  undeclaredHelpComparison,
} from "./flight-record-views";
import { hasUsedReport } from "./post-flight-job";
import { quoteSpans, type Span } from "./quote-occurs-in";
import { NO_FLIGHT_STEPS } from "./screen-state";
import { stampNow, type SessionAnalyzerServices } from "./session-analyzer";
import { sessionAnalyzerStands } from "./session-analyzer-stands";
import { findingsOn, lastDeclaredIn, sectionNamed } from "./session-evidence-checks";

// session-analyzer-output.schema.ts; `evaluatorOnly`, session-evidence-package.schema.ts
type EntryList = Exclude<keyof RecordedSessionAnalyzerOutput, "collinsClaims"> | "evaluatorOnly";
export type EntryKey = `${EntryList}:${string}`;

interface QuotedTurn {
  place: TurnPlace;
  turnIndex: number;
  speaker: "client" | "simulator" | "pilot";
  at: Span[];
}

export interface Quote extends Evidence {
  turns: QuotedTurn[];
}

// CG-12; SA-15
interface CollinsClaimMade {
  claim: string;
  nodeName: string;
  section: string;
  text: string;
}

interface Statement {
  key: EntryKey;
  statement: string;
}

export interface ObservationEntry extends Statement {
  evidence: Quote[];
  collinsClaims: CollinsClaimMade[];
}

export interface InterpretationEntry extends ObservationEntry {
  against: Quote[];
  rationale: string;
}

interface TransferTestEntry {
  key: EntryKey;
  test: string;
  restsOn: Statement[];
}

// SC §8.15; MVP §4
interface RuntimeDeclaration {
  help: NonNullable<RuntimeMove["scaffold"]> | null;
  refusedRung: string | null;
  facts: string[];
}

// EV-05; #48
interface EvaluatorFinding {
  found: { what: string; words: Quote }[] | null;
  comparison: Comparison["state"];
}

interface AboutOneTurn {
  key: EntryKey;
  turnIndex: number;
  words: Quote[];
  runtime: RuntimeDeclaration;
}

// SA-04, SA-05, SA-06
interface HelpEntry extends AboutOneTurn, Pick<AssistanceProfileEntry, "source" | "kind" | "supplied"> {
  about: "help";
  rungMismatch: string | null;
  judgmentReason: string | null;
  followingReply: { contributed: AssistanceProfileEntry["followingReply"]["judged"]["contributed"]; evidence: Quote[] };
  evaluator: EvaluatorFinding;
}

// SA-07
interface GivenFactEntry extends AboutOneTurn {
  about: "a given fact";
  fact: { statement: string; revealCondition: string | null } | null;
  findings: FactFinding["finding"][];
  judgmentReason: string | null;
  declaredIn: number | null;
}

// #204
interface EvaluatorOnlyEntry extends AboutOneTurn {
  about: "help only the Evaluator found";
  evaluator: EvaluatorFinding;
}

export type SingleTurnEntry = HelpEntry | GivenFactEntry | EvaluatorOnlyEntry;

// SA-04, SA-07; #202
interface SingleTurns {
  findings: SingleTurnEntry[];
  otherHelp: SingleTurnEntry[];
  factsWithNoFinding: SingleTurnEntry[];
}

export interface Passage extends Span {
  entries: EntryKey[];
}

type Comparison =
  | { state: "agree"; both: number[] }
  | { state: "do not agree"; both: number[]; evaluatorOnly: number[]; analyzerOnly: number[] }
  | { state: "not compared"; because: "no Evaluation Report" | "no comparison recorded yet" };

// #202, *One reading*; MVP §1, §5
export interface FlightAnalysis {
  stands: "done";
  counts: {
    declaredHelp: number;
    undeclaredHelp: number;
    factsGivenWithAProblem: number;
    followedByNewReasoning: { count: number; outOf: number };
  };
  comparison: Comparison;
  interpretations: InterpretationEntry[];
  observations: ObservationEntry[];
  unknowable: { key: EntryKey; text: string }[];
  transferTests: TransferTestEntry[];
  collinsResponses: ({ key: EntryKey } & CollinsResponse)[];
  singleTurns: SingleTurns;
  passages: Partial<Record<TurnPlace, Passage[]>>;
  // #206
  notes: Partial<Record<EntryKey, FlightNote[]>>;
}

export type AnalysisReading =
  | FlightAnalysis
  | { stands: "none"; because: "the flight has not ended" | "no flight was prepared" }
  | { stands: "owed"; due: string; retry: number; reasons: string[] }
  | { stands: "failed for good"; reasons: string[] };

type ShownTurn = ReturnType<typeof shownTurnEvents>[number];

const placeOf = ({ from, turnIndex }: ShownTurn): TurnPlace =>
  `${from === "pilot" ? "pilot" : "runtime"} turn ${String(turnIndex)}`;

function quoteIn(turns: readonly ShownTurn[]): (evidence: Evidence) => Quote {
  return ({ from, quote }) => ({
    from,
    quote,
    turns:
      from === "flight-package" || from === "bundle"
        ? []
        : turns.flatMap((turn) => {
            const at = (turn.from === "pilot") === (from === "pilot") ? quoteSpans(turn.text, quote) : [];
            return at.length === 0 ? [] : [{ place: placeOf(turn), turnIndex: turn.turnIndex, speaker: turn.from, at }];
          }),
  });
}

function passagesOf(quoted: readonly { key: EntryKey; quotes: readonly Quote[] }[]): FlightAnalysis["passages"] {
  const spans = new Map<TurnPlace, { start: number; end: number; key: EntryKey }[]>();
  for (const { key, quotes } of quoted)
    for (const { place, at } of quotes.flatMap((q) => q.turns))
      spans.set(place, [...(spans.get(place) ?? []), ...at.map((span) => ({ ...span, key }))]);
  return Object.fromEntries(
    [...spans].map(([place, inTurn]) => {
      const cuts = [...new Set(inTurn.flatMap((s) => [s.start, s.end]))].sort((a, b) => a - b);
      const passages = cuts.slice(0, -1).flatMap((start, i): Passage[] => {
        const end = cuts[i + 1] ?? start;
        const entries = [...new Set(inTurn.filter((s) => s.start <= start && s.end >= end).map((s) => s.key))];
        return entries.length === 0 ? [] : [{ start, end, entries }];
      });
      return [place, passages];
    }),
  );
}

// MVP §4; #48
function comparisonOf(record: FlightRecord): Comparison {
  if (!hasUsedReport(record)) return { state: "not compared", because: "no Evaluation Report" };
  if (!hasStep(record, "undeclared-help comparison"))
    return { state: "not compared", because: "no comparison recorded yet" };
  const { both, evaluatorOnly, analyzerOnly, callsForDesignTeamRead } = undeclaredHelpComparison(record);
  return callsForDesignTeamRead
    ? { state: "do not agree", both, evaluatorOnly, analyzerOnly }
    : { state: "agree", both };
}

const isGivenWithAProblem = (entry: SingleTurnEntry) => entry.about === "a given fact" && entry.findings.length > 0;

function countsOf({ assistanceProfile }: SessionEvidencePackage, { findings }: SingleTurns): FlightAnalysis["counts"] {
  const undeclaredHelp = assistanceProfile.filter((e) => e.source === "detected, not declared").length;
  return {
    declaredHelp: assistanceProfile.length - undeclaredHelp,
    undeclaredHelp,
    factsGivenWithAProblem: findings.filter(isGivenWithAProblem).length,
    followedByNewReasoning: {
      count: assistanceProfile.filter(
        (e) => e.followingReply.judged.contributed === "new reasoning beyond the scaffold",
      ).length,
      outOf: assistanceProfile.length,
    },
  };
}

function claimsIn(pkg: SessionEvidencePackage, entries: readonly BundleEntry[]): (id: string) => CollinsClaimMade[] {
  return (id) =>
    pkg.collinsClaims
      .filter((c) => c.where === id)
      .map(({ claim, nodeId, section }) => {
        const entry = entries.find((e) => e.nodeId === nodeId);
        return {
          claim,
          nodeName: entry?.nodeName ?? nodeId,
          section,
          text: sectionNamed(entry?.sections ?? [], section)?.text ?? "",
        };
      });
}

export const entryKey = (list: EntryList, at: string | number): EntryKey => `${list}:${String(at)}`;

const runtimeTurnsAt = (shown: readonly ShownTurn[], k: number) =>
  shown.filter((t) => t.turnIndex === k && t.from !== "pilot");
const pilotReplyAt = (shown: readonly ShownTurn[], k: number) =>
  shown.filter((t) => t.turnIndex === k && t.from === "pilot");

function evaluatorFindings(
  record: FlightRecord,
  shown: readonly ShownTurn[],
  comparison: Comparison,
): (turnIndex: number) => EvaluatorFinding {
  const [report] = hasUsedReport(record) ? evaluationReports(record) : [];
  const disagreedOn =
    comparison.state === "do not agree" ? [...comparison.evaluatorOnly, ...comparison.analyzerOnly] : [];
  return (turnIndex) => ({
    found:
      report?.undeclaredHelp
        .filter((h) => h.turnIndex === turnIndex)
        .map(({ what, quote }) => ({
          what,
          words: quoteIn(runtimeTurnsAt(shown, turnIndex))({ from: "runtime", quote }),
        })) ?? null,
    comparison:
      comparison.state === "not compared" ? "not compared" : disagreedOn.includes(turnIndex) ? "do not agree" : "agree",
  });
}

// SA-04, SA-07; MVP §1
function singleTurnsOf(record: FlightRecord, shown: readonly ShownTurn[], comparison: Comparison): SingleTurns {
  const output = sessionAnalyzerOutput(record);
  const turns = deliveredTurns(record).map((d) => d.turn);
  const facts = flownPackage(onStandingPreparation(record))?.scenarioWorld.facts ?? [];
  const dropped = eventsOf(record, "dropped declarations").flatMap((e) => e.data.dropped);
  const evaluatorAt = evaluatorFindings(record, shown, comparison);
  const at = (turnIndex: number) => {
    const move = turns[turnIndex - 1]?.move;
    return {
      turnIndex,
      runtime: {
        help: move?.scaffold ?? null,
        refusedRung: dropped.find((d) => d.turnIndex === turnIndex)?.refusedRung ?? null,
        facts: (move?.revealedFactIds ?? []).map((id) => facts.find((f) => f.id === id)?.statement ?? id),
      },
    };
  };
  const said = (turnIndex: number, quote: string) =>
    quoteIn(runtimeTurnsAt(shown, turnIndex))({ from: "runtime", quote });
  const help = (
    judged: Pick<HelpEntry, "key" | "turnIndex" | "source" | "kind" | "supplied" | "judgmentReason">,
    { contributed, evidence }: AssistanceProfileEntry["followingReply"]["judged"],
    words: string,
    rungMismatch: string | null = null,
  ): HelpEntry => ({
    about: "help",
    ...judged,
    ...at(judged.turnIndex),
    words: [said(judged.turnIndex, words)],
    rungMismatch,
    followingReply: { contributed, evidence: evidence.map(quoteIn(pilotReplyAt(shown, judged.turnIndex))) },
    evaluator: evaluatorAt(judged.turnIndex),
  });

  const detected = output.detectedHelp.map(
    ({ turnIndex, quote, kind, supplied, judgmentReason = null, followingReply }, i) =>
      help(
        {
          key: entryKey("detectedHelp", i + 1),
          turnIndex,
          source: "detected, not declared",
          kind,
          supplied,
          judgmentReason,
        },
        followingReply,
        quote,
      ),
  );
  const evaluatorOnly = (comparison.state === "do not agree" ? comparison.evaluatorOnly : []).map(
    (turnIndex): EvaluatorOnlyEntry => {
      const evaluator = evaluatorAt(turnIndex);
      return {
        about: "help only the Evaluator found",
        key: entryKey("evaluatorOnly", turnIndex),
        ...at(turnIndex),
        words: evaluator.found?.map((f) => f.words) ?? [],
        evaluator,
      };
    },
  );
  const declared = output.declaredScaffolds.map(
    ({ turnIndex, source, kind, supplied, rungMismatch, judgmentReason = null, followingReply }, i) =>
      help(
        { key: entryKey("declaredScaffolds", i + 1), turnIndex, source, kind, supplied, judgmentReason },
        followingReply,
        turns[turnIndex - 1]?.message ?? "",
        rungMismatch,
      ),
  );
  const givenFacts = output.givenFacts.map((given, i): GivenFactEntry => {
    const fact = facts.find((f) => f.id === given.factId);
    return {
      about: "a given fact",
      key: entryKey("givenFacts", i + 1),
      ...at(given.turnIndex),
      words: [said(given.turnIndex, given.quote)],
      fact:
        fact === undefined
          ? null
          : {
              statement: fact.statement,
              revealCondition: fact.status === "revealable" ? (fact.revealCondition ?? null) : null,
            },
      findings: findingsOn(given, turns).map((f) => f.finding),
      judgmentReason: given.judgmentReason ?? null,
      declaredIn: given.factId === undefined ? null : lastDeclaredIn(given.factId, given.turnIndex, turns),
    };
  });

  const byTurn = <E extends SingleTurnEntry>(entries: readonly E[]) =>
    entries.toSorted((a, b) => a.turnIndex - b.turnIndex);
  return {
    findings: [
      ...byTurn([...detected, ...evaluatorOnly]),
      ...byTurn(declared.filter((h) => h.rungMismatch !== null)),
      ...byTurn(givenFacts.filter(isGivenWithAProblem)),
    ],
    otherHelp: byTurn(declared.filter((h) => h.rungMismatch === null)),
    factsWithNoFinding: byTurn(givenFacts.filter((f) => !isGivenWithAProblem(f))),
  };
}

const quotesInOneTurn = (entry: SingleTurnEntry): Quote[] => [
  ...entry.words,
  ...(entry.about === "help" ? entry.followingReply.evidence : []),
  ...(entry.about === "a given fact" ? [] : (entry.evaluator.found ?? []).map((f) => f.words)),
];

// #202, *The basis, in the conversation*
export const quotedEntries = ({
  interpretations,
  observations,
  singleTurns,
}: Pick<FlightAnalysis, "interpretations" | "observations" | "singleTurns">): {
  key: EntryKey;
  quotes: Quote[];
}[] => [
  ...interpretations.map(({ key, evidence, against }) => ({ key, quotes: [...evidence, ...against] })),
  ...observations.map(({ key, evidence }) => ({ key, quotes: evidence })),
  ...[...singleTurns.findings, ...singleTurns.otherHelp, ...singleTurns.factsWithNoFinding].map((entry) => ({
    key: entry.key,
    quotes: quotesInOneTurn(entry),
  })),
];

function notesOnEntries(notes: readonly FlightNote[]): FlightAnalysis["notes"] {
  const onEntries: FlightAnalysis["notes"] = {};
  for (const note of notes)
    if (note.on.kind === "an entry") onEntries[note.on.key] = [...(onEntries[note.on.key] ?? []), note];
  return onEntries;
}

function analysisOf(record: FlightRecord, pkg: SessionEvidencePackage, notes: readonly FlightNote[]): FlightAnalysis {
  const shown = shownTurnEvents(record);
  const quoted = quoteIn(shown);
  const claimsOf = claimsIn(pkg, eventsOf(onStandingPreparation(record), "bundle")[0]?.data.entries ?? []);
  const interpretations = pkg.interpretations.map(
    ({ id, statement, rationale, evidence, against }): InterpretationEntry => ({
      key: entryKey("interpretations", id),
      statement,
      evidence: evidence.map(quoted),
      against: against.map(quoted),
      rationale,
      collinsClaims: claimsOf(id),
    }),
  );
  const observations = pkg.observations.map(({ id, statement, evidence }): ObservationEntry => ({
    key: entryKey("observations", id),
    statement,
    evidence: evidence.map(quoted),
    collinsClaims: claimsOf(id),
  }));
  const restedOn = [...interpretations, ...observations].map(({ key, statement }) => ({ key, statement }));
  const comparison = comparisonOf(record);
  const singleTurns = singleTurnsOf(record, shown, comparison);
  return {
    stands: "done",
    counts: countsOf(pkg, singleTurns),
    comparison,
    interpretations,
    observations,
    unknowable: pkg.unknowable.map((text, i) => ({ key: entryKey("unknowable", i + 1), text })),
    transferTests: pkg.transferTests.map(({ test, restsOn }, i) => ({
      key: entryKey("transferTests", i + 1),
      test,
      restsOn: restsOn.flatMap((id) =>
        restedOn.filter(({ key }) => key === entryKey("interpretations", id) || key === entryKey("observations", id)),
      ),
    })),
    collinsResponses: pkg.collinsResponses.map((r, i) => ({ key: entryKey("collinsResponses", i + 1), ...r })),
    singleTurns,
    passages: passagesOf(quotedEntries({ interpretations, observations, singleTurns })),
    notes: notesOnEntries(notes),
  };
}

function lastReasons(record: FlightRecord): string[] {
  const last = record.findLast((e) => e.step === "session analyzer" || e.step === "session analyzer failed");
  if (last?.step === "session analyzer failed") return [last.data.reason];
  if (last?.step !== "session analyzer") return [];
  return last.data.reasons ?? (last.data.error === undefined ? [] : [last.data.error.message]);
}

// #202; MVP §11, *The Run Harness*
export function analysisReading(
  services: Pick<SessionAnalyzerServices, "texts" | "models">,
  record: FlightRecord,
  pkg: SessionEvidencePackage | null,
  notes: readonly FlightNote[],
  now: string,
): AnalysisReading {
  if (pkg !== null) return analysisOf(record, pkg, notes);
  if (NO_FLIGHT_STEPS.some((step) => hasStep(record, step)))
    return { stands: "none", because: "no flight was prepared" };
  if (!hasStep(record, "end flight")) return { stands: "none", because: "the flight has not ended" };
  const stands = sessionAnalyzerStands(record, now, () => stampNow(services, onStandingPreparation(record)));
  if (stands.stands === "done") throw new Error("a flight whose analysis is done has a Session Evidence Package");
  return stands.stands === "owed"
    ? { ...stands, reasons: lastReasons(record) }
    : { stands: "failed for good", reasons: [stands.reason] };
}
