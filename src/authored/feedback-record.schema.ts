/**
 * Feedback Record schema, version 0.5.
 *
 * Shape only. A Feedback Record is the structured record of what a pilot says
 * back about a flight: disputes, corrections and experience feedback (SC §8.11,
 * §16.6). In the MVP the pilot gives it at the debrief (MVP §8).
 *
 * **What is stored, and what is built.** Each fact is stored once, as an event
 * of the flight record (flight-record.schema.ts). The pilot's parts are stored
 * as the shapes below that the pilot's actions produce (`FeedbackOpened`,
 * `PilotDisputeTurn`, `Acknowledgment`); the Evaluator's parts are the outputs of
 * its dispute-talk and dispute-decision model calls (`DisputeTalkOutput`,
 * `DisputeDecisionOutput`), each stored with its stamp on that call's event. None
 * of them repeats what its event holds: the flight and the dispute's
 * `feedbackId`, which are in the key, or the pilot and the time, which are on
 * the event. `FeedbackRecord` is the view code builds
 * from those events (flight-record-views.ts), with each part's identifiers,
 * time and stamp filled in from its event.
 *
 * **Append-only.** Every part is written once and linked by `feedbackId`;
 * nothing is edited (SC §16.6 Invariant; MVP §5). A dispute is opened, talked
 * through with one fresh Evaluator context, and decided once by another
 * (evaluator-role-contract.md, EV-15 to EV-18). Experience feedback is
 * acknowledged and not argued (PC §20.2).
 *
 * Every part is kept for product-health review and never becomes a claim about
 * the pilot (SC §16.7, AT-30). The checks are feedback-record-checks.ts.
 */
import { z } from "zod/v4";
import { EvaluatorOutput } from "./evaluation-report.schema";
import { Stamp } from "./stamp.schema";

export const FEEDBACK_RECORD_SCHEMA_VERSION = "0.5";

const id = z.string().min(1);
const text = z.string().min(1);
const at = z.string().min(1).describe("When its event was written, as an ISO 8601 time; code fills it from the event.");

/** What produced an Evaluator part: the stamp on its model call's event, whose component is the Evaluator. Code writes it (stamp.schema.ts; MVP §11). */
const EvaluatorStamp = Stamp.refine((st) => st.component === "Evaluator", {
  error: "an Evaluator part's stamp names the Evaluator",
});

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
 * The options the pilot picks from, each under a stable ID (decided in #37, Q6;
 * the set and the IDs in #56, Q20 and Q25). The words the pilot sees are not
 * here: they are `PILOT_OPTION_WORDS` in interface-words.ts, so a change of
 * wording changes no stored option. Each ID maps to SC §16.6's two axes. The
 * four experience options are balanced, two on burden and two on usefulness;
 * *scenario relevance* holds usefulness too, which PC §20.2 makes the pilot's
 * call beside relevance. A pilot's own words go in `pilotText`.
 */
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

export const PilotOption = z.enum(PILOT_OPTION_IDS);

/** What a dispute is about (decided in #37, Q13). */
export const Target = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("judgment"), evaluationReportId: id, judgmentId: id }).strict(),
  z
    .object({ kind: z.literal("debrief"), evaluationReportId: id })
    .strict()
    .describe("Something the debrief left out, or the debrief as a whole."),
  z
    .object({ kind: z.literal("flight") })
    .strict()
    .describe("Experience feedback: about the flight, not a judgment."),
]);

/** What the pilot's opening produces. Stored as a *feedback opened* event. */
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

/** One turn the pilot writes in a dispute talk. Stored as a *pilot dispute turn* event. */
export const PilotDisputeTurn = z.object({ text }).strict();

/** Experience feedback's fixed acknowledgment from code, no argument (PC §20.2). Stored as an *acknowledgment* event. */
export const Acknowledgment = z.object({ text }).strict();

/**
 * What the dispute-talk context produces for one turn (EV-15, EV-16): its words,
 * and, when it has them, a reading of the dispute as another type and the end
 * of the talk. It holds no stamp and no identifier; they are on its event.
 */
export const DisputeTalkOutput = z
  .object({
    text,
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
      .describe("The Evaluator ends the talk explicitly; a decision follows (EV-15; PC §12.9)."),
  })
  .strict();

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

const decisionFields = {
  outcome: DecisionOutcome,
  reason: text.describe("What the pilot is told, and why. PC §20.2: explain, neither surrender nor insist."),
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
  retestWouldTest: text
    .optional()
    .describe(
      "Required for a contested judgment: what a retest would test. Nothing acts on it in the MVP (EV-17; decided in #37, Q9).",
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

/**
 * What the dispute-decision context produces: the decision alone and, for a
 * corrected report, that report's content, which code builds into a new
 * Evaluation Report beside the old one (EV-17; MVP §5). It holds no stamp and no
 * identifier; code gives the corrected report its ID from this call's key.
 */
export const DisputeDecisionOutput = z
  .object({
    ...decisionFields,
    correctedReport: EvaluatorOutput.optional().describe(
      "Required for, and only for, a corrected report: its content. EV-17; MVP §5.",
    ),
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

// The view code builds. Each part carries what code fills from its event.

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

export const FeedbackPart = z.discriminatedUnion("kind", [
  Opened,
  Turn,
  TalkEnded,
  TypeReading,
  Decision,
  Acknowledged,
]);

/** One flight's Feedback Record, as code builds it: its parts, in the order their events were written. */
export const FeedbackRecord = z.array(FeedbackPart);

export type FeedbackOpened = z.infer<typeof FeedbackOpened>;
export type DisputeTalkOutput = z.infer<typeof DisputeTalkOutput>;
export type DisputeDecisionOutput = z.infer<typeof DisputeDecisionOutput>;
export type FeedbackPart = z.infer<typeof FeedbackPart>;
export type FeedbackRecord = z.infer<typeof FeedbackRecord>;
