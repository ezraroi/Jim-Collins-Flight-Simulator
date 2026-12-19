import { RoleInputContract } from "./role-input-contract.schema";

export const RUNTIME_INPUT_CONTRACT_VERSION = "0.11";

/** MVP §11 */
const KEPT =
  "the flight's first Runtime call reads the current version, and each later call reads it from the record and runs on the model and effort the first call's stamp names, so an open flight keeps the texts and the contract–model pair it started on (MVP §11)";

export const RUNTIME_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Runtime",
  version: RUNTIME_INPUT_CONTRACT_VERSION,
  required: [
    {
      artifact: "role-contract",
      fields: ["Part 2"],
      version: "as recorded",
      when: `always: ${KEPT}`,
      neededFor: "the Runtime's stable prompt (SC §6.5, §12.2); RC-01 to RC-23",
    },
    {
      artifact: "force-words",
      fields: ["Part 1"],
      version: "as recorded",
      when: `always: ${KEPT}`,
      neededFor:
        "every rule's force, as the rule tables give it without their citations (MVP §11, *How a request is built*)",
    },
    {
      artifact: "flight-language-text",
      fields: ["Part 1"],
      version: "as recorded",
      when: `always: ${KEPT}`,
      neededFor:
        "the language each turn's message is written in, as the pilot chose it, and the pilot word list with its rule (MVP §8; IF-38; RC-23; DR-0025)",
    },
    {
      artifact: "flight-package",
      version: "as recorded",
      when: "always: the package the Package Quality Gate approved for this flight",
      neededFor:
        "RC-03, RC-14, RC-16, RC-19, RC-22: the Scenario World, perturbations and Interaction Requirements it conducts, and the Evaluation Contract it keeps pressure toward and does not lower (SC §12.2)",
    },
    {
      artifact: "capability-text",
      version: "as recorded",
      when: `always: the section of PC §9 for the package's aim; ${KEPT}`,
      neededFor:
        "RC-15, RC-16, RC-19: the aimed capability the flight keeps to and the Runtime does not lower (PC §13.1)",
    },
    {
      artifact: "scaffold-ladder-text",
      version: "as recorded",
      when: `always: ${KEPT}`,
      neededFor:
        "RC-10, RC-11, RC-17: the rungs a scaffold is declared on, and the ladder test for client lines (PC §14.2, §14.3)",
    },
    {
      artifact: "collins-grounding-policy",
      fields: ["Part 1", "Part 3", "Part 4"],
      version: "as recorded",
      when: `always: ${KEPT}`,
      neededFor:
        "RC-13: what a Collins claim is, how the Runtime grounds one, and what it does when the bundle is silent (CG-12 to CG-24)",
    },
    {
      artifact: "collins-evidence-bundle",
      version: "as recorded",
      when: "always",
      neededFor: "RC-13: the whole of the Collins world for this flight (CG-09; SC §12.2)",
    },
    {
      artifact: "runtime-move-schema",
      version: "current",
      when: "always",
      neededFor: "RC-01, RC-17: the shape of each Runtime turn and its Move (MVP §4)",
    },
    {
      artifact: "run-state",
      version: "current",
      when: "always",
      neededFor:
        "RC-06, RC-14: the turn number and the pilot's replies so far (SC §12.2's current deterministic run state)",
    },
    {
      artifact: "runtime-conversation-turns",
      version: "current",
      when: "always: this flight's conversation so far, and no other flight's",
      neededFor:
        "RC-02, RC-14, RC-15, RC-16: one coherent conversation (SC §12.2's current transcript), and the Interaction Requirements it tracks, the gaps it named and the end proposals it made, from its own delivered turns (MVP §4)",
    },
    {
      artifact: "refused-runtime-turn",
      version: "as recorded",
      when: "a retry after the Run Harness refused a turn: each turn refused at this turn index since the first attempt or the pilot's last try again, at most two, with the reasons (MVP §11; IF-12)",
      neededFor: "RC-01: a new turn that answers each reason the checks gave (MVP §4)",
    },
  ],
  forbidden: [
    {
      artifact: "practice-brief",
      reason: "SC §11.3: no Runtime duty needs how the flight was selected; the aim is in the package",
    },
    {
      artifact: "designer-output",
      reason:
        "SC §11.3: the Runtime receives the approved package alone, not the Package Designer's record of its Collins responses",
    },
    {
      artifact: "designer-reasoning",
      reason: "SC §11.3: hidden reasoning is excluded (SC §11.4)",
    },
    {
      artifact: "quality-gate-report",
      reason: "SC §11.3: the Gate's judgment of the package anchors nothing the Runtime does",
    },
    {
      artifact: "package-quality-rubric",
      reason: "SC §11.3: the Runtime conducts the package and does not judge it",
    },
    {
      artifact: "last-flown-package-on-aim",
      reason: "SC §11.3: no Runtime duty needs another flight's package",
    },
    {
      artifact: "evaluation-report",
      reason:
        "MVP §3; PC P23: nothing about how the pilot performed before, so the Runtime has no basis to judge the pilot",
    },
    {
      artifact: "session-evidence-package",
      reason: "MVP §3; PC P23: as for the Evaluation Report",
    },
    {
      artifact: "feedback-record",
      reason: "MVP §3; PC P23: as for the Evaluation Report",
    },
    {
      artifact: "pilot-model-hypothesis",
      reason: "MVP §3: the MVP has no Pilot Model LLM, and no permitted overlay field exists (SC §12.2)",
    },
  ],
  overlayFields: [],
  retention: "full assembled context",
});
