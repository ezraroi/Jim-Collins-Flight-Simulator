/**
 * The Evaluator's Role Input Contracts, version 0.5: what the Context Assembler
 * loads into each of the Evaluator's three fresh contexts, and what it leaves
 * out (SC §6.9, §11.4). The Evaluator's Role Contract (evaluator-role-contract.md)
 * states the duties these inputs serve; every input names the rule that needs it.
 * SC §12.3 lists what the Evaluator receives.
 *
 * The governing constraint ("After the flight", #37): each post-flight role
 * judges from the flight record and the standards it inherits, and no other
 * component's conclusion reaches it, except one it was given in order to answer
 * (PC P22; SC §11.3, §12.3). So the Runtime Moves arrive as `movesView` gives
 * them, the Gate's report never arrives, and only the dispute assemblies receive
 * an Evaluation Report: the one the dispute answers.
 *
 * A dispute's talk is a conversation, and an open conversation keeps the texts
 * it started on while code always rolls forward (MVP §11): its text inputs are
 * loaded "as recorded", the talk's first call reading the current version and
 * each later call reading it from the record and running on the model and
 * effort the first call's stamp names, so the talk keeps one contract–model
 * pair (MVP §11, model rule 1). The debrief and the dispute decision are one
 * call each, and load every text current.
 */
import { RoleInputContract, type RequiredInput, type ForbiddenInput } from "./role-input-contract.schema";

export const EVALUATOR_INPUT_CONTRACT_VERSION = "0.5";

/** What all three assemblies receive: the flight record and the standards (EV-02). */
const FLIGHT_AND_STANDARDS: RequiredInput[] = [
  {
    artifact: "role-contract",
    fields: ["Part 2"],
    version: "current",
    when: "always",
    neededFor: "the Evaluator's stable prompt (SC §6.5); EV-01 to EV-19",
  },
  {
    artifact: "flight-package",
    version: "as recorded",
    when: "always: the package this flight flew",
    neededFor:
      "EV-05, EV-06, EV-09, EV-10, EV-12: the Evaluation Contract it applies (SC §7.1, §7.3, §12.3), and the Scenario World and runtime boundaries the transcript is read against for undeclared help",
  },
  {
    artifact: "capability-text",
    version: "current",
    when: "always: the section of PC §9 for the package's aim",
    neededFor:
      "EV-06: the capability the Evaluation Contract instantiates (SC §7.3, §12.3; no Capability Definition exists)",
  },
  {
    artifact: "scaffold-ladder-text",
    version: "current",
    when: "always",
    neededFor: "EV-05: what counts as a scaffold, declared or not (PC §14.2, §14.3)",
  },
  {
    artifact: "evaluation-authority-text",
    version: "current",
    when: "always",
    neededFor:
      "EV-04, EV-06, EV-07, EV-08, EV-10: what may be judged firmly and what is contestable, what arrival is and is not, and what a debrief holds (PC §12.8, §13, §15)",
  },
  {
    artifact: "collins-evidence-bundle",
    version: "as recorded",
    when: "always: this flight's bundle, unchanged",
    neededFor: "EV-13, EV-14, EV-18: the whole of the Collins world for this flight (CG-09; SC §12.3)",
  },
  {
    artifact: "flight-transcript",
    version: "as recorded",
    when: "always: this flight's whole transcript and event log, and no other flight's",
    neededFor: "EV-02, EV-03, EV-05, EV-07: the completed Flight Run (SC §12.3, §16.5)",
  },
  {
    artifact: "runtime-moves-view",
    version: "as recorded",
    when: "always",
    neededFor:
      "EV-05: what each Runtime turn declared happened (MVP §4), without the conducting side's reasons (#37's governing constraint)",
    priorRoleOutput: true,
  },
  {
    artifact: "declared-route",
    version: "as recorded",
    when: "always",
    neededFor: "EV-05: which pilot replies followed a declared scaffold (SC §14; MVP §4)",
  },
];

/** What no assembly receives (EV-02). */
const NEVER: ForbiddenInput[] = [
  {
    artifact: "runtime-context",
    reason: "SC §12.3; SC AT-02: the Evaluator MUST NOT inherit Runtime context or private Runtime hypotheses",
  },
  {
    artifact: "practice-brief",
    reason: "SC §11.3: no Evaluator duty needs how the flight was selected; the aim is in the package",
  },
  {
    artifact: "designer-output",
    reason:
      "SC §11.3: the Evaluator applies the approved package, not the Package Designer's record of its Collins responses",
  },
  { artifact: "designer-reasoning", reason: "SC §11.3, §11.4: hidden reasoning is excluded" },
  {
    artifact: "quality-gate-report",
    reason:
      "#37's governing constraint: the Gate's conclusion about the package would anchor the Evaluator's judgment of the flight (SC §11.3)",
  },
  {
    artifact: "package-quality-rubric",
    reason: "SC §11.3: the Evaluator judges the flight against the package, not the package",
  },
  { artifact: "code-check-results", reason: "SC §11.3: the Gate's code checks are its conclusion about the package" },
  { artifact: "rejected-package", reason: "SC §11.3: no Evaluator duty needs a package that was not flown" },
  {
    artifact: "last-flown-package-on-aim",
    reason:
      "SC §11.3; PC P17: another flight's package invites a comparison across flights the Evaluator does not make",
  },
  {
    artifact: "session-evidence-package",
    reason: "SC §12.4, §16.1: the Session Analyzer's conclusions are its own, and it works after the debrief",
  },
  {
    artifact: "pilot-model-hypothesis",
    reason: "MVP §3: the MVP has no Pilot Model LLM; PC P17, SC §7.3: no trait from one flight",
  },
];

