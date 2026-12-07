/**
 * The Runtime's Role Input Contract, version 0.6: what the Context Assembler
 * loads into the Runtime's context on every Runtime turn and what it leaves out
 * (SC §6.9, §11.4). The Runtime's Role Contract (runtime-role-contract.md)
 * states the duties these inputs serve; every input below names the duty or
 * rule that needs it. SC §12.2 lists what the Runtime receives.
 *
 * An open flight keeps the texts it started on, and code always rolls forward
 * (MVP §11): each text input is loaded "as recorded", the flight's first call
 * reading the current version and each later call reading it from the record,
 * while the schema, which is code, is loaded current. Each later call also runs
 * on the model and effort the first call's stamp names, so the flight keeps one
 * contract–model pair (MVP §11, model rule 1).
 */
import { RoleInputContract } from "./role-input-contract.schema";

export const RUNTIME_INPUT_CONTRACT_VERSION = "0.6";

/** When a text input is loaded "as recorded" (MVP §11). */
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
      neededFor: "the Runtime's stable prompt (SC §6.5, §12.2); RC-01 to RC-21",
    },
    {
      artifact: "flight-package",
      version: "as recorded",
      when: "always: the package the Package Quality Gate approved for this flight",
      neededFor:
        "RC-03, RC-04, RC-14, RC-16, RC-19: the Scenario World, perturbations, runtime boundaries and Interaction Requirements it conducts, and the Evaluation Contract it keeps pressure toward and does not lower (SC §12.2)",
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
      artifact: "flight-transcript",
      version: "current",
      when: "always: this flight's transcript so far, and no other flight's",
      neededFor: "RC-02, RC-15: one coherent conversation (SC §12.2's current transcript)",
    },
    {
      artifact: "runtime-moves",
      version: "current",
      when: "always: this flight's delivered Moves so far, and no other flight's",
      neededFor:
        "RC-14, RC-15, RC-16: the Interaction Requirements it tracks, the gaps it named and the end proposals it made, from its own declarations (MVP §4)",
    },
    {
      artifact: "refused-runtime-turn",
      version: "as recorded",
      when: "a retry after the Run Harness refused a turn: each refused turn at this turn index, with the reasons, at most two (MVP §11)",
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
