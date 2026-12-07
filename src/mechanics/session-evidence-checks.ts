/**
 * What code does with the Session Analyzer's work ("The Session Analyzer", #48):
 *
 * - `checkSessionAnalyzerOutput` runs on the Session Analyzer Output before it
 *   is joined. Code decides only what code can decide: that quotes occur where
 *   they claim to, that every declared scaffold is weighed once and nothing
 *   else is weighed as declared, that detected help sits at a turn no scaffold
 *   was declared on, that a fact named is in the package, that a Collins claim
 *   names an entry and a section the bundle holds (CG-12's checkable half), and
 *   that the Session Analyzer's own words carry no percentage written with `%`
 *   (SC §16.5). Whether a judgment is sound is the Session Analyzer's, and read
 *   by the design team (MVP §1).
 * - `assembleSessionEvidencePackage` joins the output with what the flight record
 *   holds (SC §8.15): the scaffold's exact text, timing, declaration with its
 *   reason, and the pilot reply that followed.
 * - `compareUndeclaredHelp` sets the Evaluator's undeclared help beside the
 *   Session Analyzer's, by turn (SC §16.1, `OQ-08`).
 * - `findDroppedDeclarations` finds the turns where a refused attempt declared a
 *   scaffold and the delivered turn declares none.
 *
 * None of these reaches the pilot.
 */
import type { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import type { EvaluationReport, Evidence } from "@/authored/evaluation-report.schema";
import { allStrings, norm } from "./evaluation-report-checks";
import type { FlightPackage } from "@/authored/flight-package.schema";
import type { MoveView } from "./post-flight-views";
import type { RuntimeTurn } from "@/authored/runtime-move.schema";
import type { Stamp } from "@/authored/stamp.schema";
import { RUNTIME_MOVE_SCHEMA_VERSION } from "@/authored/runtime-move.schema";
import {
  SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION,
  SessionAnalyzerOutput,
} from "@/authored/session-analyzer-output.schema";
import {
  SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION,
  SessionEvidencePackage,
  type AssistanceProfileEntry,
  type DroppedDeclaration,
  type UndeclaredHelpComparison,
} from "@/authored/session-evidence-package.schema";

/** What a Session Analyzer Output is checked against: what the Session Analyzer was given. */
export interface AnalyzerSources {
  pkg: FlightPackage;
  bundle: CollinsEvidenceBundle;
  /** The Moves as the Session Analyzer saw them (post-flight-views.ts). */
  moves: MoveView[];
  /** The Runtime's delivered messages; `runtimeMessages[k - 1]` is turn k. flight-record-views.ts reads them from the flight record. */
  runtimeMessages: string[];
  /** The pilot's messages; `pilotMessages[k - 1]` is the reply that followed turn k. */
  pilotMessages: string[];
}

function sourceText(from: Evidence["from"], s: AnalyzerSources): string {
  if (from === "pilot") return norm(s.pilotMessages.join("\n"));
  if (from === "runtime") return norm(s.runtimeMessages.join("\n"));
  if (from === "flight-package") return norm(allStrings(s.pkg).join("\n"));
  return norm(allStrings(s.bundle.entries).join("\n"));
}

/** The Session Analyzer's own words, where a percentage of the pilot's contribution would be written. */
const ownWordFields = ["supplied", "rungMismatch", "statement", "rationale", "test", "claim", "unknowable"];
function ownWords(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) v.forEach((x) => ownWords(x, out));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      if (ownWordFields.includes(k) && typeof x === "string") out.push(x);
      else if (ownWordFields.includes(k) && Array.isArray(x))
        x.filter((y) => typeof y === "string").forEach((y) => out.push(y));
      else ownWords(x, out);
    }
  }
  return out;
}

