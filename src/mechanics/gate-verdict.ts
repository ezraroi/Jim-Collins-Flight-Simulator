/**
 * Assembles a Quality Gate Report from the Gate LLM's findings and the code
 * checks, and derives the verdict (package-quality-gate-role-contract.md, GC-07).
 *
 * Code, never an LLM. Whether a failed rule blocks is read from the *Blocks*
 * column of the Package Quality Rubric, so the rule has one source. A report is
 * refused when the findings leave a rule unjudged or name one the Rubric does
 * not hold.
 *
 * The flight record stores only what code decides here (`gateVerdictOf`); the
 * findings stay on the Gate's model-call event, and the report is built from
 * both when read (flight-record-views.ts).
 */
import { CODE_CHECKS } from "./gate-code-checks";
import {
  CodeCheck,
  GateFindings,
  GateVerdict,
  QUALITY_GATE_REPORT_SCHEMA_VERSION,
  QualityGateReport,
} from "@/authored/quality-gate-report.schema";
import type { Stamp } from "@/authored/stamp.schema";

/** The version a file states in its header: `**Version:** 0.1`. The report's stamps are read from the files judged under, never typed here. */
export function versionOf(markdown: string): string {
  const m = /\*\*Version:\*\*\s*([0-9][0-9.]*)/.exec(markdown);
  if (!m) throw new Error("the file states no version in its header");
  return m[1]!;
}

/** Rule IDs in the Rubric mapped to whether a failure of that rule blocks. */
export function parseRubric(markdown: string): Map<string, boolean> {
  const blocks = new Map<string, boolean>();
  for (const line of markdown.split("\n")) {
    const idCell = /^\| ([A-Z]{2}-\d\d(?:, [A-Z]{2}-\d\d)*) \|/.exec(line);
    if (!idCell) continue;
    const cells = line.split("|").map((c) => c.trim());
    const last = cells[cells.length - 2];
    if (last !== "yes" && last !== "no") continue;
    for (const id of idCell[1]!.split(", ")) blocks.set(id, last === "yes");
  }
  return blocks;
}

/** The text of each input the Gate was given, for checking that its quotations are exact. */
type EvidenceTexts = {
  package: string;
  collinsResponses: string;
  lastFlownPackage?: string;
  bundle: string;
  brief: string;
};

/** The strings in a value, in order, one to a line: what a reader of the record would call its words. */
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

const normalize = (t: string) =>
  t
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

export type ReportInput = {
  id: string;
  flightPackageId: string;
  /** The Brief's minimum number of structural differences. Where 0, VP-03 and VP-04 are not judged. */
  minimumStructuralDifferences: number;
  codeChecks: CodeCheck[];
  findings: GateFindings;
  /** The stamp code wrote for the Gate LLM's call that produced the findings. */
  findingsStamp: Stamp;
  rubricMarkdown: string;
  gateRoleContractMarkdown: string;
  evidenceTexts: EvidenceTexts;
};

export function assembleReport(input: ReportInput): QualityGateReport {
  const rubric = parseRubric(input.rubricMarkdown);
  const findings = GateFindings.parse(input.findings).findings;
  const seen = new Set<string>();
  for (const f of findings) {
    if (!rubric.has(f.ruleId)) throw new Error(`${f.ruleId} is not a rule in the Rubric`);
    if (seen.has(f.ruleId)) throw new Error(`${f.ruleId} is judged twice`);
    seen.add(f.ruleId);
    const notJudged = (f.ruleId === "VP-03" || f.ruleId === "VP-04") && input.minimumStructuralDifferences === 0;
    if (f.result === "not applicable" && !notJudged) throw new Error(`${f.ruleId} cannot be not applicable here`);
    if (f.result !== "not applicable" && notJudged)
      throw new Error(`${f.ruleId} is not judged where the Brief's minimum is 0`);
    if (f.sameFlawAs && !findings.some((g) => g.ruleId === f.sameFlawAs)) {
      throw new Error(`${f.ruleId} names ${f.sameFlawAs} as the same flaw, which has no finding`);
    }
  }
  for (const name of CODE_CHECKS) {
    if (input.codeChecks.filter((c) => c.check === name).length !== 1)
      throw new Error(`the code check "${name}" is not recorded exactly once`);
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
      if (source === undefined) throw new Error(`${f.ruleId} quotes the ${e.from}, which the Gate was not given`);
      if (!normalize(source).includes(normalize(e.quote)))
        throw new Error(`${f.ruleId} quotes words that are not in the ${e.from}: "${e.quote.slice(0, 60)}"`);
    }
  }
  const unjudged = [...rubric.keys()].filter((id) => !seen.has(id));
  if (unjudged.length > 0) throw new Error(`the findings leave ${unjudged.join(", ")} unjudged`);

  const failed = findings.filter((f) => f.result === "fail");
  const blockingFindings = failed.filter((f) => rubric.get(f.ruleId));
  const failedCode = input.codeChecks.filter((c) => !c.passed);
  const blockingReasons = [
    ...failedCode.map((c) => ({ ruleId: c.check, reason: c.detail ?? `${c.check} failed` })),
    ...blockingFindings.map((f) => ({ ruleId: f.ruleId, reason: f.change! })),
  ];
  return QualityGateReport.parse({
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
    recommendedChanges: failed.map((f) => ({ ruleId: f.ruleId, change: f.change!, blocking: rubric.get(f.ruleId)! })),
  });
}

/** What the flight record stores of a report: code's verdict and what follows from it, with the versions it was derived under. */
export function gateVerdictOf(report: QualityGateReport): GateVerdict {
  const { producedWith, verdict, blockingReasons, recommendedChanges } = report;
  return GateVerdict.parse({ producedWith, verdict, blockingReasons, recommendedChanges });
}
