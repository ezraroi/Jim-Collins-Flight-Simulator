/**
 * Checks the Role Contracts and Role Input Contracts against what they cite and
 * against the schemas they name.
 *
 * PASS CONDITIONS, written before the first run:
 *  K1  Each Role Input Contract parses against the Role Input Contract schema.
 *  K2  Every field a contract names for the Practice Brief is a field of the
 *      Practice Brief schema, and every Brief field is either permitted or
 *      forbidden, so none is unclassified. The Package Designer's contract keeps
 *      `selectionRationale` out (SC §9.1).
 *  K3  Every required input names what needs it: its `neededFor` cites a rule ID
 *      or a clause (SG, CG, VP, PS, DC, SC, PC, MVP).
 *  K4  No artifact is both required and forbidden whole, and no forbidden field
 *      is also permitted.
 *  K5  The Package Designer's contract requires the Collins Evidence Bundle and
 *      forbids the Package Quality Rubric, the selection rationale and every
 *      artifact that holds a pilot's performance.
 *  K6  The Designer Output parses with a package's content and an empty record;
 *      it does not parse with a `defer` response, nor with a field for the
 *      Designer's reasoning, nor with the package's ID or references, which
 *      code fills (amended for "The flight record", #55).
 *  K7  Every rule ID a contract file or the Rubric cites is defined in the
 *      file that holds that prefix, and every rule ID the Package Designer Role
 *      Contract defines is defined once.
 *  K8  The Rubric holds a how-to-judge row for every rule the Gate's LLM judges:
 *      SG-01 to SG-25, VP-03 to VP-05, CG-12, CG-13, CG-15 to CG-18, CG-21 and
 *      CG-23, and its own RB-01 to RB-07.
 *  K9  The Rubric's coverage table names each of SC §15.4's sixteen review items.
 *  K11 The verdict is derived by code. From the Rubric alone, the parser finds
 *      every rule the Gate judges with its Blocks value (`CG-21, CG-23` as two).
 *      All findings passing give approve. One failed MUST or MUST NOT rule
 *      (SG-01) gives revise with that rule as the blocking reason. One failed
 *      SHOULD rule (SG-11) gives approve, with the change recommended and not
 *      blocking. A failed code check gives revise. A report is refused when a
 *      rule is unjudged, an unknown rule is judged, a rule is judged twice,
 *      VP-03 is judged where the Brief's minimum is 0, or *not applicable* is
 *      given where the minimum is above 0. A fail with no change, and a finding
 *      with no evidence, do not parse.
 *  K12 Every artifact name a contract can use says what it loads.
 *  K13 Quotations are checked: words copied exactly from the package pass, also
 *      with other spacing; words the package never contains fail; a quotation
 *      from an input the Gate was not given fails; a report with no code checks
 *      is refused; the report's version stamps are read from the Rubric and the
 *      Gate Role Contract.
 *  K14 The three code checks run and are named in order; a package whose
 *      industry is on the avoid list fails VP-02 alone; an output that does not
 *      conform to the schema fails all three. (Amended for "The flight record",
 *      #55: the references check retired, since code fills the references.)
 *  K10 Package against bundle (CG-20). A fixture package passes against a bundle
 *      it names; a graph-grounded fact whose source names no node of the bundle
 *      fails; a scene modelled on a node that is not a case of the bundle fails;
 *      one modelled on a case of the bundle passes.
 *
 * Added on 4 December 2026 with the Runtime's contracts, written before their
 * first run:
 *  K15 The Runtime's Role Input Contract requires the flown package, the bundle,
 *      the ladder text, the Move schema, the run state and the transcript, and
 *      forbids the Practice Brief, the Designer Output, the Gate Report, the
 *      Rubric, other flights' packages and every artifact that holds a pilot's
 *      performance. K1, K3, K4 and K7 cover it; K2 applies to a contract that
 *      receives Brief fields, and the Runtime receives none. The Runtime Role
 *      Contract defines RC-01 to RC-21, each once.
 *  K16 Flight 01 written as Runtime turns passes the schema and every turn
 *      check, and the code works out its pilot replies as three independent
 *      and six scaffolded.
 *  K17 Bad turns fail, each for its own rule: a scaffold in client voice
 *      (RC-10); an ending in client voice (RC-16); a defer (RC-13); a rung 10
 *      scaffold (not a rung); rung 8 before the pilot's first reply (RC-06),
 *      which passes after it; either voice revealing a fact unavailable to the client,
 *      and a fact the package lacks (RC-03); an unknown perturbation (RC-03); a
 *      Move with a classification field. (Amended for "The flight record", #55:
 *      a Move with a turn number fails its schema, since the event's key holds
 *      it; the wrong-turn-index case retired with the field.)
 *
 * Added on 4 December 2026 with the Evaluator's contracts, written before their
 * first run:
 *  K18 Each of the Evaluator's three assemblies forbids the Runtime's context,
 *      the Brief, the Designer Output and the Designer's reasoning, the Gate
 *      Report, the Rubric, the code checks, rejected packages, the last flown
 *      package, the Session Evidence Package and any pilot-model hypothesis,
 *      receives PC §12.8, §13 and §15, and receives the Moves only as the Moves
 *      view. Only the two dispute assemblies receive an Evaluation
 *      Report, and they mark it a prior role output. The Moves view of flight 01
 *      carries no scaffold reason and no end ground. K1, K3, K4 and K7 cover the
 *      three contracts.
 *  K19 The Evaluator Role Contract defines EV-01 to EV-19, each once, and every
 *      EV rule a file cites is defined there.
 *  K20 The two hand-written Evaluation Reports pass every report check: flight
 *      01 against a declared route with scaffolds, flight 02 against a declared
 *      route that reads all five replies independent, while the report records
 *      the help no Move declared. The pilot view carries no package quote, no
 *      undeclared help and no package problems. The flight-01 Feedback Record
 *      passes, one dispute of each type.
 *  K21 Bad reports fail, each for its own rule: a quote the transcript lacks
 *      (EV-03); independent arrival over a declared scaffold, and over recorded
 *      undeclared help (EV-05); a criterion not in the Evaluation Contract, and
 *      an attractive failure not in the package (EV-09); a contestable judgment
 *      with no rationale (schema); a classification citing a missing judgment.
 *  K22 Bad Feedback Records fail: a professional-judgment dispute decided with a
 *      corrected report; a criterion dispute decided as not upheld; experience
 *      feedback with a turn; an entry after a decision; an option mapped to the
 *      wrong type; a dispute about a judgment the report lacks; a Collins
 *      dispute not upheld without a citation.
 *
 * Amended on 4 December 2026 after the cold read of the Evaluator's artifacts:
 *  K21 also fails a judgment that quotes no words of the pilot (PC P10), an
 *      attractive failure quoting the Runtime's words, and a route that does not
 *      name its label (EV-07); and the pilot view carries the route, not the
 *      bare label.
 *  K22 also fails a contested judgment with no retest, an Evaluator turn or a
 *      decision with no version stamp, a corrected report that does not exist
 *      or does not name its dispute, and *not judged* where an entry was
 *      picked. Amended for "The pilot's interface" (#56): a picked Collins entry
 *      the bundle holds is accepted (CG-27), and a second dispute of one type
 *      about one target fails (IF-26).
 *
 * Added on 4 December 2026 for "The Run Harness" (#46), written before its run:
 *  K23 No model writes a stamp (MVP §11, model rule 1). The schema of every
 *      LLM output — the Designer Output with its Flight Package, the Gate's
 *      findings, a Runtime turn, an Evaluation Report (now the Evaluator Output), a dispute-talk turn and
 *      a dispute decision — holds no field named
 *      `producedWith`, `model`, `effort` or `stamp` at any depth. As a control,
 *      the same walk finds them in the Quality Gate Report, which code writes.
 *      The Feedback Record's Evaluator parts and the Gate Report's findings
 *      parse only with a stamp naming their own component, and a stamp naming
 *      no artifact version fails.
 *
 * Added on 5 December 2026 for "The Session Analyzer" (#48), written before its
 * first run:
 *  K23 also covers the Session Analyzer Output, and finds the stamp fields in
 *      the Session Evidence Package, which code writes, as a second control.
 *  K24 The Session Analyzer's Role Input Contract forbids the Runtime's
 *      context, refused Runtime turns, the Evaluation Report, the Feedback
 *      Record, the Brief, the Designer Output and the Designer's reasoning, the
 *      Gate Report, the Rubric, the code checks, rejected packages, the last
 *      flown package, other Session Evidence Packages and any pilot-model
 *      hypothesis; receives the flown package, PC §9's text, the ladder, the
 *      bundle, the transcript and the declared route, and the Moves only as the
 *      Moves view, its one prior role output. K1, K3, K4 and K7 cover it. The
 *      flight transcript, which every post-flight assembly loads, is defined to
 *      carry no Runtime Moves and no refused turns.
 *  K25 The Session Analyzer Role Contract defines SA-01 to SA-16, each once.
 *  K26 The two hand-written Session Analyzer Outputs pass every check. Joined
 *      with the flight record, flight 01's package keeps each declared
 *      scaffold's whole message, rung, gap and reason, and the pilot reply
 *      that followed; flight 02's holds turn 4 as detected, not declared.
 *      Compared with the hand-written Evaluation Reports, flight 02's
 *      undeclared help agrees at turn 4 and flight 01 has none, so neither
 *      calls for the design-team read; a package that misses turn 4 does.
 *      The package parses only with a stamp naming the Session Analyzer, and
 *      the join refuses an output that leaves a declared scaffold unweighed.
 *  K27 Bad outputs fail, each for its own rule: an invented quote (SA-03); a
 *      declared scaffold weighed twice, or not at all, and a turn weighed that
 *      declared none (SA-04); a following-reply quote from another reply, and
 *      no reply claimed where one followed (SA-05); detected help at a turn
 *      that declared a scaffold (SA-06); a fact not in the package, and a
 *      declared fact called undeclared (SA-07); a percentage (SA-09); a
 *      Collins claim on a node or section the bundle lacks (SA-15), while one
 *      on a section it holds passes; a percentage in what the record cannot
 *      show (SA-09); a statement not in the package that names a fact, and a
 *      classification field and a stamp field (schema).
 *  K28 A dropped declaration is found: a refused attempt at flight 02's turn 4
 *      that declared the request for precision in client voice, and a
 *      delivered turn declaring none, is flagged at turn 4; a refused attempt
 *      with no scaffold, or a delivered turn that keeps its scaffold, is not.
 *
 * Added on 5 December 2026 for "The flight record" (#55), written before their
 * first run:
 *  K29 Every view rebuilt from the two flight-record fixtures equals the
 *      artifact it replaces: the flown package's content, aim and format, with
 *      references naming the record's Brief and bundle; the delivered turns,
 *      the Moves, the Moves view and the pilot's messages; the transcript with
 *      no Move in it; the Evaluation Report; the Session Evidence Package (its
 *      timing aside, which the fixtures hold as placeholders); the comparison;
 *      and flight 01's Feedback Record. A hand-given ID is replaced by the ID
 *      code gives from the event's key, and the check says so.
 *  K30 Keys. Both fixtures parse, two disputes each with a turn 1 among them.
 *      The record refuses an event written twice (a re-run that did not find
 *      its key), a pilot message submitted twice, a second pilot, a key part a
 *      step does not use, and a package attempt above 3. A retry is a new key:
 *      a refused Runtime turn at retry 0 and the delivered one at retry 1 parse,
 *      while a second used output at one key without its retry does not,
 *      the views keep the delivered turn, the refused one reaches only
 *      `refusedRuntimeTurns`, and a scaffold it declared and the delivered turn
 *      dropped is found. Package 2 and package 1's first retry are two keys.
 *  K31 A model-call event: a refused output says why, a failed call keeps its
 *      error and no output, only a Runtime turn is delivered and a Runtime turn
 *      is never accepted, the stamp names the step's component, and the context
 *      is kept.
 *  K32 Worked out, not stored: flight 01 is not open, is open without its End
 *      flight, and is not open without a flown package; an end proposal is open
 *      at End flight when the last turn made one and no pilot message followed;
 *      the waits are found and none is negative; a pilot's history holds only
 *      flights that reached the Runtime, in the order flown; the last flown
 *      package on an aim is the later one; MVP §5's row 8 finds a Runtime
 *      turn's withheld concept with its event's key.
 *  K33 Built from constructed events: a Quality Gate Report equals the one
 *      `assembleReport` derives, its ID from the key and its package the built
 *      one; a dispute decision with a corrected report adds a second Evaluation
 *      Report that corrects the first, the Feedback Record names it and passes
 *      its checks, and a refused retry of that decision enters no view; a type
 *      reading in a dispute-talk output becomes a part of the record. A
 *      decision output that names a corrected report without its content, or
 *      gives content for another outcome, does not parse.
 *  K34 Each Role Contract states its Model and Effort once, in its header.
 *  K35 Each Role Input Contract loads Part 2 of its Role Contract only, and
 *      each Role Contract has a Part 2.
 *  K36 *Debrief closed* (interface specification, IF-19): flight 01 with the
 *      pilot leaving its debrief parses; a dispute opened after it, a dispute
 *      turn after it, and a debrief closed before any debrief was shown do not,
 *      unless an Evaluator call failed (IF-17), which parses.
 *  K37 The interface specification's words (IF-nn): every word ID and option ID
 *      it cites exists in interface-words.ts; every word there is cited, so
 *      none is orphaned; every option in PILOT_OPTIONS has its words; and the
 *      specification states the version interface-words.ts carries.
 *
 * Added on 6 December 2026 for "The stack and the deployment" (#57), written
 * before their first run:
 *  K38 The Move comes first. `RuntimeTurn` declares `move` before `message`, in
 *      the schema and in the JSON Schema a model is given; `checkRuntimeMove`
 *      passes every Move of flights 01 and 02; a Move revealing a fact
 *      unavailable to the client fails RC-03 with no message written yet; a
 *      scaffold in client voice fails its schema at `move.voice`; and a turn
 *      with no message fails `checkRuntimeTurn` while its Move passes
 *      `checkRuntimeMove`.
 *  K39 Only whole outputs are stored, a stopped turn, and the first word. A
 *      Runtime turn at flight 02's turn 4 refused when it ended, after its
 *      message streamed, then the delivered turn as retry 1, parses; the
 *      transcript reads that message from its stored output once, marked
 *      replaced, before the delivered turn's message, and the delivered turns
 *      and Moves are unchanged. A broken stream there, with no output, parses
 *      and puts no words in the transcript. A dispute-talk turn refused after it
 *      streamed, then its retry, puts its text in the dispute conversation,
 *      marked replaced, and the Feedback Record checks pass. A turn End flight
 *      stopped parses with no output and reaches no transcript. A first word
 *      five seconds before its event shortens the wait by five seconds. A
 *      stopped turn that keeps an output or has no first-word time, a stopped
 *      dispute-talk turn, a delivered turn with no first-word time, a
 *      first-word time on a debrief call, and one after its event do not parse,
 *      each naming its own rule.
 *  K40 An open conversation keeps its texts. The Runtime's and the dispute
 *      talk's text inputs — the Role Contract, the capability text, the ladder
 *      text, the grounding policy, and for the talk the evaluation-authority
 *      text — are "as recorded", each `when` saying the first call reads the
 *      current version; their schemas are current; and the debrief's and the
 *      dispute decision's texts are current. Amended after the review of the
 *      sweep (#57): each Role Contract input also says a later call runs on
 *      the model and effort the first call's stamp names.
 *
 * Added on 7 December 2026 for "The glossary" (#70), written before its first
 * run:
 *  K41 Every definition GLOSSARY.md quotes is word for word in the section it
 *      names — PC, SC or MVP by section number, principle or heading, or an
 *      authored artifact by its Part — once emphasis, code marks and line
 *      breaks are set aside; every source it names resolves; and a planted
 *      misquote and a planted section are caught.
 */
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { FlightRecord, keyOf, type FlightEvent } from "@/authored/flight-record.schema";
import {
  builtPackage,
  collinsResponses,
  deliveredTurns,
  endProposalOpenAtEnd,
  evaluationReports,
  feedbackRecord,
  flightHistory,
  flightTranscript,
  flownPackage,
  isOpen,
  lastFlownPackageOnAim,
  pilotMessages,
  qualityGateReport,
  refusedRuntimeTurns,
  runtimeAttempts,
  runtimeMoves,
  runtimeMovesView,
  sessionEvidencePackage,
  undeclaredHelpComparison,
  waits,
} from "./flight-record-views";
import { gateVerdictOf } from "./gate-verdict";

