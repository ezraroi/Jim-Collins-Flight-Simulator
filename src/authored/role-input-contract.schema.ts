/**
 * Role Input Contract schema, version 0.7.
 *
 * Shape only. A Role Input Contract is the allowlist and denylist of what one LLM
 * role may and must not receive (SC §6.9), enforced by the Context Assembler
 * (SC §11.4). Which inputs a role gets, and why, is each contract's own content.
 *
 * Every input names the duty or rule that needs it (`neededFor`): an input is
 * allowed because a named duty needs it, never because it might help (SC §11.3,
 * §5.5). The seven things SC §6.9 says a contract may specify map to the fields
 * here: required artifacts and permitted fields (`required`), forbidden artifacts
 * or conclusions (`forbidden`), version requirements (`version` on each input),
 * allowed Pilot Adaptation Overlay fields (`overlayFields`), whether prior role
 * outputs may be included (`required` items marked `priorRoleOutput`), and
 * retention (`retention`).
 *
 * A role assembled in more than one way has one contract for each assembly,
 * named by `assembly`: the Evaluator's debrief, dispute talk and dispute
 * decision are three fresh contexts with different inputs (evaluator-input-contract.ts).
 */
import { z } from "zod/v4";
import { LlmComponent } from "./stamp.schema";

export const ROLE_INPUT_CONTRACT_SCHEMA_VERSION = "0.7";

const text = z.string().min(1);

/** Every artifact a Role Input Contract names, in the MVP. A new artifact is added here before a contract names it. */
export const InputArtifact = z.enum([
  "role-contract",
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
  "runtime-moves",
]);

/**
 * What each artifact name loads. A contract names an artifact; the Context
 * Assembler loads these files or records. Written as a total map so that a new
 * artifact name cannot be added without saying what it loads.
 */
export const INPUT_ARTIFACT_SOURCES: Record<z.infer<typeof InputArtifact>, string> = {
  "role-contract":
    "the role's own Role Contract file; `fields` name its Parts, and an LLM receives Part 2, its stable prompt, as each contract's header says",
  "scenario-grammar": "scenario-grammar.md",
  "variation-policy": "variation-policy.md, and variation-policy.ts for the two closed lists",
  "collins-grounding-policy": "collins-grounding-policy.md; `fields` name its Parts",
  "flight-package-schema": "flight-package.schema.ts",
  "package-quality-rubric": "package-quality-rubric.md",
  "capability-text": "the section of PC §9 for the Brief's aim, in product-constitution.md",
  "flight-format-text": "PC §11.2, in product-constitution.md",
  "practice-brief": "one PracticeBrief (practice-brief.schema.ts); `fields` name its fields",
  "collins-evidence-bundle": "one CollinsEvidenceBundle (collins-evidence-bundle.schema.ts)",
  "last-flown-package-on-aim": "the FlightPackage the pilot last flew for the Brief's aim",
  "rejected-package": "the previous attempt's Designer Output for this flight",
  "quality-gate-report": "one QualityGateReport (quality-gate-report.schema.ts); `fields` name its fields",
  "designer-output": "one DesignerOutput (designer-output.schema.ts)",
  "designer-output-schema": "designer-output.schema.ts, and collins-response.schema.ts",
  "gate-findings-schema": "GateFindings in quality-gate-report.schema.ts",
  "code-check-results": "the CodeCheck list for one package (gate-code-checks.ts)",
  "designer-reasoning": "whatever the Package Designer produced beyond its Designer Output",
  "evaluation-report": "an Evaluation Report",
  "session-evidence-package": "a Session Evidence Package",
  "feedback-record": "a Feedback Record",
  "pilot-model-hypothesis": "a pilot-model hypothesis (the MVP has none)",
  "flight-transcript":
    "a flight's delivered messages, the pilot's and the Runtime's, the message of a Runtime turn refused after it streamed to the pilot, marked as replaced, and its event log without the Runtime Moves and refused Runtime turns, which reach a role only as runtime-moves, runtime-moves-view or refused-runtime-turn",
  "flight-package": "the FlightPackage this flight flies, the one the Package Quality Gate approved",
  "scaffold-ladder-text": "PC §14.2 and §14.3, in product-constitution.md",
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
  "evaluation-authority-text": "PC §12.8, §13 and §15, in product-constitution.md",
  "refused-runtime-turn":
    "each Runtime turn the Run Harness refused at this turn index, with the reasons its checks gave (runtime-turn-checks.ts)",
  "runtime-moves":
    "each delivered Runtime turn's Move in this flight so far, in full, a scaffold's reason and an end proposal's ground included: the Runtime's own record of what it declared",
  "session-analyzer-output-schema":
    "session-analyzer-output.schema.ts, the Evidence shape it reuses from evaluation-report.schema.ts and no other part of that file, and collins-response.schema.ts",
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
