/**
 * Role Input Contract schema, version 0.1.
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
 */
import { z } from "zod/v4";

export const ROLE_INPUT_CONTRACT_SCHEMA_VERSION = "0.1";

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
  "code-check-results",
  "designer-reasoning",
  "evaluation-report",
  "session-evidence-package",
  "feedback-record",
  "pilot-model-hypothesis",
  "flight-transcript",
]);

export const RequiredInput = z
  .object({
    artifact: InputArtifact,
    fields: z.array(text).min(1).optional().describe("Permitted fields. Absent: the whole artifact. SC §6.9."),
    version: z
      .enum(["current", "as recorded"])
      .describe("The version the assembler loads: the current one, or the one the flight record names. SC §6.9, §11.4."),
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
    role: z.enum(["Package Designer", "Package Quality Gate", "Runtime", "Evaluator", "Session Analyzer"]),
    version: text,
    required: z.array(RequiredInput).min(1),
    forbidden: z.array(ForbiddenInput),
    overlayFields: z.array(text).describe("Allowed Pilot Adaptation Overlay fields. None: the MVP has no overlay (MVP §3)."),
    retention: z
      .literal("full assembled context")
      .describe("What the assembler keeps of each assembly. MVP §5, row 5; SC §11.4."),
  })
  .strict();

export type RoleInputContract = z.infer<typeof RoleInputContract>;
