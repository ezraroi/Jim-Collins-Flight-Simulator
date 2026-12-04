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
 *  K6  The Designer Output parses with a package and an empty record; it does
 *      not parse with a `defer` response, nor with a field for the Designer's
 *      reasoning.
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
 *  K14 The four code checks run and are named in order; a package whose
 *      industry is on the avoid list fails VP-02 alone; an output that does not
 *      conform to the schema fails all four.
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
 *      wrong turn index; a Move with a classification field.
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
 *      or does not name its dispute, a picked Collins entry the bundle already
 *      holds, and *not judged* where an entry was picked.
 *
 * Added on 4 December 2026 for "The Run Harness" (#46), written before its run:
 *  K23 No model writes a stamp (MVP §11, model rule 1). The schema of every
 *      LLM output — the Designer Output with its Flight Package, the Gate's
 *      findings, a Runtime turn, an Evaluation Report, a dispute-talk turn and
 *      a dispute decision — holds no field named
 *      `producedWith`, `model`, `effort` or `stamp` at any depth. As a control,
 *      the same walk finds them in the Quality Gate Report, which code writes.
 *      The Feedback Record's Evaluator entries and the Gate Report's findings
 *      parse only with a stamp naming their own component, and a stamp naming
 *      no artifact version fails.
 */
import { readFileSync } from "node:fs";
import { z } from "zod/v4";
import { DesignerOutput } from "./designer-output.schema";
import { FlightPackage } from "./flight-package.schema";
import { PACKAGE_DESIGNER_INPUT_CONTRACT } from "./package-designer-input-contract";
import { PACKAGE_QUALITY_GATE_INPUT_CONTRACT } from "./package-quality-gate-input-contract";
import { assembleReport, parseRubric, versionOf, wordsOf } from "./gate-verdict";
import { CODE_CHECKS, runCodeChecks } from "./gate-code-checks";
import { INPUT_ARTIFACT_SOURCES, InputArtifact } from "./role-input-contract.schema";
import { GateFindings, QualityGateReport } from "./quality-gate-report.schema";
import { PracticeBrief } from "./practice-brief.schema";
import { selectPractice } from "./select-practice";
import { checkPackageAgainstBundle } from "./check-package-against-bundle";
import { composeBundle } from "./compose-bundle";
import { loadCollins } from "./collins";
import { RoleInputContract } from "./role-input-contract.schema";
import { RUNTIME_INPUT_CONTRACT } from "./runtime-input-contract";
import { RuntimeTurn } from "./runtime-move.schema";
import { checkRuntimeTurn, deriveRun } from "./runtime-turn-checks";
import { EVALUATOR_INPUT_CONTRACTS } from "./evaluator-input-contract";
import { movesView, declaredRoute } from "./post-flight-views";
import { checkEvaluationReport, pilotView, type ReportSources } from "./evaluation-report-checks";
import { EvaluationReport } from "./evaluation-report.schema";
import { checkFeedbackRecord } from "./feedback-record-checks";
import { DisputeDecisionOutput, DisputeTalkOutput, FeedbackRecord } from "./feedback-record.schema";

const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), "utf8");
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
];
const briefKeys = Object.keys(PracticeBrief.shape);

// K1
check("K1 contracts parse", contracts.every(([, c]) => RoleInputContract.safeParse(c).success), `${contracts.length} contract(s)`);

// K2
{
  const parts = contracts.filter(([, c]) => !c.forbidden.some((f) => f.artifact === "practice-brief" && !f.fields)).map(([name, c]) => {
    const permitted = c.required.find((r) => r.artifact === "practice-brief")?.fields ?? [];
    const forbidden = c.forbidden.find((f) => f.artifact === "practice-brief")?.fields ?? [];
    const named = [...permitted, ...forbidden];
    const ok =
      named.every((f) => briefKeys.includes(f)) &&
      briefKeys.every((k) => named.includes(k)) &&
      forbidden.includes("selectionRationale") &&
      !permitted.includes("selectionRationale");
    return { name, ok, text: `${name}: ${permitted.length} permitted, ${forbidden.length} forbidden of ${briefKeys.length}` };
  });
  check("K2 Brief fields", parts.every((p) => p.ok), parts.map((p) => p.text).join("; "));
}