export const EVALUATOR_DEBRIEF_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Evaluator",
  assembly: "debrief",
  version: EVALUATOR_INPUT_CONTRACT_VERSION,
  required: [
    ...FLIGHT_AND_STANDARDS,
    {
      artifact: "collins-grounding-policy",
      fields: ["Part 1", "Part 3", "Part 4"],
      version: "current",
      when: "always",
      neededFor:
        "EV-13, EV-14: what a Collins claim is, how it is grounded, and what is said when the bundle is silent (CG-12 to CG-25)",
    },
    {
      artifact: "evaluation-report-schema",
      version: "current",
      when: "always",
      neededFor: "EV-01: the shape of the report (SC §12.3)",
    },
  ],
  forbidden: [
    ...NEVER,
    {
      artifact: "evaluation-report",
      reason:
        "#37's governing constraint: the debrief is the first judgment of the flight; no earlier one exists to answer",
    },
    {
      artifact: "feedback-record",
      reason: "no dispute exists before the debrief; another flight's feedback would anchor this one (PC P17)",
    },
  ],
  overlayFields: [],
  retention: "full assembled context",
});

/** The inputs both dispute assemblies add. */
const DISPUTE: RequiredInput[] = [
  {
    artifact: "collins-grounding-policy",
    fields: ["Part 1", "Part 3", "Part 4", "Part 5"],
    version: "current",
    when: "always",
    neededFor: "EV-13, EV-14, EV-18: grounding, a silent bundle, and Collins disputes (CG-12 to CG-28)",
  },
  {
    artifact: "evaluation-report",
    version: "as recorded",
    when: "always: the one report the dispute answers, and no other",
    neededFor: "EV-15, EV-17: the judgment disputed is the thing answered (#37's governing constraint; MVP §5)",
    priorRoleOutput: true,
  },
  {
    artifact: "dispute-conversation",
    version: "as recorded",
    when: "always: this dispute's parts so far",
    neededFor: "EV-15, EV-16, EV-17: what the pilot disputes and has said (PC §20.2)",
  },
  {
    artifact: "feedback-record-schema",
    version: "current",
    when: "always",
    neededFor: "EV-16, EV-17: the dispute's types, and the outcomes each type allows (MVP §5)",
  },
  {
    artifact: "collins-entry-for-dispute",
    version: "as recorded",
    when: "a Collins dispute where the pilot picked an entry the bundle does not hold: loaded before the context starts",
    neededFor: "EV-18: the entry the dispute is re-examined against (CG-27)",
  },
];

const DISPUTE_FORBIDDEN: ForbiddenInput[] = [
  ...NEVER,
  {
    artifact: "feedback-record",
    reason:
      "each dispute is answered on its own: other disputes of this flight, and every other flight's, are left out (SC §16.6; PC P17)",
  },
];

/** The text inputs a dispute's talk keeps from its first call (MVP §11). */
const TALK_TEXTS: RequiredInput["artifact"][] = [
  "role-contract",
  "capability-text",
  "scaffold-ladder-text",
  "evaluation-authority-text",
  "collins-grounding-policy",
];
const KEPT =
  "the talk's first call reads the current version, and each later call reads it from the record and runs on the model and effort the first call's stamp names, so an open talk keeps the texts and the contract–model pair it started on (MVP §11)";
const keptByTheTalk = (inputs: RequiredInput[]): RequiredInput[] =>
  inputs.map((i) =>
    TALK_TEXTS.includes(i.artifact)
      ? { ...i, version: "as recorded", when: i.when === "always" ? `always: ${KEPT}` : `${i.when}; ${KEPT}` }
      : i,
  );

export const EVALUATOR_DISPUTE_TALK_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Evaluator",
  assembly: "dispute talk",
  version: EVALUATOR_INPUT_CONTRACT_VERSION,
  required: keptByTheTalk([...FLIGHT_AND_STANDARDS, ...DISPUTE]),
  forbidden: DISPUTE_FORBIDDEN,
  overlayFields: [],
  retention: "full assembled context",
});

export const EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT = RoleInputContract.parse({
  role: "Evaluator",
  assembly: "dispute decision",
  version: EVALUATOR_INPUT_CONTRACT_VERSION,
  required: [
    ...FLIGHT_AND_STANDARDS,
    ...DISPUTE,
    {
      artifact: "evaluation-report-schema",
      version: "current",
      when: "always",
      neededFor: "EV-17: a corrected report is a new Evaluation Report (MVP §5)",
    },
  ],
  forbidden: DISPUTE_FORBIDDEN,
  overlayFields: [],
  retention: "full assembled context",
});

export const EVALUATOR_INPUT_CONTRACTS = [
  EVALUATOR_DEBRIEF_INPUT_CONTRACT,
  EVALUATOR_DISPUTE_TALK_INPUT_CONTRACT,
  EVALUATOR_DISPUTE_DECISION_INPUT_CONTRACT,
];
