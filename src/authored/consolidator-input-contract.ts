import { RoleInputContract } from "./role-input-contract.schema";

const CONSOLIDATOR_INPUT_CONTRACT_VERSION = "0.4";

export const CONSOLIDATOR_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Consolidator",
  version: CONSOLIDATOR_INPUT_CONTRACT_VERSION,
  required: [
    {
      artifact: "role-contract",
      fields: ["Part 2"],
      version: "current",
      when: "always",
      neededFor: "the Consolidator's stable prompt (SC §6.5); CO-01 to CO-16",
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
        "the language the consolidation is written in, as the pilot chose it, and the pilot word list with its rule (MVP §8; IF-38; CO-16; DR-0025)",
    },
    {
      artifact: "flight-package",
      fields: [
        "initialScene",
        "organization",
        "pilotRole",
        "consequentialTension",
        "requestedResponse",
        "sceneSource",
        "scenarioWorld",
      ],
      version: "as recorded",
      when: "always: the package this flight flew, only the parts a pilot could meet in the scene",
      neededFor:
        "CO-04, CO-07, CO-08: the scene the conversation happened in, the facts a question would have opened (PC §12.10; #121, R8), and the case the scene was modelled on (SC §12.6)",
    },
    {
      artifact: "collins-evidence-bundle",
      version: "as recorded",
      when: "always: this flight's bundle, unchanged",
      neededFor:
        "CO-03, CO-08, CO-09: the flight's concept, its case, and the whole of the Collins world (CG-09; SC §12.6)",
    },
    {
      artifact: "collins-grounding-policy",
      fields: ["Part 1", "Part 3", "Part 4"],
      version: "current",
      when: "always",
      neededFor:
        "CO-03, CO-09: what a Collins claim is, how it is grounded, and what is said when the bundle is silent (CG-12 to CG-25)",
    },
    {
      artifact: "flight-transcript",
      version: "as recorded",
      when: "always: this flight's delivered transcript and event log, and no other flight's",
      neededFor: "CO-04 to CO-06: the completed Flight Run (SC §12.6)",
    },
    {
      artifact: "consolidator-output-schema",
      version: "current",
      when: "always",
      neededFor: "CO-01: the shape of the output (SC §12.6)",
    },
  ],
  forbidden: [
    {
      artifact: "flight-package",
      fields: ["evaluationContract"],
      reason:
        "SC §12.6, AT-32: what the flight is judged against and its attractive failures are withheld by assembly, so the disclosure prohibition does not rest on the role ignoring them (SC §6.9)",
    },
    {
      artifact: "flight-package",
      fields: ["references"],
      reason:
        "PC §12.10: the aim is what the flight is judged against; SC §12.6 leaves further fields to this contract",
    },
    {
      artifact: "flight-package",
      fields: ["strategicStructure"],
      reason:
        "PC §12.10, SC §12.6: it holds the reading the scene was built around and the rival readings as designed, which the consolidation must not disclose; decided jointly with Roi on 14 December 2026 (#121)",
    },
    {
      artifact: "flight-package",
      fields: ["validPerturbations", "interactionRequirements"],
      reason:
        "PC §12.10: how the scene was built to test the pilot; SC §11.3: no Consolidator duty needs them; decided jointly with Roi on 14 December 2026 (#121)",
    },
    {
      artifact: "runtime-context",
      reason: "SC §12.6: it MUST NOT inherit Runtime context or private Runtime hypotheses",
    },
    {
      artifact: "runtime-moves",
      reason: "SC §11.3: what the Runtime declared about its turns is its own conclusion about the flight (#121)",
    },
    {
      artifact: "runtime-moves-view",
      reason:
        "SC §11.3: the consolidation locates the concept in the conversation, not in what the Runtime declared about it; decided jointly with Roi on 14 December 2026 (#121)",
    },
    {
      artifact: "declared-route",
      reason:
        "PC §12.10, #121's R3: which replies followed a scaffold is a weighing of the help the pilot had, which the consolidation never makes; decided jointly with Roi on 14 December 2026",
    },
    {
      artifact: "refused-runtime-turn",
      reason: "SC §11.3: what the pilot saw of a refused turn is in the flight transcript (MVP §11)",
    },
    {
      artifact: "evaluation-report",
      reason: "SC §12.6, AT-32: the Consolidator MUST NOT receive the Evaluation Report",
    },
    {
      artifact: "session-evidence-package",
      reason: "SC §11.3, §16.1: the Session Analyzer's conclusions are for the longitudinal system",
    },
    {
      artifact: "feedback-record",
      reason:
        "SC §11.3: the consolidation answers no dispute; another flight's feedback would anchor this one (PC P17)",
    },
    {
      artifact: "capability-text",
      reason: "PC §12.10: the aim's text is what the flight is judged against",
    },
    {
      artifact: "evaluation-authority-text",
      reason: "PC §12.10: the consolidation does not judge, so no standard of judgment reaches it",
    },
    {
      artifact: "practice-brief",
      reason: "SC §11.3: no Consolidator duty needs how the flight was selected",
    },
    {
      artifact: "designer-output",
      reason: "SC §11.3: the Consolidator reads the flown package, not the Package Designer's record",
    },
    { artifact: "designer-reasoning", reason: "SC §11.3, §11.4: hidden reasoning is excluded" },
    {
      artifact: "quality-gate-report",
      reason: "SC §11.3: the Gate's conclusion about the package would anchor the reading of the flight",
    },
    {
      artifact: "package-quality-rubric",
      reason: "PC §12.10: the rubric states how scenes are built to tempt",
    },
    { artifact: "code-check-results", reason: "SC §11.3: the Gate's code checks are its conclusion about the package" },
    { artifact: "rejected-package", reason: "SC §11.3: no Consolidator duty needs a package that was not flown" },
    {
      artifact: "last-flown-package-on-aim",
      reason: "SC §11.3; PC P17: another flight invites a comparison across flights this role does not make",
    },
    {
      artifact: "pilot-model-hypothesis",
      reason: "MVP §3: the MVP has no Pilot Model LLM; SC §12.6: no inference of pilot psychology",
    },
  ],
  overlayFields: [],
  retention: "full assembled context",
});