// K3
{
  const cites = /\b(SG|CG|VP|PS|DC|RB|GC|RC|EV|SC|PC|MVP)\b/;
  check("K3 needed-for", contracts.every(([, c]) => c.required.every((r) => cites.test(r.neededFor))));
}

// K4
{
  const ok = contracts.every(([, c]) => {
    const wholeForbidden = new Set(c.forbidden.filter((f) => !f.fields).map((f) => f.artifact));
    const noWhole = c.required.every((r) => !wholeForbidden.has(r.artifact));
    const noFieldOverlap = c.forbidden.every((f) =>
      (f.fields ?? []).every((field) => !c.required.some((r) => r.artifact === f.artifact && (r.fields ?? []).includes(field))),
    );
    return noWhole && noFieldOverlap;
  });
  check("K4 no overlap", ok);
}

// K5
{
  const requires = (c: RoleInputContract, a: string) => c.required.some((r) => r.artifact === a);
  const forbidsWhole = (c: RoleInputContract, a: string) => c.forbidden.some((f) => f.artifact === a && !f.fields);
  const performance = ["pilot-model-hypothesis", "evaluation-report", "session-evidence-package", "feedback-record", "flight-transcript"];
  const d = PACKAGE_DESIGNER_INPUT_CONTRACT;
  const g = PACKAGE_QUALITY_GATE_INPUT_CONTRACT;
  const designer =
    requires(d, "collins-evidence-bundle") && forbidsWhole(d, "package-quality-rubric") && performance.every((a) => forbidsWhole(d, a));
  const gate =
    requires(g, "collins-evidence-bundle") &&
    requires(g, "package-quality-rubric") &&
    requires(g, "designer-output") &&
    ["designer-reasoning", "rejected-package", "quality-gate-report", "code-check-results", ...performance].every((a) => forbidsWhole(g, a)) &&
    g.forbidden.some((f) => f.artifact === "practice-brief" && (f.fields ?? []).includes("patternsToAvoid"));
  check("K5 allowlists and denylists", designer && gate, `Package Designer ${designer}, Package Quality Gate ${gate}`);
}

// K6
{
  const pkg = FlightPackage.parse(JSON.parse(read("fixtures/flight-01.json")));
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
  check("K6 Designer Output", good && withQualify && !defer && !reasoning);
}

// K7
{
  const files: Record<string, string> = {
    SG: "scenario-grammar.md",
    CG: "collins-grounding-policy.md",
    VP: "variation-policy.md",
    PS: "practice-selection-policy.md",
    DC: "package-designer-role-contract.md",
    RB: "package-quality-rubric.md",
    GC: "package-quality-gate-role-contract.md",
    RC: "runtime-role-contract.md",
    EV: "evaluator-role-contract.md",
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
  ]) {
    for (const m of text.matchAll(/\b(SG|CG|VP|PS|DC|RB|GC|RC|EV)-(\d\d)\b/g)) cited.add(m[0]);
  }
  const missing = [...cited].filter((id) => !definedIds[id.slice(0, 2)]!.includes(id));
  const dc = definedIds["DC"]!;
  const gc = definedIds["GC"]!;
  const unique = new Set(dc).size === dc.length && dc.length === 20 && new Set(gc).size === gc.length && gc.length === 10;
  check("K7 cited rule IDs", missing.length === 0 && unique, `${cited.size} cited, ${missing.length} missing${missing.length ? ": " + missing.join(", ") : ""}; ${dc.length} DC rules, ${gc.length} GC rules`);
}

// K8
{
  const rubric = read("package-quality-rubric.md");
  const need = [
    ...Array.from({ length: 25 }, (_, i) => `SG-${String(i + 1).padStart(2, "0")}`),
    "VP-03", "VP-04", "VP-05", "CG-12", "CG-13", "CG-15", "CG-16", "CG-17", "CG-18",
    "RB-01", "RB-02", "RB-03", "RB-04", "RB-05", "RB-06", "RB-07",
  ];
  const missing = need.filter((id) => !new RegExp(`^\\| ${id} \\|`, "m").test(rubric));
  if (!/^\| CG-21, CG-23 \|/m.test(rubric)) missing.push("CG-21, CG-23");
  check("K8 Rubric rows", missing.length === 0, missing.length ? `missing ${missing.join(", ")}` : `${need.length + 1} rows`);
}

