import type { BundleEntry } from "@/authored/collins-evidence-bundle.schema";
import type { CollinsResponse } from "@/authored/collins-response.schema";
import type { Evidence } from "@/authored/evaluation-report.schema";
import type { FlightRecord } from "@/authored/flight-record.schema";
import type { FactFinding, SessionEvidencePackage } from "@/authored/session-evidence-package.schema";
import type { TurnPlace } from "./back-office-conversation";
import { shownTurnEvents } from "./conversation";
import { eventsOf, hasStep, onStandingPreparation, undeclaredHelpComparison } from "./flight-record-views";
import { hasUsedReport } from "./post-flight-job";
import { quoteSpans, type Span } from "./quote-occurs-in";
import { NO_FLIGHT_STEPS } from "./screen-state";
import { stampNow, type SessionAnalyzerServices } from "./session-analyzer";
import { sessionAnalyzerStands } from "./session-analyzer-stands";
import { sectionNamed } from "./session-evidence-checks";

// session-analyzer-output.schema.ts
export type EntryKey =
  `${"interpretations" | "observations" | "unknowable" | "transferTests" | "collinsResponses"}:${string}`;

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
  passages: Partial<Record<TurnPlace, Passage[]>>;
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

const sameFact = (a: FactFinding, b: FactFinding) =>
  a.turnIndex === b.turnIndex && a.factId === b.factId && a.quote === b.quote;

function countsOf({ assistanceProfile, factFindings }: SessionEvidencePackage): FlightAnalysis["counts"] {
  const undeclaredHelp = assistanceProfile.filter((e) => e.source === "detected, not declared").length;
  return {
    declaredHelp: assistanceProfile.length - undeclaredHelp,
    undeclaredHelp,
    factsGivenWithAProblem: factFindings.filter((f, i) => factFindings.findIndex((g) => sameFact(f, g)) === i).length,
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

function analysisOf(record: FlightRecord, pkg: SessionEvidencePackage): FlightAnalysis {
  const quoted = quoteIn(shownTurnEvents(record));
  const claimsOf = claimsIn(pkg, eventsOf(onStandingPreparation(record), "bundle")[0]?.data.entries ?? []);
  const interpretations = pkg.interpretations.map(
    ({ id, statement, rationale, evidence, against }): InterpretationEntry => ({
      key: `interpretations:${id}`,
      statement,
      evidence: evidence.map(quoted),
      against: against.map(quoted),
      rationale,
      collinsClaims: claimsOf(id),
    }),
  );
  const observations = pkg.observations.map(({ id, statement, evidence }): ObservationEntry => ({
    key: `observations:${id}`,
    statement,
    evidence: evidence.map(quoted),
    collinsClaims: claimsOf(id),
  }));
  const restedOn = [...interpretations, ...observations].map(({ key, statement }) => ({ key, statement }));
  return {
    stands: "done",
    counts: countsOf(pkg),
    comparison: comparisonOf(record),
    interpretations,
    observations,
    unknowable: pkg.unknowable.map((text, i) => ({ key: `unknowable:${String(i + 1)}`, text })),
    transferTests: pkg.transferTests.map(({ test, restsOn }, i) => ({
      key: `transferTests:${String(i + 1)}`,
      test,
      restsOn: restsOn.flatMap((id) =>
        restedOn.filter(({ key }) => key === `interpretations:${id}` || key === `observations:${id}`),
      ),
    })),
    collinsResponses: pkg.collinsResponses.map((r, i) => ({ key: `collinsResponses:${String(i + 1)}`, ...r })),
    passages: passagesOf([
      ...interpretations.map(({ key, evidence, against }) => ({ key, quotes: [...evidence, ...against] })),
      ...observations.map(({ key, evidence }) => ({ key, quotes: evidence })),
    ]),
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
  now: string,
): AnalysisReading {
  if (pkg !== null) return analysisOf(record, pkg);
  if (NO_FLIGHT_STEPS.some((step) => hasStep(record, step)))
    return { stands: "none", because: "no flight was prepared" };
  if (!hasStep(record, "end flight")) return { stands: "none", because: "the flight has not ended" };
  const stands = sessionAnalyzerStands(record, now, () => stampNow(services, onStandingPreparation(record)));
  if (stands.stands === "done") throw new Error("a flight whose analysis is done has a Session Evidence Package");
  return stands.stands === "owed"
    ? { ...stands, reasons: lastReasons(record) }
    : { stands: "failed for good", reasons: [stands.reason] };
}
