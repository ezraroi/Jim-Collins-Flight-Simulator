import assert from "node:assert/strict";
import { CODE_CHECKS } from "./gate-code-checks";
import { quoteOccursIn } from "./quote-occurs-in";
import { ok, notOkWith, type Result } from "./result";
import {
  CodeCheck,
  GateFindings,
  GateVerdict,
  QUALITY_GATE_REPORT_SCHEMA_VERSION,
  QualityGateReport,
} from "@/authored/quality-gate-report.schema";
import type { Stamp } from "@/authored/stamp.schema";

export function versionOf(markdown: string): string {
  const version = /\*\*Version:\*\*\s*([0-9][0-9.]*)/.exec(markdown)?.[1];
  assert(version !== undefined, "the file states no version in its header");
  return version;
}

export function parseRubric(markdown: string): Map<string, boolean> {
  const blocks = new Map<string, boolean>();
  for (const line of markdown.split("\n")) {
    const ids = /^\| ([A-Z]{2}-\d\d(?:, [A-Z]{2}-\d\d)*) \|/.exec(line)?.[1];
    if (ids === undefined) continue;
    const cells = line.split("|").map((c) => c.trim());
    const last = cells[cells.length - 2];
    if (last !== "yes" && last !== "no") continue;
    for (const id of ids.split(", ")) blocks.set(id, last === "yes");
  }
  return blocks;
}

type EvidenceTexts = {
  package: string;
  collinsResponses: string;
  lastFlownPackage?: string;
  bundle: string;
  brief: string;
};

export function wordsOf(value: unknown): string {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(value);
  return out.join("\n");
}

const JSON_PUNCTUATION_SPACING = / ?([[\]{},:]) ?/g;

const normalize = (t: string) =>
  t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").replace(JSON_PUNCTUATION_SPACING, "$1").trim();

export type ReportInput = {
  id: string;
  flightPackageId: string;
  minimumStructuralDifferences: number;
  codeChecks: CodeCheck[];
  findings: GateFindings;
  findingsStamp: Stamp;
  rubricMarkdown: string;
  gateRoleContractMarkdown: string;
  evidenceTexts: EvidenceTexts;
};

function changeOf(f: { ruleId: string; change?: string | undefined }): string {
  assert(f.change !== undefined, `${f.ruleId} fails with no change`);
  return f.change;
}

export type FindingsInput = Omit<ReportInput, "id" | "flightPackageId" | "findingsStamp">;

export function findingsGaps(input: FindingsInput): string[] {
  const rubric = parseRubric(input.rubricMarkdown);
  const findings = GateFindings.parse(input.findings).findings;
  const seen = new Set<string>();
  for (const f of findings) {
    if (!rubric.has(f.ruleId)) return [`${f.ruleId} is not a rule in the Rubric`];
    if (seen.has(f.ruleId)) return [`${f.ruleId} is judged twice`];
    seen.add(f.ruleId);
    const notJudged = (f.ruleId === "VP-03" || f.ruleId === "VP-04") && input.minimumStructuralDifferences === 0;
    if (f.result === "not applicable" && !notJudged) return [`${f.ruleId} cannot be not applicable here`];
    if (f.result !== "not applicable" && notJudged) return [`${f.ruleId} is not judged where the Brief's minimum is 0`];
    if (f.sameFlawAs && !findings.some((g) => g.ruleId === f.sameFlawAs)) {
      return [`${f.ruleId} names ${f.sameFlawAs} as the same flaw, which has no finding`];
    }
  }
  for (const name of CODE_CHECKS) {
    if (input.codeChecks.filter((c) => c.check === name).length !== 1)
      return [`the code check "${name}" is not recorded exactly once`];
  }
  const texts: Record<string, string | undefined> = {
    package: input.evidenceTexts.package,
    "collins-responses": input.evidenceTexts.collinsResponses,
    "last-flown-package": input.evidenceTexts.lastFlownPackage,
    bundle: input.evidenceTexts.bundle,
    brief: input.evidenceTexts.brief,
  };
  for (const f of findings) {
    for (const e of f.evidence) {
      const source = texts[e.from];
      if (source === undefined) return [`${f.ruleId} quotes the ${e.from}, which the Gate was not given`];
      if (!quoteOccursIn(source, e.quote, normalize))
        return [`${f.ruleId} quotes words that are not in the ${e.from}: "${e.quote.slice(0, 60)}"`];
    }
  }
  const unjudged = [...rubric.keys()].filter((id) => !seen.has(id));
  return unjudged.length > 0 ? [`the findings leave ${unjudged.join(", ")} unjudged`] : [];
}

export function assembleReport(input: ReportInput): Result<QualityGateReport> {
  const gaps = findingsGaps(input);
  if (gaps.length > 0) return notOkWith(gaps);
  const rubric = parseRubric(input.rubricMarkdown);
  const findings = GateFindings.parse(input.findings).findings;
  const failed = findings.filter((f) => f.result === "fail");
  const blocks = (ruleId: string) => rubric.get(ruleId) === true;
  const blockingFindings = failed.filter((f) => blocks(f.ruleId));
  const failedCode = input.codeChecks.filter((c) => !c.passed);
  const blockingReasons = [
    ...failedCode.map((c) => ({ ruleId: c.check, reason: c.detail ?? `${c.check} failed` })),
    ...blockingFindings.map((f) => ({ ruleId: f.ruleId, reason: changeOf(f) })),
  ];
  return ok(
    QualityGateReport.parse({
      id: input.id,
      producedWith: {
        qualityGateReportSchema: QUALITY_GATE_REPORT_SCHEMA_VERSION,
        packageQualityRubric: versionOf(input.rubricMarkdown),
        packageQualityGateRoleContract: versionOf(input.gateRoleContractMarkdown),
      },
      flightPackageId: input.flightPackageId,
      codeChecks: input.codeChecks,
      findings,
      findingsStamp: input.findingsStamp,
      verdict: blockingReasons.length === 0 ? "approve" : "revise",
      blockingReasons,
      recommendedChanges: failed.map((f) => ({ ruleId: f.ruleId, change: changeOf(f), blocking: blocks(f.ruleId) })),
    }),
  );
}

export function gateVerdictOf(report: QualityGateReport): GateVerdict {
  const { producedWith, verdict, blockingReasons, recommendedChanges } = report;
  return GateVerdict.parse({ producedWith, verdict, blockingReasons, recommendedChanges });
}
