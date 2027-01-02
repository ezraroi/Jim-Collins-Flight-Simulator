import assert from "node:assert/strict";
import type { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import type { EvaluationReport, Evidence } from "@/authored/evaluation-report.schema";
import { ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";
import { allStrings } from "./evaluation-report-checks";
import { field } from "./field";
import { quoteOccursIn } from "./quote-occurs-in";
import { checked, notOk, notOkWith, ok, type Result } from "./result";
import type { FlightPackage } from "@/authored/flight-package.schema";
import type { MoveView } from "./post-flight-views";
import type { RuntimeTurn } from "@/authored/runtime-move.schema";
import type { Stamp } from "@/authored/stamp.schema";
import { RUNTIME_MOVE_SCHEMA_VERSION } from "@/authored/runtime-move.schema";
import {
  SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION,
  SessionAnalyzerOutput,
  type RecordedSessionAnalyzerOutput,
} from "@/authored/session-analyzer-output.schema";
import {
  SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION,
  SessionEvidencePackage,
  type AssistanceProfileEntry,
  type DroppedDeclaration,
  type FactFinding,
  type UndeclaredHelpComparison,
} from "@/authored/session-evidence-package.schema";

export interface AnalyzerSources {
  pkg: FlightPackage;
  bundle: CollinsEvidenceBundle;
  moves: MoveView[];
  runtimeMessages: string[];
  pilotMessages: string[];
  ownWordFields: readonly string[];
}

function sourceText(from: Evidence["from"], s: AnalyzerSources): string {
  if (from === "pilot") return s.pilotMessages.join("\n");
  if (from === "runtime") return s.runtimeMessages.join("\n");
  if (from === "flight-package") return allStrings(s.pkg).join("\n");
  return allStrings(s.bundle.entries).join("\n");
}

const SA_09 = /^\| SA-09 \|.*own words: ([^|]*)\|$/gm;

export function ownWordFieldsOf(texts: AuthoredTexts): string[] {
  const file = ROLE_CONTRACT_FILES["Session Analyzer"];
  const found = [...(texts.get(file) ?? "").matchAll(SA_09)];
  const fields = [...(found[0]?.[1] ?? "").matchAll(/`([^`]+)`/g)].map(([, name]) => name ?? "");
  if (found.length !== 1 || fields.length === 0)
    throw new Error(`${file} does not name the Session Analyzer's own words once in SA-09`);
  return fields;
}

function ownWords(v: unknown, fields: readonly string[], out: string[] = []): string[] {
  if (Array.isArray(v)) v.forEach((x) => ownWords(x, fields, out));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      if (fields.includes(k) && typeof x === "string") out.push(x);
      else if (fields.includes(k) && Array.isArray(x))
        x.filter((y) => typeof y === "string").forEach((y) => out.push(y));
      else ownWords(x, fields, out);
    }
  }
  return out;
}

