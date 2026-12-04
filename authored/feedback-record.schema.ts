/**
 * Feedback Record schema, version 0.2.
 *
 * Shape only. A Feedback Record is the structured record of what a pilot says
 * back about a flight: disputes, corrections and experience feedback (SC §8.11,
 * §16.6). In the MVP the pilot gives it at the debrief (MVP §8).
 *
 * **Append-only by shape.** A Feedback Record is a log of entries, each written
 * once and linked by `feedbackId`; nothing is edited (SC §16.6 Invariant; MVP
 * §5). A dispute is opened, talked through with one fresh Evaluator context,
 * and decided once by another (evaluator-role-contract.md, EV-15 to EV-18).
 * Experience feedback is acknowledged and not argued (PC §20.2).
 *
 * Every entry is kept for product-health review and never becomes a claim about
 * the pilot (SC §16.7, AT-30). The checks are feedback-record-checks.ts.
 */
import { z } from "zod/v4";
import { Stamp } from "./stamp.schema";

export const FEEDBACK_RECORD_SCHEMA_VERSION = "0.2";

const id = z.string().min(1);
const text = z.string().min(1);
const at = z.string().min(1).describe("When it was written, as an ISO 8601 time.");

/** What an Evaluator context's entry was produced by: the shared stamp, whose component is the Evaluator. Code writes it (stamp.schema.ts; MVP §11). */
const EvaluatorStamp = Stamp.refine((st) => st.component === "Evaluator", { message: "an Evaluator entry's stamp names the Evaluator" });

/** SC §16.6's feedback categories. */
export const FeedbackCategory = z.enum([
  "factual correction",
  "Collins/content correction",
  "scenario relevance",
  "difficulty and burden",
  "interaction preference",
  "developmental self-observation",
  "later real-world outcome",
]);

/** SC §16.6's dispute types. */
export const DisputeType = z.enum([
  "factual or transcript correction",
  "Collins/content correction",
  "criterion or product-design dispute",
  "professional-judgment dispute",
  "experience authority",
]);

/**
 * The options the pilot picks from (decided in #37, Q6). These are working
 * labels; the words the pilot sees are the interface specification's (step 8).
 * Each maps to SC §16.6's two axes. A pilot's own words go in `pilotText`.
 */
export const PILOT_OPTIONS = {
  "the debrief got wrong what I said": { category: "factual correction", disputeType: "factual or transcript correction" },
  "the Collins point is wrong": { category: "Collins/content correction", disputeType: "Collins/content correction" },
  "I disagree with the judgment": { category: null, disputeType: "professional-judgment dispute" },
  "the criterion doesn't fit": { category: null, disputeType: "criterion or product-design dispute" },
  "this flight was too heavy": { category: "difficulty and burden", disputeType: "experience authority" },
  "this flight was not useful or relevant": { category: "scenario relevance", disputeType: "experience authority" },
} as const satisfies Record<string, { category: z.infer<typeof FeedbackCategory> | null; disputeType: z.infer<typeof DisputeType> }>;

export const PilotOption = z.enum(Object.keys(PILOT_OPTIONS) as [keyof typeof PILOT_OPTIONS, ...(keyof typeof PILOT_OPTIONS)[]]);

/** What a dispute is about (decided in #37, Q13). */
export const Target = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("judgment"), evaluationReportId: id, judgmentId: id }).strict(),
  z.object({ kind: z.literal("debrief"), evaluationReportId: id }).strict().describe("Something the debrief left out, or the debrief as a whole."),
  z.object({ kind: z.literal("flight") }).strict().describe("Experience feedback: about the flight, not a judgment."),
]);

const Opened = z
  .object({
    entry: z.literal("opened"),
    feedbackId: id,
    flightId: id,
    pilotId: id.describe("Each pilot's records stay separate. SC §16.8."),
    at,
    option: PilotOption,
    category: FeedbackCategory.nullable(),
    disputeType: DisputeType,
    target: Target,
    pilotText: text.optional(),
    collinsEntryNodeId: id
      .optional()
      .describe("A Collins dispute about a concept the bundle does not hold: the entry the pilot picked from the copy's names, which code loads (CG-27)."),
  })
  .strict();

const Turn = z
  .object({
    entry: z.literal("turn"),
    feedbackId: id,
    index: z.number().int().min(1),
    speaker: z.enum(["pilot", "evaluator"]),
    text,
    at,
    stamp: EvaluatorStamp.optional().describe("Required on the Evaluator's turns."),
  })
  .strict()
  .superRefine((t, ctx) => {
    if ((t.speaker === "evaluator") !== (t.stamp !== undefined)) {
      ctx.addIssue({ code: "custom", path: ["stamp"], message: "an Evaluator turn, and only one, carries its stamp (SC §5.4)" });
    }
  })
  .describe("One turn of the dispute conversation. The Evaluator's turns are its dispute-talk context's (EV-15).");