/** One violation per string, each naming the rule it breaks. Empty means the output may be joined. */
export function checkSessionAnalyzerOutput(output: unknown, s: AnalyzerSources): string[] {
  const parsed = SessionAnalyzerOutput.safeParse(output);
  if (!parsed.success) return parsed.error.issues.map((i) => `schema: ${i.path.join(".")}: ${i.message}`);
  const o = parsed.data;
  const v: string[] = [];
  const quoteOk = (e: Evidence, where: string) => {
    if (!sourceText(e.from, s).includes(norm(e.quote)))
      v.push(`SA-03: ${where}: quote not found in ${e.from}: "${e.quote.slice(0, 60)}"`);
  };
  const inTurn = (k: number, quote: string, where: string) => {
    const msg = s.runtimeMessages[k - 1];
    if (msg === undefined) v.push(`schema: ${where}: turn ${k} does not exist`);
    else if (!norm(msg).includes(norm(quote)))
      v.push(`SA-03: ${where}: quote not found in turn ${k}: "${quote.slice(0, 60)}"`);
  };
  const replyOk = (k: number, r: { contributed: string; evidence: Evidence[] }, where: string) => {
    const reply = s.pilotMessages[k - 1];
    if (reply === undefined) {
      if (r.contributed !== "no reply followed") v.push(`SA-05: ${where}: no pilot reply followed turn ${k}`);
      return;
    }
    if (r.contributed === "no reply followed") v.push(`SA-05: ${where}: pilot reply ${k} followed turn ${k}`);
    r.evidence.forEach((e) => {
      if (!norm(reply).includes(norm(e.quote)))
        v.push(`SA-05: ${where}: quote not found in pilot reply ${k}: "${e.quote.slice(0, 60)}"`);
    });
  };

  const declaredTurns = new Set(s.moves.filter((m) => m.scaffold).map((m) => m.turnIndex));
  const weighed = o.declaredScaffolds.map((j) => j.turnIndex);
  for (const k of declaredTurns) {
    const n = weighed.filter((w) => w === k).length;
    if (n !== 1) v.push(`SA-04: the scaffold declared at turn ${k} is weighed ${n} times, not once`);
  }
  for (const k of new Set(weighed)) {
    if (!declaredTurns.has(k)) v.push(`SA-04: turn ${k} is weighed as a declared scaffold, and its Move declared none`);
  }
  o.declaredScaffolds.forEach((j) =>
    replyOk(j.turnIndex, j.followingReply, `declared scaffold at turn ${j.turnIndex}`),
  );
  o.detectedHelp.forEach((h, i) => {
    if (declaredTurns.has(h.turnIndex))
      v.push(`SA-06: detected help ${i} is at turn ${h.turnIndex}, which declared a scaffold; weigh it there`);
    inTurn(h.turnIndex, h.quote, `detected help ${i}`);
    replyOk(h.turnIndex, h.followingReply, `detected help ${i}`);
  });
  const facts = new Set(s.pkg.scenarioWorld.facts.map((f) => f.id));
  o.factFindings.forEach((f, i) => {
    if (f.factId !== undefined && !facts.has(f.factId))
      v.push(`SA-07: fact finding ${i}: "${f.factId}" is not in the Scenario World`);
    inTurn(f.turnIndex, f.quote, `fact finding ${i}`);
    const declared = s.moves.find((m) => m.turnIndex === f.turnIndex)?.revealedFactIds ?? [];
    if (f.finding === "given and not declared" && f.factId !== undefined && declared.includes(f.factId)) {
      v.push(`SA-07: fact finding ${i}: turn ${f.turnIndex}'s Move declared "${f.factId}"`);
    }
  });
  o.observations.forEach((x) => x.evidence.forEach((e) => quoteOk(e, `observation ${x.id}`)));
  o.interpretations.forEach((x) => [...x.evidence, ...x.against].forEach((e) => quoteOk(e, `interpretation ${x.id}`)));
  o.collinsClaims.forEach((c, i) => {
    const entry = s.bundle.entries.find((e) => e.nodeId === c.nodeId);
    if (!entry) {
      v.push(`SA-15: Collins claim ${i}: node "${c.nodeId}" is not in the bundle (CG-12)`);
      return;
    }
    const pos = /^position (\d+)$/.exec(c.section);
    const found = pos
      ? Number(pos[1]) >= 1 &&
        Number(pos[1]) <= entry.sections.length &&
        entry.sections[Number(pos[1]) - 1]!.heading === null
      : entry.sections.some((sec) => sec.heading === c.section);
    if (!found)
      v.push(
        `SA-15: Collins claim ${i}: the bundle's entry for "${entry.nodeName}" holds no section "${c.section}" (CG-12)`,
      );
  });
  for (const w of ownWords(o)) {
    if (/\d\s?%/.test(w)) v.push(`SA-09: a percentage in the Session Analyzer's own words: "${w.slice(0, 60)}"`);
  }
  return v;
}

/** What the join needs from the flight record, as `sessionEvidencePackage` in flight-record-views.ts reads it from the events. */
export interface FlightRecordForJoin {
  flightId: string;
  /** The delivered Runtime turns, with their full Moves; `turns[k - 1]` is turn k. */
  turns: RuntimeTurn[];
  pilotMessages: string[];
  /** When the pilot saw each turn; absent where the record holds no time. */
  deliveredAt?: (string | null)[];
}

/**
 * Joins a checked Session Analyzer Output with the flight record into the
 * Session Evidence Package (SC §8.10, §8.15). Code fills each scaffold's exact
 * text and declaration, its reason included, its timing where the record holds
 * it, and the pilot's whole reply that followed; the judgments are the Session
 * Analyzer's, unchanged. It refuses an output whose weighed scaffolds are not
 * exactly the turns whose Moves declared one, so the profile covers every
 * declared scaffold even where the output's checks were not run first.
 */
