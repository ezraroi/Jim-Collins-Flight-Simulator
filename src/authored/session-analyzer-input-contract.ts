import { RoleInputContract } from "./role-input-contract.schema";

export const SESSION_ANALYZER_INPUT_CONTRACT_VERSION = "0.9";

export const SESSION_ANALYZER_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Session Analyzer",
  version: SESSION_ANALYZER_INPUT_CONTRACT_VERSION,
  required: [
    {
      artifact: "role-contract",
      fields: ["Part 2"],
      version: "current",
      when: "always",
      neededFor: "the Session Analyzer's stable prompt (SC §6.5); SA-01 to SA-16",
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
      neededFor: "the language the pilot and the Runtime spoke in, while the analysis stays in English (MVP §8; IF-38)",
    },
    {
      artifact: "flight-package",
      version: "as recorded",
      when: "always: the package this flight flew",
      neededFor:
        "SA-06, SA-07, SA-08: the initial scene, the Scenario World's revealable facts and reveal conditions, the client behavior the package permits, and the Evaluation Contract, which the transcript is read against for help no Move declared (SC §12.4; MVP §4)",
    },
    {
      artifact: "capability-text",
      version: "current",
      when: "always: the section of PC §9 for the package's aim",
      neededFor:
        "SA-04, SA-10: the capability the support is weighed against; SC §12.4 lists a Capability Definition, and none exists in the MVP",
    },
    {
      artifact: "scaffold-ladder-text",
      version: "current",
      when: "always",
      neededFor: "SA-04, SA-06: the rungs, and the ladder test for help no Move declared (PC §14.2, §14.3)",
    },
    {
      artifact: "collins-evidence-bundle",
      version: "as recorded",
      when: "always: this flight's bundle, unchanged",
      neededFor:
        "SA-04, SA-15: whether support was conceptual, and the whole of the Collins world for this flight (SC §12.4: when conceptual evidence must be classified, which every flight's drawn concept makes possible; CG-09)",
    },
    {
      artifact: "collins-grounding-policy",
      fields: ["Part 1", "Part 3", "Part 4"],
      version: "current",
      when: "always",
      neededFor:
        "SA-15: what a Collins claim is, how it is grounded, and what is done when the bundle is silent (CG-12 to CG-25)",
    },
    {
      artifact: "flight-transcript",
      version: "as recorded",
      when: "always: this flight's delivered transcript and event log, and no other flight's",
      neededFor: "SA-03 to SA-13: the complete transcript and deterministic event log (SC §12.4)",
    },
    {
      artifact: "runtime-moves-view",
      version: "as recorded",
      when: "always",
      neededFor:
        "SA-04, SA-07: what each delivered Runtime turn declared happened (MVP §4), the perturbation it introduced included, without the conducting side's reasons (#37's governing constraint)",
      priorRoleOutput: true,
    },
    {
      artifact: "declared-route",
      version: "as recorded",
      when: "always",
      neededFor: "SA-06: which pilot replies followed a declared scaffold, where the reading starts (MVP §4)",
    },
    {
      artifact: "session-analyzer-output-schema",
      version: "current",
      when: "always",
      neededFor: "SA-01: the shape of the output (SC §12.4)",
    },
    {
      artifact: "refused-session-analyzer-output",
      version: "as recorded",
      when: "a retry after an output of this run was refused: each output refused so far in the run, at most two, with the reasons; the first attempt of every run has none (MVP §11)",
      neededFor: "SA-01: a new output that answers each reason code gave (MVP §11, *The Run Harness*)",
    },
  ],
  forbidden: [
    { artifact: "runtime-context", reason: "SC §12.4: a fresh context independent of Runtime conclusions" },
    {
      artifact: "refused-runtime-turn",
      reason:
        "#48, Q6: a turn refused on its Move never reached the pilot, and what the pilot saw of one refused when it ended is in the flight transcript (MVP §11); code flags a dropped declaration for the design team so the Session Analyzer's own detection stays independent",
    },
    {
      artifact: "evaluation-report",
      reason:
        "own (#48), tightening SC §12.4 and AT-03, which bar evaluator conclusions before this role's own extraction: it answers none, so it receives none at any point; code compares the two roles' undeclared help afterwards",
    },
    {
      artifact: "feedback-record",
      reason:
        "SC §12.4: the dispute parts carry the Evaluator's conclusions; another flight's feedback would anchor this one (PC P17)",
    },
    {
      artifact: "practice-brief",
      reason: "SC §11.3: no Session Analyzer duty needs how the flight was selected; the aim is in the package",
    },
    {
      artifact: "designer-output",
      reason:
        "SC §11.3: the Session Analyzer reads the approved package, not the Package Designer's record of its Collins responses",
    },
    { artifact: "designer-reasoning", reason: "SC §11.3, §11.4: hidden reasoning is excluded" },
    {
      artifact: "quality-gate-report",
      reason:
        "#37's governing constraint: the Gate's conclusion about the package would anchor the reading of the flight (SC §11.3)",
    },
    {
      artifact: "package-quality-rubric",
      reason: "SC §11.3: the Session Analyzer reads the flight against the package, not the package",
    },
    { artifact: "code-check-results", reason: "SC §11.3: the Gate's code checks are its conclusion about the package" },
    { artifact: "rejected-package", reason: "SC §11.3: no Session Analyzer duty needs a package that was not flown" },
    {
      artifact: "last-flown-package-on-aim",
      reason: "SC §12.4, §16.4; PC P17: another flight invites a comparison across flights this role does not make",
    },
    {
      artifact: "session-evidence-package",
      reason: "SC §16.4; PC P17: another flight's evidence invites a pattern across flights from one flight",
    },
    {
      artifact: "pilot-model-hypothesis",
      reason: "MVP §3: the MVP has no Pilot Model LLM; SC §12.4: no durable trait from one session",
    },
    {
      artifact: "consolidation",
      reason: "SC §12.4, AT-32: the Session Analyzer MUST NOT receive the consolidation",
    },
  ],
  overlayFields: [],
  retention: "full assembled context",
});
