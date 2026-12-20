import { z } from "zod/v4";
import { EvaluatorOutput, RecordedEvaluatorOutput } from "./evaluation-report.schema";
import { Stamp } from "./stamp.schema";

export const FEEDBACK_RECORD_SCHEMA_VERSION = "0.11";

const id = z.string().min(1);
const text = z.string().min(1);
const at = z.string().min(1).describe("When its event was written, as an ISO 8601 time; code fills it from the event.");

/** stamp.schema.ts; MVP §11 */
const EvaluatorStamp = Stamp.refine((st) => st.component === "Evaluator", {
  error: "an Evaluator part's stamp names the Evaluator",
});

/** SC §16.6 */
export const FeedbackCategory = z.enum([
  "factual correction",
  "Collins/content correction",
  "scenario relevance",
  "difficulty and burden",
  "interaction preference",
  "developmental self-observation",
  "later real-world outcome",
]);

/** SC §16.6 */
export const DisputeType = z.enum([
  "factual or transcript correction",
  "Collins/content correction",
  "criterion or product-design dispute",
  "professional-judgment dispute",
  "experience authority",
]);

/** #37, Q6; #56, Q20, Q25; interface-words.ts; SC §16.6; PC §20.2 */
const PILOT_OPTION_IDS = [
  "factual",
  "collins",
  "judgment",
  "criterion",
  "too-heavy",
  "too-light",
  "useful",
  "not-useful",
] as const;

export const PILOT_OPTIONS = {
  factual: { category: "factual correction", disputeType: "factual or transcript correction" },
  collins: { category: "Collins/content correction", disputeType: "Collins/content correction" },
  judgment: { category: null, disputeType: "professional-judgment dispute" },
  criterion: { category: null, disputeType: "criterion or product-design dispute" },
  "too-heavy": { category: "difficulty and burden", disputeType: "experience authority" },
  "too-light": { category: "difficulty and burden", disputeType: "experience authority" },
  useful: { category: "scenario relevance", disputeType: "experience authority" },
  "not-useful": { category: "scenario relevance", disputeType: "experience authority" },
} as const satisfies Record<
  (typeof PILOT_OPTION_IDS)[number],
  { category: z.infer<typeof FeedbackCategory> | null; disputeType: z.infer<typeof DisputeType> }
>;

const PilotOption = z.enum(PILOT_OPTION_IDS);

/** IF-20, IF-26; #79 */
export const DebriefAbout = z.enum(["classification", "standard", "omission"]);

/** #37, Q13 */
const Target = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("judgment"), evaluationReportId: id, judgmentId: id }).strict(),
  z
    .object({ kind: z.literal("debrief"), about: DebriefAbout, evaluationReportId: id })
    .strict()
    .describe("The debrief as a whole: its classification, its standard, or something it left out."),
  z
    .object({ kind: z.literal("flight") })
    .strict()
    .describe("Experience feedback: about the flight, not a judgment."),
]);

export const FeedbackOpened = z
  .object({
    option: PilotOption,
    category: FeedbackCategory.nullable(),
    disputeType: DisputeType,
    target: Target,
    pilotText: text.optional(),
    collinsEntryNodeId: id
      .optional()
      .describe(
        "A Collins dispute: the entry the pilot picked from the copy's names, which code loads where the bundle does not hold it (CG-27).",
      ),
  })
  .strict();

export const PilotDisputeTurn = z.object({ text }).strict();

/** PC §20.2 */
export const Acknowledgment = z.object({ text }).strict();

/** EV-15, EV-16; MVP §5 */
export const DisputeTalkOutput = z
  .object({
    text: text.describe(
      "One turn to the pilot: one point, the point first, answering what the pilot raised at the length of the pilot's message, never repeating what the pilot just said. EV-15, EV-20.",
    ),
    typeReading: z
      .object({ readAs: DisputeType, why: text })
      .strict()
      .optional()
      .describe(
        "The dispute reads as another type than the pilot chose. Recorded beside the pilot's choice, never replacing it (EV-16).",
      ),
    endsTalk: z
      .literal(true)
      .optional()
      // PC §12.9
      .describe(
        "The Evaluator ends the talk explicitly; a decision follows. Only in a turn that holds no question, and no offer or condition the pilot could answer (EV-15).",
      ),
  })
  .strict();

export const DecisionOutcome = z.enum([
  "corrected report",
  "not upheld",
  "contested",
  "routed to the design-team read",
  "to the design team by hand",
  "not judged",
]);

/** MVP §5; #37, collision 2 */
export const DECISION_OUTCOMES: Record<z.infer<typeof DisputeType>, z.infer<typeof DecisionOutcome>[]> = {
  "factual or transcript correction": ["corrected report", "not upheld"],
  "Collins/content correction": ["corrected report", "not upheld", "to the design team by hand", "not judged"],
  "professional-judgment dispute": ["contested"],
  "criterion or product-design dispute": ["routed to the design-team read"],
  "experience authority": [],
};

const decisionFields = {
  outcome: DecisionOutcome,
  // PC §20.2; IF-25
  reason: text.describe(
    "All the pilot reads of the decision: the outcome in words, never its label; why, from the flight record; and what follows — for contested, both readings, each stated once, and what another flight could show about it; for a corrected report, what changed. Never repeats a quote or an argument the dispute talk gave. It explains, neither surrendering nor insisting. EV-17, EV-20.",
  ),
  citation: z
    .object({ nodeId: id, section: text })
    .strict()
    .optional()
    .describe("Required for a Collins dispute not upheld: the entry and section relied on. CG-19."),
  rationales: z
    .object({ evaluator: text, pilot: text })
    .strict()
    .optional()
    // SC §16.6
    .describe(
      "Required for a contested judgment: both rationales kept for the record, each stated once, as the reason gives them. EV-17, EV-20.",
    ),
  retestWouldTest: text
    .optional()
    // #37
    .describe(
      "Required for a contested judgment: what a retest would test, kept for the record as the reason gives it. Nothing in the product acts on it (EV-17, EV-20).",
    ),
};