// K9
{
  const rubric = read("package-quality-rubric.md");
  const items = [
    "capability alignment", "Practice Family alignment", "Interaction Requirement fit", "inherited evaluation fidelity",
    "meaningful ambiguity", "hidden-answer risk", "puzzle risk", "Scenario World coherence", "perturbation validity",
    "observability of arrival", "attractive-failure coverage", "Collins grounding", "distinction between source and simulation",
    "structural rather than cosmetic variation", "transfer value", "excessive breadth or unnecessary complexity",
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
      facts: [{ ...own.scenarioWorld.facts[0]!, source: { kind: "graph-grounded" as const, sourceRef: ref } }, ...own.scenarioWorld.facts.slice(1)],
    },
  });
  const passes = checkPackageAgainstBundle(own, bundle).length === 0;
  const groundedOk = checkPackageAgainstBundle(grounded(`${aNode.nodeId} / Essence`), bundle).length === 0;
  const groundedBad = checkPackageAgainstBundle(grounded("not-a-node / Essence"), bundle).some((v) => v.startsWith("CG-20"));
  const modelledBad = checkPackageAgainstBundle({ ...own, sceneSource: { kind: "simulated", modelledOn: [concept.id] } }, bundle).some((v) => v.startsWith("CG-20"));
  const modelledOk = checkPackageAgainstBundle({ ...own, sceneSource: { kind: "simulated", modelledOn: [aCase.nodeId] } }, bundle).length === 0;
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
    findingsStamp: { component: "Package Quality Gate" as const, model: "claude-opus-5-5", effort: "medium", producedWith: { packageQualityRubric: versionOf(rubric) } },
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
  const parsedAll = ids.length === 43 && blocks.get("RB-07") === true && blocks.get("CG-21") === true && blocks.get("CG-23") === true && blocks.get("SG-11") === false && blocks.get("SG-01") === true;
  const allPass = assembleReport(base(2));
  const blockingFail = assembleReport(base(2, { "SG-01": "fail" }));
  const softFail = assembleReport(base(2, { "SG-11": "fail" }));
  const codeFail = assembleReport({
    ...base(2),
    codeChecks: CODE_CHECKS.map((check) => (check === "VP-02" ? { check, passed: false, detail: "industry on the avoid list" } : { check, passed: true })),
  });
  const dropped = base(2);
  dropped.findings.findings = dropped.findings.findings.slice(1);
  const unknown = base(2);
  unknown.findings.findings = [...unknown.findings.findings, find("SG-99", "pass")];
  const twice = base(2);
  twice.findings.findings = [...twice.findings.findings, find("SG-01", "pass")];
  const naWrong = base(2, { "VP-03": "not applicable" });
  const judgedAtZero = base(0);
  judgedAtZero.findings.findings = judgedAtZero.findings.findings.map((f) => (f.ruleId === "VP-03" ? find("VP-03", "pass") : f));
  const noChange = Finding_failsWithoutChange();
  check(
    "K11 verdict by code",
    parsedAll &&
      allPass.verdict === "approve" && allPass.blockingReasons.length === 0 &&
      blockingFail.verdict === "revise" && blockingFail.blockingReasons.some((b) => b.ruleId === "SG-01") &&
      softFail.verdict === "approve" && softFail.recommendedChanges.some((c) => c.ruleId === "SG-11" && !c.blocking) &&
      codeFail.verdict === "revise" && codeFail.blockingReasons.some((b) => b.ruleId === "VP-02") &&
      throws(() => assembleReport(dropped)) && throws(() => assembleReport(unknown)) && throws(() => assembleReport(twice)) &&
      throws(() => assembleReport(naWrong)) && throws(() => assembleReport(judgedAtZero)) && noChange &&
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
  check("K12 every artifact name loads something", complete && named.every((a) => a in INPUT_ARTIFACT_SOURCES), `${InputArtifact.options.length} artifact names`);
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
    findingsStamp: { component: "Package Quality Gate" as const, model: "claude-opus-5-5", effort: "medium", producedWith: { packageQualityRubric: versionOf(rubric) } },
    rubricMarkdown: rubric,
    gateRoleContractMarkdown: gate,
    evidenceTexts: { package: wordsOf(pkg), collinsResponses: "", bundle: "", brief: "" },
    findings: { findings: ids.map((id) => ({ ruleId: id, result: "pass" as const, evidence: [{ from, quote: quoteText }] })) },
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
  const stamps = report.producedWith.packageQualityRubric === versionOf(rubric) && report.producedWith.packageQualityGateRoleContract === versionOf(gate);
  check("K13 quotations and stamps", okExact && okSpacing && badInvented && badSource && noCodeChecks && stamps);
}

