import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { Capability } from "./flight-package.schema";

export const EVALUATION_REPORT_SCHEMA_VERSION = "0.10";

const id = z.string().min(1);
const text = z.string().min(1);

/** EV-03 */
const EvidenceSource = z.enum(["pilot", "runtime", "flight-package", "bundle"]);

/** PC §18.2 */
export const Evidence = z
  .object({
    from: EvidenceSource,
    quote: text.describe(
      // EV-03, EV-20
      "Copied exactly. A quote of the pilot's words is the shortest span that shows the behavior, not the whole turn.",
    ),
  })
  .strict();

/** PC P10, §15.2, §15.3 */
const Judgment = z
  .object({
    id,
    // PC P10; PC §15.2, §15.3; SC §12.3
    kind: z.enum(["direct", "contestable"]),
    claim: text.describe(
      "The judgment's point: one observed behavior, in the words the pilot reads, the point first. EV-08, EV-20.",
    ),
    rationale: text
      .optional()
      // PC §15.3; SC §12.3
      .describe(
        "Only why the claim holds, never the claim again; calibration is one qualifier in the sentence that makes the claim. Required for a contestable judgment, which MUST be inspectable and contestable. EV-04, EV-20.",
      ),
    evidence: z
      .array(Evidence)
      .min(1)
      // PC P10, §18.2; SC §12.3
      .describe(
        "The exact session evidence the judgment rests on, at least one quote of the pilot's own words among it, and a quote of the bundle where the judgment makes a Collins point. EV-03, EV-13.",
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
export const OutcomeLabel = z.enum([
  "independent arrival",
  "scaffolded arrival",
  "not yet arrived",
  "productive stopping",
  "pilot-ended session",
]);
export type OutcomeLabel = z.infer<typeof OutcomeLabel>;

const Classification = z
  .object({
    // SC §14.1; PC §13.3
    label: OutcomeLabel,
    // PC §13.3, §10.6
    route: text.describe(
      "What happened and why, in plain words: the final arrival and why it is defensible, pointing to the judgments by what they found and never quoting them again. Never names the label: code ends this paragraph with a fixed sentence that names it and says what it means. A description, never a badge, colour or score (EV-07, EV-08, EV-20).",
    ),
    judgmentIds: z.array(id).min(1).describe("The judgments the classification rests on."),
  })
  .strict();

/** MVP §8; EV-09 */
const CriteriaStated = z
  .object({
    // MVP §8
    aim: Capability.describe("The flight's aim, from the package."),
    evidenceOfArrival: z
      .array(text)
      .min(1)
      // SC §8.6
      .describe("Items of the Evaluation Contract's observable evidence of arrival, copied exactly. EV-09."),
    attractiveFailuresFallenInto: z
      .array(
        z
          .object({
            // SC §8.6
            failureId: id.describe("An attractive failure of the package's Evaluation Contract."),
            statement: text.describe("How the debrief names it to the pilot."),
            quote: text.describe("The shortest span of the pilot's own words that shows it, copied exactly. EV-20."),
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

/** MVP §5; MVP §11, *The model* */
export const EvaluatorOutput = z
  .object({
    debrief: z
      .object({
        // PC §21.3
        firstLayer: text.describe(
          "The one thing to take from this flight: the most important developmental edge, in the pilot's terms, the point first; never the classification. EV-08, EV-20.",
        ),
        // PC §12.8, §21.3
        detail: text.describe(
          "Only what no other part holds: what the pilot could try later in an unfamiliar situation, and confidence and uncertainty, each stated once, plainly. Never restates a judgment, quotes what a judgment quotes, or repeats the route. EV-08, EV-20.",
        ),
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

/** IF-18; ADR 0001; flight-record-upgrades.ts */
export const RecordedEvaluatorOutput = EvaluatorOutput.extend({
  classification: Classification.extend({
    routeNamesLabel: z
      .literal(true)
      .optional()
      .describe("Code gives it, on reading, to a report written when the route itself named the label."),
  }).strict(),
}).strict();

/** MVP §5 */
export const EvaluationReport = RecordedEvaluatorOutput.extend({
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
