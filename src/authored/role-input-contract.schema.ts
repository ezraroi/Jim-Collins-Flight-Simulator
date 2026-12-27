import { z } from "zod/v4";
import { LlmComponent } from "./stamp.schema";

export const ROLE_INPUT_CONTRACT_SCHEMA_VERSION = "0.13";

const text = z.string().min(1);

export const InputArtifact = z.enum([
  "role-contract",
  "force-words",
  "flight-language-text",
  "scenario-grammar",
  "variation-policy",
  "collins-grounding-policy",
  "flight-package-schema",
  "package-quality-rubric",
  "capability-text",
  "flight-format-text",
  "practice-brief",
  "collins-evidence-bundle",
  "last-flown-package-on-aim",
  "rejected-package",
  "quality-gate-report",
  "designer-output",
  "designer-output-schema",
  "designer-turn-1-schema",
  "designer-turn-2-schema",
  "designer-conversation-turns",
  "gate-findings-schema",
  "code-check-results",
  "designer-reasoning",
  "evaluation-report",
  "session-evidence-package",
  "feedback-record",
  "pilot-model-hypothesis",
  "flight-transcript",
  "flight-package",
  "scaffold-ladder-text",
  "runtime-move-schema",
  "run-state",
  "runtime-context",
  "runtime-moves-view",
  "declared-route",
  "evaluation-report-schema",
  "feedback-record-schema",
  "dispute-conversation",
  "collins-entry-for-dispute",
  "evaluation-authority-text",
  "refused-runtime-turn",
  "session-analyzer-output-schema",
  "refused-session-analyzer-output",
  "runtime-moves",
  "runtime-conversation-turns",
  "talk-conversation-turns",
  "consolidation",
  "consolidator-output-schema",
]);

export const INPUT_ARTIFACT_SOURCES: Record<z.infer<typeof InputArtifact>, string> = {
  "role-contract":
    "the role's own Role Contract file; `fields` name its Parts, and an LLM receives Part 2, its stable prompt, as each contract's header says",
  "force-words": "force-words.md; `fields` name its Parts",
  "flight-language-text":
    "the text flight-languages.ts names for the language the flight's request event records; `fields` name its Parts",
  "scenario-grammar": "scenario-grammar.md; `fields` name its Parts",
  "variation-policy":
    "variation-policy.md, each of its Parts under its own name, and variation-policy.ts for the two closed lists as `industries` and `organizationalForms`; `fields` name them",
  "collins-grounding-policy": "collins-grounding-policy.md; `fields` name its Parts",
  "flight-package-schema": "flight-package.schema.ts",
  "package-quality-rubric": "package-quality-rubric.md; `fields` name its Parts",
  "capability-text": "the section of PC §9 for the Brief's aim, in constitution-texts.md",
  "flight-format-text": "PC §11.2, in constitution-texts.md",
  "practice-brief": "one PracticeBrief (practice-brief.schema.ts); `fields` name its fields",
  "collins-evidence-bundle": "one CollinsEvidenceBundle (collins-evidence-bundle.schema.ts)",
  "last-flown-package-on-aim": "the FlightPackage the pilot last flew for the Brief's aim",
  "rejected-package": "the previous attempt's Designer Output for this flight",
  "quality-gate-report": "one QualityGateReport (quality-gate-report.schema.ts); `fields` name its fields",
  "designer-output": "one DesignerOutput (designer-output.schema.ts)",
  "designer-output-schema": "designer-output.schema.ts, and collins-response.schema.ts",
  "designer-turn-1-schema":
    "DesignerTurn1Output in designer-output.schema.ts: what the Package Designer's first turn writes, as the schema its reply is read under",
  "designer-turn-2-schema":
    "DesignerTurn2Output in designer-output.schema.ts: what the Package Designer's second turn writes, as the schema its reply is read under",
  "designer-conversation-turns":
    "the Package Designer's first turn at this package as a real turn, as code builds it from the flight record (flight-record-views.ts): that turn's reply whole, as the API returned it, signed thinking blocks included",
  "gate-findings-schema": "GateFindings in quality-gate-report.schema.ts",
  "code-check-results": "the CodeCheck list for one package (gate-code-checks.ts)",
  "designer-reasoning": "whatever the Package Designer produced beyond its Designer Output",
  "evaluation-report": "an Evaluation Report",
  "session-evidence-package": "a Session Evidence Package",
  "feedback-record": "a Feedback Record",
  "pilot-model-hypothesis": "a pilot-model hypothesis (the MVP has none)",
  "flight-transcript":
    "a flight's delivered messages, the pilot's and the Runtime's, the message of a Runtime turn refused after it streamed to the pilot, marked as replaced, and its event log without the Runtime Moves and refused Runtime turns, which reach a role only as runtime-moves-view, runtime-conversation-turns or refused-runtime-turn",
  "flight-package": "the FlightPackage this flight flies, the one the Package Quality Gate approved",
  "scaffold-ladder-text": "PC §14.2 and §14.3, in constitution-texts.md",
  "runtime-move-schema": "runtime-move.schema.ts, and collins-response.schema.ts",
  "run-state": "the Run Harness's current run state (RunState in runtime-turn-checks.ts)",
  "runtime-context":
    "any part of a Runtime turn's assembled context, and anything the Runtime produced beyond its turns",
  "runtime-moves-view":
    "each Runtime Move of the flight as movesView gives it (post-flight-views.ts): what it declared happened, without a scaffold's reason or an end proposal's ground",
  "declared-route":
    "declaredRoute for the flight (post-flight-views.ts): each pilot reply independent or scaffolded, from the Moves alone",
  "evaluation-report-schema": "evaluation-report.schema.ts, and collins-response.schema.ts",
  "feedback-record-schema": "feedback-record.schema.ts",
  "dispute-conversation":
    "one dispute's parts in the Feedback Record so far, as code builds them from the flight record's events: its opening, its turns, the text of an Evaluator turn refused after it streamed to the pilot, marked as replaced, and any type reading",
  "collins-entry-for-dispute":
    "the one node of the product's copy of the Collins graph the pilot picked for a Collins dispute, whole, as code loaded it (CG-27)",
  "evaluation-authority-text": "PC §12.8, §13 and §15, in constitution-texts.md",
  "refused-runtime-turn":
    "each Runtime turn the Run Harness refused at this turn index since the first attempt or the pilot's last try again, at most two, with the reasons its checks gave (runtime-turn-checks.ts)",
  "runtime-moves":
    "each delivered Runtime turn's Move in this flight so far, in full, a scaffold's reason and an end proposal's ground included: the Runtime's own record of what it declared, as a Runtime call recorded under the Runtime's Role Input Contract 0.6 received it; no contract requires it now",
  "runtime-conversation-turns":
    "this flight's conversation so far as real turns, as code builds them from the flight record (flight-record-views.ts): each delivered Runtime turn whole, Move and message, as the Runtime's own turn, with the message of any attempt at that turn refused after it streamed to the pilot, marked as replaced, just before it; and each pilot message as a user turn; on a retry, what streamed of a refused attempt at this turn index, marked as replaced, after the pilot's latest message",
  "talk-conversation-turns":
    "one dispute's talk so far as real turns, as code builds them from the flight record (flight-record-views.ts): its opening as the Feedback Record holds it, and each pilot turn, as user turns; each used Evaluator talk output whole as the Evaluator's own turn, with the text of any attempt at that turn refused after it streamed to the pilot, marked as replaced, just before it; on a retry, what streamed of a refused attempt at this turn index, marked as replaced, after the latest user turn",
  "session-analyzer-output-schema":
    "session-analyzer-output.schema.ts, the Evidence shape it reuses from evaluation-report.schema.ts and no other part of that file, and collins-response.schema.ts",
  "refused-session-analyzer-output":
    "each Session Analyzer Output refused so far in this run of the Session Analyzer, in order, at most two, as the flight record holds it, with the reasons code gave: its schema's or its checks' (session-evidence-checks.ts)",
  consolidation: "a Consolidation (consolidator-output.schema.ts)",
  "consolidator-output-schema":
    "ConsolidatorOutput in consolidator-output.schema.ts, the Evidence shape it reuses from evaluation-report.schema.ts and no other part of that file, and collins-response.schema.ts",
};