// K14
{
  const collins = loadCollins();
  const concept = collins.list({ type: "Concept" }).find((c) => c.direction !== "Output")!;
  const bundle = composeBundle(collins, concept.id, "k14");
  const pkg = FlightPackage.parse(JSON.parse(read("fixtures/flight-01.json")));
  const own = { ...pkg, references: { ...pkg.references, collinsEvidenceBundleId: bundle.id } };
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
    names(clean) === CODE_CHECKS.join(",") && clean.every((c) => c.passed) &&
      avoided.find((c) => c.check === "VP-02")?.passed === false && avoided.filter((c) => !c.passed).length === 1 &&
      broken.length === 4 && broken.every((c) => !c.passed),
  );
}

// K15
{
  const c = RUNTIME_INPUT_CONTRACT;
  const requires = (a: string) => c.required.some((x) => x.artifact === a);
  const forbidsWhole = (a: string) => c.forbidden.some((f) => f.artifact === a && !f.fields);
  const req = ["role-contract", "flight-package", "collins-evidence-bundle", "scaffold-ladder-text", "runtime-move-schema", "run-state", "flight-transcript"];
  const forb = [
    "practice-brief", "designer-output", "designer-reasoning", "quality-gate-report", "package-quality-rubric",
    "last-flown-package-on-aim", "evaluation-report", "session-evidence-package", "feedback-record", "pilot-model-hypothesis",
  ];
  const rc = [...read("runtime-role-contract.md").matchAll(/^\| (RC-\d\d) \|/gm)].map((m) => m[1]!);
  const expected = Array.from({ length: 21 }, (_, i) => `RC-${String(i + 1).padStart(2, "0")}`);
  const rcOk = rc.length === 21 && new Set(rc).size === 21 && expected.every((id) => rc.includes(id));
  check("K15 Runtime allowlist and denylist", req.every(requires) && forb.every(forbidsWhole) && rcOk, `${rc.length} RC rules`);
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
  const shape = run.pilotReplies.join(",") === ["independent", "independent", "independent", ...Array(6).fill("scaffolded")].join(",");
  check("K16 flight 01 as Runtime turns", problems.length === 0 && shape && run.coachingOccurred, problems.join(" | ") || `${moves.length} turns, ${run.independentAttempts} independent replies`);
}

// K17
{
  const base = {
    message: "…",
    move: { turnIndex: 1, behavior: "sparring", voice: "client", scaffold: null, revealedFactIds: [], collinsResponses: [] },
  };
  const at = (move: object, state = { nextTurnIndex: 1, pilotRepliesSoFar: 0 }) =>
    checkRuntimeTurn({ ...base, move: { ...base.move, ...move } }, flight01, state);
  const fails = (v: string[], rule: string) => v.length > 0 && v.every((x) => x.startsWith(rule));
  const teach = { voice: "simulator", behavior: "coaching", scaffold: { rung: "8 give a compact conceptual reminder", gap: "g", reason: "r" } };
  const cases: [string, boolean][] = [
    ["clean turn passes", at({}).length === 0],
    ["scaffold in client voice", fails(at({ scaffold: { rung: "1 request precision", gap: "g", reason: "r" } }), "schema")],
    ["ending in client voice", fails(at({ endProposal: { ground: "direct teaching would dominate", statement: "s" } }), "schema")],
    ["defer", fails(at({ collinsResponses: [{ conceptNamed: "Flywheel", response: "defer", where: "turn 1" }] }), "schema")],
    ["rung 10", fails(at({ ...teach, scaffold: { rung: "10 require a new attempt", gap: "g", reason: "r" } }), "schema")],
    ["teaching before the first reply", fails(at(teach), "RC-06")],
    ["teaching after the first reply", at({ ...teach, turnIndex: 2 }, { nextTurnIndex: 2, pilotRepliesSoFar: 1 }).length === 0],
    ["client reveals an unavailable fact", fails(at({ revealedFactIds: ["f14"] }), "RC-03")],
    ["simulator reveals an unavailable fact", fails(at({ voice: "simulator", revealedFactIds: ["f14"] }), "RC-03")],
    ["fact not in the package", fails(at({ revealedFactIds: ["f99"] }), "RC-03")],
    ["unknown perturbation", fails(at({ perturbationId: "p9" }), "RC-03")],
    ["wrong turn index", fails(at({ turnIndex: 3 }), "schema")],
    ["classification field", fails(at({ classification: "independent arrival" }), "schema")],
  ];
  const bad = cases.filter(([, ok]) => !ok).map(([name]) => name);
  check("K17 bad turns fail", bad.length === 0, bad.length ? `wrong: ${bad.join(", ")}` : `${cases.length} cases`);
}