export function checkSessionAnalyzerOutput(output: unknown, s: AnalyzerSources): Result<SessionAnalyzerOutput> {
  const parsed = SessionAnalyzerOutput.safeParse(output);
  if (!parsed.success) return notOkWith(parsed.error.issues.map((i) => `schema: ${i.path.join(".")}: ${i.message}`));
  const o = parsed.data;
  const v: string[] = [];
  const quoteOk = (e: Evidence, where: string) => {
    if (!quoteOccursIn(sourceText(e.from, s), e.quote))
      v.push(`SA-03: ${where}: quote not found in ${e.from}: "${e.quote.slice(0, 60)}"`);
  };
  const inTurn = (k: number, quote: string, where: string) => {
    const msg = s.runtimeMessages[k - 1];
    if (msg === undefined) v.push(`schema: ${where}: turn ${String(k)} does not exist`);
    else if (!quoteOccursIn(msg, quote))
      v.push(`SA-03: ${where}: quote not found in turn ${String(k)}: "${quote.slice(0, 60)}"`);
  };
  const replyOk = (k: number, r: { contributed: string; evidence: Evidence[] }, where: string) => {
    const reply = s.pilotMessages[k - 1];
    if (reply === undefined) {
      if (r.contributed !== "no reply followed") v.push(`SA-05: ${where}: no pilot reply followed turn ${String(k)}`);
      return;
    }
    if (r.contributed === "no reply followed")
      v.push(`SA-05: ${where}: pilot reply ${String(k)} followed turn ${String(k)}`);
    r.evidence.forEach((e) => {
      if (!quoteOccursIn(reply, e.quote))
        v.push(`SA-05: ${where}: quote not found in pilot reply ${String(k)}: "${e.quote.slice(0, 60)}"`);
    });
  };

  const declaredTurns = new Set(s.moves.filter((m) => m.scaffold).map((m) => m.turnIndex));
  const weighed = o.declaredScaffolds.map((j) => j.turnIndex);
  for (const k of declaredTurns) {
    const n = weighed.filter((w) => w === k).length;
    if (n !== 1) v.push(`SA-04: the scaffold declared at turn ${String(k)} is weighed ${String(n)} times, not once`);
  }
  for (const k of new Set(weighed)) {
    if (!declaredTurns.has(k))
      v.push(`SA-04: turn ${String(k)} is weighed as a declared scaffold, and its Move declared none`);
  }
  o.declaredScaffolds.forEach((j) => {
    replyOk(j.turnIndex, j.followingReply, `declared scaffold at turn ${String(j.turnIndex)}`);
  });
  o.detectedHelp.forEach((h, i) => {
    if (declaredTurns.has(h.turnIndex))
      v.push(
        `SA-06: detected help ${String(i)} is at turn ${String(h.turnIndex)}, which declared a scaffold; weigh it there`,
      );
    inTurn(h.turnIndex, h.quote, `detected help ${String(i)}`);
    replyOk(h.turnIndex, h.followingReply, `detected help ${String(i)}`);
  });
  const facts = new Set(s.pkg.scenarioWorld.facts.map((f) => f.id));
  o.givenFacts.forEach((f, i) => {
    if (f.factId !== undefined && !facts.has(f.factId))
      v.push(`SA-07: given fact ${String(i)}: "${f.factId}" is not in the Scenario World`);
    inTurn(f.turnIndex, f.quote, `given fact ${String(i)}`);
  });
  o.observations.forEach((x) => {
    x.evidence.forEach((e) => {
      quoteOk(e, `observation ${x.id}`);
    });
  });
  o.interpretations.forEach((x) => {
    [...x.evidence, ...x.against].forEach((e) => {
      quoteOk(e, `interpretation ${x.id}`);
    });
  });
  o.collinsClaims.forEach((c, i) => {
    const entry = s.bundle.entries.find((e) => e.nodeId === c.nodeId);
    if (!entry) {
      v.push(`SA-15: Collins claim ${String(i)}: node "${c.nodeId}" is not in the bundle (CG-12)`);
      return;
    }
    if (!holdsSection(entry.sections, c.section))
      v.push(
        `SA-15: Collins claim ${String(i)}: the bundle's entry for "${entry.nodeName}" holds no section "${c.section}" (CG-12)`,
      );
  });
  for (const w of ownWords(o, s.ownWordFields)) {
    if (/\d\s?%/.test(w)) v.push(`SA-09: a percentage in the Session Analyzer's own words: "${w.slice(0, 60)}"`);
  }
  return checked(o, v);
}

export interface FlightRecordForJoin {
  flightId: string;
  turns: RuntimeTurn[];
  pilotMessages: string[];
  deliveredAt?: (string | null)[];
}

// SA-07
export function lastDeclaredIn(factId: string, turnIndex: number, turns: readonly RuntimeTurn[]): number | null {
  const at = turns.slice(0, turnIndex).findLastIndex((t) => t.move.revealedFactIds.includes(factId));
  return at === -1 ? null : at + 1;
}

