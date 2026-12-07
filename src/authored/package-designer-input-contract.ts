/**
 * The Package Designer's Role Input Contract, version 0.2: what the Context
 * Assembler loads into the Package Designer's context and what it leaves out
 * (SC §6.9, §11.4). The Package Designer's Role Contract
 * (package-designer-role-contract.md) states the duties these inputs serve;
 * every input below names the duty or rule that needs it.
 */
import { RoleInputContract } from "./role-input-contract.schema";

export const PACKAGE_DESIGNER_INPUT_CONTRACT_VERSION = "0.2";

export const PACKAGE_DESIGNER_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Package Designer",
  version: PACKAGE_DESIGNER_INPUT_CONTRACT_VERSION,
  required: [
    {
      artifact: "role-contract",
      fields: ["Part 2"],
      version: "current",
      when: "always",
      neededFor: "the Package Designer's stable prompt (SC §6.5); DC-01 to DC-20",
    },
    {
      artifact: "scenario-grammar",
      version: "current",
      when: "always",
      neededFor: "DC-02: the Package Designer generates within the grammar and does not set its own bounds (PC §17.1)",
    },
    {
      artifact: "variation-policy",
      version: "current",
      when: "always",
      neededFor:
        "DC-03: the Package Designer obeys variation constraints (SC §12.1) and does not alone decide what variation means (SC §10.5)",
    },
    {
      artifact: "collins-grounding-policy",
      fields: ["Part 1", "Part 3", "Part 4"],
      version: "current",
      when: "always",
      neededFor:
        "DC-04: what a Collins claim is, how the Package Designer grounds one, and what it does when the bundle is silent (CG-12 to CG-24)",
    },
    {
      artifact: "designer-output-schema",
      version: "current",
      when: "always",
      neededFor:
        "DC-01, DC-04: the shape of the Designer Output, including the record of withheld and qualified Collins claims (CG-24)",
    },
    {
      artifact: "flight-package-schema",
      version: "current",
      when: "always",
      neededFor: "DC-01: the output conforms to the schema (SC §15.3)",
    },
    {
      artifact: "capability-text",
      version: "current",
      when: "always: the section of PC §9 for the Brief's aim",
      neededFor:
        "DC-07, DC-08, DC-16: the Package Designer instantiates the capability's evidence standards and failures and does not own their meaning (SC §7.1)",
    },
    {
      artifact: "flight-format-text",
      version: "current",
      when: "always: PC §11.2",
      neededFor:
        "DC-01, DC-09: the format the package is built for, its typical experience and arrival pattern (SC §6.4)",
    },
    {
      artifact: "practice-brief",
      fields: [
        "id",
        "aim",
        "flightFormat",
        "collinsRetrievalDirection",
        "patternsToAvoid",
        "scenarioVariationConstraints",
      ],
      version: "as recorded",
      when: "always",
      neededFor:
        "DC-01, DC-03, DC-20: the aim, the drawn Collins concept and the variation constraints this package is generated for",
    },
    {
      artifact: "collins-evidence-bundle",
      version: "as recorded",
      when: "always",
      neededFor: "DC-04: the whole of the Collins world for this flight (CG-09)",
    },
    {
      artifact: "last-flown-package-on-aim",
      version: "as recorded",
      when: "the Brief's minimum structural differences is above 0",
      neededFor:
        "DC-03: VP-03 requires the package to differ from it in the Brief's minimum number of structural dimensions",
    },
    {
      artifact: "rejected-package",
      version: "as recorded",
      when: "a retry: the Package Quality Gate sent the previous attempt back",
      neededFor: "DC-17: the new attempt answers the previous one's failures (SC §15.2)",
      priorRoleOutput: true,
    },
    {
      artifact: "quality-gate-report",
      fields: ["blockingReasons", "recommendedChanges"],
      version: "as recorded",
      when: "a retry: the report on the previous attempt",
      neededFor: "DC-17: its blocking reasons and recommended changes, by rule ID",
      priorRoleOutput: true,
    },
  ],
  forbidden: [
    {
      artifact: "package-quality-rubric",
      reason: "SC §11.2, §11.3: the Package Designer works to the rules and not to the Gate's method of judging them",
    },
    {
      artifact: "practice-brief",
      fields: ["selectionRationale", "producedWith"],
      reason:
        "selectionRationale: SC §9.1, the Package Designer MUST NOT depend on how a Practice Brief was selected. producedWith: no duty needs the Brief's version stamps (SC §11.3)",
    },
    {
      artifact: "pilot-model-hypothesis",
      reason: "SC §8.1, §11.3, §12.1: the Package Designer receives no predicted pilot failure",
    },
    {
      artifact: "evaluation-report",
      reason:
        "MVP §3; SC §12.1: nothing about how a pilot performed, so the Package Designer has no basis to infer pilot psychology",
    },
    {
      artifact: "session-evidence-package",
      reason: "MVP §3; SC §12.1: as for the Evaluation Report",
    },
    {
      artifact: "feedback-record",
      reason: "MVP §3; SC §12.1: as for the Evaluation Report",
    },
    {
      artifact: "flight-transcript",
      reason: "MVP §3; SC §12.1: as for the Evaluation Report",
    },
  ],
  overlayFields: [],
  retention: "full assembled context",
});