// K18
const flight01Turns = JSON.parse(read("fixtures/flight-01-turns.json")) as { pilotReplies: number; pilotMessages: string[]; turns: unknown[] };
const flight01Moves = flight01Turns.turns.map((t) => RuntimeTurn.parse(t).move);
{
  const never = [
    "runtime-context", "practice-brief", "designer-output", "designer-reasoning", "quality-gate-report", "package-quality-rubric",
    "code-check-results", "rejected-package", "last-flown-package-on-aim", "session-evidence-package", "pilot-model-hypothesis",
  ];
  const problems: string[] = [];
  for (const c of EVALUATOR_INPUT_CONTRACTS) {
    const forbidsWhole = (a: string) => c.forbidden.some((f) => f.artifact === a && !f.fields);
    const req = (a: string) => c.required.find((r) => r.artifact === a);
    never.filter((a) => !forbidsWhole(a)).forEach((a) => problems.push(`${c.assembly} does not forbid ${a}`));
    if (!req("runtime-moves-view") || req("runtime-move-schema")) problems.push(`${c.assembly} does not receive the Moves as the Moves view`);
    if (!req("evaluation-authority-text")) problems.push(`${c.assembly} does not receive PC §12.8, §13 and §15`);
    const report = req("evaluation-report");
    if (c.assembly === "debrief" ? report || !forbidsWhole("evaluation-report") : !report?.priorRoleOutput) problems.push(`${c.assembly}: wrong access to an Evaluation Report`);
  }
  const view = JSON.stringify(movesView(flight01Moves));
  if (view.includes('"reason"') || view.includes('"ground"')) problems.push("the Moves view carries a reason or a ground");
  check("K18 Evaluator assemblies", problems.length === 0 && EVALUATOR_INPUT_CONTRACTS.length === 3, problems.join("; ") || "3 assemblies");
}

