/**
 * SC §8.9, §12.3; MVP §5; MVP §8; MVP §11; evaluator-role-contract.md; flight-record.schema.ts;
 * feedback-record.schema.ts; stamp.schema.ts
 */
import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { Capability } from "./flight-package.schema";

export const EVALUATION_REPORT_SCHEMA_VERSION = "0.5";

const id = z.string().min(1);
const text = z.string().min(1);

/**
 * Where a quotation comes from: one of the things the Evaluator was given. The
 * transcript is two sources: the pilot's own words, and the Runtime's.
 */
const EvidenceSource = z.enum(["pilot", "runtime", "flight-package", "bundle"]);

/** PC §18.2 */
export const Evidence = z.object({ from: EvidenceSource, quote: text }).strict();

/**
 * One judgment. PC P10: every evaluation refers to observable evidence and
 * distinguishes direct assessment (PC §15.2) from contestable professional
 * judgment (PC §15.3). A dispute attaches to one judgment by its ID.
 */
const Judgment = z
  .object({
    id,
    kind: z.enum(["direct", "contestable"]).describe("PC P10; PC §15.2, §15.3; SC §12.3."),
    claim: text.describe("What the Evaluator judged, in the words the pilot reads. EV-08."),
    rationale: text
      .optional()
      .describe(
        "Why. Required for a contestable judgment, which MUST be inspectable and contestable. PC §15.3; SC §12.3.",
      ),
    evidence: z
      .array(Evidence)
      .min(1)
      .describe(
        "The exact session evidence the judgment rests on, at least one quote of the pilot's own words among it. PC P10, §18.2; SC §12.3; EV-03.",
      ),
  })
  .strict()
  .check(
    z.superRefine((j, ctx) => {
      if (!j.evidence.some((e) => e.from === "pilot")) {
        ctx.addIssue({
          code: "custom",
          path: ["evidence"],
          message: `judgment ${j.id} must quote the pilot's own words (PC P10)`,
        });
      }
      if (j.kind === "contestable" && !j.rationale) {
        ctx.addIssue({
          code: "custom",
          path: ["rationale"],
          message: `contestable judgment ${j.id} must state its rationale (PC §15.3)`,
        });
      }
    }),
  );

/** SC §14.1; PC §13.3 */
const OutcomeLabel = z.enum([
  "independent arrival",
  "scaffolded arrival",
  "not yet arrived",
  "productive stopping",
  "pilot-ended session",
]);

const Classification = z
  .object({
    label: OutcomeLabel.describe("SC §14.1; PC §13.3."),
    route: text.describe(
      "The route in plain words, with its reason, naming the label in its sentence: a description, never a badge, colour or score. The pilot sees this and not the bare label (EV-07; PC §13.3, §10.6).",
    ),
    judgmentIds: z.array(id).min(1).describe("The judgments the classification rests on."),
  })
  .strict();

/** MVP §8; EV-09 */
const CriteriaStated = z
  .object({
    aim: Capability.describe("The flight's aim, from the package. MVP §8."),
    evidenceOfArrival: z
      .array(text)
      .min(1)
      .describe("Items of the Evaluation Contract's observable evidence of arrival, copied exactly. SC §8.6; EV-09."),
    attractiveFailuresFallenInto: z
      .array(
        z
          .object({
            failureId: id.describe("An attractive failure of the package's Evaluation Contract. SC §8.6."),
            statement: text.describe("How the debrief names it to the pilot."),
            quote: text.describe("The pilot's own words that show it, copied exactly."),
          })
          .strict(),
      )
      .describe("Only those the pilot's own response fell into; never those avoided or not met. EV-09."),
  })
  .strict();

/** EV-05; MVP §4 */
const UndeclaredHelp = z
  .object({
    turnIndex: z.number().int().min(1).describe("The Runtime turn that gave it."),
    quote: text.describe("The Runtime's words that gave it, copied exactly."),
    what: text.describe("What it supplied, and which pilot reply followed it."),
  })
  .strict();

/** EV-12; SC §15.5 */
const PackageProblem = z
  .object({
    what: text,
    evidence: z.array(Evidence).min(1),
  })
  .strict();

/** What the Evaluator writes. It holds no identifier code knows and no stamp (MVP §11). */
export const EvaluatorOutput = z
  .object({
    debrief: z
      .object({
        firstLayer: text.describe("The key point, visible quickly. PC §21.3."),
        detail: text.describe("The rest of the debrief. PC §12.8, §21.3."),
      })
      .strict(),
    classification: Classification,
    criteriaStated: CriteriaStated,
    judgments: z.array(Judgment).min(1),
    undeclaredHelp: z.array(UndeclaredHelp),
    packageProblems: z.array(PackageProblem),
    collinsResponses: z
      .array(CollinsResponse)
      .describe(
        "Each Collins concept the bundle is silent on that this report withheld, deferred or qualified. CG-21 to CG-24; EV-14.",
      ),
  })
  .strict();

/** The artifact code builds: the Evaluator's output, with what code reads from the flight record's keys. */
export const EvaluationReport = EvaluatorOutput.extend({
  id: id.describe("Code gives it from the event's key."),
  flightId: id,
  corrects: z
    .object({ evaluationReportId: id, feedbackId: id })
    .strict()
    .optional()
    .describe("For a corrected report: the report it corrects and the dispute that led to it. MVP §5."),
}).strict();

export type Evidence = z.infer<typeof Evidence>;
export type EvaluatorOutput = z.infer<typeof EvaluatorOutput>;
export type EvaluationReport = z.infer<typeof EvaluationReport>;