const TalkEnded = z
  .object({ entry: z.literal("talk ended"), feedbackId: id, by: z.enum(["pilot", "evaluator"]), at })
  .strict()
  .describe("The conversation ends explicitly. PC §12.9.");

const TypeReading = z
  .object({ entry: z.literal("type reading"), feedbackId: id, readAs: DisputeType, why: text, at })
  .strict()
  .describe("The dispute talk read the dispute as another type. Recorded beside the pilot's choice, never replacing it (EV-16).");

/** The outcomes a decision may have. Which are allowed for which dispute type is in DECISION_OUTCOMES. */
export const DecisionOutcome = z.enum([
  "corrected report",
  "not upheld",
  "contested",
  "routed to the design-team read",
  "to the design team by hand",
  "not judged",
]);

/** MVP §5, as decided in #37 (collision 2). The pilot's chosen type limits the outcomes. */
export const DECISION_OUTCOMES: Record<z.infer<typeof DisputeType>, z.infer<typeof DecisionOutcome>[]> = {
  "factual or transcript correction": ["corrected report", "not upheld"],
  "Collins/content correction": ["corrected report", "not upheld", "to the design team by hand", "not judged"],
  "professional-judgment dispute": ["contested"],
  "criterion or product-design dispute": ["routed to the design-team read"],
  "experience authority": [],
};

/**
 * What the dispute-decision context produces: the decision alone. It holds no
 * stamp; code adds the entry's identifiers, time and stamp (MVP §11).
 */
const decisionFields = {
  outcome: DecisionOutcome,
  reason: text.describe("What the pilot is told, and why. PC §20.2: explain, neither surrender nor insist."),
  correctedReportId: id.optional().describe("Required for a corrected report: the new Evaluation Report, added beside the old one. MVP §5."),
  citation: z
    .object({ nodeId: id, section: text })
    .strict()
    .optional()
    .describe("Required for a Collins dispute not upheld: the entry and section relied on. CG-19."),
  rationales: z
    .object({ evaluator: text, pilot: text })
    .strict()
    .optional()
    .describe("Required for a contested judgment: both rationales kept. SC §16.6."),
  retestWouldTest: text.optional().describe("Required for a contested judgment: what a retest would test. Nothing acts on it in the MVP (EV-17; decided in #37, Q9)."),
};

type DecisionLike = { outcome: z.infer<typeof DecisionOutcome>; correctedReportId?: string; rationales?: unknown; retestWouldTest?: string };
const decisionRules = (d: DecisionLike, ctx: z.RefinementCtx) => {
  if (d.outcome === "corrected report" && !d.correctedReportId) {
    ctx.addIssue({ code: "custom", path: ["correctedReportId"], message: "a corrected report names the new report" });
  }
  if (d.outcome === "contested" && !d.rationales) {
    ctx.addIssue({ code: "custom", path: ["rationales"], message: "a contested judgment keeps both rationales (SC §16.6)" });
  }
  if (d.outcome === "contested" && !d.retestWouldTest) {
    ctx.addIssue({ code: "custom", path: ["retestWouldTest"], message: "a contested judgment says what a retest would test (MVP §5)" });
  }
};

export const DisputeDecisionOutput = z.object(decisionFields).strict().superRefine(decisionRules);

/** What the dispute-talk context produces for one turn: its words alone. Code adds the rest (MVP §11). */
export const DisputeTalkOutput = z.object({ text }).strict();

const Decision = z
  .object({
    entry: z.literal("decision"),
    feedbackId: id,
    at,
    stamp: EvaluatorStamp,
    ...decisionFields,
  })
  .strict()
  .superRefine(decisionRules)
  .describe("Made once, by the dispute-decision context (EV-17).");

const Acknowledgment = z
  .object({ entry: z.literal("acknowledgment"), feedbackId: id, text, at })
  .strict()
  .describe("Experience feedback: a fixed acknowledgment from code, no argument. PC §20.2.");

export const FeedbackEntry = z.discriminatedUnion("entry", [Opened, Turn, TalkEnded, TypeReading, Decision, Acknowledgment]);

/** One flight's Feedback Record: its entries, in the order written. */
export const FeedbackRecord = z.array(FeedbackEntry);

export type FeedbackEntry = z.infer<typeof FeedbackEntry>;
export type FeedbackRecord = z.infer<typeof FeedbackRecord>;
