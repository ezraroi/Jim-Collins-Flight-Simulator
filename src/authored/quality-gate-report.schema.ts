/** package-quality-rubric.md, Part 1; package-quality-gate-role-contract.md, GC-07; SC §8.17, §15.4, §15.5; MVP §5; MVP §11, *The Run Harness*, model rule 1; stamp.schema.ts */
import { z } from "zod/v4";
import { Stamp } from "./stamp.schema";

export const QUALITY_GATE_REPORT_SCHEMA_VERSION = "0.4";

const text = z.string().min(1);
const ruleId = z.string().regex(/^[A-Z]{2}-\d\d$/, "a rule ID such as SG-01");

/** Where a quotation comes from: one of the things the Gate was given. */
const EvidenceSource = z.enum(["package", "collins-responses", "last-flown-package", "bundle", "brief"]);

/** The words of one input, copied exactly. Code checks that they occur there (gate-verdict.ts). */
const Evidence = z.object({ from: EvidenceSource, quote: text }).strict();

/** Rubric, Part 1 */
const Finding = z
  .object({
    ruleId,
    result: z
      .enum(["pass", "fail", "not applicable"])
      .describe(
        "*Not applicable* only where the Rubric says the rule is not judged: VP-03 and VP-04 where the Brief's minimum is 0.",
      ),
    evidence: z
      .array(Evidence)
      .describe(
        "The words the finding rests on, each copied exactly from the input it names. Required on a pass or a fail; a finding with none is not a finding.",
      ),
    change: text.optional().describe("What would have to change. Required on a fail."),
    sameFlawAs: ruleId.optional().describe("Where one flaw breaks two rules, the second finding names the first."),
  })
  .strict()
  .check(
    z.superRefine((f, ctx) => {
      if (f.result === "fail" && !f.change) {
        ctx.addIssue({
          code: "custom",
          path: ["change"],
          message: `a fail on ${f.ruleId} must say what would have to change`,
        });
      }
      if (f.result !== "not applicable" && f.evidence.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["evidence"],
          message: `a ${f.result} on ${f.ruleId} must quote what it rests on`,
        });
      }
      if (f.sameFlawAs === f.ruleId) {
        ctx.addIssue({
          code: "custom",
          path: ["sameFlawAs"],
          message: "a finding cannot name itself as the same flaw",
        });
      }
    }),
  );

export const GateFindings = z.object({ findings: z.array(Finding).min(1) }).strict();

/** SC §15.3; VP-02; CG-20 */
export const CodeCheck = z.object({ check: text, passed: z.boolean(), detail: text.optional() }).strict();

const ReportProducedWith = z
  .object({
    qualityGateReportSchema: text,
    packageQualityRubric: text,
    packageQualityGateRoleContract: text,
  })
  .catchall(text);
const BlockingReasons = z.array(z.object({ ruleId: text, reason: text }).strict());
const RecommendedChanges = z.array(z.object({ ruleId: text, change: text, blocking: z.boolean() }).strict());
const Verdict = z
  .enum(["approve", "revise", "reject"])
  .describe("Derived by code. The MVP produces approve and revise; reject is held (GC-07).");

/** What code decides, and the flight record stores: the verdict and what follows from it, with the versions it was derived under. */
export const GateVerdict = z
  .object({
    producedWith: ReportProducedWith,
    verdict: Verdict,
    blockingReasons: BlockingReasons,
    recommendedChanges: RecommendedChanges,
  })
  .strict();

/** The report as code builds it from the flight record's events. */
export const QualityGateReport = z
  .object({
    id: text,
    producedWith: ReportProducedWith,
    flightPackageId: text.describe("The Flight Package this report is for. SC §8.17; §15.5."),
    codeChecks: z.array(CodeCheck),
    findings: z.array(Finding).min(1),
    findingsStamp: Stamp.refine((st) => st.component === "Package Quality Gate", {
      error: "the findings' stamp names the Package Quality Gate",
    }).describe("What produced the findings: the stamp on the Gate's model-call event, shown here. SC §5.4; MVP §11."),
    verdict: Verdict,
    blockingReasons: BlockingReasons,
    recommendedChanges: RecommendedChanges,
  })
  .strict();

export type GateFindings = z.infer<typeof GateFindings>;
export type CodeCheck = z.infer<typeof CodeCheck>;
export type GateVerdict = z.infer<typeof GateVerdict>;
export type QualityGateReport = z.infer<typeof QualityGateReport>;