// K19
{
  const ev = [...read("evaluator-role-contract.md").matchAll(/^\| (EV-\d\d) \|/gm)].map((m) => m[1]!);
  const expected = Array.from({ length: 19 }, (_, i) => `EV-${String(i + 1).padStart(2, "0")}`);
  check("K19 EV rules", ev.length === 19 && new Set(ev).size === 19 && expected.every((id) => ev.includes(id)), `${ev.length} EV rules`);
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
  return { pkg, pilotText: f.pilotMessages.join("\n\n"), runtimeText, bundle: reportBundle, route: declaredRoute(moves, f.pilotReplies, pkg) };
};
const src01 = sourcesFor(flight01, "fixtures/flight-01-turns.json");
const src02 = sourcesFor(flight02, "fixtures/flight-02-turns.json");
const report01 = JSON.parse(read("fixtures/flight-01-evaluation.json"));
const report02 = JSON.parse(read("fixtures/flight-02-evaluation.json"));
const correctedReport = { ...structuredClone(report01), id: "r-flight-01-c1", corrects: { evaluationReportId: "r-flight-01", feedbackId: "fb2" } };
const fbSources = {
  reports: new Map<string, { judgmentIds: Set<string>; correctsFeedbackId?: string }>([
    ["r-flight-01", { judgmentIds: new Set((report01.judgments as { id: string }[]).map((j) => j.id)) }],
    ["r-flight-01-c1", { judgmentIds: new Set((report01.judgments as { id: string }[]).map((j) => j.id)), correctsFeedbackId: "fb2" }],
  ]),
  bundleNodeIds: new Set(reportBundle.entries.map((e) => e.nodeId)),
};
const feedback01 = JSON.parse(read("fixtures/flight-01-feedback.json")) as Record<string, unknown>[];
{
  const problems: string[] = [];
  const t02 = JSON.parse(read("fixtures/flight-02-turns.json")) as { turns: unknown[] };
  t02.turns.forEach((turn, k) => {
    const v = checkRuntimeTurn(turn, flight02, { nextTurnIndex: k + 1, pilotRepliesSoFar: k });
    if (v.length) problems.push(`flight 02 turn ${k + 1}: ${v.join("; ")}`);
  });
  if (src02.route.pilotReplies.some((r) => r !== "independent")) problems.push("flight 02's declared route should read all independent");
  if (!src01.route.pilotReplies.includes("scaffolded")) problems.push("flight 01's declared route should hold scaffolds");
  problems.push(...checkEvaluationReport(report01, src01).map((x) => `report 01: ${x}`));
  problems.push(...checkEvaluationReport(report02, src02).map((x) => `report 02: ${x}`));
  const pv = JSON.stringify(pilotView(EvaluationReport.parse(report01))) + JSON.stringify(pilotView(EvaluationReport.parse(report02)));
  if (pv.includes("could disconfirm Daniel's own framing\"") || /undeclaredHelp|packageProblems|"from"|"label"/.test(pv)) problems.push("the pilot view carries internal material");
  problems.push(...checkEvaluationReport(correctedReport, src01).map((x) => `corrected report: ${x}`));
  if (pv.includes("asks a question that could disconfirm Daniel's own framing\"]")) problems.push("package quote leaked");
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
    ["invented quote", fails(bad((r) => (r.judgments[0].evidence[0].quote = "I asked about the gate first")), "EV-03")],
    ["independent arrival over a declared scaffold", fails(bad((r) => Object.assign(r.classification, { label: "independent arrival", route: "This counts as an independent arrival." })), "EV-05")],
    ["independent arrival over undeclared help", fails(bad((r) => Object.assign(r.classification, { label: "independent arrival", route: "This counts as an independent arrival." }), src02, report02), "EV-05")],
    ["criterion not in the contract", fails(bad((r) => (r.criteriaStated.evidenceOfArrival = ["The pilot asks good questions."])), "EV-09")],
    ["attractive failure not in the package", fails(bad((r) => (r.criteriaStated.attractiveFailuresFallenInto[0].failureId = "af9")), "EV-09")],
    ["contestable without rationale", fails(bad((r) => delete r.judgments[2].rationale), "schema")],
    ["classification cites a missing judgment", fails(bad((r) => (r.classification.judgmentIds = ["j9"])), "schema")],
    ["a judgment with no words of the pilot", fails(bad((r) => (r.judgments[2].evidence = [r.judgments[2].evidence[1]])), "schema")],
    ["an attractive failure quoting the Runtime", fails(bad((r) => (r.criteriaStated.attractiveFailuresFallenInto[0].quote = "Give me a second explanation for eleven, nine, four, four")), "EV-03")],
    ["a route that does not name its label", fails(bad((r) => (r.classification.route = "You got there with help.")), "EV-07")],
  ];
  const wrong = cases.filter(([, ok]) => !ok).map(([n]) => n);
  check("K21 bad reports fail", wrong.length === 0, wrong.length ? `wrong: ${wrong.join(", ")}` : `${cases.length} cases`);
}

