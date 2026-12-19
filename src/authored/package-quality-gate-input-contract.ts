import { RoleInputContract } from "./role-input-contract.schema";

export const PACKAGE_QUALITY_GATE_INPUT_CONTRACT_VERSION = "0.5";

export const PACKAGE_QUALITY_GATE_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Package Quality Gate",
  version: PACKAGE_QUALITY_GATE_INPUT_CONTRACT_VERSION,
  required: [
    {
      artifact: "role-contract",
      fields: ["Part 2"],
      version: "current",
      when: "always",
      neededFor: "the Gate's stable prompt (SC §6.5); GC-01 to GC-10",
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
        "which of the package's texts are in the pilot's language, so that their language is never a finding (MVP §8; IF-38)",
    },
    {
      artifact: "package-quality-rubric",
      fields: ["Part 1", "Part 2", "Part 3"],
      version: "current",
      when: "always",
      neededFor: "GC-01: the standard each finding is judged against (SC §15.4)",
    },
    {
      artifact: "scenario-grammar",
      fields: ["Part 1", "Part 2"],
      version: "current",
      when: "always",
      neededFor: "GC-01: the rules SG-01 to SG-25 the Rubric cites",
    },
    {
      artifact: "variation-policy",
      fields: ["Part 1", "Part 2", "industries", "organizationalForms"],
      version: "current",
      when: "always",
      neededFor: "GC-01, GC-03: VP-03 to VP-05 and the dimensions D1 to D8",
    },
    {
      artifact: "collins-grounding-policy",
      fields: ["Part 1", "Part 3", "Part 4"],
      version: "current",
      when: "always",
      neededFor: "GC-04: what a Collins claim is and the grounding rules CG-12 to CG-18, CG-21 and CG-23",
    },
    {
      artifact: "capability-text",
      version: "current",
      when: "always: the section of PC §9 for the Brief's aim",
      neededFor: "GC-01: SG-22 and RB-05 are judged against the evidence standards and weak evidence the text states",
    },
    {
      artifact: "flight-format-text",
      version: "current",
      when: "always: PC §11.2",
      neededFor: "GC-01: SG-02 and RB-01 are judged against the format's size",
    },
    {
      artifact: "gate-findings-schema",
      version: "current",
      when: "always",
      neededFor: "GC-01, GC-06: the shape the Gate's findings must take, quotation sources included",
    },
    {
      artifact: "practice-brief",
      fields: ["id", "aim", "flightFormat", "collinsRetrievalDirection", "scenarioVariationConstraints"],
      version: "as recorded",
      when: "always",
      neededFor:
        "GC-01, GC-03: the aim, the drawn concept (RB-06) and the minimum structural differences the package is judged against",
    },
    {
      artifact: "collins-evidence-bundle",
      version: "as recorded",
      when: "always",
      neededFor: "GC-04: the whole of the Collins world for this flight (CG-09)",
    },
    {
      artifact: "designer-output",
      version: "as recorded",
      when: "always: the Flight Package and the Package Designer's list of Collins responses",
      neededFor:
        "GC-01: the package under review, and the withheld and qualified claims CG-21 and CG-23 are judged against",
      priorRoleOutput: true,
    },
    {
      artifact: "last-flown-package-on-aim",
      version: "as recorded",
      when: "the Brief's minimum structural differences is above 0",
      neededFor: "GC-03: VP-03 and VP-04 compare the package with it",
    },
  ],
  forbidden: [
    {
      artifact: "designer-reasoning",
      reason: "SC §11.3: the Gate inspects the generated package, not the Package Designer's hidden reasoning",
    },
    {
      artifact: "rejected-package",
      reason:
        "SC §11.2 (a fresh context) and §11.3 (an earlier attempt could anchor the review): each review starts fresh",
    },
    {
      artifact: "quality-gate-report",
      reason: "SC §11.2, §11.3: as for the rejected package, an earlier report could anchor a new review",
    },
    {
      artifact: "code-check-results",
      reason: "GC-10: code decides those rules, and the Gate's LLM neither repeats them nor anchors on them",
    },
    {
      artifact: "practice-brief",
      fields: ["patternsToAvoid", "selectionRationale", "producedWith"],
      reason:
        "VP-02 is decided by code, no rule the Gate judges needs how the aim was drawn, and none needs the Brief's version stamps (SC §11.3)",
    },
    {
      artifact: "pilot-model-hypothesis",
      reason: "SC §11.3; MVP §3: the Gate receives no prediction about a pilot",
    },
    { artifact: "evaluation-report", reason: "MVP §3; GC-10: nothing about how a pilot performed" },
    { artifact: "session-evidence-package", reason: "MVP §3; GC-10: as for the Evaluation Report" },
    { artifact: "feedback-record", reason: "MVP §3; GC-10: as for the Evaluation Report" },
    { artifact: "flight-transcript", reason: "MVP §3; GC-10: as for the Evaluation Report" },
  ],
  overlayFields: [],
  retention: "full assembled context",
});