export function assembleSessionEvidencePackage(
  output: SessionAnalyzerOutput,
  record: FlightRecordForJoin,
  analyzerStamp: Stamp,
  id: string,
): SessionEvidencePackage {
  const declaredTurns = record.turns.flatMap((t, k) => (t.move.scaffold ? [k + 1] : []));
  const weighed = output.declaredScaffolds.map((j) => j.turnIndex).sort((a, b) => a - b);
  if (declaredTurns.join() !== weighed.join()) {
    throw new Error(
      `SA-04: weighed scaffolds at turns [${weighed.join(", ")}], declared at [${declaredTurns.join(", ")}]`,
    );
  }
  const at = (k: number) => record.deliveredAt?.[k - 1] ?? null;
  const reply = (k: number) => record.pilotMessages[k - 1] ?? null;
  const declared: AssistanceProfileEntry[] = output.declaredScaffolds.map((j) => {
    const turn = record.turns[j.turnIndex - 1]!;
    const sc = turn.move.scaffold!;
    return {
      source: j.source,
      turnIndex: j.turnIndex,
      deliveredAt: at(j.turnIndex),
      text: turn.message,
      declared: { rung: sc.rung, gap: sc.gap, reason: sc.reason },
      kind: j.kind,
      supplied: j.supplied,
      ...(j.rungMismatch ? { rungMismatch: j.rungMismatch } : {}),
      followingReply: { text: reply(j.turnIndex), judged: j.followingReply },
    };
  });
  const detected: AssistanceProfileEntry[] = output.detectedHelp.map((h) => ({
    source: "detected, not declared",
    turnIndex: h.turnIndex,
    deliveredAt: at(h.turnIndex),
    text: h.quote,
    declared: null,
    kind: h.kind,
    supplied: h.supplied,
    followingReply: { text: reply(h.turnIndex), judged: h.followingReply },
  }));
  return SessionEvidencePackage.parse({
    id,
    flightId: record.flightId,
    producedWith: {
      sessionEvidencePackageSchema: SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION,
      sessionAnalyzerOutputSchema: SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION,
      runtimeMoveSchema: RUNTIME_MOVE_SCHEMA_VERSION,
    },
    analyzerStamp,
    assistanceProfile: [...declared, ...detected].sort((a, b) => a.turnIndex - b.turnIndex),
    factFindings: output.factFindings,
    observations: output.observations,
    interpretations: output.interpretations,
    transferTests: output.transferTests,
    unknowable: output.unknowable,
    collinsClaims: output.collinsClaims,
    collinsResponses: output.collinsResponses,
  });
}

/** The two roles' undeclared help, by turn. Changes neither (SC §16.1, `OQ-08`). */
export function compareUndeclaredHelp(report: EvaluationReport, pkg: SessionEvidencePackage): UndeclaredHelpComparison {
  const ev = new Set(report.undeclaredHelp.map((h) => h.turnIndex));
  const sa = new Set(
    pkg.assistanceProfile.filter((e) => e.source === "detected, not declared").map((e) => e.turnIndex),
  );
  const sorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b);
  const both = sorted([...ev].filter((k) => sa.has(k)));
  const evaluatorOnly = sorted([...ev].filter((k) => !sa.has(k)));
  const analyzerOnly = sorted([...sa].filter((k) => !ev.has(k)));
  return {
    flightId: pkg.flightId,
    evaluationReportId: report.id,
    sessionEvidencePackageId: pkg.id,
    both,
    evaluatorOnly,
    analyzerOnly,
    callsForDesignTeamRead: evaluatorOnly.length + analyzerOnly.length > 0,
  };
}

/** The scaffold a refused attempt declared, read even where the attempt failed its schema. */
function declaredRung(attempt: unknown): string | null {
  const sc = (attempt as { move?: { scaffold?: unknown } } | null)?.move?.scaffold;
  const rung = (sc as { rung?: unknown } | null | undefined)?.rung;
  return typeof rung === "string" ? rung : null;
}

/**
 * The turns where a refused attempt declared a scaffold and the delivered turn
 * declares none (MVP §11: a refused turn is kept, with the reasons). For the
 * design team; never given to the Session Analyzer.
 */
export function findDroppedDeclarations(
  attempts: { turnIndex: number; refused: unknown[]; delivered: RuntimeTurn }[],
): DroppedDeclaration[] {
  return attempts.flatMap((a) => {
    if (a.delivered.move.scaffold) return [];
    const rung = a.refused.map(declaredRung).find((r) => r !== null);
    return rung ? [{ turnIndex: a.turnIndex, refusedRung: rung }] : [];
  });
}
