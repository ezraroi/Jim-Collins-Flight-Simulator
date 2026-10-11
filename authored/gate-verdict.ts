/**
 * Assembles a Quality Gate Report from the Gate LLM's findings and the code
 * checks, and derives the verdict (package-quality-gate-role-contract.md, GC-07).
 *
 * Code, never an LLM. Whether a failed rule blocks is read from the *Blocks*
 * column of the Package Quality Rubric, so the rule has one source. A report is
 * refused when the findings leave a rule unjudged or name one the Rubric does
 * not hold.
 */
import {
  CodeCheck,
  GateFindings,
  QUALITY_GATE_REPORT_SCHEMA_VERSION,
  QualityGateReport,
} from "./quality-gate-report.schema";

export const PACKAGE_QUALITY_RUBRIC_VERSION = "0.1";
export const PACKAGE_QUALITY_GATE_ROLE_CONTRACT_VERSION = "0.1";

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

export type ReportInput = {
  id: string;
  flightPackageId: string;
  /** The Brief's minimum number of structural differences. Where 0, VP-03 and VP-04 are not judged. */
  minimumStructuralDifferences: number;
  codeChecks: CodeCheck[];
  findings: GateFindings;
  rubricMarkdown: string;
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
    if (f.result !== "not applicable" && notJudged) throw new Error(`${f.ruleId} is not judged where the Brief's minimum is 0`);
    if (f.sameFlawAs && !findings.some((g) => g.ruleId === f.sameFlawAs)) {
      throw new Error(`${f.ruleId} names ${f.sameFlawAs} as the same flaw, which has no finding`);
    }
  }
  const unjudged = [...rubric.keys()].filter((id) => !seen.has(id));
  if (unjudged.length > 0) throw new Error(`the findings leave ${unjudged.join(", ")} unjudged`);

  const failed = findings.filter((f) => f.result === "fail");
  const blockingFindings = failed.filter((f) => rubric.get(f.ruleId));
  const failedCode = input.codeChecks.filter((c) => !c.passed);
  const blockingReasons = [
    ...failedCode.map((c) => ({ ruleId: c.check, reason: c.detail ?? `${c.check} failed` })),
    ...blockingFindings.map((f) => ({ ruleId: f.ruleId, reason: f.evidence[0]! })),
  ];
  return QualityGateReport.parse({
    id: input.id,
    producedWith: {
      qualityGateReportSchema: QUALITY_GATE_REPORT_SCHEMA_VERSION,
      packageQualityRubric: PACKAGE_QUALITY_RUBRIC_VERSION,
      packageQualityGateRoleContract: PACKAGE_QUALITY_GATE_ROLE_CONTRACT_VERSION,
    },
    flightPackageId: input.flightPackageId,
    codeChecks: input.codeChecks,
    findings,
    verdict: blockingReasons.length === 0 ? "approve" : "revise",
    blockingReasons,
    recommendedChanges: failed.map((f) => ({ ruleId: f.ruleId, change: f.change!, blocking: rubric.get(f.ruleId)! })),
  });
}
