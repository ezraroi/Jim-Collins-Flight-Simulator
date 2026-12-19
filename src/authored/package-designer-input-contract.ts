import { RoleInputContract, type ForbiddenInput, type RequiredInput } from "./role-input-contract.schema";

export const PACKAGE_DESIGNER_INPUT_CONTRACT_VERSION = "0.10";

const FIRST_TURN: RequiredInput[] = [
  {
    artifact: "role-contract",
    fields: ["Part 2"],
    version: "current",
    when: "always",
    neededFor: "the Package Designer's stable prompt (SC §6.5); DC-01 to DC-27",
  },
  {
    artifact: "force-words",
    fields: ["Part 1"],
    version: "current",
    when: "always",
    neededFor:
      "every rule's force, as the rule tables give it without their citations (MVP §11, *How a request is built*)",
  },
  {
    artifact: "flight-language-text",
    fields: ["Part 1"],
    version: "current",
    when: "always",
    neededFor:
      "the language each text of the package is written in, as the pilot chose it, and the pilot word list with its rule (MVP §8; IF-38; DC-27; DR-0025)",
  },
  {
    artifact: "scenario-grammar",
    fields: ["Part 1", "Part 2"],
    version: "current",
    when: "always",
    neededFor: "DC-02: the Package Designer generates within the grammar and does not set its own bounds (PC §17.1)",
  },
  {
    artifact: "variation-policy",
    fields: ["Part 1", "Part 2", "industries", "organizationalForms"],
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
      "DC-01, DC-03, DC-20: the aim, the drawn Collins concept and the variation constraints this package is generated for, the simulated client's name among them (PS-13)",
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
  {
    artifact: "designer-turn-1-schema",
    version: "current",
    when: "always: the last part of the first user message",
    neededFor: "DC-01, DC-21: what the first turn writes",
  },
];

const FORBIDDEN: ForbiddenInput[] = [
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
];

/** DC-21 */
export const PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Package Designer",
  assembly: "turn 1",
  version: PACKAGE_DESIGNER_INPUT_CONTRACT_VERSION,
  required: FIRST_TURN,
  forbidden: FORBIDDEN,
  overlayFields: [],
  retention: "full assembled context",
});

/** DC-21 */
export const PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Package Designer",
  assembly: "turn 2",
  version: PACKAGE_DESIGNER_INPUT_CONTRACT_VERSION,
  required: [
    ...FIRST_TURN.map((input) => ({
      ...input,
      version: "as recorded" as const,
      when: `as the first turn received it: ${input.when}`,
    })),
    {
      artifact: "designer-conversation-turns",
      version: "as recorded",
      when: "always",
      neededFor: "DC-21: the second turn writes the rest of the package the first turn began, consistent with it",
    },
    {
      artifact: "designer-turn-2-schema",
      version: "current",
      when: "always: the final user message",
      neededFor: "DC-01, DC-21: what the second turn writes",
    },
  ],
  forbidden: FORBIDDEN,
  overlayFields: [],
  retention: "full assembled context",
});

export const PACKAGE_DESIGNER_INPUT_CONTRACTS = [
  PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT,
  PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT,
];