export const RequiredInput = z
  .object({
    artifact: InputArtifact,
    fields: z.array(text).min(1).optional().describe("Permitted fields. Absent: the whole artifact. SC §6.9."),
    version: z
      .enum(["current", "as recorded"])
      .describe(
        "The version the assembler loads: the current one, or the one the flight record names. A text loaded as recorded in an open conversation is read from its first call's stored context, which read the current version (MVP §11). SC §6.9, §11.4.",
      ),
    when: text.describe("When the assembler includes it: always, or the condition."),
    neededFor: text.describe("The duty or rule that needs this input, by ID or clause."),
    priorRoleOutput: z.boolean().optional().describe("True where the input is another role's output. SC §6.9."),
  })
  .strict();

export const ForbiddenInput = z
  .object({
    artifact: InputArtifact,
    fields: z.array(text).min(1).optional().describe("Forbidden fields. Absent: the whole artifact."),
    reason: text.describe("Why the role must not receive it, by clause."),
  })
  .strict();

export const RoleInputContract = z
  .object({
    role: LlmComponent,
    assembly: text
      .optional()
      .describe("For a role assembled in more than one way: which assembly this contract governs."),
    version: text,
    required: z.array(RequiredInput).min(1),
    forbidden: z.array(ForbiddenInput),
    overlayFields: z
      .array(text)
      .describe("Allowed Pilot Adaptation Overlay fields. None: the MVP has no overlay (MVP §3)."),
    retention: z
      .literal("full assembled context")
      .describe("What the assembler keeps of each assembly. MVP §5, row 5; SC §11.4."),
  })
  .strict();

export type RoleInputContract = z.infer<typeof RoleInputContract>;
export type RequiredInput = z.input<typeof RequiredInput>;
export type ForbiddenInput = z.input<typeof ForbiddenInput>;