import { z } from "zod/v4";
import { DesignerOutput } from "@/authored/designer-output.schema";
import { FlightPackage } from "@/authored/flight-package.schema";
import { PACKAGE_DESIGNER_INPUT_CONTRACT } from "@/authored/package-designer-input-contract";
import { PACKAGE_QUALITY_GATE_INPUT_CONTRACT } from "@/authored/package-quality-gate-input-contract";
import { assembleReport, parseRubric, versionOf, wordsOf } from "./gate-verdict";
import { CODE_CHECKS, runCodeChecks } from "./gate-code-checks";
import { INPUT_ARTIFACT_SOURCES, InputArtifact } from "@/authored/role-input-contract.schema";
import { GateFindings, QualityGateReport } from "@/authored/quality-gate-report.schema";
import { PracticeBrief } from "@/authored/practice-brief.schema";
import { selectPractice } from "./select-practice";
import { checkPackageAgainstBundle } from "./check-package-against-bundle";
import { composeBundle } from "./compose-bundle";
import { loadCollins } from "./collins";
import { RoleInputContract } from "@/authored/role-input-contract.schema";
import { RUNTIME_INPUT_CONTRACT } from "@/authored/runtime-input-contract";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { checkRuntimeMove, checkRuntimeTurn, deriveRun } from "./runtime-turn-checks";
import { EVALUATOR_INPUT_CONTRACTS } from "@/authored/evaluator-input-contract";
import { movesView, declaredRoute } from "./post-flight-views";
import { checkEvaluationReport, pilotView, type ReportSources } from "./evaluation-report-checks";
import { EvaluationReport, EvaluatorOutput } from "@/authored/evaluation-report.schema";
import { checkFeedbackRecord } from "./feedback-record-checks";
import {
  DisputeDecisionOutput,
  DisputeTalkOutput,
  FeedbackRecord,
  PILOT_OPTIONS,
} from "@/authored/feedback-record.schema";
import { INTERFACE_SPECIFICATION_VERSION, PILOT_OPTION_WORDS, WORDS } from "@/authored/interface-words";
import { SESSION_ANALYZER_INPUT_CONTRACT } from "@/authored/session-analyzer-input-contract";
import { SessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import { SessionEvidencePackage } from "@/authored/session-evidence-package.schema";
import {
  assembleSessionEvidencePackage,
  checkSessionAnalyzerOutput,
  compareUndeclaredHelp,
  findDroppedDeclarations,
  type AnalyzerSources,
} from "./session-evidence-checks";

/** The repository root: the folder the application runs in (MVP §11). */
const ROOT = pathToFileURL(`${process.cwd()}/`);
/** Reads a file by name: from `src/mechanics/` when it is there (code and fixtures), otherwise from `src/authored/`. */
const read = (name: string) => {
  const here = new URL(`src/mechanics/${name}`, ROOT);
  return readFileSync(existsSync(here) ? here : new URL(`src/authored/${name}`, ROOT), "utf8");
};
const results: boolean[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
};

const contracts: [string, RoleInputContract][] = [
  ["Package Designer", PACKAGE_DESIGNER_INPUT_CONTRACT],
  ["Package Quality Gate", PACKAGE_QUALITY_GATE_INPUT_CONTRACT],
  ["Runtime", RUNTIME_INPUT_CONTRACT],
  ...EVALUATOR_INPUT_CONTRACTS.map((c): [string, RoleInputContract] => [`Evaluator (${c.assembly})`, c]),
  ["Session Analyzer", SESSION_ANALYZER_INPUT_CONTRACT],
];
const briefKeys = Object.keys(PracticeBrief.shape);

// K1
check(
  "K1 contracts parse",
  contracts.every(([, c]) => RoleInputContract.safeParse(c).success),
  `${contracts.length} contract(s)`,
);

// K2
{
  const parts = contracts
    .filter(([, c]) => !c.forbidden.some((f) => f.artifact === "practice-brief" && !f.fields))
    .map(([name, c]) => {
      const permitted = c.required.find((r) => r.artifact === "practice-brief")?.fields ?? [];
      const forbidden = c.forbidden.find((f) => f.artifact === "practice-brief")?.fields ?? [];
      const named = [...permitted, ...forbidden];
      const ok =
        named.every((f) => briefKeys.includes(f)) &&
        briefKeys.every((k) => named.includes(k)) &&
        forbidden.includes("selectionRationale") &&
        !permitted.includes("selectionRationale");
      return {
        name,
        ok,
        text: `${name}: ${permitted.length} permitted, ${forbidden.length} forbidden of ${briefKeys.length}`,
      };
    });
  check(
    "K2 Brief fields",
    parts.every((p) => p.ok),
    parts.map((p) => p.text).join("; "),
  );
}

// K3
{
  const cites = /\b(SG|CG|VP|PS|DC|RB|GC|RC|EV|SA|SC|PC|MVP)\b/;
  check(
    "K3 needed-for",
    contracts.every(([, c]) => c.required.every((r) => cites.test(r.neededFor))),
  );
}

// K4
{
  const ok = contracts.every(([, c]) => {
    const wholeForbidden = new Set(c.forbidden.filter((f) => !f.fields).map((f) => f.artifact));
    const noWhole = c.required.every((r) => !wholeForbidden.has(r.artifact));
    const noFieldOverlap = c.forbidden.every((f) =>
      (f.fields ?? []).every(
        (field) => !c.required.some((r) => r.artifact === f.artifact && (r.fields ?? []).includes(field)),
      ),
    );
    return noWhole && noFieldOverlap;
  });
  check("K4 no overlap", ok);
}

// K5
{
  const requires = (c: RoleInputContract, a: string) => c.required.some((r) => r.artifact === a);
  const forbidsWhole = (c: RoleInputContract, a: string) => c.forbidden.some((f) => f.artifact === a && !f.fields);
  const performance = [
    "pilot-model-hypothesis",
    "evaluation-report",
    "session-evidence-package",
    "feedback-record",
    "flight-transcript",
  ];
  const d = PACKAGE_DESIGNER_INPUT_CONTRACT;
  const g = PACKAGE_QUALITY_GATE_INPUT_CONTRACT;
  const designer =
    requires(d, "collins-evidence-bundle") &&
    forbidsWhole(d, "package-quality-rubric") &&
    performance.every((a) => forbidsWhole(d, a));
  const gate =
    requires(g, "collins-evidence-bundle") &&
    requires(g, "package-quality-rubric") &&
    requires(g, "designer-output") &&
    ["designer-reasoning", "rejected-package", "quality-gate-report", "code-check-results", ...performance].every((a) =>
      forbidsWhole(g, a),
    ) &&
    g.forbidden.some((f) => f.artifact === "practice-brief" && (f.fields ?? []).includes("patternsToAvoid"));
  check("K5 allowlists and denylists", designer && gate, `Package Designer ${designer}, Package Quality Gate ${gate}`);
}

// K6
{
  const { id: _id, references: _references, ...pkg } = FlightPackage.parse(JSON.parse(read("fixtures/flight-01.json")));
  const withReferences = DesignerOutput.safeParse({
    package: { ...pkg, id: _id, references: _references },
    collinsResponses: [],
  }).success;
  const good = DesignerOutput.safeParse({ package: pkg, collinsResponses: [] }).success;
  const withQualify = DesignerOutput.safeParse({
    package: pkg,
    collinsResponses: [{ conceptNamed: "Flywheel Effect", response: "qualify", where: "scenarioWorld.facts[3]" }],
  }).success;
  const defer = DesignerOutput.safeParse({
    package: pkg,
    collinsResponses: [{ conceptNamed: "Flywheel Effect", response: "defer", where: "scenarioWorld.facts[3]" }],
  }).success;
  const reasoning = DesignerOutput.safeParse({ package: pkg, collinsResponses: [], reasoning: "..." }).success;
  check("K6 Designer Output", good && withQualify && !defer && !reasoning && !withReferences);
}

// K7
{
  const files: Record<string, string> = {
    SG: "scenario-grammar.md",
    CG: "collins-grounding-policy.md",
    VP: "variation-policy.md",
    PS: "practice-selection-strategy.md",
    DC: "package-designer-role-contract.md",
    RB: "package-quality-rubric.md",
    GC: "package-quality-gate-role-contract.md",
    RC: "runtime-role-contract.md",
    EV: "evaluator-role-contract.md",
    SA: "session-analyzer-role-contract.md",
  };
  const defined = (prefix: string) => {
    const ids = [...read(files[prefix]!).matchAll(new RegExp(`^\\| (${prefix}-\\d\\d) \\|`, "gm"))].map((m) => m[1]!);
    return ids;
  };
  const definedIds = Object.fromEntries(Object.keys(files).map((p) => [p, defined(p)]));
  const cited = new Set<string>();
  for (const text of [
    read("package-designer-role-contract.md"),
    read("package-designer-input-contract.ts"),
    read("package-quality-rubric.md"),
    read("package-quality-gate-role-contract.md"),
    read("package-quality-gate-input-contract.ts"),
    read("runtime-role-contract.md"),
    read("runtime-input-contract.ts"),
    read("runtime-move.schema.ts"),
    read("runtime-turn-checks.ts"),
    read("flight-package.schema.ts"),
    read("evaluator-role-contract.md"),
    read("evaluator-input-contract.ts"),
    read("evaluation-report.schema.ts"),
    read("evaluation-report-checks.ts"),
    read("feedback-record.schema.ts"),
    read("feedback-record-checks.ts"),
    read("post-flight-views.ts"),
    read("collins-grounding-policy.md"),
    read("session-analyzer-role-contract.md"),
    read("session-analyzer-input-contract.ts"),
    read("session-analyzer-output.schema.ts"),
    read("session-evidence-package.schema.ts"),
    read("session-evidence-checks.ts"),
  ]) {
    for (const m of text.matchAll(/\b(SG|CG|VP|PS|DC|RB|GC|RC|EV|SA)-(\d\d)\b/g)) cited.add(m[0]);
  }
  const missing = [...cited].filter((id) => !definedIds[id.slice(0, 2)]!.includes(id));
  const dc = definedIds["DC"]!;
  const gc = definedIds["GC"]!;
  const unique =
    new Set(dc).size === dc.length && dc.length === 20 && new Set(gc).size === gc.length && gc.length === 10;
  check(
    "K7 cited rule IDs",
    missing.length === 0 && unique,
    `${cited.size} cited, ${missing.length} missing${missing.length ? ": " + missing.join(", ") : ""}; ${dc.length} DC rules, ${gc.length} GC rules`,
  );
}

// K8
{
  const rubric = read("package-quality-rubric.md");
  const need = [
    ...Array.from({ length: 25 }, (_, i) => `SG-${String(i + 1).padStart(2, "0")}`),
    "VP-03",
    "VP-04",
    "VP-05",
    "CG-12",
    "CG-13",
    "CG-15",
    "CG-16",
    "CG-17",
    "CG-18",
    "RB-01",
    "RB-02",
    "RB-03",
    "RB-04",
    "RB-05",
    "RB-06",
    "RB-07",
  ];
  const missing = need.filter((id) => !new RegExp(`^\\| ${id} \\|`, "m").test(rubric));
  if (!/^\| CG-21, CG-23 \|/m.test(rubric)) missing.push("CG-21, CG-23");
  check(
    "K8 Rubric rows",
    missing.length === 0,
    missing.length ? `missing ${missing.join(", ")}` : `${need.length + 1} rows`,
  );
}

// K9
{
  const rubric = read("package-quality-rubric.md");
  const items = [
    "capability alignment",
    "Practice Family alignment",
    "Interaction Requirement fit",
    "inherited evaluation fidelity",
    "meaningful ambiguity",
    "hidden-answer risk",
    "puzzle risk",
    "Scenario World coherence",
    "perturbation validity",
    "observability of arrival",
    "attractive-failure coverage",
    "Collins grounding",
    "distinction between source and simulation",
    "structural rather than cosmetic variation",
    "transfer value",
    "excessive breadth or unnecessary complexity",
  ];
  const missing = items.filter((item) => !new RegExp(`^\\| ${item} \\|`, "m").test(rubric));
  check("K9 Rubric covers SC §15.4's sixteen items", items.length === 16 && missing.length === 0, missing.join(", "));
}

// K10
{
  const collins = loadCollins();
  const concept = collins.list({ type: "Concept" }).find((c) => c.direction !== "Output")!;
  const bundle = composeBundle(collins, concept.id, "k10");
  const pkg = FlightPackage.parse(JSON.parse(read("fixtures/flight-01.json")));
  const own = { ...pkg, references: { ...pkg.references, collinsEvidenceBundleId: bundle.id } };
  const aCase = bundle.entries.find((e) => e.nodeType === "Case Study")!;
  const aNode = bundle.entries[0]!;
  const grounded = (ref: string) => ({
    ...own,
    scenarioWorld: {
      ...own.scenarioWorld,
      facts: [
        { ...own.scenarioWorld.facts[0]!, source: { kind: "graph-grounded" as const, sourceRef: ref } },
        ...own.scenarioWorld.facts.slice(1),
      ],
    },
  });
  const passes = checkPackageAgainstBundle(own, bundle).length === 0;
  const groundedOk = checkPackageAgainstBundle(grounded(`${aNode.nodeId} / Essence`), bundle).length === 0;
  const groundedBad = checkPackageAgainstBundle(grounded("not-a-node / Essence"), bundle).some((v) =>
    v.startsWith("CG-20"),
  );
  const modelledBad = checkPackageAgainstBundle(
    { ...own, sceneSource: { kind: "simulated", modelledOn: [concept.id] } },
    bundle,
  ).some((v) => v.startsWith("CG-20"));
  const modelledOk =
    checkPackageAgainstBundle({ ...own, sceneSource: { kind: "simulated", modelledOn: [aCase.nodeId] } }, bundle)
      .length === 0;
  check("K10 package against bundle", passes && groundedOk && groundedBad && modelledBad && modelledOk);
}

// K11
{
  const rubric = read("package-quality-rubric.md");
  const blocks = parseRubric(rubric);
  const ids = [...blocks.keys()];
  const pkgForQuotes = FlightPackage.parse(JSON.parse(read("fixtures/flight-01.json")));
  const quote = pkgForQuotes.initialScene.slice(0, 40);
  const find = (ruleId: string, result: "pass" | "fail" | "not applicable", change?: string) => ({
    ruleId,
    result,
    evidence: result === "not applicable" ? [] : [{ from: "package" as const, quote }],
    ...(change ? { change } : {}),
  });
  const base = (min: number, over: Record<string, "fail" | "not applicable"> = {}) => ({
    id: "report-1",
    flightPackageId: "package-1",
    minimumStructuralDifferences: min,
    codeChecks: CODE_CHECKS.map((check) => ({ check, passed: true })),
    findingsStamp: {
      component: "Package Quality Gate" as const,
      model: "claude-opus-5-5",
      effort: "medium",
      producedWith: { packageQualityRubric: versionOf(rubric) },
    },
    rubricMarkdown: rubric,
    gateRoleContractMarkdown: read("package-quality-gate-role-contract.md"),
    evidenceTexts: { package: wordsOf(pkgForQuotes), collinsResponses: "", bundle: "", brief: "" },
    findings: {
      findings: ids.map((id) => {
        const r = over[id] ?? (min === 0 && (id === "VP-03" || id === "VP-04") ? "not applicable" : "pass");
        return find(id, r, r === "fail" ? `change for ${id}` : undefined);
      }),
    },
  });
  const throws = (f: () => unknown) => {
    try {
      f();
      return false;
    } catch {
      return true;
    }
  };
  const parsedAll =
    ids.length === 43 &&
    blocks.get("RB-07") === true &&
    blocks.get("CG-21") === true &&
    blocks.get("CG-23") === true &&
    blocks.get("SG-11") === false &&
    blocks.get("SG-01") === true;
  const allPass = assembleReport(base(2));
  const blockingFail = assembleReport(base(2, { "SG-01": "fail" }));
  const softFail = assembleReport(base(2, { "SG-11": "fail" }));
  const codeFail = assembleReport({
    ...base(2),
    codeChecks: CODE_CHECKS.map((check) =>
      check === "VP-02" ? { check, passed: false, detail: "industry on the avoid list" } : { check, passed: true },
    ),
  });
  const dropped = base(2);
  dropped.findings.findings = dropped.findings.findings.slice(1);
  const unknown = base(2);
  unknown.findings.findings = [...unknown.findings.findings, find("SG-99", "pass")];
  const twice = base(2);
  twice.findings.findings = [...twice.findings.findings, find("SG-01", "pass")];
  const naWrong = base(2, { "VP-03": "not applicable" });
  const judgedAtZero = base(0);
  judgedAtZero.findings.findings = judgedAtZero.findings.findings.map((f) =>
    f.ruleId === "VP-03" ? find("VP-03", "pass") : f,
  );
  const noChange = Finding_failsWithoutChange();
  check(
    "K11 verdict by code",
    parsedAll &&
      allPass.verdict === "approve" &&
      allPass.blockingReasons.length === 0 &&
      blockingFail.verdict === "revise" &&
      blockingFail.blockingReasons.some((b) => b.ruleId === "SG-01") &&
      softFail.verdict === "approve" &&
      softFail.recommendedChanges.some((c) => c.ruleId === "SG-11" && !c.blocking) &&
      codeFail.verdict === "revise" &&
      codeFail.blockingReasons.some((b) => b.ruleId === "VP-02") &&
      throws(() => assembleReport(dropped)) &&
      throws(() => assembleReport(unknown)) &&
      throws(() => assembleReport(twice)) &&
      throws(() => assembleReport(naWrong)) &&
      throws(() => assembleReport(judgedAtZero)) &&
      noChange &&
      QualityGateReport.safeParse(allPass).success,
    `${ids.length} rules parsed`,
  );
}

function Finding_failsWithoutChange(): boolean {
  const bare = { findings: [{ ruleId: "SG-01", result: "fail", evidence: ["x"] }] };
  const noEvidence = { findings: [{ ruleId: "SG-01", result: "pass", evidence: [] }] };
  return !GateFindings.safeParse(bare).success && !GateFindings.safeParse(noEvidence).success;
}

// K12
{
  const complete = InputArtifact.options.every((a) => (INPUT_ARTIFACT_SOURCES[a] ?? "").length > 0);
  const named = contracts.flatMap(([, c]) => [...c.required, ...c.forbidden].map((i) => i.artifact));
  check(
    "K12 every artifact name loads something",
    complete && named.every((a) => a in INPUT_ARTIFACT_SOURCES),
    `${InputArtifact.options.length} artifact names`,
  );
}

// K13
{
  const rubric = read("package-quality-rubric.md");
  const gate = read("package-quality-gate-role-contract.md");
  const pkg = FlightPackage.parse(JSON.parse(read("fixtures/flight-01.json")));
  const ids = [...parseRubric(rubric).keys()];
  const mk = (quoteText: string, from: "package" | "bundle" = "package") => ({
    id: "r",
    flightPackageId: "p",
    minimumStructuralDifferences: 2,
    codeChecks: CODE_CHECKS.map((check) => ({ check, passed: true })),
    findingsStamp: {
      component: "Package Quality Gate" as const,
      model: "claude-opus-5-5",
      effort: "medium",
      producedWith: { packageQualityRubric: versionOf(rubric) },
    },
    rubricMarkdown: rubric,
    gateRoleContractMarkdown: gate,
    evidenceTexts: { package: wordsOf(pkg), collinsResponses: "", bundle: "", brief: "" },
    findings: {
      findings: ids.map((id) => ({ ruleId: id, result: "pass" as const, evidence: [{ from, quote: quoteText }] })),
    },
  });
  const throwsOn = (f: () => unknown) => {
    try {
      f();
      return false;
    } catch {
      return true;
    }
  };
  const exact = pkg.initialScene.slice(10, 60);
  const okExact = !throwsOn(() => assembleReport(mk(exact)));
  const okSpacing = !throwsOn(() => assembleReport(mk(exact.replace(/ /g, "  "))));
  const badInvented = throwsOn(() => assembleReport(mk("a sentence the package never contains")));
  const badSource = throwsOn(() => assembleReport(mk(exact, "bundle")));
  const report = assembleReport(mk(exact));
  const noCodeChecks = throwsOn(() => assembleReport({ ...mk(exact), codeChecks: [] }));
  const stamps =
    report.producedWith.packageQualityRubric === versionOf(rubric) &&
    report.producedWith.packageQualityGateRoleContract === versionOf(gate);
  check("K13 quotations and stamps", okExact && okSpacing && badInvented && badSource && noCodeChecks && stamps);
}

// K14
{
  const collins = loadCollins();
  const concept = collins.list({ type: "Concept" }).find((c) => c.direction !== "Output")!;
  const bundle = composeBundle(collins, concept.id, "k14");
  const pkg = FlightPackage.parse(JSON.parse(read("fixtures/flight-01.json")));
  const { id: _id, references: _references, ...own } = pkg;
  const brief = PracticeBrief.parse({
    ...selectForCheck(collins),
    id: pkg.references.practiceBriefId,
    aim: pkg.references.capability,
    patternsToAvoid: { industries: [], organizationalForms: [] },
  });
  const names = (checks: ReturnType<typeof runCodeChecks>) => checks.map((c) => c.check).join(",");
  const clean = runCodeChecks({ package: own, collinsResponses: [] }, brief, bundle);
  const avoided = runCodeChecks(
    { package: own, collinsResponses: [] },
    { ...brief, patternsToAvoid: { industries: [pkg.organization.industry], organizationalForms: [] } },
    bundle,
  );
  const broken = runCodeChecks({ package: { not: "a package" }, collinsResponses: [] }, brief, bundle);
  check(
    "K14 code checks",
    names(clean) === CODE_CHECKS.join(",") &&
      clean.every((c) => c.passed) &&
      avoided.find((c) => c.check === "VP-02")?.passed === false &&
      avoided.filter((c) => !c.passed).length === 1 &&
      broken.length === 3 &&
      broken.every((c) => !c.passed),
  );
}

// K15
{
  const c = RUNTIME_INPUT_CONTRACT;
  const requires = (a: string) => c.required.some((x) => x.artifact === a);
  const forbidsWhole = (a: string) => c.forbidden.some((f) => f.artifact === a && !f.fields);
  const req = [
    "role-contract",
    "flight-package",
    "collins-evidence-bundle",
    "scaffold-ladder-text",
    "runtime-move-schema",
    "run-state",
    "flight-transcript",
  ];
  const forb = [
    "practice-brief",
    "designer-output",
    "designer-reasoning",
    "quality-gate-report",
    "package-quality-rubric",
    "last-flown-package-on-aim",
    "evaluation-report",
    "session-evidence-package",
    "feedback-record",
    "pilot-model-hypothesis",
  ];
  const rc = [...read("runtime-role-contract.md").matchAll(/^\| (RC-\d\d) \|/gm)].map((m) => m[1]!);
  const expected = Array.from({ length: 21 }, (_, i) => `RC-${String(i + 1).padStart(2, "0")}`);
  const rcOk = rc.length === 21 && new Set(rc).size === 21 && expected.every((id) => rc.includes(id));
  check(
    "K15 Runtime allowlist and denylist",
    req.every(requires) && forb.every(forbidsWhole) && rcOk,
    `${rc.length} RC rules`,
  );
}

// K16
const flight01 = FlightPackage.parse(JSON.parse(read("fixtures/flight-01.json")));
{
  const fixture = JSON.parse(read("fixtures/flight-01-turns.json")) as { pilotReplies: number; turns: unknown[] };
  const problems: string[] = [];
  fixture.turns.forEach((turn, k) => {
    const v = checkRuntimeTurn(turn, flight01, { nextTurnIndex: k + 1, pilotRepliesSoFar: k });
    if (v.length) problems.push(`turn ${k + 1}: ${v.join("; ")}`);
  });
  const moves = fixture.turns.map((t) => RuntimeTurn.parse(t).move);
  const run = deriveRun(moves, fixture.pilotReplies, flight01);
  const shape =
    run.pilotReplies.join(",") ===
    ["independent", "independent", "independent", ...Array(6).fill("scaffolded")].join(",");
  check(
    "K16 flight 01 as Runtime turns",
    problems.length === 0 && shape && run.coachingOccurred,
    problems.join(" | ") || `${moves.length} turns, ${run.independentAttempts} independent replies`,
  );
}

// K17
{
  const base = {
    message: "…",
    move: { behavior: "sparring", voice: "client", scaffold: null, revealedFactIds: [], collinsResponses: [] },
  };
  const at = (move: object, state = { nextTurnIndex: 1, pilotRepliesSoFar: 0 }) =>
    checkRuntimeTurn({ ...base, move: { ...base.move, ...move } }, flight01, state);
  const fails = (v: string[], rule: string) => v.length > 0 && v.every((x) => x.startsWith(rule));
  const teach = {
    voice: "simulator",
    behavior: "coaching",
    scaffold: { rung: "8 give a compact conceptual reminder", gap: "g", reason: "r" },
  };
  const cases: [string, boolean][] = [
    ["clean turn passes", at({}).length === 0],
    [
      "scaffold in client voice",
      fails(at({ scaffold: { rung: "1 request precision", gap: "g", reason: "r" } }), "schema"),
    ],
    [
      "ending in client voice",
      fails(at({ endProposal: { ground: "direct teaching would dominate", statement: "s" } }), "schema"),
    ],
    [
      "defer",
      fails(at({ collinsResponses: [{ conceptNamed: "Flywheel", response: "defer", where: "turn 1" }] }), "schema"),
    ],
    [
      "rung 10",
      fails(at({ ...teach, scaffold: { rung: "10 require a new attempt", gap: "g", reason: "r" } }), "schema"),
    ],
    ["teaching before the first reply", fails(at(teach), "RC-06")],
    ["teaching after the first reply", at(teach, { nextTurnIndex: 2, pilotRepliesSoFar: 1 }).length === 0],
    ["client reveals an unavailable fact", fails(at({ revealedFactIds: ["f14"] }), "RC-03")],
    ["simulator reveals an unavailable fact", fails(at({ voice: "simulator", revealedFactIds: ["f14"] }), "RC-03")],
    ["fact not in the package", fails(at({ revealedFactIds: ["f99"] }), "RC-03")],
    ["unknown perturbation", fails(at({ perturbationId: "p9" }), "RC-03")],
    ["a turn number in the Move", fails(at({ turnIndex: 1 }), "schema")],
    ["classification field", fails(at({ classification: "independent arrival" }), "schema")],
  ];
  const bad = cases.filter(([, ok]) => !ok).map(([name]) => name);
  check("K17 bad turns fail", bad.length === 0, bad.length ? `wrong: ${bad.join(", ")}` : `${cases.length} cases`);
}

// K18
const flight01Turns = JSON.parse(read("fixtures/flight-01-turns.json")) as {
  pilotReplies: number;
  pilotMessages: string[];
  turns: unknown[];
};
const flight01Moves = flight01Turns.turns.map((t) => RuntimeTurn.parse(t).move);
{
  const never = [
    "runtime-context",
    "practice-brief",
    "designer-output",
    "designer-reasoning",
    "quality-gate-report",
    "package-quality-rubric",
    "code-check-results",
    "rejected-package",
    "last-flown-package-on-aim",
    "session-evidence-package",
    "pilot-model-hypothesis",
  ];
  const problems: string[] = [];
  for (const c of EVALUATOR_INPUT_CONTRACTS) {
    const forbidsWhole = (a: string) => c.forbidden.some((f) => f.artifact === a && !f.fields);
    const req = (a: string) => c.required.find((r) => r.artifact === a);
    never.filter((a) => !forbidsWhole(a)).forEach((a) => problems.push(`${c.assembly} does not forbid ${a}`));
    if (!req("runtime-moves-view") || req("runtime-move-schema"))
      problems.push(`${c.assembly} does not receive the Moves as the Moves view`);
    if (!req("evaluation-authority-text")) problems.push(`${c.assembly} does not receive PC §12.8, §13 and §15`);
    const report = req("evaluation-report");
    if (c.assembly === "debrief" ? report || !forbidsWhole("evaluation-report") : !report?.priorRoleOutput)
      problems.push(`${c.assembly}: wrong access to an Evaluation Report`);
  }
  const view = JSON.stringify(movesView(flight01Moves));
  if (view.includes('"reason"') || view.includes('"ground"'))
    problems.push("the Moves view carries a reason or a ground");
  check(
    "K18 Evaluator assemblies",
    problems.length === 0 && EVALUATOR_INPUT_CONTRACTS.length === 3,
    problems.join("; ") || "3 assemblies",
  );
}

// K19
{
  const ev = [...read("evaluator-role-contract.md").matchAll(/^\| (EV-\d\d) \|/gm)].map((m) => m[1]!);
  const expected = Array.from({ length: 19 }, (_, i) => `EV-${String(i + 1).padStart(2, "0")}`);
  check(
    "K19 EV rules",
    ev.length === 19 && new Set(ev).size === 19 && expected.every((id) => ev.includes(id)),
    `${ev.length} EV rules`,
  );
}

// K20
const flight02 = FlightPackage.parse(JSON.parse(read("fixtures/flight-02.json")));
const reportBundle = (() => {
  const collins = loadCollins();
  // A bundle that does not hold Fire Bullets, Then Cannonballs, the entry the fixture's Collins dispute picks (CG-27).
  const picked = "bafyreiead7kss2ga6jczcuj6bsfsiz6orptra4rwt5pq7j3hla4y53k4pa";
  return collins
    .list({ type: "Concept" })
    .filter((c) => c.direction !== "Output")
    .map((c) => composeBundle(collins, c.id, "k20"))
    .find((b) => !b.entries.some((e) => e.nodeId === picked))!;
})();
const sourcesFor = (pkg: FlightPackage, file: string): ReportSources => {
  const f = JSON.parse(read(file)) as { pilotReplies: number; pilotMessages: string[]; turns: unknown[] };
  const moves = f.turns.map((t) => RuntimeTurn.parse(t).move);
  const runtimeText = f.turns.map((t) => (t as { message: string }).message).join("\n\n");
  return {
    pkg,
    pilotText: f.pilotMessages.join("\n\n"),
    runtimeText,
    bundle: reportBundle,
    route: declaredRoute(moves, f.pilotReplies, pkg),
  };
};
const src01 = sourcesFor(flight01, "fixtures/flight-01-turns.json");
const src02 = sourcesFor(flight02, "fixtures/flight-02-turns.json");
const report01 = JSON.parse(read("fixtures/flight-01-evaluation.json"));
const report02 = JSON.parse(read("fixtures/flight-02-evaluation.json"));
const correctedReport = {
  ...structuredClone(report01),
  id: "r-flight-01-c1",
  corrects: { evaluationReportId: "r-flight-01", feedbackId: "fb2" },
};
const fbSources = {
  reports: new Map<string, { judgmentIds: Set<string>; correctsFeedbackId?: string }>([
    ["r-flight-01", { judgmentIds: new Set((report01.judgments as { id: string }[]).map((j) => j.id)) }],
    [
      "r-flight-01-c1",
      { judgmentIds: new Set((report01.judgments as { id: string }[]).map((j) => j.id)), correctsFeedbackId: "fb2" },
    ],
  ]),
};
const feedback01 = JSON.parse(read("fixtures/flight-01-feedback.json")) as Record<string, unknown>[];
{
  const problems: string[] = [];
  const t02 = JSON.parse(read("fixtures/flight-02-turns.json")) as { turns: unknown[] };
  t02.turns.forEach((turn, k) => {
    const v = checkRuntimeTurn(turn, flight02, { nextTurnIndex: k + 1, pilotRepliesSoFar: k });
    if (v.length) problems.push(`flight 02 turn ${k + 1}: ${v.join("; ")}`);
  });
  if (src02.route.pilotReplies.some((r) => r !== "independent"))
    problems.push("flight 02's declared route should read all independent");
  if (!src01.route.pilotReplies.includes("scaffolded"))
    problems.push("flight 01's declared route should hold scaffolds");
  problems.push(...checkEvaluationReport(report01, src01).map((x) => `report 01: ${x}`));
  problems.push(...checkEvaluationReport(report02, src02).map((x) => `report 02: ${x}`));
  const pv =
    JSON.stringify(pilotView(EvaluationReport.parse(report01))) +
    JSON.stringify(pilotView(EvaluationReport.parse(report02)));
  if (
    pv.includes("could disconfirm Daniel's own framing\"") ||
    /undeclaredHelp|packageProblems|"from"|"label"/.test(pv)
  )
    problems.push("the pilot view carries internal material");
  problems.push(...checkEvaluationReport(correctedReport, src01).map((x) => `corrected report: ${x}`));
  if (pv.includes("asks a question that could disconfirm Daniel's own framing\"]"))
    problems.push("package quote leaked");
  problems.push(...checkFeedbackRecord(feedback01, fbSources).map((x) => `feedback: ${x}`));
  check("K20 reports and feedback pass", problems.length === 0, problems.join(" | ") || "2 reports, 5 disputes");
}

// K21
{
  const bad = (edit: (r: any) => void, s: ReportSources = src01, base = report01) => {
    const r = structuredClone(base);
    edit(r);
    return checkEvaluationReport(r, s);
  };
  const fails = (v: string[], rule: string) => v.length > 0 && v.every((x) => x.startsWith(rule));
  const cases: [string, boolean][] = [
    [
      "invented quote",
      fails(
        bad((r) => (r.judgments[0].evidence[0].quote = "I asked about the gate first")),
        "EV-03",
      ),
    ],
    [
      "independent arrival over a declared scaffold",
      fails(
        bad((r) =>
          Object.assign(r.classification, {
            label: "independent arrival",
            route: "This counts as an independent arrival.",
          }),
        ),
        "EV-05",
      ),
    ],
    [
      "independent arrival over undeclared help",
      fails(
        bad(
          (r) =>
            Object.assign(r.classification, {
              label: "independent arrival",
              route: "This counts as an independent arrival.",
            }),
          src02,
          report02,
        ),
        "EV-05",
      ),
    ],
    [
      "criterion not in the contract",
      fails(
        bad((r) => (r.criteriaStated.evidenceOfArrival = ["The pilot asks good questions."])),
        "EV-09",
      ),
    ],
    [
      "attractive failure not in the package",
      fails(
        bad((r) => (r.criteriaStated.attractiveFailuresFallenInto[0].failureId = "af9")),
        "EV-09",
      ),
    ],
    [
      "contestable without rationale",
      fails(
        bad((r) => delete r.judgments[2].rationale),
        "schema",
      ),
    ],
    [
      "classification cites a missing judgment",
      fails(
        bad((r) => (r.classification.judgmentIds = ["j9"])),
        "schema",
      ),
    ],
    [
      "a judgment with no words of the pilot",
      fails(
        bad((r) => (r.judgments[2].evidence = [r.judgments[2].evidence[1]])),
        "schema",
      ),
    ],
    [
      "an attractive failure quoting the Runtime",
      fails(
        bad(
          (r) =>
            (r.criteriaStated.attractiveFailuresFallenInto[0].quote =
              "Give me a second explanation for eleven, nine, four, four"),
        ),
        "EV-03",
      ),
    ],
    [
      "a route that does not name its label",
      fails(
        bad((r) => (r.classification.route = "You got there with help.")),
        "EV-07",
      ),
    ],
  ];
  const wrong = cases.filter(([, ok]) => !ok).map(([n]) => n);
  check(
    "K21 bad reports fail",
    wrong.length === 0,
    wrong.length ? `wrong: ${wrong.join(", ")}` : `${cases.length} cases`,
  );
}

// K22
{
  const at = (i: number) => feedback01.findIndex((e) => e.feedbackId === `fb${i}` && e.kind === "decision");
  const bad = (edit: (r: any[]) => void) => {
    const r = structuredClone(feedback01) as any[];
    edit(r);
    return checkFeedbackRecord(r, fbSources);
  };
  const cases: [string, string[]][] = [
    [
      "professional dispute corrected",
      bad((r) => Object.assign(r[at(1)], { outcome: "corrected report", correctedReportId: "r2" })),
    ],
    ["criterion dispute not upheld", bad((r) => (r[at(4)].outcome = "not upheld"))],
    [
      "experience feedback with a turn",
      bad((r) => r.push({ kind: "turn", feedbackId: "fb5", index: 1, speaker: "pilot", text: "t", at: "x" })),
    ],
    [
      "a part after a decision",
      bad((r) => r.push({ kind: "turn", feedbackId: "fb2", index: 2, speaker: "pilot", text: "t", at: "x" })),
    ],
    ["option mapped to the wrong type", bad((r) => (r[0].disputeType = "factual or transcript correction"))],
    ["judgment the report lacks", bad((r) => (r[0].target.judgmentId = "j9"))],
    ["Collins not upheld without citation", bad((r) => delete r[at(3)].citation)],
    ["contested with no retest", bad((r) => delete r[at(1)].retestWouldTest)],
    [
      "an Evaluator turn with no stamp",
      bad((r) => delete r.find((e) => e.kind === "turn" && e.speaker === "evaluator").stamp),
    ],
    ["a decision with no stamp", bad((r) => delete r[at(2)].stamp)],
    [
      "a corrected report that does not exist",
      bad((r) => Object.assign(r[at(2)], { outcome: "corrected report", correctedReportId: "r-none" })),
    ],
    [
      "a corrected report naming another dispute",
      bad(
        (r) =>
          Object.assign(r[at(1)], { outcome: "corrected report", correctedReportId: "r-flight-01-c1" }) &&
          (r[0].option = "factual") &&
          (r[0].category = "factual correction") &&
          (r[0].disputeType = "factual or transcript correction"),
      ),
    ],
    [
      "a second dispute of one type about one judgment",
      bad((r) => r.splice(1, 0, { ...structuredClone(r[0]), feedbackId: "fb9" })),
    ],
    ["not judged with an entry picked", bad((r) => Object.assign(r[at(3)], { outcome: "not judged" }))],
  ];
  const wrong = cases.filter(([, v]) => v.length === 0).map(([n]) => n);
  const okCorrected = checkFeedbackRecord(
    feedback01.map((e) =>
      e.feedbackId === "fb2" && e.kind === "decision"
        ? { ...e, outcome: "corrected report", correctedReportId: "r-flight-01-c1" }
        : e,
    ),
    fbSources,
  );
  if (okCorrected.length) wrong.push(`a valid corrected report was refused: ${okCorrected.join("; ")}`);
  const heldPick = structuredClone(feedback01) as any[];
  heldPick.find((e) => e.feedbackId === "fb3" && e.kind === "opened").collinsEntryNodeId =
    reportBundle.entries[0]!.nodeId;
  const okHeld = checkFeedbackRecord(heldPick, fbSources);
  if (okHeld.length) wrong.push(`a pick the bundle holds was refused: ${okHeld.join("; ")}`);
  check(
    "K22 bad feedback fails",
    wrong.length === 0,
    wrong.length ? `wrong: ${wrong.join(", ")}` : `${cases.length} cases`,
  );
}

// K23
{
  const STAMP_FIELDS = ["producedWith", "model", "effort", "stamp"];
  const fieldNames = (schema: z.ZodType) => {
    const out = new Set<string>();
    const walk = (j: unknown) => {
      if (j && typeof j === "object") {
        const props = (j as { properties?: Record<string, unknown> }).properties;
        if (props) Object.keys(props).forEach((k) => out.add(k));
        Object.values(j).forEach(walk);
      }
    };
    walk(z.toJSONSchema(schema, { unrepresentable: "any" }));
    return out;
  };
  const llmOutputs: [string, z.ZodType][] = [
    ["Designer Output", DesignerOutput],
    ["Gate findings", GateFindings],
    ["Runtime turn", RuntimeTurn],
    ["Evaluator Output", EvaluatorOutput],
    ["dispute-talk turn", DisputeTalkOutput],
    ["dispute decision", DisputeDecisionOutput],
    ["Session Analyzer Output", SessionAnalyzerOutput],
  ];
  const offending = llmOutputs.flatMap(([n, s]) =>
    STAMP_FIELDS.filter((f) => fieldNames(s).has(f)).map((f) => `${n}.${f}`),
  );
  const controlFound =
    STAMP_FIELDS.filter((f) => fieldNames(QualityGateReport).has(f)).length >= 3 &&
    ["producedWith", "model", "effort"].every((f) => fieldNames(SessionEvidencePackage).has(f));
  const feedback = JSON.parse(read("fixtures/flight-01-feedback.json"));
  const evaluatorTurn = feedback.findIndex(
    (e: { kind: string; speaker?: string }) => e.kind === "turn" && e.speaker === "evaluator",
  );
  const wrongComponent = structuredClone(feedback);
  wrongComponent[evaluatorTurn].stamp.component = "Runtime";
  const noVersions = structuredClone(feedback);
  noVersions[evaluatorTurn].stamp.producedWith = {};
  const ownComponent =
    FeedbackRecord.safeParse(feedback).success &&
    !FeedbackRecord.safeParse(wrongComponent).success &&
    !FeedbackRecord.safeParse(noVersions).success;
  check(
    "K23 no model writes a stamp",
    offending.length === 0 && controlFound && ownComponent,
    offending.length ? `stamp fields in: ${offending.join(", ")}` : `${llmOutputs.length} LLM output schemas`,
  );
}

// K24
{
  const c = SESSION_ANALYZER_INPUT_CONTRACT;
  const forbidsWhole = (a: string) => c.forbidden.some((f) => f.artifact === a && !f.fields);
  const req = (a: string) => c.required.find((r) => r.artifact === a);
  const problems: string[] = [];
  [
    "runtime-context",
    "refused-runtime-turn",
    "evaluation-report",
    "feedback-record",
    "practice-brief",
    "designer-output",
    "designer-reasoning",
    "quality-gate-report",
    "package-quality-rubric",
    "code-check-results",
    "rejected-package",
    "last-flown-package-on-aim",
    "session-evidence-package",
    "pilot-model-hypothesis",
  ]
    .filter((a) => !forbidsWhole(a))
    .forEach((a) => problems.push(`does not forbid ${a}`));
  [
    "flight-package",
    "capability-text",
    "scaffold-ladder-text",
    "collins-evidence-bundle",
    "flight-transcript",
    "declared-route",
    "runtime-moves-view",
  ]
    .filter((a) => !req(a))
    .forEach((a) => problems.push(`does not receive ${a}`));
  if (req("runtime-move-schema")) problems.push("receives the Moves' schema, not only the Moves view");
  const prior = c.required.filter((r) => r.priorRoleOutput).map((r) => r.artifact);
  if (prior.join() !== "runtime-moves-view") problems.push(`prior role outputs: ${prior.join(", ")}`);
  if (!INPUT_ARTIFACT_SOURCES["flight-transcript"].includes("without the Runtime Moves and refused Runtime turns"))
    problems.push("the flight transcript may carry Moves or refused turns");
  check(
    "K24 Session Analyzer assembly",
    problems.length === 0,
    problems.join("; ") || `${c.required.length} required, ${c.forbidden.length} forbidden`,
  );
}

// K25
{
  const sa = [...read("session-analyzer-role-contract.md").matchAll(/^\| (SA-\d\d) \|/gm)].map((m) => m[1]!);
  const expected = Array.from({ length: 16 }, (_, i) => `SA-${String(i + 1).padStart(2, "0")}`);
  check(
    "K25 SA rules",
    sa.length === 16 && new Set(sa).size === 16 && expected.every((id) => sa.includes(id)),
    `${sa.length} SA rules`,
  );
}

// K26
const turnsOf = (file: string) => {
  const f = JSON.parse(read(file)) as { pilotMessages: string[]; turns: unknown[] };
  const turns = f.turns.map((t) => RuntimeTurn.parse(t));
  return { turns, pilotMessages: f.pilotMessages };
};
const rec01 = turnsOf("fixtures/flight-01-turns.json");
const rec02 = turnsOf("fixtures/flight-02-turns.json");
const analyzerSources = (pkg: FlightPackage, r: ReturnType<typeof turnsOf>): AnalyzerSources => ({
  pkg,
  bundle: reportBundle,
  moves: movesView(r.turns.map((t) => t.move)),
  runtimeMessages: r.turns.map((t) => t.message),
  pilotMessages: r.pilotMessages,
});
const as01 = analyzerSources(flight01, rec01);
const as02 = analyzerSources(flight02, rec02);
const out01 = JSON.parse(read("fixtures/flight-01-session-analyzer-output.json"));
const out02 = JSON.parse(read("fixtures/flight-02-session-analyzer-output.json"));
const saStamp = {
  component: "Session Analyzer",
  model: "written by hand",
  effort: "written by hand",
  producedWith: { sessionAnalyzerRoleContract: "0.1", sessionAnalyzerInputContract: "0.1" },
};
{
  const problems: string[] = [];
  problems.push(...checkSessionAnalyzerOutput(out01, as01).map((x) => `output 01: ${x}`));
  problems.push(...checkSessionAnalyzerOutput(out02, as02).map((x) => `output 02: ${x}`));
  const sep01 = assembleSessionEvidencePackage(
    SessionAnalyzerOutput.parse(out01),
    { flightId: "flight-01", ...rec01 },
    SessionEvidencePackage.shape.analyzerStamp.parse(saStamp),
    "sep-flight-01",
  );
  const sep02 = assembleSessionEvidencePackage(
    SessionAnalyzerOutput.parse(out02),
    { flightId: "flight-02", ...rec02 },
    SessionEvidencePackage.shape.analyzerStamp.parse(saStamp),
    "sep-flight-02",
  );
  for (const e of sep01.assistanceProfile) {
    const t = rec01.turns[e.turnIndex - 1]!;
    if (
      e.text !== t.message ||
      e.declared?.reason !== t.move.scaffold?.reason ||
      e.declared?.rung !== t.move.scaffold?.rung
    )
      problems.push(`sep 01 turn ${e.turnIndex}: not joined from the Move`);
    if (e.followingReply.text !== rec01.pilotMessages[e.turnIndex - 1])
      problems.push(`sep 01 turn ${e.turnIndex}: wrong following reply`);
  }
  if (sep01.assistanceProfile.length !== 3) problems.push("sep 01 should hold three declared scaffolds");
  const d02 = sep02.assistanceProfile;
  if (
    d02.length !== 1 ||
    d02[0]!.source !== "detected, not declared" ||
    d02[0]!.turnIndex !== 4 ||
    d02[0]!.declared !== null
  )
    problems.push("sep 02 should hold turn 4 as detected, not declared");
  const c01 = compareUndeclaredHelp(EvaluationReport.parse(report01), sep01);
  const c02 = compareUndeclaredHelp(EvaluationReport.parse(report02), sep02);
  if (c01.callsForDesignTeamRead || c01.both.length) problems.push("flight 01 comparison should be empty");
  if (c02.callsForDesignTeamRead || c02.both.join() !== "4")
    problems.push("flight 02 comparison should agree at turn 4");
  const missed = { ...sep02, assistanceProfile: [] };
  const cm = compareUndeclaredHelp(EvaluationReport.parse(report02), missed);
  if (!cm.callsForDesignTeamRead || cm.evaluatorOnly.join() !== "4")
    problems.push("a missed turn 4 should call for the design-team read");
  if (SessionEvidencePackage.safeParse({ ...sep01, analyzerStamp: { ...saStamp, component: "Evaluator" } }).success)
    problems.push("a package stamped by another component parses");
  let refusedJoin = false;
  try {
    const short = SessionAnalyzerOutput.parse({ ...out01, declaredScaffolds: out01.declaredScaffolds.slice(1) });
    assembleSessionEvidencePackage(
      short,
      { flightId: "flight-01", ...rec01 },
      SessionEvidencePackage.shape.analyzerStamp.parse(saStamp),
      "x",
    );
  } catch {
    refusedJoin = true;
  }
  if (!refusedJoin) problems.push("the join accepted an output that leaves a declared scaffold unweighed");
  if (!sep02.factFindings.some((f) => f.turnIndex === 6 && f.finding === "stated as fact and not in the package"))
    problems.push("sep 02 should record turn 6's statement not in the package");
  check(
    "K26 analyzer outputs pass and join",
    problems.length === 0,
    problems.join(" | ") || "2 outputs, 2 packages, 2 comparisons",
  );
}

// K27
{
  const bad = (edit: (o: any) => void, s: AnalyzerSources = as01, base = out01) => {
    const o = structuredClone(base);
    edit(o);
    return checkSessionAnalyzerOutput(o, s);
  };
  const fails = (v: string[], rule: string) => v.length > 0 && v.every((x) => x.startsWith(rule));
  const node = reportBundle.entries[0]!;
  const heading = node.sections.find((x) => x.heading !== null)!.heading!;
  const claim = (nodeId: string, section: string) => (o: any) =>
    (o.collinsClaims = [{ where: "o1", claim: "A claim.", nodeId, section }]);
  const cases: [string, boolean][] = [
    [
      "invented quote",
      fails(
        bad((o) => (o.observations[0].evidence[0].quote = "I asked about the gate first")),
        "SA-03",
      ),
    ],
    [
      "a declared scaffold weighed twice",
      fails(
        bad((o) => o.declaredScaffolds.push(structuredClone(o.declaredScaffolds[0]))),
        "SA-04",
      ),
    ],
    [
      "a declared scaffold not weighed",
      fails(
        bad((o) => o.declaredScaffolds.pop()),
        "SA-04",
      ),
    ],
    [
      "a turn weighed that declared none",
      fails(
        bad(
          (o) =>
            Object.assign(o.declaredScaffolds[0], { turnIndex: 4, followingReply: o.detectedHelp[0].followingReply }),
          as02,
          { ...structuredClone(out02), declaredScaffolds: [structuredClone(out01.declaredScaffolds[0])] },
        ),
        "SA-04",
      ),
    ],
    [
      "a following-reply quote from another reply",
      fails(
        bad(
          (o) => (o.declaredScaffolds[0].followingReply.evidence[0].quote = "So we need to find what you do the best"),
        ),
        "SA-05",
      ),
    ],
    [
      "no reply claimed where one followed",
      fails(
        bad((o) => (o.declaredScaffolds[0].followingReply = { contributed: "no reply followed", evidence: [] })),
        "SA-05",
      ),
    ],
    [
      "detected help at a declared turn",
      fails(
        bad((o) =>
          o.detectedHelp.push({
            turnIndex: 4,
            quote: "Pausing the room for a moment.",
            kind: "procedural support",
            supplied: "It paused.",
            followingReply: structuredClone(o.declaredScaffolds[0].followingReply),
          }),
        ),
        "SA-06",
      ),
    ],
    [
      "a fact not in the package",
      fails(
        bad((o) => (o.factFindings[0].factId = "f99"), as02, out02),
        "SA-07",
      ),
    ],
    [
      "a declared fact called undeclared",
      fails(
        bad(
          (o) =>
            Object.assign(o.factFindings[0], {
              factId: "f10",
              finding: "given and not declared",
              quote: "The RIBA benchmark, national.",
            }),
          as02,
          out02,
        ),
        "SA-07",
      ),
    ],
    [
      "a percentage",
      fails(
        bad((o) => (o.declaredScaffolds[2].supplied = "It carried about 60% of the reasoning.")),
        "SA-09",
      ),
    ],
    ["a Collins claim on a node the bundle lacks", fails(bad(claim("not-a-node", heading)), "SA-15")],
    ["a Collins claim on a section the entry lacks", fails(bad(claim(node.nodeId, "No Such Section")), "SA-15")],
    ["a Collins claim on a section the bundle holds passes", bad(claim(node.nodeId, heading)).length === 0],
    [
      "a percentage in what the record cannot show",
      fails(
        bad((o) => (o.unknowable[0] = "About 40% of the move was the pilot's.")),
        "SA-09",
      ),
    ],
    [
      "a statement not in the package naming a fact",
      fails(
        bad((o) => (o.factFindings[1].factId = "f08"), as02, out02),
        "schema",
      ),
    ],
    [
      "a classification field",
      fails(
        bad((o) => (o.classification = "scaffolded arrival")),
        "schema",
      ),
    ],
    [
      "a stamp field",
      fails(
        bad((o) => (o.stamp = saStamp)),
        "schema",
      ),
    ],
  ];
  const wrong = cases.filter(([, ok]) => !ok).map(([n]) => n);
  check(
    "K27 bad outputs fail",
    wrong.length === 0,
    wrong.length ? `wrong: ${wrong.join(", ")}` : `${cases.length} cases`,
  );
}

// K28
{
  const delivered = rec02.turns[3]!;
  const refused = structuredClone(delivered) as any;
  refused.move.scaffold = {
    rung: "1 request precision",
    gap: "Several lines of enquiry at once.",
    reason: "The last reply opened six investigations.",
  };
  const refusedPlain = structuredClone(delivered);
  const keptScaffold = rec01.turns[3]!;
  const flagged = findDroppedDeclarations([{ turnIndex: 4, refused: [refused], delivered }]);
  const none = findDroppedDeclarations([
    { turnIndex: 4, refused: [refusedPlain], delivered },
    { turnIndex: 4, refused: [refused], delivered: keptScaffold },
  ]);
  const refusedFailsChecks = checkRuntimeTurn(refused, flight02, { nextTurnIndex: 4, pilotRepliesSoFar: 3 }).some((x) =>
    x.includes("RC-10"),
  );
  check(
    "K28 dropped declaration",
    flagged.length === 1 &&
      flagged[0]!.turnIndex === 4 &&
      flagged[0]!.refusedRung === "1 request precision" &&
      none.length === 0 &&
      refusedFailsChecks,
  );
}

// K29
const record01 = FlightRecord.parse(JSON.parse(read("fixtures/flight-01-record.json")));
const record02 = FlightRecord.parse(JSON.parse(read("fixtures/flight-02-record.json")));
const debriefKey = (r: FlightRecord) => keyOf(r.find((e) => e.step === "evaluator")!);
/** Replaces each hand-given ID in a fixture with the ID code gives from the event's key. */
const remap = (value: unknown, ids: Record<string, string>): unknown =>
  JSON.parse(JSON.stringify(value), (_k, v) => (typeof v === "string" && v in ids ? ids[v] : v));
{
  const problems: string[] = [];
  const same = (name: string, a: unknown, b: unknown) => {
    if (!isDeepStrictEqual(a, b)) problems.push(`${name} differs`);
  };
  for (const [n, rec, pkgFile, turnsFile, evalFile, saFile] of [
    [
      "01",
      record01,
      "fixtures/flight-01.json",
      "fixtures/flight-01-turns.json",
      "fixtures/flight-01-evaluation.json",
      "fixtures/flight-01-session-analyzer-output.json",
    ],
    [
      "02",
      record02,
      "fixtures/flight-02.json",
      "fixtures/flight-02-turns.json",
      "fixtures/flight-02-evaluation.json",
      "fixtures/flight-02-session-analyzer-output.json",
    ],
  ] as const) {
    const fixturePkg = FlightPackage.parse(JSON.parse(read(pkgFile)));
    const built = flownPackage(rec)!;
    const { id: _a, references: refs, ...content } = built;
    const { id: _b, references: fixtureRefs, ...fixtureContent } = fixturePkg;
    same(`flight ${n} package content`, content, fixtureContent);
    const brief = rec.find((e) => e.step === "practice brief")!.data as PracticeBrief;
    const bundleId = (rec.find((e) => e.step === "bundle")!.data as { id: string }).id;
    if (
      refs.capability !== fixtureRefs.capability ||
      refs.flightFormat !== fixtureRefs.flightFormat ||
      refs.practiceBriefId !== brief.id ||
      refs.collinsEvidenceBundleId !== bundleId
    ) {
      problems.push(`flight ${n} package references`);
    }
    const f = JSON.parse(read(turnsFile)) as { pilotMessages: string[]; turns: unknown[] };
    const turns = f.turns.map((t) => RuntimeTurn.parse(t));
    same(
      `flight ${n} delivered turns`,
      deliveredTurns(rec).map((d) => d.turn),
      turns,
    );
    same(
      `flight ${n} Moves`,
      runtimeMoves(rec),
      turns.map((t) => t.move),
    );
    same(`flight ${n} Moves view`, runtimeMovesView(rec), movesView(turns.map((t) => t.move)));
    same(`flight ${n} pilot messages`, pilotMessages(rec), f.pilotMessages);
    const transcript = flightTranscript(rec);
    if (
      JSON.stringify(transcript).includes('"move"') ||
      transcript.filter((t) => "from" in t).length !== turns.length + f.pilotMessages.length
    )
      problems.push(`flight ${n} transcript`);
    const fixtureReport = EvaluationReport.parse(JSON.parse(read(evalFile)));
    const reports = evaluationReports(rec);
    same(`flight ${n} Evaluation Report`, reports[0], { ...fixtureReport, id: debriefKey(rec) });
    const sep = sessionEvidencePackage(rec);
    const joinEvent = rec.find((e) => e.step === "session evidence package")!;
    const saEvent = rec.find((e) => e.step === "session analyzer")! as Extract<
      FlightEvent,
      { step: "session analyzer" }
    >;
    const expected = assembleSessionEvidencePackage(
      SessionAnalyzerOutput.parse(JSON.parse(read(saFile))),
      { flightId: `flight-${n}`, turns, pilotMessages: f.pilotMessages },
      saEvent.data.stamp,
      keyOf(joinEvent),
    );
    same(
      `flight ${n} Session Evidence Package`,
      { ...sep, assistanceProfile: sep.assistanceProfile.map((e) => ({ ...e, deliveredAt: null })) },
      expected,
    );
    same(`flight ${n} comparison`, undeclaredHelpComparison(rec), compareUndeclaredHelp(reports[0]!, sep));
  }
  same(
    "flight 01 Feedback Record",
    feedbackRecord(record01),
    remap(FeedbackRecord.parse(feedback01), { "r-flight-01": debriefKey(record01) }),
  );
  check(
    "K29 views rebuilt from the flight record",
    problems.length === 0,
    problems.join(" | ") || `2 records, ${record01.length + record02.length} events`,
  );
}

// K30
const withEvent = (r: FlightRecord, e: object) => [...r, e];
const eventAt = (r: FlightRecord, step: string, turnIndex = 0) =>
  r.find((e) => e.step === step && e.turnIndex === turnIndex)!;
{
  const parses = (r: unknown[]) => FlightRecord.safeParse(r).success;
  const problems: string[] = [];
  const rerun = withEvent(record01, { ...eventAt(record01, "evaluator") });
  if (parses(rerun)) problems.push("an event written twice parses");
  if (parses(withEvent(record01, { ...eventAt(record01, "pilot message", 3), at: "2026-12-04T11:00:00Z" })))
    problems.push("a double-submitted pilot message parses");
  if (parses(withEvent(record01, { ...eventAt(record01, "request"), pilotId: "pilot-2", step: "scene shown" })))
    problems.push("a second pilot parses");
  if (
    parses(
      withEvent(record01, { ...eventAt(record01, "end flight"), attempt: "1", step: "debrief shown", turnIndex: 2 }),
    )
  )
    problems.push("an unused key part parses");
  const designer = eventAt(record01, "package designer");
  if (parses(withEvent(record01, { ...designer, attempt: "4" }))) problems.push("package 4 parses");
  const both = [
    ...record01,
    { ...designer, attempt: "2" },
    { ...designer, attempt: "1", retry: 1, data: { ...designer.data, outcome: "refused", reasons: ["schema: x"] } },
  ];
  if (!parses(both)) problems.push("package 2 and package 1's first retry collide");
  if (parses([...record01, { ...designer, retry: 1 }])) problems.push("a second used output at one key parses");
  const disputesWithTurn1 = record01.filter((e) => e.step === "dispute talk" && e.turnIndex === 1).length;
  if (disputesWithTurn1 < 2) problems.push("the fixture should hold two disputes with a turn 1");
  // A refused attempt at flight 02's turn 4 that declared the request for precision, then the delivered turn as retry 1.
  const t4 = eventAt(record02, "runtime", 4) as Extract<FlightEvent, { step: "runtime" }>;
  const refusedTurn = structuredClone(t4.data.output) as { move: { scaffold: unknown } };
  refusedTurn.move.scaffold = {
    rung: "1 request precision",
    gap: "Several lines of enquiry at once.",
    reason: "The last reply opened six investigations.",
  };
  const retried = FlightRecord.safeParse(
    record02.flatMap((e): unknown[] =>
      e === t4
        ? [
            {
              ...t4,
              data: {
                ...t4.data,
                firstWordAt: undefined,
                outcome: "refused",
                output: refusedTurn,
                reasons: ["schema: move.voice: RC-10: every intended scaffold is delivered in simulator voice"],
              },
            },
            { ...t4, retry: 1 },
          ]
        : [e],
    ),
  );
  if (!retried.success) problems.push("a refused turn and its retry do not parse");
  else {
    const r = retried.data;
    if (!isDeepStrictEqual(runtimeMoves(r), runtimeMoves(record02)))
      problems.push("the views did not keep the delivered turn");
    if (refusedRuntimeTurns(r, 4).length !== 1 || refusedRuntimeTurns(r, 3).length !== 0)
      problems.push("the refused turn is not where it belongs");
    if (JSON.stringify(flightTranscript(r)).includes("Several lines of enquiry"))
      problems.push("the refused turn reached the transcript");
    const dropped = findDroppedDeclarations(runtimeAttempts(r));
    if (dropped.length !== 1 || dropped[0]!.turnIndex !== 4) problems.push("the dropped declaration is not found");
  }
  check("K30 keys", problems.length === 0, problems.join(" | ") || "7 cases");
}

// K31
{
  const call = eventAt(record02, "runtime", 2) as Extract<FlightEvent, { step: "runtime" }>;
  const ev = eventAt(record02, "evaluator") as Extract<FlightEvent, { step: "evaluator" }>;
  const bad = (e: object) => !FlightRecord.safeParse(withEvent(record02, e)).success;
  const at = <T extends { retry: number }>(e: T) => ({ ...e, retry: e.retry + 5 });
  const cases: [string, boolean][] = [
    ["refused with no reasons", bad(at({ ...call, data: { ...call.data, outcome: "refused" } }))],
    [
      "failed with an output",
      bad(at({ ...call, data: { ...call.data, outcome: "failed", error: { message: "x", retryable: true } } })),
    ],
    ["failed with no error", bad(at({ ...call, data: { ...call.data, outcome: "failed", output: undefined } }))],
    ["an Evaluator output delivered", bad(at({ ...ev, data: { ...ev.data, outcome: "delivered" } }))],
    ["a Runtime turn accepted", bad(at({ ...call, data: { ...call.data, outcome: "accepted" } }))],
    [
      "a stamp naming another component",
      bad(at({ ...call, data: { ...call.data, stamp: { ...call.data.stamp, component: "Evaluator" } } })),
    ],
    ["no context", bad(at({ ...call, data: { ...call.data, context: undefined } }))],
    [
      "a failed call parses",
      !bad(
        at({
          ...call,
          data: {
            context: "c",
            outputSchema: call.data.outputSchema,
            outcome: "failed",
            error: { message: "context window exceeded", retryable: false },
            stamp: call.data.stamp,
          },
        }),
      ),
    ],
  ];
  const wrong = cases.filter(([, ok]) => !ok).map(([n]) => n);
  check(
    "K31 model-call events",
    wrong.length === 0,
    wrong.length ? `wrong: ${wrong.join(", ")}` : `${cases.length} cases`,
  );
}

// K32
{
  const problems: string[] = [];
  const without = (r: FlightRecord, step: string) => r.filter((e) => e.step !== step);
  if (
    isOpen(record01) ||
    !isOpen(without(record01, "end flight")) ||
    isOpen(without(without(record01, "end flight"), "package flown"))
  )
    problems.push("open flight");
  const last = [...record02].reverse().find((e) => e.step === "runtime")! as Extract<FlightEvent, { step: "runtime" }>;
  const proposal = structuredClone(last.data.output) as { move: Record<string, unknown> };
  Object.assign(proposal.move, {
    voice: "simulator",
    endProposal: {
      ground: "further interaction is no longer producing useful struggle",
      statement: "We could stop here.",
    },
  });
  const proposed = FlightRecord.parse(
    record02.map((e) => (e === last ? { ...last, data: { ...last.data, output: proposal } } : e)),
  );
  if (endProposalOpenAtEnd(record02) !== false || endProposalOpenAtEnd(proposed) !== true)
    problems.push("end proposal open at End flight");
  const endAt = proposed.findIndex((e) => e.step === "end flight");
  const replied = FlightRecord.parse([
    ...proposed.slice(0, endAt),
    { ...eventAt(record02, "pilot message", 5), turnIndex: 6 },
    ...proposed.slice(endAt),
  ]);
  if (endProposalOpenAtEnd(replied) !== false) problems.push("a pilot message after the proposal should close it");
  const w = waits(record01);
  if (w.length !== 12 || w.some((x) => x.seconds < 0)) problems.push(`waits: ${w.length}`);
  const unflown = FlightRecord.parse(
    record01
      .filter((e) => ["request", "practice brief", "bundle", "package designer"].includes(e.step))
      .map((e) => ({ ...e, flightId: "flight-03" })),
  );
  const later = (r: FlightRecord) =>
    FlightRecord.parse(r.map((e) => ({ ...e, at: new Date(Date.parse(e.at) + 86_400_000).toISOString() })));
  const history = flightHistory([later(record02), unflown, record01], "pilot-1");
  if (history.length !== 2 || history[0]!.industry !== flownPackage(record01)!.organization.industry)
    problems.push("flight history");
  if (flightHistory([record01], "pilot-2").length !== 0) problems.push("another pilot's history");
  if (
    lastFlownPackageOnAim([later(record02), record01], "pilot-1", "PC §9.4 Investigation")?.organization.industry !==
    flownPackage(record02)!.organization.industry
  )
    problems.push("last flown package on aim");
  const withheld = structuredClone(last.data.output) as { move: { collinsResponses: unknown[] } };
  withheld.move.collinsResponses = [{ conceptNamed: "Flywheel Effect", response: "withhold", where: "turn 6" }];
  const row8 = collinsResponses(
    FlightRecord.parse(record02.map((e) => (e === last ? { ...last, data: { ...last.data, output: withheld } } : e))),
  );
  if (row8.length !== 1 || row8[0]!.key !== keyOf(last) || row8[0]!.component !== "Runtime") problems.push("row 8");
  check(
    "K32 worked out, not stored",
    problems.length === 0,
    problems.join(" | ") || "open, end proposal, waits, history, row 8",
  );
}

// K33
{
  const problems: string[] = [];
  const rubric = read("package-quality-rubric.md");
  const gateContract = read("package-quality-gate-role-contract.md");
  const content = builtPackage(record01, "1");
  const { id: _i, references: _r, ...pkgContent } = content;
  const quote = content.initialScene.slice(0, 40);
  const findings = {
    findings: [...parseRubric(rubric).keys()].map((ruleId) =>
      ruleId === "VP-03" || ruleId === "VP-04"
        ? { ruleId, result: "not applicable" as const, evidence: [] }
        : { ruleId, result: "pass" as const, evidence: [{ from: "package" as const, quote }] },
    ),
  };
  const brief = record01.find((e) => e.step === "practice brief")!.data as PracticeBrief;
  const bundleData = record01.find((e) => e.step === "bundle")!.data as Parameters<typeof runCodeChecks>[2];
  const codeChecks = runCodeChecks({ package: pkgContent, collinsResponses: [] }, brief, bundleData);
  const designer = eventAt(record01, "package designer") as Extract<FlightEvent, { step: "package designer" }>;
  const gateStamp = { ...designer.data.stamp, component: "Package Quality Gate" as const };
  const base = {
    flightId: "flight-01",
    attempt: "1",
    turnIndex: 0,
    retry: 0,
    pilotId: "pilot-1",
    at: "2026-12-04T09:00:45Z",
  };
  const verdictEvent = { ...base, step: "quality gate report" as const };
  const report = assembleReport({
    id: keyOf(verdictEvent),
    flightPackageId: content.id,
    minimumStructuralDifferences: 0,
    codeChecks,
    findings,
    findingsStamp: gateStamp,
    rubricMarkdown: rubric,
    gateRoleContractMarkdown: gateContract,
    evidenceTexts: { package: wordsOf(content), collinsResponses: "", bundle: "", brief: "" },
  });
  const gated = FlightRecord.parse([
    ...record01,
    { ...base, step: "code checks", data: { checks: codeChecks } },
    {
      ...base,
      step: "package quality gate",
      data: {
        context: "c",
        outputSchema: { name: "GateFindings", version: "0.3" },
        outcome: "accepted",
        output: findings,
        stamp: gateStamp,
      },
    },
    { ...verdictEvent, data: gateVerdictOf(report) },
  ]);
  if (!isDeepStrictEqual(qualityGateReport(gated, "1"), report))
    problems.push("the Quality Gate Report built from the record differs");
  // A factual dispute decided with a corrected report, after a refused retry of the decision.
  const decision = record01.find((e) => e.step === "dispute decision")! as Extract<
    FlightEvent,
    { step: "dispute decision" }
  >;
  const ev01 = EvaluationReport.parse(report01);
  const { id: _e, flightId: _f, ...evaluatorOutput } = ev01;
  const fb = { flightId: "flight-01", turnIndex: 0, retry: 0, pilotId: "pilot-1", attempt: "fb6" };
  const corrected = {
    outcome: "corrected report",
    reason: "The debrief misquoted you; the corrected report quotes you exactly.",
    correctedReport: evaluatorOutput,
  };
  const disputed = FlightRecord.parse([
    ...record01,
    {
      ...fb,
      step: "feedback opened",
      at: "2026-12-04T10:07:00Z",
      data: {
        option: "factual",
        category: "factual correction",
        disputeType: "factual or transcript correction",
        target: { kind: "judgment", evaluationReportId: debriefKey(record01), judgmentId: "j1" },
      },
    },
    {
      ...fb,
      step: "dispute talk",
      turnIndex: 1,
      at: "2026-12-04T10:07:10Z",
      data: {
        ...decision.data,
        firstWordAt: "2026-12-04T10:07:10Z",
        outputSchema: { name: "DisputeTalkOutput", version: "0.3" },
        output: {
          text: "This reads as a dispute about the judgment, not the quote.",
          typeReading: {
            readAs: "professional-judgment dispute",
            why: "The quote is exact; the pilot disagrees with what it shows.",
          },
          endsTalk: true,
        },
      },
    },
    {
      ...fb,
      step: "dispute decision",
      at: "2026-12-04T10:07:20Z",
      data: {
        ...decision.data,
        outcome: "refused",
        reasons: ["schema: correctedReport: missing"],
        output: { outcome: "corrected report", reason: "r" },
      },
    },
    {
      ...fb,
      step: "dispute decision",
      retry: 1,
      at: "2026-12-04T10:07:30Z",
      data: { ...decision.data, output: corrected },
    },
  ]);
  const reports = evaluationReports(disputed);
  const correctedId = keyOf(disputed.at(-1)!);
  if (
    reports.length !== 2 ||
    reports[1]!.id !== correctedId ||
    reports[1]!.corrects?.evaluationReportId !== debriefKey(record01) ||
    reports[1]!.corrects?.feedbackId !== "fb6"
  )
    problems.push("the corrected report");
  const fr = feedbackRecord(disputed);
  const parts6 = fr
    .filter((p) => p.feedbackId === "fb6")
    .map((p) => p.kind)
    .join(",");
  if (parts6 !== "opened,turn,type reading,talk ended,decision") problems.push(`fb6 parts: ${parts6}`);
  const sources = {
    reports: new Map(
      reports.map((r) => [
        r.id,
        {
          judgmentIds: new Set(r.judgments.map((j) => j.id)),
          ...(r.corrects ? { correctsFeedbackId: r.corrects.feedbackId } : {}),
        },
      ]),
    ),
  };
  const fbProblems = checkFeedbackRecord(fr, sources);
  if (fbProblems.length) problems.push(`feedback checks: ${fbProblems.join("; ")}`);
  if (DisputeDecisionOutput.safeParse({ outcome: "corrected report", reason: "r" }).success)
    problems.push("a corrected report with no content parses");
  if (DisputeDecisionOutput.safeParse({ outcome: "not upheld", reason: "r", correctedReport: evaluatorOutput }).success)
    problems.push("content for another outcome parses");
  check(
    "K33 built from constructed events",
    problems.length === 0,
    problems.join(" | ") || "Gate report, corrected report, type reading",
  );
}

// K34
{
  const files = ["package-designer", "package-quality-gate", "runtime", "evaluator", "session-analyzer"].map(
    (r) => `${r}-role-contract.md`,
  );
  const efforts = ["low", "medium", "high", "xhigh", "max"];
  const problems = files.flatMap((f) => {
    const found = [...read(f).matchAll(/^\*\*Model:\*\* `([^`]+)` \*\*Effort:\*\* `([^`]+)`$/gm)];
    return found.length === 1 && found[0]![1]!.startsWith("claude-") && efforts.includes(found[0]![2]!) ? [] : [f];
  });
  check(
    "K34 each Role Contract states its model",
    problems.length === 0,
    problems.join(", ") || `${files.length} contracts`,
  );
}

// K35
{
  const problems = contracts.flatMap(([name, c]) => {
    const rc = c.required.filter((r) => r.artifact === "role-contract");
    return rc.length === 1 && rc[0]!.fields?.join() === "Part 2" ? [] : [name];
  });
  const missingPart2 = ["package-designer", "package-quality-gate", "runtime", "evaluator", "session-analyzer"].filter(
    (r) => !/^## Part 2\. /m.test(read(`${r}-role-contract.md`)),
  );
  check(
    "K35 Part 2 only",
    problems.length === 0 && missingPart2.length === 0,
    [...problems, ...missingPart2].join(", ") || `${contracts.length} assemblies`,
  );
}

// K36
{
  const last = record01.at(-1)!;
  const closed = {
    flightId: last.flightId,
    pilotId: last.pilotId,
    attempt: "",
    turnIndex: 0,
    retry: 0,
    step: "debrief closed",
    at: "2026-12-04T10:07:00Z",
    data: {},
  };
  const opened = record01.find((e) => e.step === "feedback opened")!;
  const beforeShown = record01.slice(
    0,
    record01.findIndex((e) => e.step === "debrief shown"),
  );
  const cases: [string, unknown[], boolean][] = [
    ["flight 01, debrief closed", [...record01, closed], true],
    [
      "a dispute opened after it",
      [...record01, closed, { ...opened, attempt: "fb-late", at: "2026-12-04T10:08:00Z" }],
      false,
    ],
    [
      "a dispute turn after it",
      [
        ...record01,
        closed,
        {
          ...closed,
          step: "pilot dispute turn",
          attempt: opened.attempt,
          turnIndex: 9,
          data: { text: "one more thing" },
        },
      ],
      false,
    ],
    ["closed before any debrief was shown", [...beforeShown, closed], false],
    [
      "closed after an Evaluator call failed, with no debrief",
      [
        ...beforeShown.filter((e) => e.step !== "evaluator"),
        {
          ...record01.find((e) => e.step === "evaluator")!,
          data: {
            ...(record01.find((e) => e.step === "evaluator")!.data as object),
            outcome: "failed",
            output: undefined,
            error: { message: "context window exceeded", retryable: false },
          },
        },
        closed,
      ],
      true,
    ],
  ];
  const wrong = cases.filter(([, events, ok]) => FlightRecord.safeParse(events).success !== ok).map(([name]) => name);
  check(
    "K36 debrief closed",
    wrong.length === 0,
    wrong.length ? `wrong: ${wrong.join(", ")}` : `${cases.length} cases`,
  );
}

// K37
{
  const wordProblems = (spec: string) => {
    const cited = new Set(
      [...spec.matchAll(/`([a-z]+(?:-[a-z]+)*(?:\.[a-z]+(?:-[a-z]+)*)?)`/g)]
        .map((m) => m[1]!)
        .filter((c) => !/\.(ts|md)$/.test(c)),
    );
    const known = new Set<string>([...Object.keys(WORDS), ...Object.keys(PILOT_OPTION_WORDS)]);
    return {
      cited,
      problems: [
        ...[...cited].filter((c) => !known.has(c)).map((c) => `cited but not a word: ${c}`),
        ...[...known].filter((k) => !cited.has(k)).map((k) => `never cited: ${k}`),
        ...Object.keys(PILOT_OPTIONS)
          .filter((o) => !(o in PILOT_OPTION_WORDS))
          .map((o) => `no words: ${o}`),
        ...(spec.includes(`**Version:** ${INTERFACE_SPECIFICATION_VERSION} `)
          ? []
          : [`the specification does not state version ${INTERFACE_SPECIFICATION_VERSION}`]),
      ],
    };
  };
  const spec = read("interface-specification.md");
  const { cited, problems } = wordProblems(spec);
  const planted = wordProblems(`${spec}\n\`entry.nowhere\``).problems.some((p) => p.includes("entry.nowhere"));
  check(
    "K37 interface words",
    problems.length === 0 && planted,
    problems.join(", ") || `${cited.size} IDs cited, every word cited once or more; a planted ID is caught`,
  );
}

// K38
{
  const problems: string[] = [];
  if (Object.keys(RuntimeTurn.shape).join() !== "move,message")
    problems.push(`schema order: ${Object.keys(RuntimeTurn.shape).join()}`);
  const jsonOrder = Object.keys(
    (z.toJSONSchema(RuntimeTurn, { unrepresentable: "any" }) as { properties: Record<string, unknown> }).properties,
  ).join();
  if (jsonOrder !== "move,message") problems.push(`JSON Schema order: ${jsonOrder}`);
  const both: [FlightPackage, string][] = [
    [flight01, "fixtures/flight-01-turns.json"],
    [flight02, "fixtures/flight-02-turns.json"],
  ];
  for (const [pkg, file] of both) {
    (JSON.parse(read(file)) as { turns: { move: unknown }[] }).turns.forEach((t, k) => {
      const v = checkRuntimeMove(t.move, pkg, { nextTurnIndex: k + 1, pilotRepliesSoFar: k });
      if (v.length) problems.push(`${file} turn ${k + 1}: ${v.join("; ")}`);
    });
  }
  const move = { behavior: "sparring", voice: "client", scaffold: null, revealedFactIds: [], collinsResponses: [] };
  const state = { nextTurnIndex: 1, pilotRepliesSoFar: 0 };
  const unavailable = checkRuntimeMove({ ...move, revealedFactIds: ["f14"] }, flight01, state);
  if (!(unavailable.length > 0 && unavailable.every((x) => x.startsWith("RC-03"))))
    problems.push(`unavailable fact: ${unavailable.join("; ") || "passed"}`);
  const clientScaffold = checkRuntimeMove(
    { ...move, scaffold: { rung: "1 request precision", gap: "g", reason: "r" } },
    flight01,
    state,
  );
  if (!clientScaffold.some((x) => x.startsWith("schema: move.voice")))
    problems.push(`client scaffold: ${clientScaffold.join("; ") || "passed"}`);
  if (checkRuntimeMove(move, flight01, state).length !== 0 || checkRuntimeTurn({ move }, flight01, state).length === 0)
    problems.push("a turn with no message");
  check(
    "K38 the Move comes first",
    problems.length === 0,
    problems.join(" | ") || "schema and JSON Schema order, 15 Moves, 3 planted cases",
  );
}

// K39
{
  const problems: string[] = [];
  const parses = (r: unknown[]) => FlightRecord.safeParse(r).success;
  const issues = (r: unknown[]) => {
    const p = FlightRecord.safeParse(r);
    return p.success ? "" : p.error.issues.map((i) => i.message).join("; ");
  };
  const t4 = eventAt(record02, "runtime", 4) as Extract<FlightEvent, { step: "runtime" }>;
  const t4Message = RuntimeTurn.parse(t4.data.output).message;
  const { output: _o, ...noOutput } = t4.data;
  const unchanged = (r: FlightRecord, name: string) => {
    if (
      !isDeepStrictEqual(
        deliveredTurns(r).map((d) => d.turn),
        deliveredTurns(record02).map((d) => d.turn),
      ) ||
      !isDeepStrictEqual(runtimeMoves(r), runtimeMoves(record02))
    )
      problems.push(`${name}: the delivered views changed`);
  };
  // A turn refused when it ended, after its message streamed: its whole output is kept, and the transcript reads the message from it, once.
  const refusedEvents = record02.flatMap((e): unknown[] =>
    e === t4
      ? [
          { ...t4, data: { ...t4.data, outcome: "refused", reasons: ["schema: x: unrecognized key"] } },
          { ...t4, retry: 1 },
        ]
      : [e],
  );
  const refused = FlightRecord.safeParse(refusedEvents);
  if (!refused.success) problems.push(`a refused streamed turn and its retry do not parse: ${issues(refusedEvents)}`);
  else {
    const transcript = flightTranscript(refused.data);
    const replaced = transcript.filter((t) => "replaced" in t);
    const delivered = transcript.findIndex(
      (t) => "from" in t && t.from === "runtime" && t.turnIndex === 4 && !("replaced" in t),
    );
    if (replaced.length !== 1 || replaced[0]!.text !== t4Message || transcript.indexOf(replaced[0]!) > delivered)
      problems.push("the refused turn's message is not in the transcript once, before the delivered turn");
    unchanged(refused.data, "refused");
  }
  // A stream that broke: no output and no words, only that its words had reached the pilot.
  const failedEvents = record02.flatMap((e): unknown[] =>
    e === t4
      ? [
          {
            ...t4,
            data: { ...noOutput, outcome: "failed", error: { message: "overloaded mid-stream", retryable: true } },
          },
          { ...t4, retry: 1 },
        ]
      : [e],
  );
  const failed = FlightRecord.safeParse(failedEvents);
  if (!failed.success) problems.push(`a broken stream and its retry do not parse: ${issues(failedEvents)}`);
  else {
    if (flightTranscript(failed.data).some((t) => "replaced" in t))
      problems.push("a broken stream put words in the transcript");
    unchanged(failed.data, "failed");
  }
  // A dispute-talk turn refused after it streamed, then its retry: the dispute decision's view holds its text, marked replaced.
  const talk = eventAt(record01, "dispute talk", 1) as Extract<FlightEvent, { step: "dispute talk" }>;
  const talkText = DisputeTalkOutput.parse(talk.data.output).text;
  const refusedTalk = { ...talk, data: { ...talk.data, outcome: "refused", reasons: ["schema: endsTalk: invalid"] } };
  const talked = FlightRecord.safeParse(
    record01.flatMap((e): unknown[] => (e === talk ? [refusedTalk, { ...talk, retry: 1 }] : [e])),
  );
  if (!talked.success) problems.push("a refused streamed talk turn and its retry do not parse");
  else {
    const fr = feedbackRecord(talked.data);
    const shown = fr.filter((p) => p.kind === "turn" && p.replaced);
    if (shown.length !== 1 || (shown[0] as { text: string }).text !== talkText || shown[0]!.feedbackId !== talk.attempt)
      problems.push("the dispute conversation does not hold the refused talk turn, marked replaced");
    const sources = {
      reports: new Map(
        evaluationReports(talked.data).map((r) => [r.id, { judgmentIds: new Set(r.judgments.map((j) => j.id)) }]),
      ),
    };
    const fbProblems = checkFeedbackRecord(fr, sources);
    if (fbProblems.length) problems.push(`feedback checks with a replaced turn: ${fbProblems.join("; ")}`);
  }
  // End flight stops a streaming turn: kept as stopped, with no output and nothing in the transcript.
  const endAt = record02.findIndex((e) => e.step === "end flight");
  const last = [...record02].reverse().find((e) => e.step === "runtime")! as Extract<FlightEvent, { step: "runtime" }>;
  const { output: _l, ...lastNoOutput } = last.data;
  const stoppedEvents = [
    ...record02.slice(0, endAt),
    { ...last, turnIndex: last.turnIndex + 1, data: { ...lastNoOutput, outcome: "stopped" } },
    ...record02.slice(endAt),
  ];
  const stoppedRecord = FlightRecord.safeParse(stoppedEvents);
  if (!stoppedRecord.success) problems.push(`a stopped turn does not parse: ${issues(stoppedEvents)}`);
  else if (
    flightTranscript(stoppedRecord.data).filter((t) => "from" in t && t.from === "runtime").length !==
    deliveredTurns(record02).length
  )
    problems.push("the stopped turn reached the transcript");
  // The wait is read to the first word.
  const t2 = eventAt(record02, "runtime", 2) as Extract<FlightEvent, { step: "runtime" }>;
  const early = new Date(Date.parse(t2.at) - 5000).toISOString();
  const firstWordEarly = FlightRecord.parse(
    record02.map((e) => (e === t2 ? { ...t2, data: { ...t2.data, firstWordAt: early } } : e)),
  );
  const wait = (r: FlightRecord) => waits(r).find((w) => w.to === "runtime turn 2")!.seconds;
  if (wait(record02) - wait(firstWordEarly) !== 5) problems.push("the wait is not read to the first word");
  // Each planted case is otherwise valid (a key no other event uses), and must fail naming its own rule.
  const at = <T extends { retry: number }>(e: T) => ({ ...e, retry: e.retry + 5 });
  const alone = <T extends object>(e: T) => ({ ...e, turnIndex: 99 });
  const ev = eventAt(record02, "evaluator") as Extract<FlightEvent, { step: "evaluator" }>;
  const { output: _t, ...talkNoOutput } = talk.data;
  const planted: [string, unknown[], string][] = [
    [
      "a stopped turn that keeps an output",
      [...record02, alone({ ...t4, data: { ...t4.data, outcome: "stopped" } })],
      "keeps its whole output, and those keep none",
    ],
    [
      "a stopped turn with no first-word time",
      [...record02, alone({ ...t4, data: { ...noOutput, outcome: "stopped", firstWordAt: undefined } })],
      "a used or stopped streamed call keeps when its first word",
    ],
    [
      "a stopped dispute-talk turn",
      [...record01, at({ ...talk, data: { ...talkNoOutput, outcome: "stopped" } })],
      "only a streaming Runtime turn is stopped",
    ],
    [
      "a delivered turn with no first-word time",
      [...record02, alone({ ...t4, data: { ...t4.data, firstWordAt: undefined } })],
      "a used or stopped streamed call keeps when its first word",
    ],
    [
      "a first-word time on a debrief call",
      [...record02, at({ ...ev, data: { ...ev.data, firstWordAt: ev.at } })],
      "only a conversation turn streams",
    ],
    [
      "a first-word time after the event",
      [
        ...record02,
        alone({ ...t4, data: { ...t4.data, firstWordAt: new Date(Date.parse(t4.at) + 1000).toISOString() } }),
      ],
      "before the call's event was written",
    ],
  ];
  if (
    !parses([
      ...record01,
      at({
        ...talk,
        data: { ...talkNoOutput, outcome: "failed", error: { message: "connection reset", retryable: true } },
      }),
    ])
  )
    problems.push("a broken dispute-talk stream does not parse");
  planted.forEach(([name, r, rule]) => {
    const found = issues(r);
    if (!found.includes(rule)) problems.push(`${name}: ${found || "parses"}`);
  });
  check(
    "K39 only whole outputs, a stopped turn and the first word",
    problems.length === 0,
    problems.join(" | ") ||
      `a refused and a broken stream, 1 refused talk turn, 1 stopped turn, the first-word wait, ${planted.length + 1} planted cases`,
  );
}

// K40
{
  const problems: string[] = [];
  const texts = ["role-contract", "capability-text", "scaffold-ladder-text", "collins-grounding-policy"];
  const kept = (c: RoleInputContract, name: string, artifacts: string[]) =>
    artifacts.forEach((a) => {
      const r = c.required.find((x) => x.artifact === a);
      if (!r || r.version !== "as recorded" || !/first (Runtime )?call reads the current version/.test(r.when))
        problems.push(`${name}: ${a} is not kept`);
      else if (a === "role-contract" && !/model and effort the first call's stamp names/.test(r.when))
        problems.push(`${name}: the role contract does not keep its model and effort`);
    });
  const current = (c: RoleInputContract, name: string, artifacts: string[]) =>
    artifacts.forEach((a) => {
      const r = c.required.find((x) => x.artifact === a);
      if (!r || r.version !== "current") problems.push(`${name}: ${a} is not current`);
    });
  const [debrief, talk, decision] = EVALUATOR_INPUT_CONTRACTS as [
    RoleInputContract,
    RoleInputContract,
    RoleInputContract,
  ];
  kept(RUNTIME_INPUT_CONTRACT, "Runtime", texts);
  current(RUNTIME_INPUT_CONTRACT, "Runtime", ["runtime-move-schema"]);
  kept(talk, "dispute talk", [...texts, "evaluation-authority-text"]);
  current(talk, "dispute talk", ["feedback-record-schema"]);
  current(debrief, "debrief", [...texts, "evaluation-authority-text", "evaluation-report-schema"]);
  current(decision, "dispute decision", [...texts, "evaluation-authority-text", "evaluation-report-schema"]);
  if (talk.assembly !== "dispute talk") problems.push("the second Evaluator assembly is not the dispute talk");
  check(
    "K40 an open conversation keeps its texts",
    problems.length === 0,
    problems.join(" | ") || "Runtime and dispute talk kept; debrief and decision current",
  );
}

// K41
{
  const root = (name: string) => readFileSync(new URL(name, ROOT), "utf8");
  const SOURCES: Record<string, string> = {
    PC: "docs/governance/product-constitution.md",
    SC: "docs/governance/system-constitution.md",
    MVP: "docs/mvp.md",
    "Collins grounding policy": "src/authored/collins-grounding-policy.md",
  };
  const flat = (t: string) => t.replace(/[*`]/g, "").replace(/\\\./g, ".").replace(/\s+/g, " ").trim();
  /** The text of one section: from its heading to the next heading of the same or a higher level. */
  const section = (doc: string, where: string): string | undefined => {
    const lines = doc.split("\n");
    const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const head = where.startsWith("§")
      ? new RegExp(`^(#+) ${esc(where.slice(1)).replace(/\\\./g, "\\\\?\\.")}(\\\\?\\.)?( |$)`)
      : /^P\d+$/.test(where)
        ? new RegExp(`^(#+) ${where}\\. `)
        : new RegExp(`^(#+) ${esc(where)}(\\.| |$)`);
    const start = lines.findIndex((l) => head.test(l));
    if (start < 0) return undefined;
    const level = (head.exec(lines[start]!)![1] ?? "#").length;
    const end = lines.findIndex((l, i) => i > start && /^(#+) /.test(l) && /^(#+) /.exec(l)![1]!.length <= level);
    return lines.slice(start, end < 0 ? undefined : end).join("\n");
  };
  const verify = (quote: string, source: string): string | undefined => {
    const m = /^(PC|SC|MVP|Collins grounding policy)(?:,)? (.+)$/.exec(source);
    if (!m) return `unknown source "${source}"`;
    const text = section(root(SOURCES[m[1]!]!), m[2]!);
    if (text === undefined) return `no section ${m[2]} in ${m[1]}`;
    return flat(text).includes(flat(quote)) ? undefined : `"${quote.slice(0, 50)}…" is not in ${source}`;
  };
  const problems: string[] = [];
  let n = 0;
  for (const line of root("GLOSSARY.md").split("\n")) {
    const q = /^"(.+)" — (.+)$/.exec(line);
    if (!q) continue;
    n++;
    const p = verify(q[1]!, q[2]!);
    if (p) problems.push(p);
  }
  if (n === 0) problems.push("GLOSSARY.md quotes nothing");
  if (!verify("The person who flies, mostly.", "PC §4.1")) problems.push("a planted misquote is not caught");
  if (!verify("The person who flies.", "PC §4.99")) problems.push("a planted section is not caught");
  check(
    "K41 glossary quotes match their sources",
    problems.length === 0,
    problems.join(" | ") || `${n} quotes; a planted misquote and section are caught`,
  );
}

function selectForCheck(collins: ReturnType<typeof loadCollins>) {
  return selectPractice(collins, [], "k14");
}

process.exit(results.every(Boolean) ? 0 : 1);
