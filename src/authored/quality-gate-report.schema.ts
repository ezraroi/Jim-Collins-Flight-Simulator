/**
 * Quality Gate Report schema, version 0.4.
 *
 * Shape only. Three shapes: `GateFindings` is what the Package Quality Gate's LLM
 * produces, one finding for each rule it judges (package-quality-rubric.md,
 * Part 1); `GateVerdict` is what code decides from those findings and the code
 * checks (gate-verdict.ts); `QualityGateReport` is the artifact code builds when
 * it is read. The verdict is never the LLM's: code derives it
 * (package-quality-gate-role-contract.md, GC-07).
 *
 * **Each fact is stored once** (flight-record.schema.ts). The flight record
 * holds the Gate's findings, with their stamp, on the Gate's model-call event,
 * the code checks on a *code checks* event, and `GateVerdict` on a *quality gate
 * report* event, all three keyed by the same flight and package attempt. Code
 * builds the report from them (flight-record-views.ts); its ID and its Flight
 * Package come from those keys.
 *
 * SC §8.17 and §15.4 state the report's contents: a verdict of approve, revise
 * or reject, blocking reasons, and recommended changes. SC §15.5 requires the
 * verdict to stay linked to the flight that followed, which it does through the
 * Flight Package it names.
 *
 * The findings hold no stamp: no model writes its own (MVP §11). The report, as
 * code builds it, shows its own `producedWith` and, beside the findings, the
 * stamp on the Gate LLM's model-call event (stamp.schema.ts).
 */
import { z } from "zod/v4";
import { Stamp } from "./stamp.schema";

export const QUALITY_GATE_REPORT_SCHEMA_VERSION = "0.4";

const text = z.string().min(1);
const ruleId = z.string().regex(/^[A-Z]{2}-\d\d$/, "a rule ID such as SG-01");

/** Where a quotation comes from: one of the things the Gate was given. */
export const EvidenceSource = z.enum(["package", "collins-responses", "last-flown-package", "bundle", "brief"]);

/** The words of one input, copied exactly. Code checks that they occur there (gate-verdict.ts). */
export const Evidence = z.object({ from: EvidenceSource, quote: text }).strict();

/** What the Gate's LLM gives for each rule it judges. Rubric, Part 1. */
export const Finding = z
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

/** The Gate LLM's whole output. */
export const GateFindings = z.object({ findings: z.array(Finding).min(1) }).strict();

/** A check that code made: `schema`, `VP-02` or `CG-20`. SC §15.3. */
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

export type Finding = z.infer<typeof Finding>;
export type GateFindings = z.infer<typeof GateFindings>;
export type CodeCheck = z.infer<typeof CodeCheck>;
export type GateVerdict = z.infer<typeof GateVerdict>;
export type QualityGateReport = z.infer<typeof QualityGateReport>;