// K22
{
  const at = (i: number) => feedback01.findIndex((e) => e.feedbackId === `fb${i}` && e.entry === "decision");
  const bad = (edit: (r: any[]) => void) => {
    const r = structuredClone(feedback01) as any[];
    edit(r);
    return checkFeedbackRecord(r, fbSources);
  };
  const cases: [string, string[]][] = [
    ["professional dispute corrected", bad((r) => Object.assign(r[at(1)], { outcome: "corrected report", correctedReportId: "r2" }))],
    ["criterion dispute not upheld", bad((r) => (r[at(4)].outcome = "not upheld"))],
    ["experience feedback with a turn", bad((r) => r.push({ entry: "turn", feedbackId: "fb5", index: 1, speaker: "pilot", text: "t", at: "x" }))],
    ["entry after a decision", bad((r) => r.push({ entry: "turn", feedbackId: "fb2", index: 2, speaker: "pilot", text: "t", at: "x" }))],
    ["option mapped to the wrong type", bad((r) => (r[0].disputeType = "factual or transcript correction"))],
    ["judgment the report lacks", bad((r) => (r[0].target.judgmentId = "j9"))],
    ["Collins not upheld without citation", bad((r) => delete r[at(3)].citation)],
    ["contested with no retest", bad((r) => delete r[at(1)].retestWouldTest)],
    ["an Evaluator turn with no stamp", bad((r) => delete r.find((e) => e.entry === "turn" && e.speaker === "evaluator").stamp)],
    ["a decision with no stamp", bad((r) => delete r[at(2)].stamp)],
    ["a corrected report that does not exist", bad((r) => Object.assign(r[at(2)], { outcome: "corrected report", correctedReportId: "r-none" }))],
    ["a corrected report naming another dispute", bad((r) => Object.assign(r[at(1)], { outcome: "corrected report", correctedReportId: "r-flight-01-c1" }) && (r[0].option = "the debrief got wrong what I said") && (r[0].category = "factual correction") && (r[0].disputeType = "factual or transcript correction"))],
    ["a picked entry the bundle holds", bad((r) => (r.find((e) => e.feedbackId === "fb3" && e.entry === "opened").collinsEntryNodeId = [...fbSources.bundleNodeIds][0]))],
    ["not judged with an entry picked", bad((r) => Object.assign(r[at(3)], { outcome: "not judged" }))],
  ];
  const wrong = cases.filter(([, v]) => v.length === 0).map(([n]) => n);
  const okCorrected = checkFeedbackRecord(
    feedback01.map((e) => (e.feedbackId === "fb2" && e.entry === "decision" ? { ...e, outcome: "corrected report", correctedReportId: "r-flight-01-c1" } : e)),
    fbSources,
  );
  if (okCorrected.length) wrong.push(`a valid corrected report was refused: ${okCorrected.join("; ")}`);
  check("K22 bad feedback fails", wrong.length === 0, wrong.length ? `wrong: ${wrong.join(", ")}` : `${cases.length} cases`);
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
    ["Evaluation Report", EvaluationReport],
    ["dispute-talk turn", DisputeTalkOutput],
    ["dispute decision", DisputeDecisionOutput],
  ];
  const offending = llmOutputs.flatMap(([n, s]) => STAMP_FIELDS.filter((f) => fieldNames(s).has(f)).map((f) => `${n}.${f}`));
  const controlFound = STAMP_FIELDS.filter((f) => fieldNames(QualityGateReport).has(f)).length >= 3;
  const feedback = JSON.parse(read("fixtures/flight-01-feedback.json"));
  const evaluatorTurn = feedback.findIndex((e: { entry: string; speaker?: string }) => e.entry === "turn" && e.speaker === "evaluator");
  const wrongComponent = structuredClone(feedback);
  wrongComponent[evaluatorTurn].stamp.component = "Runtime";
  const noVersions = structuredClone(feedback);
  noVersions[evaluatorTurn].stamp.producedWith = {};
  const ownComponent =
    FeedbackRecord.safeParse(feedback).success && !FeedbackRecord.safeParse(wrongComponent).success && !FeedbackRecord.safeParse(noVersions).success;
  check(
    "K23 no model writes a stamp",
    offending.length === 0 && controlFound && ownComponent,
    offending.length ? `stamp fields in: ${offending.join(", ")}` : `${llmOutputs.length} LLM output schemas`,
  );
}

function selectForCheck(collins: ReturnType<typeof loadCollins>) {
  return selectPractice(collins, [], "k14");
}

process.exit(results.every(Boolean) ? 0 : 1);