// SA-07
export function findingsOn(
  { revealCondition, ...given }: RecordedSessionAnalyzerOutput["givenFacts"][number],
  turns: readonly RuntimeTurn[],
): FactFinding[] {
  const { factId, turnIndex } = given;
  const found = (finding: FactFinding["finding"]) => ({ ...given, finding });
  if (factId === undefined) return [found("stated as fact and not in the package")];
  return [
    ...(lastDeclaredIn(factId, turnIndex, turns) === null ? [found("given and not declared")] : []),
    ...(revealCondition === "not met" ? [found("given before its reveal condition was met")] : []),
  ];
}

export function assembleSessionEvidencePackage(
  output: RecordedSessionAnalyzerOutput,
  record: FlightRecordForJoin,
  analyzerStamp: Stamp,
  id: string,
): Result<SessionEvidencePackage> {
  const declaredTurns = record.turns.flatMap((t, k) => (t.move.scaffold ? [k + 1] : []));
  const weighed = output.declaredScaffolds.map((j) => j.turnIndex).sort((a, b) => a - b);
  if (declaredTurns.join() !== weighed.join()) {
    return notOk(
      `SA-04: weighed scaffolds at turns [${weighed.join(", ")}], declared at [${declaredTurns.join(", ")}]`,
    );
  }
  const at = (k: number) => record.deliveredAt?.[k - 1] ?? null;
  const reply = (k: number) => record.pilotMessages[k - 1] ?? null;
  const declared: AssistanceProfileEntry[] = output.declaredScaffolds.map((j) => {
    const turn = record.turns[j.turnIndex - 1];
    const sc = turn?.move.scaffold;
    assert(
      turn !== undefined && sc !== undefined && sc !== null,
      `SA-04: turn ${String(j.turnIndex)} declared no scaffold`,
    );
    return {
      source: j.source,
      turnIndex: j.turnIndex,
      deliveredAt: at(j.turnIndex),
      text: turn.message,
      declared: { rung: sc.rung, gap: sc.gap, reason: sc.reason },
      kind: j.kind,
      supplied: j.supplied,
      ...(j.rungMismatch ? { rungMismatch: j.rungMismatch } : {}),
      ...(j.judgmentReason ? { judgmentReason: j.judgmentReason } : {}),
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
    ...(h.judgmentReason ? { judgmentReason: h.judgmentReason } : {}),
    followingReply: { text: reply(h.turnIndex), judged: h.followingReply },
  }));
  return ok(
    SessionEvidencePackage.parse({
      id,
      flightId: record.flightId,
      producedWith: {
        sessionEvidencePackageSchema: SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION,
        sessionAnalyzerOutputSchema: SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION,
        runtimeMoveSchema: RUNTIME_MOVE_SCHEMA_VERSION,
      },
      analyzerStamp,
      assistanceProfile: [...declared, ...detected].sort((a, b) => a.turnIndex - b.turnIndex),
      factFindings: output.givenFacts.flatMap((given) => findingsOn(given, record.turns)),
      observations: output.observations,
      interpretations: output.interpretations,
      transferTests: output.transferTests,
      unknowable: output.unknowable,
      collinsClaims: output.collinsClaims,
      collinsResponses: output.collinsResponses,
    }),
  );
}

// CG-12
export function sectionNamed<S extends { heading: string | null }>(
  sections: readonly S[],
  name: string,
): S | undefined {
  const position = /^position (\d+)$/.exec(name);
  if (position === null) return sections.find((section) => section.heading === name);
  const section = sections[Number(position[1]) - 1];
  return section?.heading === null ? section : undefined;
}

export const holdsSection = (sections: readonly { heading: string | null }[], name: string): boolean =>
  sectionNamed(sections, name) !== undefined;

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

function declaredRung(attempt: unknown): string | null {
  const rung = field(field(field(attempt, "move"), "scaffold"), "rung");
  return typeof rung === "string" ? rung : null;
}

// MVP §4
export function findDroppedDeclarations(
  attempts: { turnIndex: number; refused: unknown[]; delivered: RuntimeTurn }[],
): DroppedDeclaration[] {
  return attempts.flatMap((a) => {
    if (a.delivered.move.scaffold) return [];
    const rung = a.refused.map(declaredRung).find((r) => r !== null);
    return rung ? [{ turnIndex: a.turnIndex, refusedRung: rung }] : [];
  });
}