type DecisionLike = { outcome: z.infer<typeof DecisionOutcome>; rationales?: unknown; retestWouldTest?: string };
const decisionRules = (d: DecisionLike, ctx: z.RefinementCtx) => {
  if (d.outcome === "contested" && !d.rationales) {
    ctx.addIssue({
      code: "custom",
      path: ["rationales"],
      message: "a contested judgment keeps both rationales (SC §16.6)",
    });
  }
  if (d.outcome === "contested" && !d.retestWouldTest) {
    ctx.addIssue({
      code: "custom",
      path: ["retestWouldTest"],
      message: "a contested judgment says what a retest would test (MVP §5)",
    });
  }
};

const decisionOutput = <Report extends z.ZodType>(report: Report) =>
  z
    .object({
      ...decisionFields,
      // MVP §5
      correctedReport: report
        .optional()
        .describe("Required for, and only for, a corrected report: its content. EV-17."),
    })
    .strict()
    .check(
      z.superRefine((d, ctx) => {
        decisionRules(d, ctx);
        if ((d.outcome === "corrected report") !== (d.correctedReport !== undefined)) {
          ctx.addIssue({
            code: "custom",
            path: ["correctedReport"],
            message: "a corrected report, and only one, carries the report's content (EV-17)",
          });
        }
      }),
    );

/** EV-17; MVP §5 */
export const DisputeDecisionOutput = decisionOutput(EvaluatorOutput);

/** ADR 0001; flight-record-upgrades.ts */
export const RecordedDisputeDecisionOutput = decisionOutput(RecordedEvaluatorOutput);

const Opened = FeedbackOpened.extend({
  kind: z.literal("opened"),
  feedbackId: id,
  flightId: id,
  pilotId: id.describe("Each pilot's records stay separate. SC §16.8."),
  at,
}).strict();

const Turn = z
  .object({
    kind: z.literal("turn"),
    feedbackId: id,
    index: z.number().int().min(1),
    speaker: z.enum(["pilot", "evaluator"]),
    text,
    at,
    stamp: EvaluatorStamp.optional().describe("Required on the Evaluator's turns."),
    replaced: z
      .literal(true)
      .optional()
      .describe(
        "An Evaluator turn refused after its words streamed to the pilot, read from its stored output; the next attempt at the same index replaced it (MVP §11).",
      ),
  })
  .strict()
  .check(
    z.superRefine((t, ctx) => {
      if ((t.speaker === "evaluator") !== (t.stamp !== undefined)) {
        ctx.addIssue({
          code: "custom",
          path: ["stamp"],
          message: "an Evaluator turn, and only one, carries its stamp (SC §5.4)",
        });
      }
      if (t.replaced && t.speaker !== "evaluator") {
        ctx.addIssue({
          code: "custom",
          path: ["replaced"],
          message: "only an Evaluator turn streams, and so only one is replaced",
        });
      }
    }),
  )
  .describe("One turn of the dispute conversation. The Evaluator's turns are its dispute-talk context's (EV-15).");

const TalkEnded = z
  .object({ kind: z.literal("talk ended"), feedbackId: id, by: z.enum(["pilot", "evaluator"]), at })
  .strict()
  .describe("The conversation ends explicitly. PC §12.9.");

const TypeReading = z
  .object({ kind: z.literal("type reading"), feedbackId: id, readAs: DisputeType, why: text, at })
  .strict()
  .describe(
    "The dispute talk read the dispute as another type. Recorded beside the pilot's choice, never replacing it (EV-16).",
  );

const Decision = z
  .object({
    kind: z.literal("decision"),
    feedbackId: id,
    at,
    stamp: EvaluatorStamp,
    ...decisionFields,
    correctedReportId: id
      .optional()
      .describe("For a corrected report: the new Evaluation Report, added beside the old one. MVP §5."),
  })
  .strict()
  .check(
    z.superRefine((d, ctx) => {
      decisionRules(d, ctx);
      if ((d.outcome === "corrected report") !== (d.correctedReportId !== undefined)) {
        ctx.addIssue({
          code: "custom",
          path: ["correctedReportId"],
          message: "a corrected report, and only one, names the new report",
        });
      }
    }),
  )
  .describe("Made once, by the dispute-decision context (EV-17).");

const Acknowledged = Acknowledgment.extend({ kind: z.literal("acknowledgment"), feedbackId: id, at })
  .strict()
  .describe("Experience feedback: a fixed acknowledgment from code, no argument. PC §20.2.");

const FeedbackPart = z.discriminatedUnion("kind", [Opened, Turn, TalkEnded, TypeReading, Decision, Acknowledged]);

/** MVP §5; MVP §11, *The flight record* */
export const FeedbackRecord = z.array(FeedbackPart);

export type FeedbackOpened = z.infer<typeof FeedbackOpened>;
export type DisputeTalkOutput = z.infer<typeof DisputeTalkOutput>;
export type DisputeDecisionOutput = z.infer<typeof DisputeDecisionOutput>;
export type FeedbackRecord = z.infer<typeof FeedbackRecord>;
