import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { describe, expect, test } from "vitest";
import { z } from "zod/v4";
import {
  DesignerOutput,
  DesignerTurn1Output,
  DesignerTurn2Output,
  joinedDesignerOutput,
} from "@/authored/designer-output.schema";
import { CONSOLIDATOR_INPUT_CONTRACT } from "@/authored/consolidator-input-contract";
import { Consolidation, ConsolidatorOutput } from "@/authored/consolidator-output.schema";
import { EvaluationReport, OutcomeLabel } from "@/authored/evaluation-report.schema";
import { EVALUATOR_INPUT_CONTRACTS } from "@/authored/evaluator-input-contract";
import {
  DisputeDecisionOutput,
  DisputeTalkOutput,
  FeedbackRecord,
  PILOT_OPTIONS,
} from "@/authored/feedback-record.schema";
import { Capability, FlightPackage } from "@/authored/flight-package.schema";
import { FlightEvent, FlightRecord, keyOf } from "@/authored/flight-record.schema";
import { FLIGHT_LANGUAGES, FlightLanguage } from "@/authored/flight-languages";
import {
  AIM_MEANING_WORDS,
  AIM_WORDS,
  CLASSIFICATION_WORDS,
  INTERFACE_SPECIFICATION_VERSION,
  ENGLISH_PILOT_OPTION_WORDS,
  ENGLISH_WORDS,
} from "@/authored/interface-words";
import {
  PACKAGE_DESIGNER_INPUT_CONTRACTS,
  PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT,
} from "@/authored/package-designer-input-contract";
import { PACKAGE_QUALITY_GATE_INPUT_CONTRACT } from "@/authored/package-quality-gate-input-contract";
import { PracticeBrief } from "@/authored/practice-brief.schema";
import { GateFindings, QualityGateReport } from "@/authored/quality-gate-report.schema";
import { INPUT_ARTIFACT_SOURCES, InputArtifact, RoleInputContract } from "@/authored/role-input-contract.schema";
import { RUNTIME_INPUT_CONTRACT } from "@/authored/runtime-input-contract";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { SESSION_ANALYZER_INPUT_CONTRACT } from "@/authored/session-analyzer-input-contract";
import { SessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import { SessionEvidencePackage } from "@/authored/session-evidence-package.schema";
import { checkPackageAgainstBundle } from "./check-package-against-bundle";
import { loadCollins } from "./collins";
import { loadAuthoredTexts, partOf } from "./authored-texts";
import { composeBundle, groundingPolicyVersionOf } from "./compose-bundle";
import { checkEvaluationReport, decisionIdReasons, pilotView, type ReportSources } from "./evaluation-report-checks";
import { checkFeedbackRecord } from "./feedback-record-checks";
import { designerContentOf } from "./fake-anthropic";
import { field } from "./field";
import { LLM_OUTPUT_SCHEMAS } from "./output-schemas";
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
  languageOf,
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
import { CODE_CHECKS, runCodeChecks } from "./gate-code-checks";
import { RULE_PREFIXES } from "./pilot-screen-ids";
import { upgraded } from "./flight-record-upgrades";
import { assembleReport, gateVerdictOf, parseRubric, versionOf, wordsOf } from "./gate-verdict";
import { declaredRoute, movesView } from "./post-flight-views";
import { checkRuntimeMove, checkRuntimeTurn, deriveRun } from "./runtime-turn-checks";
import { reasonsOf, type Result } from "./result";
import { selectPractice, strategyOf } from "./select-practice";
import {
  assembleSessionEvidencePackage,
  checkSessionAnalyzerOutput,
  compareUndeclaredHelp,
  findDroppedDeclarations,
  ownWordFieldsOf,
  type AnalyzerSources,
} from "./session-evidence-checks";

const ROOT = new URL("../../", import.meta.url);
const root = (name: string) => readFileSync(new URL(name, ROOT), "utf8");
const read = (name: string) => {
  const mechanics = new URL(`src/mechanics/${name}`, ROOT);
  return readFileSync(existsSync(mechanics) ? mechanics : new URL(`src/authored/${name}`, ROOT), "utf8");
};
const json = (name: string): unknown => JSON.parse(read(name));

const defined = <T>(value: T | null | undefined): T => {
  assert(value !== undefined && value !== null);
  return value;
};

type Path = readonly (string | number)[];
const get = (value: unknown, path: Path): unknown => path.reduce<unknown>((v, k) => field(v, String(k)), value);
const parentOf = (value: unknown, path: Path) => {
  const parent = get(value, path.slice(0, -1));
  const last = path.at(-1);
  assert(typeof parent === "object" && parent !== null && last !== undefined);
  return { parent, key: String(last) };
};
const put = (value: unknown, path: Path, next: unknown) => {
  const { parent, key } = parentOf(value, path);
  Reflect.set(parent, key, next);
};
const drop = (value: unknown, path: Path) => {
  const { parent, key } = parentOf(value, path);
  Reflect.deleteProperty(parent, key);
};
const merge = (value: unknown, path: Path, fields: Record<string, unknown>) => {
  for (const [k, v] of Object.entries(fields)) put(value, [...path, k], v);
};
const items = (value: unknown, path: Path = []): unknown[] => {
  const v = get(value, path);
  assert(Array.isArray(v));
  return v;
};

const valueOf = <T>(result: Result<T>): T => {
  assert(result.ok, reasonsOf(result).join("; "));
  return result.value;
};

const expectFails = (violations: string[], rule: string) => {
  expect(violations).not.toEqual([]);
  expect(violations.filter((v) => !v.startsWith(rule))).toEqual([]);
};

const contracts: [string, RoleInputContract][] = [
  ...PACKAGE_DESIGNER_INPUT_CONTRACTS.map((c): [string, RoleInputContract] => [
    `Package Designer (${String(c.assembly)})`,
    c,
  ]),
  ["Package Quality Gate", PACKAGE_QUALITY_GATE_INPUT_CONTRACT],
  ["Runtime", RUNTIME_INPUT_CONTRACT],
  ...EVALUATOR_INPUT_CONTRACTS.map((c): [string, RoleInputContract] => [`Evaluator (${String(c.assembly)})`, c]),
  ["Session Analyzer", SESSION_ANALYZER_INPUT_CONTRACT],
  ["Consolidator", CONSOLIDATOR_INPUT_CONTRACT],
];
const ROLE_CONTRACTS = [
  "package-designer",
  "package-quality-gate",
  "runtime",
  "evaluator",
  "session-analyzer",
  "consolidator",
].map((r) => `${r}-role-contract.md`);
const rubric = read("package-quality-rubric.md");
const gateRoleContract = read("package-quality-gate-role-contract.md");
const collins = loadCollins();
const AUTHORED_TEXTS = loadAuthoredTexts();
const STRATEGY = strategyOf(AUTHORED_TEXTS);
const GROUNDING_POLICY_VERSION = groundingPolicyVersionOf(AUTHORED_TEXTS);
const drawable = defined(collins.list({ type: "Concept" }).find((c) => c.direction !== "Output"));

const flight01 = FlightPackage.parse(json("fixtures/flight-01.json"));
const flight02 = FlightPackage.parse(json("fixtures/flight-02.json"));
const TurnsFixture = z.object({
  pilotReplies: z.number(),
  pilotMessages: z.array(z.string()),
  turns: z.array(z.unknown()),
});
const turnsFixture = (file: string) => TurnsFixture.parse(json(file));
const turnsOf = (file: string) => {
  const f = turnsFixture(file);
  return { turns: f.turns.map((t) => RuntimeTurn.parse(t)), pilotMessages: f.pilotMessages };
};
const rec01 = turnsOf("fixtures/flight-01-turns.json");
const rec02 = turnsOf("fixtures/flight-02-turns.json");

const reportBundle = (() => {
  const fireBulletsThenCannonballs = "bafyreiead7kss2ga6jczcuj6bsfsiz6orptra4rwt5pq7j3hla4y53k4pa";
  return defined(
    collins
      .list({ type: "Concept" })
      .filter((c) => c.direction !== "Output")
      .map((c) => composeBundle(collins, GROUNDING_POLICY_VERSION, c.id, "k20"))
      .find((b) => !b.entries.some((e) => e.nodeId === fireBulletsThenCannonballs)),
  );
})();
const sourcesFor = (pkg: FlightPackage, file: string): ReportSources => {
  const f = turnsFixture(file);
  const moves = f.turns.map((t) => RuntimeTurn.parse(t).move);
  return {
    pkg,
    pilotText: f.pilotMessages.join("\n\n"),
    runtimeText: f.turns.map((t) => RuntimeTurn.parse(t).message).join("\n\n"),
    bundle: reportBundle,
    route: declaredRoute(moves, f.pilotReplies, pkg),
    earlierJudgmentIds: [],
  };
};
const src01 = sourcesFor(flight01, "fixtures/flight-01-turns.json");
const src02 = sourcesFor(flight02, "fixtures/flight-02-turns.json");
const report01 = json("fixtures/flight-01-evaluation.json");
const report02 = json("fixtures/flight-02-evaluation.json");
const judgmentIds01 = () => new Set(EvaluationReport.parse(report01).judgments.map((j) => j.id));
const fbSources = {
  reports: new Map<string, { judgmentIds: Set<string>; correctsFeedbackId?: string }>([
    ["r-flight-01", { judgmentIds: judgmentIds01() }],
    ["r-flight-01-c1", { judgmentIds: judgmentIds01(), correctsFeedbackId: "fb2" }],
  ]),
};
const feedback01 = z.array(z.record(z.string(), z.unknown())).parse(json("fixtures/flight-01-feedback.json"));

const analyzerSources = (pkg: FlightPackage, r: ReturnType<typeof turnsOf>): AnalyzerSources => ({
  pkg,
  bundle: reportBundle,
  moves: movesView(r.turns.map((t) => t.move)),
  runtimeMessages: r.turns.map((t) => t.message),
  pilotMessages: r.pilotMessages,
  ownWordFields: ownWordFieldsOf(AUTHORED_TEXTS),
});
const as01 = analyzerSources(flight01, rec01);
const as02 = analyzerSources(flight02, rec02);
const out01 = json("fixtures/flight-01-session-analyzer-output.json");
const out02 = json("fixtures/flight-02-session-analyzer-output.json");
const saStamp = {
  component: "Session Analyzer",
  model: "written by hand",
  effort: "written by hand",
  producedWith: { sessionAnalyzerRoleContract: "0.1", sessionAnalyzerInputContract: "0.1" },
};

const record01 = FlightRecord.parse(json("fixtures/flight-01-record.json"));
const record02 = FlightRecord.parse(json("fixtures/flight-02-record.json"));
const debriefKey = (r: FlightRecord) => keyOf(defined(r.find((e) => e.step === "evaluator")));
const withEvent = (r: FlightRecord, e: object) => [...r, e];
type EventOf<S extends FlightEvent["step"]> = Extract<FlightEvent, { step: S }>;
const firstOf = <S extends FlightEvent["step"]>(r: readonly FlightEvent[], step: S): EventOf<S> =>
  defined(r.find((e): e is EventOf<S> => e.step === step));
const eventAt = <S extends FlightEvent["step"]>(r: FlightRecord, step: S, turnIndex = 0): EventOf<S> =>
  defined(r.find((e): e is EventOf<S> => e.step === step && e.turnIndex === turnIndex));
const parses = (r: unknown[]) => FlightRecord.safeParse(r).success;
const atUnusedRetry = <T extends { retry: number }>(e: T) => ({ ...e, retry: e.retry + 5 });
const runtimeAt = (r: FlightRecord, turnIndex: number) => eventAt(r, "runtime", turnIndex);
const lastRuntime = (r: FlightRecord) => firstOf([...r].reverse(), "runtime");

describe("K1 Each Role Input Contract parses against the Role Input Contract schema.", () => {
  test.each(contracts)("K1 the %s contract parses", (_name, c) => {
    expect(RoleInputContract.safeParse(c).success).toBe(true);
  });
});

describe("K2 Every field a contract names for the Practice Brief is a field of the Practice Brief schema, and every Brief field is either permitted or forbidden, so none is unclassified. The Package Designer's contract keeps `selectionRationale` out (SC §9.1).", () => {
  const briefKeys = Object.keys(PracticeBrief.shape);
  const receiving = contracts.filter(([, c]) => !c.forbidden.some((f) => f.artifact === "practice-brief" && !f.fields));

  test("K2 the Package Designer, in both its turns, and the Package Quality Gate receive Brief fields", () => {
    expect(receiving.map(([name]) => name)).toEqual([
      "Package Designer (turn 1)",
      "Package Designer (turn 2)",
      "Package Quality Gate",
    ]);
  });

  test.each(receiving)("K2 Brief fields of the %s contract", (_name, c) => {
    const permitted = c.required.find((r) => r.artifact === "practice-brief")?.fields ?? [];
    const forbidden = c.forbidden.find((f) => f.artifact === "practice-brief")?.fields ?? [];
    const named = [...permitted, ...forbidden];
    expect(named.filter((f) => !briefKeys.includes(f))).toEqual([]);
    expect(briefKeys.filter((k) => !named.includes(k))).toEqual([]);
    expect(forbidden).toContain("selectionRationale");
    expect(permitted).not.toContain("selectionRationale");
  });
});

describe("K3 Every required input names what needs it: its `neededFor` cites a rule ID or a clause (SG, CG, VP, PS, DC, RB, GC, RC, EV, SA, CO, SC, PC, MVP).", () => {
  const cites = /\b(SG|CG|VP|PS|DC|RB|GC|RC|EV|SA|CO|SC|PC|MVP)\b/;
  test.each(contracts)("K3 needed-for in the %s contract", (_name, c) => {
    expect(c.required.filter((r) => !cites.test(r.neededFor)).map((r) => r.artifact)).toEqual([]);
  });
});

describe("K4 No artifact is both required and forbidden whole, and no forbidden field is also permitted.", () => {
  test.each(contracts)("K4 no overlap in the %s contract", (_name, c) => {
    const wholeForbidden = new Set(c.forbidden.filter((f) => !f.fields).map((f) => f.artifact));
    expect(c.required.filter((r) => wholeForbidden.has(r.artifact)).map((r) => r.artifact)).toEqual([]);
    const overlap = c.forbidden.flatMap((f) =>
      (f.fields ?? []).filter((field) =>
        c.required.some((r) => r.artifact === f.artifact && (r.fields ?? []).includes(field)),
      ),
    );
    expect(overlap).toEqual([]);
  });
});

describe("K5 The Package Designer's contract requires the Collins Evidence Bundle and forbids the Package Quality Rubric, the selection rationale and every artifact that holds a pilot's performance.", () => {
  const requires = (c: RoleInputContract, a: string) => c.required.some((r) => r.artifact === a);
  const forbidsWhole = (c: RoleInputContract, a: string) => c.forbidden.some((f) => f.artifact === a && !f.fields);
  const performance = [
    "pilot-model-hypothesis",
    "evaluation-report",
    "session-evidence-package",
    "feedback-record",
    "flight-transcript",
  ];

  test("K5 the Package Designer's allowlist and denylist", () => {
    const d = PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT;
    expect(requires(d, "collins-evidence-bundle")).toBe(true);
    expect(forbidsWhole(d, "package-quality-rubric")).toBe(true);
    expect(performance.filter((a) => !forbidsWhole(d, a))).toEqual([]);
  });

  test("K5 the Package Quality Gate's allowlist and denylist", () => {
    const g = PACKAGE_QUALITY_GATE_INPUT_CONTRACT;
    expect(
      ["collins-evidence-bundle", "package-quality-rubric", "designer-output"].filter((a) => !requires(g, a)),
    ).toEqual([]);
    expect(
      ["designer-reasoning", "rejected-package", "quality-gate-report", "code-check-results", ...performance].filter(
        (a) => !forbidsWhole(g, a),
      ),
    ).toEqual([]);
    expect(
      g.forbidden.some((f) => f.artifact === "practice-brief" && (f.fields ?? []).includes("patternsToAvoid")),
    ).toBe(true);
  });
});

describe("K6 The Designer Output parses with a package's content and an empty record, and with a qualify response; it does not parse with a `defer` response, nor with a field for the Designer's reasoning, nor with the package's ID, references or simulated client's name, which code fills.", () => {
  const { id, references } = flight01;
  const pkg = designerContentOf(flight01);
  const qualify = { conceptNamed: "Flywheel Effect", response: "qualify", where: "scenarioWorld.facts[3]" };

  test("K6 the Designer Output parses", () => {
    expect(DesignerOutput.safeParse({ package: pkg, collinsResponses: [] }).success).toBe(true);
    expect(DesignerOutput.safeParse({ package: pkg, collinsResponses: [qualify] }).success).toBe(true);
  });

  test("K6 fails on a planted defer response", () => {
    const defer = { ...qualify, response: "defer" };
    expect(DesignerOutput.safeParse({ package: pkg, collinsResponses: [defer] }).success).toBe(false);
  });

  test("K6 fails on a planted field for the Designer's reasoning", () => {
    expect(DesignerOutput.safeParse({ package: pkg, collinsResponses: [], reasoning: "..." }).success).toBe(false);
  });

  test("K6 fails on a planted package ID and references", () => {
    expect(DesignerOutput.safeParse({ package: { ...pkg, id, references }, collinsResponses: [] }).success).toBe(false);
  });

  test("K6 fails with no organization's name, and passes the Flight Package schema, which reads older packages (IF-07)", () => {
    const { name: _, ...organization } = pkg.organization;
    expect(DesignerOutput.safeParse({ package: { ...pkg, organization }, collinsResponses: [] }).success).toBe(false);
    expect(FlightPackage.safeParse({ ...flight01, organization }).success).toBe(true);
  });

  test("K6 fails on a planted client with a role in place of a job title", () => {
    const { jobTitle, ...client } = pkg.scenarioWorld.simulatedClient;
    const older = {
      ...pkg,
      scenarioWorld: { ...pkg.scenarioWorld, simulatedClient: { ...client, role: jobTitle } },
    };
    expect(DesignerOutput.safeParse({ package: older, collinsResponses: [] }).success).toBe(false);
  });

  test("K6 fails on a planted simulated client's name (PS-13)", () => {
    const named = {
      ...pkg,
      scenarioWorld: { ...pkg.scenarioWorld, simulatedClient: { ...pkg.scenarioWorld.simulatedClient, name: "Dana" } },
    };
    expect(DesignerOutput.safeParse({ package: named, collinsResponses: [] }).success).toBe(false);
  });
});

describe("K6b The Package Designer writes the Designer Output in two turns (#106). Flight 01's package split at the seam passes each turn's schema, and the two joined, both turns' Collins responses kept, pass the Designer Output. A turn holding a field of the other turn fails. Turn 1 refuses a duplicate fact and a separating fact not in its Scenario World. A rule that crosses the seam passes the turn alone and fails the join: a perturbation introducing a fact not in turn 1's Scenario World, and a revealable fact with no reveal condition that no perturbation introduces, which a perturbation in turn 2 then introduces.", () => {
  const pkg = designerContentOf(flight01);
  const { validPerturbations, interactionRequirements, evaluationContract, ...firstHalf } = pkg;
  const secondHalf = { validPerturbations, interactionRequirements, evaluationContract };
  const qualify = { conceptNamed: "Flywheel Effect", response: "qualify", where: "scenarioWorld.facts[3]" };
  const withhold = { conceptNamed: "Hedgehog Concept", response: "withhold", where: "evaluationContract" };
  const turn1 = (p: object = firstHalf) => ({ ...p, collinsResponses: [qualify] });
  const turn2 = (p: object = secondHalf) => ({ ...p, collinsResponses: [withhold] });
  const joined = (a: unknown, b: unknown) =>
    DesignerOutput.safeParse(joinedDesignerOutput(DesignerTurn1Output.parse(a), DesignerTurn2Output.parse(b)));
  const [firstFact, secondFact] = firstHalf.scenarioWorld.facts;
  assert(firstFact !== undefined && secondFact !== undefined);
  const withFacts = (facts: unknown[]) => ({ ...firstHalf, scenarioWorld: { ...firstHalf.scenarioWorld, facts } });
  const bare = {
    id: "f99",
    statement: "A planted fact.",
    source: { kind: "simulator-generated" },
    status: "revealable",
  };

  test("K6b each half passes its turn, and the join passes the Designer Output with both turns' responses", () => {
    expect(DesignerTurn1Output.safeParse(turn1()).success).toBe(true);
    expect(DesignerTurn2Output.safeParse(turn2()).success).toBe(true);
    const result = joined(turn1(), turn2());
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ package: pkg, collinsResponses: [qualify, withhold] });
  });

  test("K6b fails on a planted field of the other turn", () => {
    expect(DesignerTurn1Output.safeParse(turn1({ ...firstHalf, evaluationContract })).success).toBe(false);
    expect(DesignerTurn2Output.safeParse(turn2({ ...secondHalf, pilotRole: firstHalf.pilotRole })).success).toBe(false);
  });

  test("K6b turn 1 fails on a planted duplicate fact and a planted separating fact not in its world", () => {
    expect(
      DesignerTurn1Output.safeParse(turn1(withFacts([firstFact, { ...secondFact, id: firstFact.id }]))).success,
    ).toBe(false);
    const separating = { ...firstHalf.strategicStructure, separatingFactIds: ["no-such-fact"] };
    expect(DesignerTurn1Output.safeParse(turn1({ ...firstHalf, strategicStructure: separating })).success).toBe(false);
  });

  test("K6b fails at the join on a planted perturbation introducing a fact not in turn 1's world", () => {
    const planted = turn2({
      ...secondHalf,
      validPerturbations: [{ id: "p1", kind: "fact", description: "A fact arrives.", introducesFactIds: ["f99"] }],
    });
    expect(DesignerTurn2Output.safeParse(planted).success).toBe(true);
    expect(joined(turn1(), planted).success).toBe(false);
  });

  test("K6b a revealable fact with no reveal condition fails at the join, and passes once turn 2 introduces it", () => {
    const first = turn1(withFacts([...firstHalf.scenarioWorld.facts, bare]));
    expect(DesignerTurn1Output.safeParse(first).success).toBe(true);
    expect(joined(first, turn2()).success).toBe(false);
    const introducing = turn2({
      ...secondHalf,
      validPerturbations: [{ id: "p1", kind: "fact", description: "A fact arrives.", introducesFactIds: ["f99"] }],
    });
    expect(joined(first, introducing).success).toBe(true);
  });
});

describe("K7 Every rule ID a contract file or the Rubric cites is defined in the file that holds that prefix, the ID matcher knows every prefix, and the Package Designer Role Contract defines its 27 DC rules and the Package Quality Gate Role Contract its 10 GC rules, each once.", () => {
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
    IF: "interface-specification.md",
    CO: "consolidator-role-contract.md",
  };
  const idsDefinedIn = (prefix: string) =>
    [...read(defined(files[prefix])).matchAll(new RegExp(`^\\| (${prefix}-\\d\\d) \\|`, "gm"))].map((m) =>
      defined(m[1]),
    );
  const definedIds = Object.fromEntries(Object.keys(files).map((p) => [p, idsDefinedIn(p)]));
  const citing = [
    "package-designer-role-contract.md",
    "package-designer-input-contract.ts",
    "package-quality-rubric.md",
    "package-quality-gate-role-contract.md",
    "package-quality-gate-input-contract.ts",
    "runtime-role-contract.md",
    "runtime-input-contract.ts",
    "runtime-move.schema.ts",
    "runtime-turn-checks.ts",
    "flight-package.schema.ts",
    "evaluator-role-contract.md",
    "evaluator-input-contract.ts",
    "evaluation-report.schema.ts",
    "evaluation-report-checks.ts",
    "feedback-record.schema.ts",
    "feedback-record-checks.ts",
    "post-flight-views.ts",
    "collins-grounding-policy.md",
    "session-analyzer-role-contract.md",
    "session-analyzer-input-contract.ts",
    "session-analyzer-output.schema.ts",
    "session-evidence-package.schema.ts",
    "session-evidence-checks.ts",
    "consolidator-role-contract.md",
    "consolidator-input-contract.ts",
    "consolidator-output.schema.ts",
  ];

  test("K7 the ID matcher's rule prefixes are the prefixes defined here", () => {
    expect([...RULE_PREFIXES].sort()).toEqual(Object.keys(files).sort());
  });

  test("K7 cited rule IDs", () => {
    const cited = new Set(
      citing.flatMap((file) =>
        [...read(file).matchAll(new RegExp(`\\b(${RULE_PREFIXES.join("|")})-(\\d\\d)\\b`, "g"))].map((m) => m[0]),
      ),
    );
    expect(cited.size).toBeGreaterThan(0);
    expect([...cited].filter((id) => !defined(definedIds[id.slice(0, 2)]).includes(id))).toEqual([]);
  });

  test("K7 DC and GC rules are each defined once", () => {
    const dc = defined(definedIds["DC"]);
    const gc = defined(definedIds["GC"]);
    expect(dc.length).toBe(27);
    expect(new Set(dc).size).toBe(dc.length);
    expect(gc.length).toBe(10);
    expect(new Set(gc).size).toBe(gc.length);
  });
});

describe("K8 The Rubric holds a how-to-judge row for every rule the Gate's LLM judges: SG-01 to SG-25, VP-03 to VP-05, CG-12, CG-13, CG-15 to CG-18, CG-21 and CG-23, and its own RB-01 to RB-06.", () => {
  test("K8 Rubric rows", () => {
    const need = [
      ...Array.from({ length: 25 }, (_, i) => `SG-${String(i + 1).padStart(2, "0")}`),
      ...["VP-03", "VP-04", "VP-05", "CG-12", "CG-13", "CG-15", "CG-16", "CG-17", "CG-18"],
      ...Array.from({ length: 6 }, (_, i) => `RB-0${String(i + 1)}`),
    ];
    expect(need.filter((id) => !new RegExp(`^\\| ${id} \\|`, "m").test(rubric))).toEqual([]);
    expect(rubric).toMatch(/^\| CG-21, CG-23 \|/m);
  });
});

describe("K9 The Rubric's coverage table names each of SC §15.4's sixteen review items.", () => {
  test("K9 Rubric covers SC §15.4's sixteen items", () => {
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
    expect(items.length).toBe(16);
    expect(items.filter((item) => !new RegExp(`^\\| ${item} \\|`, "m").test(rubric))).toEqual([]);
  });
});

describe("K10 Package against bundle (CG-20). A fixture package passes against a bundle it names, also with a graph-grounded fact whose source names a node of the bundle; a graph-grounded fact whose source names no node of the bundle fails; a scene modelled on a node that is not a case of the bundle fails; one modelled on a case of the bundle passes.", () => {
  const bundle = composeBundle(collins, GROUNDING_POLICY_VERSION, drawable.id, "k10");
  const own = { ...flight01, references: { ...flight01.references, collinsEvidenceBundleId: bundle.id } };
  const aCase = defined(bundle.entries.find((e) => e.nodeType === "Case Study"));
  const grounded = (ref: string) => ({
    ...own,
    scenarioWorld: {
      ...own.scenarioWorld,
      facts: [
        { ...defined(own.scenarioWorld.facts[0]), source: { kind: "graph-grounded" as const, sourceRef: ref } },
        ...own.scenarioWorld.facts.slice(1),
      ],
    },
  });
  const modelledOn = (nodeId: string) => ({
    ...own,
    sceneSource: { kind: "simulated" as const, modelledOn: [nodeId] },
  });

  test("K10 package against bundle", () => {
    expect(reasonsOf(checkPackageAgainstBundle(own, bundle))).toEqual([]);
    expect(
      reasonsOf(checkPackageAgainstBundle(grounded(`${defined(bundle.entries[0]).nodeId} / Essence`), bundle)),
    ).toEqual([]);
    expect(reasonsOf(checkPackageAgainstBundle(modelledOn(aCase.nodeId), bundle))).toEqual([]);
  });

  test("K10 fails on a planted graph-grounded fact whose source names no node of the bundle", () => {
    expect(
      reasonsOf(checkPackageAgainstBundle(grounded("not-a-node / Essence"), bundle)).some((v) => v.startsWith("CG-20")),
    ).toBe(true);
  });

  test("K10 fails on a planted scene modelled on a node that is not a case of the bundle", () => {
    expect(
      reasonsOf(checkPackageAgainstBundle(modelledOn(drawable.id), bundle)).some((v) => v.startsWith("CG-20")),
    ).toBe(true);
  });
});

describe("K11 The verdict is derived by code. From the Rubric alone, the parser finds every rule the Gate judges with its Blocks value (`CG-21, CG-23` as two). All findings passing give approve. One failed MUST or MUST NOT rule (SG-01) gives revise with that rule as the blocking reason. One failed SHOULD rule (SG-11) gives approve, with the change recommended and not blocking. A failed code check gives revise. A report is refused when a rule is unjudged, an unknown rule is judged, a rule is judged twice, VP-03 is judged where the Brief's minimum is 0, or *not applicable* is given where the minimum is above 0. A fail with no change, and a finding with no evidence, do not parse.", () => {
  const blocks = parseRubric(rubric);
  const ids = [...blocks.keys()];
  const quote = flight01.initialScene.slice(0, 40);
  const find = (
    ruleId: string,
    result: "pass" | "fail" | "not applicable",
    change = `change for ${ruleId}`,
  ): GateFindings["findings"][number] =>
    result === "not applicable"
      ? { ruleId, result, evidence: [] }
      : result === "fail"
        ? { ruleId, result, evidence: [{ from: "package", quote }], change }
        : { ruleId, result, evidence: [{ from: "package", quote }] };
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
    gateRoleContractMarkdown: gateRoleContract,
    evidenceTexts: { package: wordsOf(flight01), collinsResponses: "", bundle: "", brief: "" },
    findings: {
      findings: ids.map((id) => {
        const r = over[id] ?? (min === 0 && (id === "VP-03" || id === "VP-04") ? "not applicable" : "pass");
        return find(id, r);
      }),
    },
  });

  test("K11 the parser finds every rule with its Blocks value", () => {
    expect(ids.length).toBe(42);
    expect([blocks.get("RB-05"), blocks.get("CG-21"), blocks.get("CG-23"), blocks.get("SG-01")]).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(blocks.get("SG-11")).toBe(false);
  });

  test("K11 all findings passing give approve", () => {
    const report = valueOf(assembleReport(base(2)));
    expect(report.verdict).toBe("approve");
    expect(report.blockingReasons).toEqual([]);
    expect(QualityGateReport.safeParse(report).success).toBe(true);
  });

  test("K11 a failed MUST rule gives revise", () => {
    const report = valueOf(assembleReport(base(2, { "SG-01": "fail" })));
    expect(report.verdict).toBe("revise");
    expect(report.blockingReasons.some((b) => b.ruleId === "SG-01")).toBe(true);
  });

  test("K11 a failed SHOULD rule gives approve, its change not blocking", () => {
    const report = valueOf(assembleReport(base(2, { "SG-11": "fail" })));
    expect(report.verdict).toBe("approve");
    expect(report.recommendedChanges.some((c) => c.ruleId === "SG-11" && !c.blocking)).toBe(true);
  });

  test("K11 a failed code check gives revise", () => {
    const report = valueOf(
      assembleReport({
        ...base(2),
        codeChecks: CODE_CHECKS.map((check) =>
          check === "VP-02" ? { check, passed: false, detail: "industry on the avoid list" } : { check, passed: true },
        ),
      }),
    );
    expect(report.verdict).toBe("revise");
    expect(report.blockingReasons.some((b) => b.ruleId === "VP-02")).toBe(true);
  });

  test("K11 fails on a planted report with a rule unjudged", () => {
    const dropped = base(2);
    dropped.findings.findings = dropped.findings.findings.slice(1);
    expect(assembleReport(dropped).ok).toBe(false);
  });

  test("K11 fails on a planted report judging an unknown rule", () => {
    const unknown = base(2);
    unknown.findings.findings = [...unknown.findings.findings, find("SG-99", "pass")];
    expect(assembleReport(unknown).ok).toBe(false);
  });

  test("K11 fails on a planted report judging a rule twice", () => {
    const twice = base(2);
    twice.findings.findings = [...twice.findings.findings, find("SG-01", "pass")];
    expect(assembleReport(twice).ok).toBe(false);
  });

  test("K11 fails on a planted report judging VP-03 where the minimum is 0", () => {
    const judgedAtZero = base(0);
    judgedAtZero.findings.findings = judgedAtZero.findings.findings.map((f) =>
      f.ruleId === "VP-03" ? find("VP-03", "pass") : f,
    );
    expect(assembleReport(judgedAtZero).ok).toBe(false);
  });

  test("K11 fails on a planted not applicable where the minimum is above 0", () => {
    expect(assembleReport(base(2, { "VP-03": "not applicable" })).ok).toBe(false);
  });

  test("K11 fails on a planted fail with no change", () => {
    expect(GateFindings.safeParse({ findings: [{ ruleId: "SG-01", result: "fail", evidence: ["x"] }] }).success).toBe(
      false,
    );
  });

  test("K11 fails on a planted finding with no evidence", () => {
    expect(GateFindings.safeParse({ findings: [{ ruleId: "SG-01", result: "pass", evidence: [] }] }).success).toBe(
      false,
    );
  });
});

describe("K12 Every artifact name a contract can use says what it loads.", () => {
  test("K12 every artifact name loads something", () => {
    expect(InputArtifact.options.filter((a) => INPUT_ARTIFACT_SOURCES[a].length === 0)).toEqual([]);
    const named = contracts.flatMap(([, c]) => [...c.required, ...c.forbidden].map((i) => i.artifact));
    expect(named.filter((a) => !(a in INPUT_ARTIFACT_SOURCES))).toEqual([]);
  });
});

// #150
const BLANK_QUOTES = [
  ["a space", " "],
  ["a newline with a tab", "\n\t"],
  ["a non-breaking space", "\u00a0"],
] as const;

describe("K13 Quotations are checked: words copied exactly from the package pass, also with other spacing; words the package never contains fail; a blank quotation fails; a quotation from an input the Gate was not given fails; a report with no code checks is refused; the report's version stamps are read from the Rubric and the Gate Role Contract.", () => {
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
    gateRoleContractMarkdown: gateRoleContract,
    evidenceTexts: { package: wordsOf(flight01), collinsResponses: "", bundle: "", brief: "" },
    findings: {
      findings: ids.map((id) => ({ ruleId: id, result: "pass" as const, evidence: [{ from, quote: quoteText }] })),
    },
  });
  const exact = flight01.initialScene.slice(10, 60);

  test("K13 words copied from the package pass, also with other spacing", () => {
    expect(reasonsOf(assembleReport(mk(exact)))).toEqual([]);
    expect(reasonsOf(assembleReport(mk(exact.replace(/ /g, "  "))))).toEqual([]);
  });

  test("K13 the report's stamps are read from the Rubric and the Gate Role Contract", () => {
    const report = valueOf(assembleReport(mk(exact)));
    expect(report.producedWith.packageQualityRubric).toBe(versionOf(rubric));
    expect(report.producedWith.packageQualityGateRoleContract).toBe(versionOf(gateRoleContract));
  });

  test("K13 fails on a planted quotation the package never contains", () => {
    expect(assembleReport(mk("a sentence the package never contains")).ok).toBe(false);
  });

  test.each(BLANK_QUOTES)("K13 fails on a planted quotation that is only %s (GC-01)", (_name, blank) => {
    expect(reasonsOf(assembleReport(mk(blank)))).toEqual([
      expect.stringContaining("quotes words that are not in the package"),
    ]);
  });

  test("K13 fails on a planted quotation from an input the Gate was not given", () => {
    expect(assembleReport(mk(exact, "bundle")).ok).toBe(false);
  });

  test("K13 fails on a planted report with no code checks", () => {
    expect(assembleReport({ ...mk(exact), codeChecks: [] }).ok).toBe(false);
  });
});

describe("K14 The four code checks run, are named in order and pass on a fixture package; a package whose industry is on the avoid list fails VP-02 alone; a package that names one of its IDs where the pilot reads fails DC-22 alone, an ordinary word that holds an ID does not; an output that does not conform to the schema fails all four.", () => {
  const bundle = composeBundle(collins, GROUNDING_POLICY_VERSION, drawable.id, "k14");
  const own = designerContentOf(flight01);
  const brief = PracticeBrief.parse({
    ...selectPractice(collins, STRATEGY, [], "k14"),
    id: flight01.references.practiceBriefId,
    aim: flight01.references.capability,
    patternsToAvoid: { industries: [], organizationalForms: [] },
  });

  test("K14 code checks", () => {
    const clean = runCodeChecks({ package: own, collinsResponses: [] }, brief, bundle);
    expect(clean.map((c) => c.check)).toEqual([...CODE_CHECKS]);
    expect(clean.filter((c) => !c.passed)).toEqual([]);
  });

  test("K14 fails on a planted package whose industry is on the avoid list, at VP-02 alone", () => {
    const avoided = runCodeChecks(
      { package: own, collinsResponses: [] },
      { ...brief, patternsToAvoid: { industries: [flight01.organization.industry], organizationalForms: [] } },
      bundle,
    );
    expect(avoided.filter((c) => !c.passed).map((c) => c.check)).toEqual(["VP-02"]);
  });

  const failedWith = (edit: (pkg: unknown) => void) => {
    const pkg = structuredClone(own);
    edit(pkg);
    return runCodeChecks({ package: pkg, collinsResponses: [] }, brief, bundle).filter((c) => !c.passed);
  };

  test.each<[string, Path, string]>([
    [
      "the evidence of arrival",
      ["evaluationContract", "observableEvidenceOfArrival", 0],
      "Recognise f06 or f08 first.",
    ],
    ["the initial scene", ["initialScene"], "Daniel walks in. F06 is on the table."],
    ["the pilot's role", ["pilotRole"], "An adviser who knows SG-20."],
    ["the client's job title", ["scenarioWorld", "simulatedClient", "jobTitle"], "CEO, see f01"],
    ["the organization's name", ["organization", "name"], "Brookline f01 Provisions"],
    ["the requested response", ["requestedResponse", "request"], "Tell him about f02."],
    ["the requested response's constraint", ["requestedResponse", "constraint"], "Do not use rc-13."],
    [
      "an attractive failure's description",
      ["evaluationContract", "attractiveFailures", 0, "description"],
      "Treats f03 as settled.",
    ],
  ])("K14 fails on a planted package that names an ID in %s, at DC-22 alone", (_where, path, text) => {
    const failed = failedWith((pkg) => {
      put(pkg, path, text);
    });
    expect(failed.map((c) => c.check)).toEqual(["DC-22"]);
    expect(failed[0]?.detail).toMatch(/^DC-22: /);
  });

  test("K14 passes a package whose ordinary word holds an ID, since matching is by whole word", () => {
    expect(
      failedWith((pkg) => {
        put(pkg, ["evaluationContract", "observableEvidenceOfArrival", 0], "The OF06X line and the af10 project.");
      }),
    ).toEqual([]);
  });

  test("K14 fails on a planted output that does not conform to the schema, at all four", () => {
    const broken = runCodeChecks({ package: { not: "a package" }, collinsResponses: [] }, brief, bundle);
    expect(broken.length).toBe(4);
    expect(broken.filter((c) => c.passed)).toEqual([]);
  });
});

describe("K15 The Runtime's Role Input Contract requires the flown package, the bundle, the ladder text, the Move schema, the run state and the conversation's turns, and forbids the Practice Brief, the Designer Output, the Gate Report, the Rubric, other flights' packages and every artifact that holds a pilot's performance. K1, K3, K4 and K7 cover it; K2 applies to a contract that receives Brief fields, and the Runtime receives none. The Runtime Role Contract defines RC-01 to RC-23 but the retired RC-04, each once.", () => {
  const c = RUNTIME_INPUT_CONTRACT;

  test("K15 Runtime allowlist and denylist", () => {
    const required = [
      "role-contract",
      "flight-package",
      "collins-evidence-bundle",
      "scaffold-ladder-text",
      "runtime-move-schema",
      "run-state",
      "runtime-conversation-turns",
    ];
    const forbidden = [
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
    expect(required.filter((a) => !c.required.some((x) => x.artifact === a))).toEqual([]);
    expect(forbidden.filter((a) => !c.forbidden.some((f) => f.artifact === a && !f.fields))).toEqual([]);
  });

  test("K15 RC rules", () => {
    const rc = [...read("runtime-role-contract.md").matchAll(/^\| (RC-\d\d) \|/gm)].map((m) => defined(m[1]));
    expect([...rc].sort()).toEqual(
      Array.from({ length: 23 }, (_, i) => `RC-${String(i + 1).padStart(2, "0")}`).filter((id) => id !== "RC-04"),
    );
  });
});

describe("K16 Flight 01 written as Runtime turns passes the schema and every turn check, and the code works out its pilot replies as three independent and six scaffolded.", () => {
  const fixture = turnsFixture("fixtures/flight-01-turns.json");

  test("K16 flight 01 as Runtime turns", () => {
    const problems = fixture.turns.flatMap((turn, k) =>
      reasonsOf(checkRuntimeTurn(turn, flight01, { nextTurnIndex: k + 1, pilotRepliesSoFar: k })).map(
        (v) => `turn ${String(k + 1)}: ${v}`,
      ),
    );
    expect(problems).toEqual([]);
    const run = deriveRun(
      fixture.turns.map((t) => RuntimeTurn.parse(t).move),
      fixture.pilotReplies,
      flight01,
    );
    expect(run.pilotReplies).toEqual([
      ...Array.from({ length: 3 }, () => "independent"),
      ...Array.from({ length: 6 }, () => "scaffolded"),
    ]);
    expect(run.coachingOccurred).toBe(true);
  });
});

describe("K17 Bad turns fail, each for its own rule: a scaffold in client voice (RC-10); an ending in client voice (RC-16); a defer (RC-13); a rung 10 scaffold (not a rung); rung 8 before the pilot's first reply (RC-06), which passes after it; either voice revealing a fact unavailable to the client, and a fact the package lacks (RC-03); an unknown perturbation (RC-03); a Move with a turn number, which the event's key holds, and a Move with a classification field.", () => {
  const base = {
    message: "…",
    move: { behavior: "sparring", voice: "client", scaffold: null, revealedFactIds: [], collinsResponses: [] },
  };
  const at = (move: object, state = { nextTurnIndex: 1, pilotRepliesSoFar: 0 }) =>
    reasonsOf(checkRuntimeTurn({ ...base, move: { ...base.move, ...move } }, flight01, state));
  const teach = {
    voice: "simulator",
    behavior: "coaching",
    scaffold: { rung: "8 give a compact conceptual reminder", gap: "g", reason: "r" },
  };

  test("K17 a clean turn passes", () => {
    expect(at({})).toEqual([]);
  });

  test("K17 teaching after the first reply passes", () => {
    expect(at(teach, { nextTurnIndex: 2, pilotRepliesSoFar: 1 })).toEqual([]);
  });

  test.each<[string, object, string]>([
    ["a scaffold in client voice", { scaffold: { rung: "1 request precision", gap: "g", reason: "r" } }, "schema"],
    [
      "an ending in client voice",
      { endProposal: { ground: "direct teaching would dominate", statement: "s" } },
      "schema",
    ],
    ["a defer", { collinsResponses: [{ conceptNamed: "Flywheel", response: "defer", where: "turn 1" }] }, "schema"],
    [
      "a rung 10 scaffold",
      { ...teach, scaffold: { rung: "10 require a new attempt", gap: "g", reason: "r" } },
      "schema",
    ],
    ["teaching before the first reply", teach, "RC-06"],
    ["the client revealing an unavailable fact", { revealedFactIds: ["f14"] }, "RC-03"],
    ["the simulator revealing an unavailable fact", { voice: "simulator", revealedFactIds: ["f14"] }, "RC-03"],
    ["a fact not in the package", { revealedFactIds: ["f99"] }, "RC-03"],
    ["an unknown perturbation", { perturbationId: "p9" }, "RC-03"],
    ["a turn number in the Move", { turnIndex: 1 }, "schema"],
    ["a classification field", { classification: "independent arrival" }, "schema"],
  ])("K17 fails on a planted turn with %s", (_name, move, rule) => {
    expectFails(at(move), rule);
  });
});

describe("K17b A perturbation of any kind brings in the facts it names, and no other (DC-23; RC-03)", () => {
  const pressing = {
    ...flight01,
    validPerturbations: [
      { id: "p1", kind: "pressure" as const, description: "The client presses.", introducesFactIds: ["f14"] },
    ],
  };
  const turn = (perturbationId: string | undefined) => ({
    move: {
      behavior: "sparring",
      voice: "client",
      scaffold: null,
      revealedFactIds: ["f14"],
      collinsResponses: [],
      ...(perturbationId === undefined ? {} : { perturbationId }),
    },
    message: "m",
  });
  const state = { nextTurnIndex: 2, pilotRepliesSoFar: 1 };

  test("K17b passes when the perturbation names the fact, and fails when none is introduced", () => {
    expect(reasonsOf(checkRuntimeTurn(turn("p1"), pressing, state))).toEqual([]);
    expect(reasonsOf(checkRuntimeTurn(turn(undefined), pressing, state)).join()).toContain("RC-03");
  });
});

describe("K18 Each of the Evaluator's three assemblies forbids the Runtime's context, the Brief, the Designer Output and the Designer's reasoning, the Gate Report, the Rubric, the code checks, rejected packages, the last flown package, the Session Evidence Package and any pilot-model hypothesis, receives PC §12.8, §13 and §15, and receives the Moves only as the Moves view. Only the two dispute assemblies receive an Evaluation Report, and they mark it a prior role output. The Moves view of flight 01 carries no scaffold reason and no end ground. K1, K3, K4 and K7 cover the three contracts.", () => {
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

  test("K18 the Evaluator has three assemblies", () => {
    expect(EVALUATOR_INPUT_CONTRACTS.length).toBe(3);
  });

  test.each(EVALUATOR_INPUT_CONTRACTS.map((c) => [c.assembly, c] as const))("K18 the %s assembly", (assembly, c) => {
    const forbidsWhole = (a: string) => c.forbidden.some((f) => f.artifact === a && !f.fields);
    const req = (a: string) => c.required.find((r) => r.artifact === a);
    expect(never.filter((a) => !forbidsWhole(a))).toEqual([]);
    expect(req("runtime-moves-view")).toBeDefined();
    expect(req("runtime-move-schema")).toBeUndefined();
    expect(req("evaluation-authority-text")).toBeDefined();
    if (assembly === "debrief") {
      expect(req("evaluation-report")).toBeUndefined();
      expect(forbidsWhole("evaluation-report")).toBe(true);
    } else {
      expect(req("evaluation-report")?.priorRoleOutput).toBe(true);
    }
  });

  test("K18 the Moves view of flight 01 carries no reason and no ground", () => {
    const view = JSON.stringify(movesView(rec01.turns.map((t) => t.move)));
    expect(view).not.toContain('"reason"');
    expect(view).not.toContain('"ground"');
  });
});

describe("K19 The Evaluator Role Contract defines EV-01 to EV-23, each once, and every EV rule a file cites is defined there.", () => {
  test("K19 EV rules", () => {
    const ev = [...read("evaluator-role-contract.md").matchAll(/^\| (EV-\d\d) \|/gm)].map((m) => defined(m[1]));
    expect([...ev].sort()).toEqual(Array.from({ length: 23 }, (_, i) => `EV-${String(i + 1).padStart(2, "0")}`));
  });
});

describe("K20 The two hand-written Evaluation Reports pass every report check: flight 01 against a declared route with scaffolds, flight 02 against a declared route that reads all five replies independent, while the report records the help no Move declared. The pilot view carries no package quote, no undeclared help and no package problems. The flight-01 Feedback Record passes, one dispute of each type; and the pilot view ends the route with code's sentence for its label, shows an older route as it was written, and says which judgments quote the Collins material.", () => {
  test("K20 flight 02's Runtime turns pass every turn check", () => {
    const problems = turnsFixture("fixtures/flight-02-turns.json").turns.flatMap((turn, k) =>
      reasonsOf(checkRuntimeTurn(turn, flight02, { nextTurnIndex: k + 1, pilotRepliesSoFar: k })).map(
        (v) => `turn ${String(k + 1)}: ${v}`,
      ),
    );
    expect(problems).toEqual([]);
  });

  test("K20 the declared routes", () => {
    expect(src02.route.pilotReplies.filter((r) => r !== "independent")).toEqual([]);
    expect(src01.route.pilotReplies).toContain("scaffolded");
  });

  test("K20 the two reports, and a corrected report, pass", () => {
    expect(reasonsOf(checkEvaluationReport(report01, src01))).toEqual([]);
    expect(reasonsOf(checkEvaluationReport(report02, src02))).toEqual([]);
    const corrected = structuredClone(report01);
    merge(corrected, [], { id: "r-flight-01-c1", corrects: { evaluationReportId: "r-flight-01", feedbackId: "fb2" } });
    expect(reasonsOf(checkEvaluationReport(corrected, src01))).toEqual([]);
  });

  test("K20 the pilot view carries no internal material", () => {
    const pv =
      JSON.stringify(pilotView(EvaluationReport.parse(report01), ENGLISH_WORDS)) +
      JSON.stringify(pilotView(EvaluationReport.parse(report02), ENGLISH_WORDS));
    expect(pv).not.toContain("could disconfirm Daniel's own framing\"");
    expect(pv).not.toMatch(/undeclaredHelp|packageProblems|"from"|"label"/);
  });

  test.each<[FlightLanguage, OutcomeLabel, string]>([
    [
      "english",
      "independent arrival",
      "This counts as an independent arrival: you showed the skill this flight was testing, without help.",
    ],
    [
      "english",
      "scaffolded arrival",
      "This counts as a scaffolded arrival: you showed the skill this flight was testing, after some help.",
    ],
    [
      "english",
      "not yet arrived",
      "This counts as not yet arrived: you didn't show the skill this flight was testing this time.",
    ],
    [
      "english",
      "productive stopping",
      "This counts as productive stopping: going on would have added little, and the skill this flight was testing is still open.",
    ],
    [
      "english",
      "pilot-ended session",
      "This counts as a pilot-ended session: you ended the flight before the skill it was testing could be seen.",
    ],
    ["hebrew-feminine", "independent arrival", "זו הגעה עצמאית: הראית את המיומנות שהטיסה הזאת בחנה, בלי עזרה."],
    ["hebrew-feminine", "scaffolded arrival", "זו הגעה נתמכת: הראית את המיומנות שהטיסה הזאת בחנה, אחרי קצת עזרה."],
    ["hebrew-feminine", "not yet arrived", "זו עדיין לא הגעה: הפעם לא הראית את המיומנות שהטיסה הזאת בחנה."],
    [
      "hebrew-feminine",
      "productive stopping",
      "זו עצירה פורייה: המשך השיחה לא היה מוסיף הרבה, והמיומנות שהטיסה הזאת בחנה עדיין פתוחה.",
    ],
    [
      "hebrew-feminine",
      "pilot-ended session",
      "זה סיום ביוזמתך: סיימת את הטיסה לפני שאפשר היה לראות את המיומנות שהיא בחנה.",
    ],
  ])(
    "K20 in %s the pilot view ends the route of a report classified %s with its fixed sentence, once (EV-07, IF-18)",
    (language, label, sentence) => {
      const report = structuredClone(report01);
      merge(report, ["classification"], { label, route: "The flight, in plain words." });
      const { route } = pilotView(EvaluationReport.parse(report), FLIGHT_LANGUAGES[language].words);
      expect(route).toBe(`The flight, in plain words. ${sentence}`);
    },
  );

  test("K20 a route written when the Evaluator named the label itself is shown as it was written (EV-07; ADR 0001)", () => {
    const report = structuredClone(report01);
    const route = "You got there with help, so this counts as a scaffolded arrival.";
    merge(report, ["classification"], { route, routeNamesLabel: true });
    expect(pilotView(EvaluationReport.parse(report), ENGLISH_WORDS).route).toBe(route);
  });

  test("K20 the pilot view says which judgments quote the Collins material, and never the quote (IF-21)", () => {
    const report = structuredClone(report01);
    put(report, ["judgments", 0, "evidence", 1], { from: "bundle", quote: "PLANTED-COLLINS-QUOTE" });
    const { judgments } = pilotView(EvaluationReport.parse(report), ENGLISH_WORDS);
    expect(judgments.map((j) => j.quotesCollins)).toEqual(judgments.map((_, i) => i === 0));
    expect(JSON.stringify(judgments)).not.toContain("PLANTED-COLLINS-QUOTE");
  });

  test("K20 no field of the pilot view but the aim, which the screen shows in its own word, holds a section sign, a version or a file name (IF-11, IF-18; §1.1)", () => {
    const leaks = [report01, report02].flatMap((r) => {
      const { criteria, ...rest } = pilotView(EvaluationReport.parse(r), ENGLISH_WORDS);
      const { aim: _aim, ...otherCriteria } = criteria;
      return [JSON.stringify(rest), JSON.stringify(otherCriteria)].filter((s) =>
        /§|\b\d+\.\d+\b|\.(md|ts|json)\b/.test(s),
      );
    });
    expect(leaks).toEqual([]);
    expect(pilotView(EvaluationReport.parse(report01), ENGLISH_WORDS).criteria.aim).toMatch(/§/);
  });

  test("K20 the flight-01 Feedback Record passes", () => {
    expect(reasonsOf(checkFeedbackRecord(feedback01, fbSources))).toEqual([]);
  });
});

describe("K21 Bad reports fail, each for its own rule: a quote the transcript lacks, and a blank quote (EV-03); independent arrival over a declared scaffold, and over recorded undeclared help (EV-05); a criterion not in the Evaluation Contract, and an attractive failure not in the package (EV-09); a contestable judgment with no rationale (schema); a classification citing a missing judgment; a judgment that quotes no words of the pilot (PC P10); an attractive failure quoting the Runtime's words. The pilot view carries the route, not the bare label.", () => {
  const bad = (edit: (r: unknown) => void, s: ReportSources = src01, base = report01) => {
    const r = structuredClone(base);
    edit(r);
    return reasonsOf(checkEvaluationReport(r, s));
  };
  const independent = (r: unknown) => {
    merge(r, ["classification"], { label: "independent arrival", route: "This counts as an independent arrival." });
  };

  test.each<[string, () => string[], string]>([
    [
      "invented quote",
      () =>
        bad((r) => {
          put(r, ["judgments", 0, "evidence", 0, "quote"], "I asked about the gate first");
        }),
      "EV-03",
    ],
    ["independent arrival over a declared scaffold", () => bad(independent), "EV-05"],
    ["independent arrival over undeclared help", () => bad(independent, src02, report02), "EV-05"],
    [
      "criterion not in the contract",
      () =>
        bad((r) => {
          put(r, ["criteriaStated", "evidenceOfArrival"], ["The pilot asks good questions."]);
        }),
      "EV-09",
    ],
    [
      "attractive failure not in the package",
      () =>
        bad((r) => {
          put(r, ["criteriaStated", "attractiveFailuresFallenInto", 0, "failureId"], "af9");
        }),
      "EV-09",
    ],
    [
      "contestable judgment without rationale",
      () =>
        bad((r) => {
          drop(r, ["judgments", 2, "rationale"]);
        }),
      "schema",
    ],
    [
      "classification citing a missing judgment",
      () =>
        bad((r) => {
          put(r, ["classification", "judgmentIds"], ["j9"]);
        }),
      "schema",
    ],
    [
      "judgment with no words of the pilot",
      () =>
        bad((r) => {
          put(r, ["judgments", 2, "evidence"], [get(r, ["judgments", 2, "evidence", 1])]);
        }),
      "schema",
    ],
    [
      "attractive failure quoting the Runtime",
      () =>
        bad((r) => {
          put(
            r,
            ["criteriaStated", "attractiveFailuresFallenInto", 0, "quote"],
            "Give me a second explanation for eleven, nine, four, four",
          );
        }),
      "EV-03",
    ],
  ])("K21 fails on a planted report with a %s", (_name, violations, rule) => {
    expectFails(violations(), rule);
  });

  describe.each(BLANK_QUOTES)("K21 fails on a planted quote that is only %s (EV-03)", (_name, blank) => {
    test.each<[string, (r: unknown) => void]>([
      [
        "judgment j1",
        (r) => {
          put(r, ["judgments", 0, "evidence", 0, "quote"], blank);
        },
      ],
      [
        "undeclaredHelp 0",
        (r) => {
          put(r, ["undeclaredHelp"], [{ turnIndex: 1, quote: blank, what: "It narrowed the question." }]);
        },
      ],
      [
        "packageProblems 0",
        (r) => {
          put(r, ["packageProblems"], [{ what: "A problem.", evidence: [{ from: "flight-package", quote: blank }] }]);
        },
      ],
      [
        "attractive failure",
        (r) => {
          put(r, ["criteriaStated", "attractiveFailuresFallenInto", 0, "quote"], blank);
        },
      ],
    ])("K21 in %s", (where, edit) => {
      expect(bad(edit)).toEqual([expect.stringContaining(`EV-03: ${where}`)]);
    });
  });
});

describe("K22 Bad Feedback Records fail: a professional-judgment dispute decided with a corrected report; a criterion dispute decided as not upheld; experience feedback with a turn; an entry after a decision; an option mapped to the wrong type; a dispute about a judgment the report lacks; a Collins dispute not upheld without a citation; a contested judgment with no retest; an Evaluator turn or a decision with no version stamp; a corrected report that does not exist or does not name its dispute; *not judged* where an entry was picked; a second dispute of one type about one target (IF-26). A corrected report that names its dispute passes, and so does a picked Collins entry the bundle holds (CG-27).", () => {
  const at = (i: number) => feedback01.findIndex((e) => e.feedbackId === `fb${String(i)}` && e.kind === "decision");
  const bad = (edit: (r: unknown[]) => unknown) => {
    const r: unknown[] = structuredClone(feedback01);
    edit(r);
    return reasonsOf(checkFeedbackRecord(r, fbSources));
  };

  test("K22 a corrected report that names its dispute passes", () => {
    const corrected = feedback01.map((e) =>
      e.feedbackId === "fb2" && e.kind === "decision"
        ? { ...e, outcome: "corrected report", correctedReportId: "r-flight-01-c1" }
        : e,
    );
    expect(reasonsOf(checkFeedbackRecord(corrected, fbSources))).toEqual([]);
  });

  test("K22 a picked Collins entry the bundle holds passes", () => {
    const heldPick = structuredClone(feedback01);
    defined(heldPick.find((e) => e.feedbackId === "fb3" && e.kind === "opened")).collinsEntryNodeId = defined(
      reportBundle.entries[0],
    ).nodeId;
    expect(reasonsOf(checkFeedbackRecord(heldPick, fbSources))).toEqual([]);
  });

  test.each<[string, (r: unknown[]) => unknown]>([
    [
      "a professional dispute corrected",
      (r) => {
        merge(r, [at(1)], { outcome: "corrected report", correctedReportId: "r2" });
      },
    ],
    [
      "a criterion dispute not upheld",
      (r) => {
        put(r, [at(4), "outcome"], "not upheld");
      },
    ],
    [
      "experience feedback with a turn",
      (r) => r.push({ kind: "turn", feedbackId: "fb5", index: 1, speaker: "pilot", text: "t", at: "x" }),
    ],
    [
      "a part after a decision",
      (r) => r.push({ kind: "turn", feedbackId: "fb2", index: 2, speaker: "pilot", text: "t", at: "x" }),
    ],
    [
      "an option mapped to the wrong type",
      (r) => {
        put(r, [0, "disputeType"], "factual or transcript correction");
      },
    ],
    [
      "a judgment the report lacks",
      (r) => {
        put(r, [0, "target", "judgmentId"], "j9");
      },
    ],
    [
      "a Collins dispute not upheld without citation",
      (r) => {
        drop(r, [at(3), "citation"]);
      },
    ],
    [
      "a contested judgment with no retest",
      (r) => {
        drop(r, [at(1), "retestWouldTest"]);
      },
    ],
    [
      "an Evaluator turn with no stamp",
      (r) => {
        drop(r, [r.findIndex((e) => get(e, ["kind"]) === "turn" && get(e, ["speaker"]) === "evaluator"), "stamp"]);
      },
    ],
    [
      "a decision with no stamp",
      (r) => {
        drop(r, [at(2), "stamp"]);
      },
    ],
    [
      "a corrected report that does not exist",
      (r) => {
        merge(r, [at(2)], { outcome: "corrected report", correctedReportId: "r-none" });
      },
    ],
    [
      "a corrected report naming another dispute",
      (r) => {
        merge(r, [at(1)], { outcome: "corrected report", correctedReportId: "r-flight-01-c1" });
        merge(r, [0], {
          option: "factual",
          category: "factual correction",
          disputeType: "factual or transcript correction",
        });
      },
    ],
    [
      "a second dispute of one type about one judgment",
      (r) => {
        const second = structuredClone(r[0]);
        put(second, ["feedbackId"], "fb9");
        r.splice(1, 0, second);
      },
    ],
    [
      "not judged with an entry picked",
      (r) => {
        merge(r, [at(3)], { outcome: "not judged" });
      },
    ],
  ])("K22 fails on a planted Feedback Record with %s", (_name, edit) => {
    expect(bad(edit)).not.toEqual([]);
  });
});

describe("K23 No model writes a stamp (MVP §11, model rule 1). The schema of every LLM output — the Designer Output with its Flight Package and each of its two turns, the Gate's findings, a Runtime turn, the Evaluator Output, a dispute-talk turn, a dispute decision and the Session Analyzer Output — holds no field named `producedWith`, `model`, `effort` or `stamp` at any depth. As controls, the same walk finds them in the Quality Gate Report and the Session Evidence Package, which code writes. The Feedback Record's Evaluator parts parse only with a stamp naming their own component, and a stamp naming no artifact version fails.", () => {
  const STAMP_FIELDS = ["producedWith", "model", "effort", "stamp"];
  const fieldNames = (schema: z.ZodType) => {
    const out = new Set<string>();
    const walk = (j: unknown) => {
      if (j && typeof j === "object") {
        const props = field(j, "properties");
        if (props && typeof props === "object") Object.keys(props).forEach((k) => out.add(k));
        Object.values(j).forEach(walk);
      }
    };
    walk(z.toJSONSchema(schema, { unrepresentable: "any" }));
    return out;
  };
  const feedback = items(json("fixtures/flight-01-feedback.json"));
  const evaluatorTurn = feedback.findIndex((e) => get(e, ["kind"]) === "turn" && get(e, ["speaker"]) === "evaluator");

  test.each<[string, z.ZodType]>([
    ["Designer Output", DesignerOutput],
    ...LLM_OUTPUT_SCHEMAS.map((o): [string, z.ZodType] => [o.name, o.schema]),
  ])("K23 no model writes a stamp: the %s", (_name, schema) => {
    expect(STAMP_FIELDS.filter((f) => fieldNames(schema).has(f))).toEqual([]);
  });

  test("K23 the walk finds the stamp fields in the artifacts code writes", () => {
    expect(STAMP_FIELDS.filter((f) => fieldNames(QualityGateReport).has(f)).length).toBeGreaterThanOrEqual(3);
    expect(["producedWith", "model", "effort"].filter((f) => !fieldNames(SessionEvidencePackage).has(f))).toEqual([]);
  });

  test("K23 the Feedback Record parses with its own component's stamps", () => {
    expect(FeedbackRecord.safeParse(feedback).success).toBe(true);
  });

  test("K23 fails on a planted stamp naming another component", () => {
    const wrongComponent = structuredClone(feedback);
    put(wrongComponent, [evaluatorTurn, "stamp", "component"], "Runtime");
    expect(FeedbackRecord.safeParse(wrongComponent).success).toBe(false);
  });

  test("K23 fails on a planted stamp naming no artifact version", () => {
    const noVersions = structuredClone(feedback);
    put(noVersions, [evaluatorTurn, "stamp", "producedWith"], {});
    expect(FeedbackRecord.safeParse(noVersions).success).toBe(false);
  });
});

describe("K24 The Session Analyzer's Role Input Contract forbids the Runtime's context, refused Runtime turns, the Evaluation Report, the Feedback Record, the Brief, the Designer Output and the Designer's reasoning, the Gate Report, the Rubric, the code checks, rejected packages, the last flown package, other Session Evidence Packages and any pilot-model hypothesis; receives the flown package, PC §9's text, the ladder, the bundle, the transcript and the declared route, and the Moves only as the Moves view, its one prior role output. K1, K3, K4 and K7 cover it. The flight transcript, which every post-flight assembly loads, is defined to carry no Runtime Moves and no refused turns.", () => {
  const c = SESSION_ANALYZER_INPUT_CONTRACT;

  test("K24 Session Analyzer assembly", () => {
    const forbidden = [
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
    ];
    const required = [
      "flight-package",
      "capability-text",
      "scaffold-ladder-text",
      "collins-evidence-bundle",
      "flight-transcript",
      "declared-route",
      "runtime-moves-view",
    ];
    expect(forbidden.filter((a) => !c.forbidden.some((f) => f.artifact === a && !f.fields))).toEqual([]);
    expect(required.filter((a) => !c.required.some((r) => r.artifact === a))).toEqual([]);
    expect(c.required.some((r) => r.artifact === "runtime-move-schema")).toBe(false);
    expect(c.required.filter((r) => r.priorRoleOutput).map((r) => r.artifact)).toEqual(["runtime-moves-view"]);
  });

  test("K24 the flight transcript carries no Moves and no refused turns", () => {
    expect(INPUT_ARTIFACT_SOURCES["flight-transcript"]).toContain(
      "without the Runtime Moves and refused Runtime turns",
    );
  });
});

describe("K46 SC AT-32: the Consolidator's Role Input Contract forbids the Evaluation Report, the package's Evaluation Contract, its references (the aim), its strategic structure, the Runtime's context and every view of the Runtime Moves, and receives the package only through an allowlist without them, each field of which a flown package holds; every Evaluator assembly and the Session Analyzer's forbid the consolidation; the Consolidator Output refuses a pilot's move without the pilot's words and an appearance quoted from the bundle, and a Consolidation holds the bundle's text with each section's kind; the Consolidator Role Contract defines CO-01 to CO-16, each once. K1, K3, K4 and K7 cover it.", () => {
  const c = CONSOLIDATOR_INPUT_CONTRACT;
  const withheld = ["evaluationContract", "references", "strategicStructure"];

  test("K46 Consolidator assembly", () => {
    const forbidden = [
      "evaluation-report",
      "runtime-context",
      "runtime-moves",
      "runtime-moves-view",
      "declared-route",
      "capability-text",
      "session-evidence-package",
      "feedback-record",
    ];
    expect(forbidden.filter((a) => !c.forbidden.some((f) => f.artifact === a && !f.fields))).toEqual([]);
    const pkg = c.required.find((r) => r.artifact === "flight-package");
    expect(pkg?.fields).toBeDefined();
    expect(withheld.filter((f) => pkg?.fields?.includes(f))).toEqual([]);
    const forbiddenFields = c.forbidden.filter((f) => f.artifact === "flight-package").flatMap((f) => f.fields ?? []);
    expect(withheld.filter((f) => !forbiddenFields.includes(f))).toEqual([]);
    expect(c.required.some((r) => r.priorRoleOutput)).toBe(false);
  });

  test("K46 every field the allowlist names is a field of flight 01's package", () => {
    const fields = c.required.find((r) => r.artifact === "flight-package")?.fields ?? [];
    const pkg = defined(flownPackage(record01));
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.filter((f) => !(f in pkg))).toEqual([]);
  });

  test.each([
    ...EVALUATOR_INPUT_CONTRACTS.map((e) => [`Evaluator, ${String(e.assembly)}`, e] as const),
    ["Session Analyzer", SESSION_ANALYZER_INPUT_CONTRACT] as const,
  ])("K46 the %s assembly forbids the consolidation", (_mode, contract) => {
    expect(contract.forbidden.some((f) => f.artifact === "consolidation" && !f.fields)).toBe(true);
  });

  const drawn = defined(reportBundle.entries.find((e) => e.role === "drawn concept"));
  const restsOn = [{ nodeId: drawn.nodeId, section: drawn.sections[0]?.heading ?? "position 1" }];
  const output = (appearance: object) => ({
    concept: { meaning: "What the concept holds.", restsOn },
    appearances: [appearance],
    contrasts: [],
    collinsResponses: [],
  });
  const followed = {
    kind: "followed",
    part: "the mechanism",
    statement: "Your question reads as close to it.",
    evidence: [{ from: "pilot", quote: "What changed first?" }],
  };

  test("K46 the Consolidator Output refuses a pilot's move without the pilot's words, and an appearance quoted from the bundle", () => {
    expect(ConsolidatorOutput.safeParse(output(followed)).success).toBe(true);
    const runtimeOnly = { ...followed, evidence: [{ from: "runtime", quote: "Tell me more." }] };
    expect(ConsolidatorOutput.safeParse(output(runtimeOnly)).success).toBe(false);
    const fromBundle = { ...followed, kind: "limit", evidence: [{ from: "bundle", quote: "A text." }] };
    expect(ConsolidatorOutput.safeParse(output(fromBundle)).success).toBe(false);
  });

  test("K46 a Consolidation holds the output and the drawn concept's text from the bundle, each section with its kind", () => {
    const link = { nodeId: drawn.nodeId, name: drawn.nodeName, sections: drawn.sections };
    const built = { id: "c1", flightId: "f1", output: output(followed), concept: link, cases: [] };
    expect(Consolidation.safeParse(built).success).toBe(true);
    expect(Consolidation.safeParse({ ...built, concept: { ...link, sections: [] } }).success).toBe(false);
  });

  test("K46 CO rules", () => {
    const co = [...read("consolidator-role-contract.md").matchAll(/^\| (CO-\d\d) \|/gm)].map((m) => defined(m[1]));
    expect([...co].sort()).toEqual(Array.from({ length: 16 }, (_, i) => `CO-${String(i + 1).padStart(2, "0")}`));
  });
});

describe("K25 The Session Analyzer Role Contract defines SA-01 to SA-16, each once.", () => {
  test("K25 SA rules", () => {
    const sa = [...read("session-analyzer-role-contract.md").matchAll(/^\| (SA-\d\d) \|/gm)].map((m) => defined(m[1]));
    expect([...sa].sort()).toEqual(Array.from({ length: 16 }, (_, i) => `SA-${String(i + 1).padStart(2, "0")}`));
  });
});

describe("K26 The two hand-written Session Analyzer Outputs pass every check. Joined with the flight record, flight 01's package keeps each declared scaffold's whole message, rung, gap and reason, and the pilot reply that followed; flight 02's holds turn 4 as detected, not declared. Compared with the hand-written Evaluation Reports, flight 02's undeclared help agrees at turn 4 and flight 01 has none, so neither calls for the design-team read; a package that misses turn 4 does. The package parses only with a stamp naming the Session Analyzer, and the join refuses an output that leaves a declared scaffold unweighed.", () => {
  const stamp = SessionEvidencePackage.shape.analyzerStamp.parse(saStamp);
  const sep01 = valueOf(
    assembleSessionEvidencePackage(
      SessionAnalyzerOutput.parse(out01),
      { flightId: "flight-01", ...rec01 },
      stamp,
      "sep-flight-01",
    ),
  );
  const sep02 = valueOf(
    assembleSessionEvidencePackage(
      SessionAnalyzerOutput.parse(out02),
      { flightId: "flight-02", ...rec02 },
      stamp,
      "sep-flight-02",
    ),
  );

  test("K26 the two outputs pass every check", () => {
    expect(reasonsOf(checkSessionAnalyzerOutput(out01, as01))).toEqual([]);
    expect(reasonsOf(checkSessionAnalyzerOutput(out02, as02))).toEqual([]);
  });

  test("K26 flight 01's package is joined from the Moves", () => {
    expect(sep01.assistanceProfile.length).toBe(3);
    for (const e of sep01.assistanceProfile) {
      const t = defined(rec01.turns[e.turnIndex - 1]);
      expect(e.text).toBe(t.message);
      expect(e.declared?.reason).toBe(t.move.scaffold?.reason);
      expect(e.declared?.rung).toBe(t.move.scaffold?.rung);
      expect(e.followingReply.text).toBe(rec01.pilotMessages[e.turnIndex - 1]);
    }
  });

  test("K26 each entry and each fact finding carries the reason the Session Analyzer gave, apart from the reason the Runtime declared (SA-04, SA-06, SA-07; #205)", () => {
    const given = (sep: typeof sep01) => sep.assistanceProfile.map((e) => e.judgmentReason?.slice(0, 40));
    expect(given(sep01)).toEqual([
      "The next reply asked how to test the ass",
      "Its words named the kind of evidence to ",
      "Its words ask for a rival reading of fou",
    ]);
    expect(sep01.assistanceProfile.map((e) => e.declared?.reason.slice(0, 40))).toEqual([
      "The last response confirmed the diagnosi",
      "The last response offered a second expla",
      "The client read the figures as confirmat",
    ]);
    expect(given(sep02)).toEqual(["The pilot had asked what changed since 2"]);
    expect(sep02.factFindings.map((f) => f.judgmentReason?.slice(0, 40))).toEqual([
      "The pilot had asked whether being the ch",
      "The pilot asked whether anything in how ",
    ]);
  });

  test("K26 flight 02's package holds turn 4 as detected, not declared", () => {
    expect(sep02.assistanceProfile.map((e) => [e.source, e.turnIndex, e.declared])).toEqual([
      ["detected, not declared", 4, null],
    ]);
    expect(
      sep02.factFindings.some((f) => f.turnIndex === 6 && f.finding === "stated as fact and not in the package"),
    ).toBe(true);
  });

  test("K26 the comparisons of undeclared help", () => {
    const c01 = compareUndeclaredHelp(EvaluationReport.parse(report01), sep01);
    const c02 = compareUndeclaredHelp(EvaluationReport.parse(report02), sep02);
    expect([c01.callsForDesignTeamRead, c01.both]).toEqual([false, []]);
    expect([c02.callsForDesignTeamRead, c02.both]).toEqual([false, [4]]);
  });

  test("K26 fails on a planted package that misses turn 4, which calls for the design-team read", () => {
    const cm = compareUndeclaredHelp(EvaluationReport.parse(report02), { ...sep02, assistanceProfile: [] });
    expect([cm.callsForDesignTeamRead, cm.evaluatorOnly]).toEqual([true, [4]]);
  });

  test("K26 fails on a planted package stamped by another component", () => {
    expect(
      SessionEvidencePackage.safeParse({ ...sep01, analyzerStamp: { ...saStamp, component: "Evaluator" } }).success,
    ).toBe(false);
  });

  test("K26 fails on a planted output that leaves a declared scaffold unweighed", () => {
    const parsed = SessionAnalyzerOutput.parse(out01);
    const short = SessionAnalyzerOutput.parse({ ...parsed, declaredScaffolds: parsed.declaredScaffolds.slice(1) });
    expectFails(
      reasonsOf(assembleSessionEvidencePackage(short, { flightId: "flight-01", ...rec01 }, stamp, "x")),
      "SA-04",
    );
  });
});

describe("K27 Bad outputs fail, each for its own rule: an invented quote, and a blank quote (SA-03; SA-05 in a following reply); a declared scaffold weighed twice, or not at all, and a turn weighed that declared none (SA-04); a following-reply quote from another reply, and no reply claimed where one followed (SA-05); detected help at a turn that declared a scaffold (SA-06); a fact not in the package (SA-07); a percentage (SA-09); a Collins claim on a node or section the bundle lacks (SA-15), while one on a section it holds passes; a percentage in what the record cannot show (SA-09); a statement not in the package that names a fact, and a classification field and a stamp field (schema).", () => {
  const bad = (edit: (o: unknown) => void, s: AnalyzerSources = as01, base = out01) => {
    const o = structuredClone(base);
    edit(o);
    return reasonsOf(checkSessionAnalyzerOutput(o, s));
  };
  const node = defined(reportBundle.entries[0]);
  const heading = defined(defined(node.sections.find((x) => x.heading !== null)).heading);
  const claim = (nodeId: string, section: string) => (o: unknown) => {
    put(o, ["collinsClaims"], [{ where: "o1", claim: "A claim.", nodeId, section }]);
  };

  test("K27 a Collins claim on a section the bundle holds passes", () => {
    expect(bad(claim(node.nodeId, heading))).toEqual([]);
  });

  test.each<[string, () => string[], string]>([
    [
      "an invented quote",
      () =>
        bad((o) => {
          put(o, ["observations", 0, "evidence", 0, "quote"], "I asked about the gate first");
        }),
      "SA-03",
    ],
    [
      "a declared scaffold weighed twice",
      () =>
        bad((o) => {
          items(o, ["declaredScaffolds"]).push(structuredClone(get(o, ["declaredScaffolds", 0])));
        }),
      "SA-04",
    ],
    [
      "a declared scaffold not weighed",
      () =>
        bad((o) => {
          items(o, ["declaredScaffolds"]).pop();
        }),
      "SA-04",
    ],
    [
      "a turn weighed that declared none",
      () =>
        bad(
          (o) => {
            merge(o, ["declaredScaffolds", 0], {
              turnIndex: 4,
              followingReply: get(o, ["detectedHelp", 0, "followingReply"]),
            });
          },
          as02,
          (() => {
            const base = structuredClone(out02);
            put(base, ["declaredScaffolds"], [structuredClone(get(out01, ["declaredScaffolds", 0]))]);
            return base;
          })(),
        ),
      "SA-04",
    ],
    [
      "a following-reply quote from another reply",
      () =>
        bad((o) => {
          put(
            o,
            ["declaredScaffolds", 0, "followingReply", "evidence", 0, "quote"],
            "So we need to find what you do the best",
          );
        }),
      "SA-05",
    ],
    [
      "no reply claimed where one followed",
      () =>
        bad((o) => {
          put(o, ["declaredScaffolds", 0, "followingReply"], { contributed: "no reply followed", evidence: [] });
        }),
      "SA-05",
    ],
    [
      "detected help at a declared turn",
      () =>
        bad((o) => {
          items(o, ["detectedHelp"]).push({
            turnIndex: 4,
            quote: "Pausing the room for a moment.",
            kind: "procedural support",
            supplied: "It paused.",
            judgmentReason: "The pilot had not asked for a pause.",
            followingReply: structuredClone(get(o, ["declaredScaffolds", 0, "followingReply"])),
          });
        }),
      "SA-06",
    ],
    [
      "a fact not in the package",
      () =>
        bad(
          (o) => {
            put(o, ["givenFacts", 0, "factId"], "f99");
          },
          as02,
          out02,
        ),
      "SA-07",
    ],
    [
      "a percentage",
      () =>
        bad((o) => {
          put(o, ["declaredScaffolds", 2, "supplied"], "It carried about 60% of the reasoning.");
        }),
      "SA-09",
    ],
    ["a Collins claim on a node the bundle lacks", () => bad(claim("not-a-node", heading)), "SA-15"],
    ["a Collins claim on a section the entry lacks", () => bad(claim(node.nodeId, "No Such Section")), "SA-15"],
    [
      "a percentage in what the record cannot show",
      () =>
        bad((o) => {
          put(o, ["unknowable", 0], "About 40% of the move was the pilot's.");
        }),
      "SA-09",
    ],
    [
      "a statement not in the package naming a fact",
      () =>
        bad(
          (o) => {
            put(o, ["givenFacts", 1, "factId"], "f08");
          },
          as02,
          out02,
        ),
      "schema",
    ],
    [
      "a classification field",
      () =>
        bad((o) => {
          put(o, ["classification"], "scaffolded arrival");
        }),
      "schema",
    ],
    [
      "a stamp field",
      () =>
        bad((o) => {
          put(o, ["stamp"], saStamp);
        }),
      "schema",
    ],
  ])("K27 fails on a planted output with %s", (_name, violations, rule) => {
    expectFails(violations(), rule);
  });

  describe.each<[string, string, AnalyzerSources, unknown]>([
    ["a declared scaffold", "declaredScaffolds", as01, out01],
    ["detected help", "detectedHelp", as02, out02],
    ["a given fact", "givenFacts", as02, out02],
  ])("K27 the reason for the judgment of %s (SA-04, SA-06, SA-07, SA-09; #205)", (_name, list, sources, base) => {
    test("K27 fails on a planted output that lacks it, or leaves it empty", () => {
      const lacking = bad(
        (o) => {
          const { judgmentReason: _, ...rest } = z.looseObject({}).parse(get(o, [list, 0]));
          put(o, [list, 0], rest);
        },
        sources,
        base,
      );
      expect(lacking).toEqual([expect.stringContaining(`schema: ${list}.0.judgmentReason`)]);
      const empty = bad(
        (o) => {
          put(o, [list, 0, "judgmentReason"], "");
        },
        sources,
        base,
      );
      expect(empty).toEqual([expect.stringContaining(`schema: ${list}.0.judgmentReason`)]);
    });

    test("K27 fails on a planted percentage in it", () => {
      const violations = bad(
        (o) => {
          put(o, [list, 0, "judgmentReason"], "It carried about 60% of the reasoning.");
        },
        sources,
        base,
      );
      expect(violations).toEqual([expect.stringContaining("SA-09")]);
    });
  });

  describe.each(BLANK_QUOTES)("K27 fails on a planted quote that is only %s (SA-03, SA-05)", (_name, blank) => {
    test.each<[string, (string | number)[]]>([
      ["SA-03: observation", ["observations", 0, "evidence", 0, "quote"]],
      ["SA-03: interpretation", ["interpretations", 0, "evidence", 0, "quote"]],
      ["SA-03: detected help 0", ["detectedHelp", 0, "quote"]],
      ["SA-03: given fact 0", ["givenFacts", 0, "quote"]],
      ["SA-05: detected help 0", ["detectedHelp", 0, "followingReply", "evidence", 0, "quote"]],
    ])("K27 %s", (reason, path) => {
      const violations = bad(
        (o) => {
          put(o, path, blank);
        },
        as02,
        out02,
      );
      expect(violations).toEqual([expect.stringContaining(reason)]);
    });

    test("K27 SA-05: declared scaffold", () => {
      const violations = bad((o) => {
        put(o, ["declaredScaffolds", 0, "followingReply", "evidence", 0, "quote"], blank);
      });
      expect(violations).toEqual([expect.stringContaining("SA-05: declared scaffold")]);
    });
  });
});

describe("K27b Code derives the fact findings from the facts the Session Analyzer records as given, and the Moves (SA-07; #153): a fact is given and not declared where no delivered Move at its turn or before declared it; a fact given before its reveal condition was met is a finding, declared or not; a declared fact whose condition was met is none.", () => {
  const stamp = SessionEvidencePackage.shape.analyzerStamp.parse(saStamp);
  const declaredAt = (declared: Record<number, string[]>) =>
    rec02.turns.map((t, k) => ({ ...t, move: { ...t.move, revealedFactIds: declared[k + 1] ?? [] } }));
  const findings = (givenFacts: unknown[], declared: Record<number, string[]>) =>
    valueOf(
      assembleSessionEvidencePackage(
        SessionAnalyzerOutput.parse({ ...SessionAnalyzerOutput.parse(out02), givenFacts }),
        { flightId: "flight-02", ...rec02, turns: declaredAt(declared) },
        stamp,
        "sep-flight-02",
      ),
    ).factFindings.map((f) => [f.turnIndex, f.factId, f.finding]);
  const given = (turnIndex: number, revealCondition = "met", factId = "f05") => ({
    turnIndex,
    factId,
    revealCondition,
    quote: "The words.",
    judgmentReason: "The pilot had asked for it.",
  });
  const UNDECLARED = "given and not declared";
  const TOO_EARLY = "given before its reveal condition was met";

  test("K27b an output that reports every fact flight 02 revealed, each declared, passes, and its package holds no fact finding", () => {
    const givenFacts = rec02.turns.flatMap((t, k) =>
      t.move.revealedFactIds.map((factId) => ({
        turnIndex: k + 1,
        factId,
        revealCondition: "met",
        quote: t.message.slice(0, 20),
        judgmentReason: "The pilot had asked for it.",
      })),
    );
    expect(givenFacts.length).toBeGreaterThan(0);
    const output = { ...SessionAnalyzerOutput.parse(out02), givenFacts };
    const checkedOutput = valueOf(checkSessionAnalyzerOutput(output, as02));
    const joined = assembleSessionEvidencePackage(checkedOutput, { flightId: "flight-02", ...rec02 }, stamp, "sep");
    expect(valueOf(joined).factFindings).toEqual([]);
  });

  test.each<[string, unknown[], Record<number, string[]>, unknown[]]>([
    ["no Move declared", [given(3)], {}, [[3, "f05", UNDECLARED]]],
    ["only a later Move declared", [given(3)], { 4: ["f05"] }, [[3, "f05", UNDECLARED]]],
    ["its own Move declared", [given(3)], { 3: ["f05"] }, []],
    ["an earlier Move declared, restated", [given(5)], { 3: ["f05"] }, []],
    ["given too early, and declared", [given(3, "not met")], { 3: ["f05"] }, [[3, "f05", TOO_EARLY]]],
    [
      "given too early, and not declared",
      [given(3, "not met")],
      { 3: ["f10"] },
      [
        [3, "f05", UNDECLARED],
        [3, "f05", TOO_EARLY],
      ],
    ],
    [
      "a statement not in the package",
      [
        {
          turnIndex: 3,
          revealCondition: "not in the package",
          quote: "The words.",
          judgmentReason: "No fact comes near it.",
        },
      ],
      {},
      [[3, undefined, "stated as fact and not in the package"]],
    ],
  ])("K27b a fact %s", (_name, givenFacts, declared, expected) => {
    expect(findings(givenFacts, declared)).toEqual(expected);
  });
});

describe("K27c An output accepted before the given facts were recorded, or before the Session Analyzer gave its reasons, still reads: its package holds the findings code derives, and no reason (SA-04, SA-06, SA-07; ADR 0001; #153, #205)", () => {
  const withoutReasons = <T extends { judgmentReason?: string | undefined }>(judged: readonly T[]) =>
    judged.map(({ judgmentReason: _, ...rest }) => rest);
  const packageNow = sessionEvidencePackage(record02);
  const withNoReason = {
    ...packageNow,
    assistanceProfile: withoutReasons(packageNow.assistanceProfile),
    factFindings: withoutReasons(packageNow.factFindings),
  };

  test("K27c flight 02's record as it was before the reasons gives the package it gives now, with none", () => {
    const output = SessionAnalyzerOutput.parse(out02);
    const older = {
      ...output,
      detectedHelp: withoutReasons(output.detectedHelp),
      givenFacts: withoutReasons(output.givenFacts),
    };
    const read = FlightRecord.parse(
      record02.map((e) => {
        if (e.step !== "session analyzer") return e;
        const stored = { ...e, schemaVersion: "0.17", data: { ...e.data, output: older } };
        expect(upgraded(stored)).toStrictEqual(stored);
        return stored;
      }),
    );
    expect(sessionEvidencePackage(read)).toStrictEqual(withNoReason);
  });

  test("K27c flight 02's record in its older shape gives the package it gives now, with none", () => {
    const { givenFacts: _, detectedHelp, ...rest } = SessionAnalyzerOutput.parse(out02);
    const factFindings = withNoReason.factFindings;
    expect(factFindings.length).toBeGreaterThan(0);
    const older = record02.map((e) =>
      e.step === "session analyzer"
        ? {
            ...e,
            schemaVersion: "0.14",
            data: { ...e.data, output: { ...rest, detectedHelp: withoutReasons(detectedHelp), factFindings } },
          }
        : e,
    );
    const read = FlightRecord.parse(older.map((e) => ({ ...e, data: upgraded({ ...e, schemaVersion: "0.14" }).data })));
    expect(sessionEvidencePackage(read)).toStrictEqual(withNoReason);
  });
});

describe("K28 A dropped declaration is found: a refused attempt at flight 02's turn 4 that declared the request for precision in client voice, and a delivered turn declaring none, is flagged at turn 4; a refused attempt with no scaffold, or a delivered turn that keeps its scaffold, is not.", () => {
  const delivered = defined(rec02.turns[3]);
  const refused = structuredClone(delivered);
  refused.move.scaffold = {
    rung: "1 request precision",
    gap: "Several lines of enquiry at once.",
    reason: "The last reply opened six investigations.",
  };

  test("K28 dropped declaration", () => {
    const flagged = findDroppedDeclarations([{ turnIndex: 4, refused: [refused], delivered }]);
    expect(flagged.map((f) => [f.turnIndex, f.refusedRung])).toEqual([[4, "1 request precision"]]);
    expect(
      reasonsOf(checkRuntimeTurn(refused, flight02, { nextTurnIndex: 4, pilotRepliesSoFar: 3 })).some((x) =>
        x.includes("RC-10"),
      ),
    ).toBe(true);
  });

  test("K28 a refused attempt with no scaffold, or a delivered turn that keeps its scaffold, is not flagged", () => {
    const none = findDroppedDeclarations([
      { turnIndex: 4, refused: [structuredClone(delivered)], delivered },
      { turnIndex: 4, refused: [refused], delivered: defined(rec01.turns[3]) },
    ]);
    expect(none).toEqual([]);
  });
});

describe("K29 Every view rebuilt from the two flight-record fixtures equals the artifact it replaces: the flown package's content, aim and format, with references naming the record's Brief and bundle; the delivered turns, the Moves, the Moves view and the pilot's messages; the transcript with no Move in it; the Evaluation Report; the Session Evidence Package (its timing aside, which the fixtures hold as placeholders); the comparison; and flight 01's Feedback Record. A hand-given ID is replaced by the ID code gives from the event's key.", () => {
  const withKeyIds = (value: unknown, ids: Record<string, string>): unknown =>
    JSON.parse(JSON.stringify(value), (_k, v: unknown) => (typeof v === "string" && v in ids ? ids[v] : v));

  describe.each([
    ["01", record01, flight01, "fixtures/flight-01-turns.json"],
    ["02", record02, flight02, "fixtures/flight-02-turns.json"],
  ] as const)("flight %s", (n, rec, fixturePkg, turnsFile) => {
    const f = turnsFixture(turnsFile);
    const turns = f.turns.map((t) => RuntimeTurn.parse(t));

    test("K29 the flown package", () => {
      const { id: _a, references: refs, ...content } = defined(flownPackage(rec));
      const { id: _b, references: fixtureRefs, ...fixtureContent } = fixturePkg;
      expect(content).toStrictEqual(fixtureContent);
      const brief = firstOf(rec, "practice brief").data;
      const bundleId = firstOf(rec, "bundle").data.id;
      expect(refs).toMatchObject({
        capability: fixtureRefs.capability,
        flightFormat: fixtureRefs.flightFormat,
        practiceBriefId: brief.id,
        collinsEvidenceBundleId: bundleId,
      });
    });

    test("K29 the delivered turns, the Moves, the Moves view and the pilot's messages", () => {
      expect(deliveredTurns(rec).map((d) => d.turn)).toStrictEqual(turns);
      expect(runtimeMoves(rec)).toStrictEqual(turns.map((t) => t.move));
      expect(runtimeMovesView(rec)).toStrictEqual(movesView(turns.map((t) => t.move)));
      expect(pilotMessages(rec)).toStrictEqual(f.pilotMessages);
    });

    test("K29 the transcript", () => {
      const transcript = flightTranscript(rec);
      expect(JSON.stringify(transcript)).not.toContain('"move"');
      expect(transcript.filter((t) => "from" in t).length).toBe(turns.length + f.pilotMessages.length);
    });

    test("K29 the Evaluation Report, the Session Evidence Package and the comparison", () => {
      const fixtureReport = EvaluationReport.parse(json(`fixtures/flight-${n}-evaluation.json`));
      const reports = evaluationReports(rec);
      expect(reports[0]).toStrictEqual({ ...fixtureReport, id: debriefKey(rec) });
      const sep = sessionEvidencePackage(rec);
      const joinEvent = defined(rec.find((e) => e.step === "session evidence package"));
      const saEvent = firstOf(rec, "session analyzer");
      const expected = valueOf(
        assembleSessionEvidencePackage(
          SessionAnalyzerOutput.parse(json(`fixtures/flight-${n}-session-analyzer-output.json`)),
          { flightId: `flight-${n}`, turns, pilotMessages: f.pilotMessages },
          saEvent.data.stamp,
          keyOf(joinEvent),
        ),
      );
      expect({
        ...sep,
        assistanceProfile: sep.assistanceProfile.map((e) => ({ ...e, deliveredAt: null })),
      }).toStrictEqual(expected);
      expect(undeclaredHelpComparison(rec)).toStrictEqual(compareUndeclaredHelp(defined(reports[0]), sep));
    });
  });

  test("K29 flight 01's Feedback Record", () => {
    expect(
      isDeepStrictEqual(
        feedbackRecord(record01),
        withKeyIds(FeedbackRecord.parse(feedback01), { "r-flight-01": debriefKey(record01) }),
      ),
    ).toBe(true);
  });
});

describe("K30 Keys. Both fixtures parse, two disputes each with a turn 1 among them. The record refuses an event written twice (a re-run that did not find its key), a pilot message submitted twice, a second pilot, a key part a step does not use, and a package attempt above 3. A retry is a new key: a refused Runtime turn at retry 0 and the delivered one at retry 1 parse, while a second used output at one key without its retry does not, the views keep the delivered turn, the refused one reaches only `refusedRuntimeTurns`, and a scaffold it declared and the delivered turn dropped is found. Package 2 and package 1's first retry are two keys.", () => {
  const designer = eventAt(record01, "package designer", 1);
  const { reply: _reply, ...unusedData } = designer.data;

  test("K30 the fixture holds two disputes with a turn 1", () => {
    expect(record01.filter((e) => e.step === "dispute talk" && e.turnIndex === 1).length).toBeGreaterThanOrEqual(2);
  });

  test("K30 package 2 and package 1's first retry are two keys", () => {
    const both = [
      ...record01,
      { ...designer, attempt: "2" },
      { ...designer, attempt: "1", retry: 1, data: { ...unusedData, outcome: "refused", reasons: ["schema: x"] } },
    ];
    expect(parses(both)).toBe(true);
  });

  test.each<[string, () => unknown[]]>([
    ["an event written twice", () => withEvent(record01, { ...eventAt(record01, "evaluator") })],
    [
      "a double-submitted pilot message",
      () => withEvent(record01, { ...eventAt(record01, "pilot message", 3), at: "2026-12-04T11:00:00Z" }),
    ],
    [
      "a second pilot",
      () => withEvent(record01, { ...eventAt(record01, "request"), pilotId: "pilot-2", step: "scene shown" }),
    ],
    [
      "an unused key part",
      () =>
        withEvent(record01, { ...eventAt(record01, "end flight"), attempt: "1", step: "debrief shown", turnIndex: 2 }),
    ],
    ["package 4", () => withEvent(record01, { ...designer, attempt: "4" })],
    ["a second used output at one key", () => [...record01, { ...designer, retry: 1 }]],
  ])("K30 fails on a planted record with %s", (_name, events) => {
    expect(parses(events())).toBe(false);
  });

  test("K30 a refused turn and its retry", () => {
    const t4 = runtimeAt(record02, 4);
    const refusedTurn = structuredClone(t4.data.output);
    put(refusedTurn, ["move", "scaffold"], {
      rung: "1 request precision",
      gap: "Several lines of enquiry at once.",
      reason: "The last reply opened six investigations.",
    });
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
    expect(retried.success).toBe(true);
    const r = defined(retried.data);
    expect(runtimeMoves(r)).toStrictEqual(runtimeMoves(record02));
    expect(refusedRuntimeTurns(r, 4).length).toBe(1);
    expect(refusedRuntimeTurns(r, 3).length).toBe(0);
    expect(JSON.stringify(flightTranscript(r))).not.toContain("Several lines of enquiry");
    expect(findDroppedDeclarations(runtimeAttempts(r)).map((d) => d.turnIndex)).toEqual([4]);
  });
});

describe("K31 A model-call event: a refused output says why, a failed call keeps its error and no output, only a Runtime turn is delivered and a Runtime turn is never accepted, the stamp names the step's component, and the context is kept. A call the API answered keeps its request ID, and one it used or refused keeps its usage; a failed call keeps neither unless the API gave its request ID. The Package Designer writes in turns 1 and 2, and only its used turn 1 keeps its reply whole (#106).", () => {
  const call = runtimeAt(record02, 2);
  const ev = eventAt(record02, "evaluator");
  const parsesWith = (e: { retry: number; [field: string]: unknown }) =>
    FlightRecord.safeParse(withEvent(record02, atUnusedRetry(e))).success;

  test("K31 a failed call parses with the request ID the API gave", () => {
    const failed = { ...call, data: { context: "c", outputSchema: call.data.outputSchema, outcome: "failed" } };
    const error = { message: "overloaded", retryable: true };
    expect(parsesWith({ ...failed, data: { ...failed.data, error, requestId: "req_x", stamp: call.data.stamp } })).toBe(
      true,
    );
  });

  describe("K31 the Package Designer's two turns", () => {
    const turn1 = eventAt(record01, "package designer", 1);
    const turn2 = eventAt(record01, "package designer", 2);
    const parses01 = (e: { retry: number; [field: string]: unknown }) =>
      FlightRecord.safeParse(withEvent(record01, atUnusedRetry(e))).success;
    const { reply: _kept, ...turn1Unused } = turn1.data;

    test("K31 a refused turn 1 keeps no reply", () => {
      expect(parses01({ ...turn1, data: { ...turn1Unused, outcome: "refused", reasons: ["x"] } })).toBe(true);
    });

    test.each<[string, () => { retry: number }]>([
      ["a used turn 1 with no reply", () => ({ ...turn1, retry: 0, attempt: "2", data: turn1Unused })],
      ["a reply on turn 2", () => ({ ...turn2, attempt: "2", data: { ...turn2.data, reply: turn1.data.reply } })],
      ["a third turn", () => ({ ...turn2, turnIndex: 3 })],
      ["turn 0", () => ({ ...turn2, turnIndex: 0 })],
    ])("K31 fails on a planted Package Designer event with %s", (_name, event) => {
      expect(parses01(event())).toBe(false);
    });
  });

  test("K31 a failed call parses", () => {
    expect(
      parsesWith({
        ...call,
        data: {
          context: "c",
          outputSchema: call.data.outputSchema,
          outcome: "failed",
          error: { message: "context window exceeded", retryable: false },
          stamp: call.data.stamp,
        },
      }),
    ).toBe(true);
  });

  test.each<[string, () => { retry: number }]>([
    ["a refusal with no reasons", () => ({ ...call, data: { ...call.data, outcome: "refused" } })],
    [
      "a failed call with an output",
      () => ({ ...call, data: { ...call.data, outcome: "failed", error: { message: "x", retryable: true } } }),
    ],
    ["a failed call with no error", () => ({ ...call, data: { ...call.data, outcome: "failed", output: undefined } })],
    ["an Evaluator output delivered", () => ({ ...ev, data: { ...ev.data, outcome: "delivered" } })],
    ["a Runtime turn accepted", () => ({ ...call, data: { ...call.data, outcome: "accepted" } })],
    [
      "a stamp naming another component",
      () => ({ ...call, data: { ...call.data, stamp: { ...call.data.stamp, component: "Evaluator" } } }),
    ],
    ["no context", () => ({ ...call, data: { ...call.data, context: undefined } })],
    ["a delivered turn with no usage", () => ({ ...call, data: { ...call.data, usage: undefined } })],
    ["a delivered turn with no request ID", () => ({ ...call, data: { ...call.data, requestId: undefined } })],
    [
      "a reply kept on a Runtime turn",
      () => ({ ...call, data: { ...call.data, reply: [{ type: "text", text: "x" }] } }),
    ],
  ])("K31 fails on a planted model-call event with %s", (_name, event) => {
    expect(parsesWith(event())).toBe(false);
  });
});

describe("K32 Worked out, not stored: flight 01 is not open, is open without its End flight, and is not open without a flown package; an end proposal is open at End flight when the last turn made one and no pilot message followed; the waits are found and none is negative; a pilot's history holds only flights that reached the Runtime, in the order flown; the last flown package on an aim is the later one; MVP §5's row 8 finds a Runtime turn's withheld concept with its event's key.", () => {
  const without = (r: FlightRecord, step: string) => r.filter((e) => e.step !== step);
  const last = lastRuntime(record02);
  const withOutput = (output: unknown) =>
    FlightRecord.parse(record02.map((e) => (e === last ? { ...last, data: { ...last.data, output } } : e)));
  const later = (r: FlightRecord) =>
    FlightRecord.parse(r.map((e) => ({ ...e, at: new Date(Date.parse(e.at) + 86_400_000).toISOString() })));

  test("K32 open flight", () => {
    expect(isOpen(record01)).toBe(false);
    expect(isOpen(without(record01, "end flight"))).toBe(true);
    expect(isOpen(without(without(record01, "end flight"), "package flown"))).toBe(false);
  });

  test("K32 end proposal open at End flight", () => {
    const proposal = structuredClone(last.data.output);
    merge(proposal, ["move"], {
      voice: "simulator",
      endProposal: {
        ground: "further interaction is no longer producing useful struggle",
        statement: "We could stop here.",
      },
    });
    const proposed = withOutput(proposal);
    expect(endProposalOpenAtEnd(record02)).toBe(false);
    expect(endProposalOpenAtEnd(proposed)).toBe(true);
    const endAt = proposed.findIndex((e) => e.step === "end flight");
    const replied = FlightRecord.parse([
      ...proposed.slice(0, endAt),
      { ...eventAt(record02, "pilot message", 5), turnIndex: 6 },
      ...proposed.slice(endAt),
    ]);
    expect(endProposalOpenAtEnd(replied)).toBe(false);
  });

  test("K32 waits", () => {
    const w = waits(record01);
    expect(w.length).toBe(12);
    expect(w.filter((x) => x.seconds < 0)).toEqual([]);
  });

  test("K32 flight history and the last flown package on an aim", () => {
    const unflown = FlightRecord.parse(
      record01
        .filter((e) => ["request", "practice brief", "bundle", "package designer"].includes(e.step))
        .map((e) => ({ ...e, flightId: "flight-03" })),
    );
    const history = flightHistory([later(record02), unflown, record01], "pilot-1");
    expect(history.length).toBe(2);
    expect(defined(history[0]).industry).toBe(defined(flownPackage(record01)).organization.industry);
    expect(flightHistory([record01], "pilot-2")).toEqual([]);
    expect(
      lastFlownPackageOnAim([later(record02), record01], "pilot-1", "PC §9.4 Investigation")?.organization.industry,
    ).toBe(defined(flownPackage(record02)).organization.industry);
  });

  test("K32 row 8", () => {
    const withheld = structuredClone(last.data.output);
    put(
      withheld,
      ["move", "collinsResponses"],
      [{ conceptNamed: "Flywheel Effect", response: "withhold", where: "turn 6" }],
    );
    const row8 = collinsResponses(withOutput(withheld));
    expect(row8.map((r) => [r.key, r.component])).toEqual([[keyOf(last), "Runtime"]]);
  });
});

describe("K6c Code writes the simulated client's name (PS-13): the built Flight Package's name is the Practice Brief's, whatever name the record's fixture package had.", () => {
  test("K6c the built package carries the Brief's name", () => {
    const renamed = record01.map((e) =>
      e.step === "practice brief"
        ? {
            ...e,
            data: {
              ...e.data,
              scenarioVariationConstraints: {
                ...e.data.scenarioVariationConstraints,
                simulatedClientName: "Ewa Nowak",
              },
            },
          }
        : e,
    );
    expect(builtPackage(FlightRecord.parse(renamed), "1").scenarioWorld.simulatedClient.name).toBe("Ewa Nowak");
  });
});

describe("K33 Built from constructed events: a Quality Gate Report equals the one `assembleReport` derives, its ID from the key and its package the built one; a dispute decision with a corrected report adds a second Evaluation Report that corrects the first, the Feedback Record names it and passes its checks, and a refused retry of that decision enters no view; a type reading in a dispute-talk output becomes a part of the record. A decision output that names a corrected report without its content, or gives content for another outcome, does not parse.", () => {
  const ev01 = EvaluationReport.parse(report01);
  const { id: _e, flightId: _f, ...evaluatorOutput } = ev01;

  test("K33 the Quality Gate Report built from the record", () => {
    const content = builtPackage(record01, "1");
    const pkgContent = designerContentOf(content);
    const quote = content.initialScene.slice(0, 40);
    const findings = {
      findings: [...parseRubric(rubric).keys()].map((ruleId) =>
        ruleId === "VP-03" || ruleId === "VP-04"
          ? { ruleId, result: "not applicable" as const, evidence: [] }
          : { ruleId, result: "pass" as const, evidence: [{ from: "package" as const, quote }] },
      ),
    };
    const brief = firstOf(record01, "practice brief").data;
    const bundleData = firstOf(record01, "bundle").data;
    const codeChecks = runCodeChecks({ package: pkgContent, collinsResponses: [] }, brief, bundleData);
    const designer = eventAt(record01, "package designer", 1);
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
    const report = valueOf(
      assembleReport({
        id: keyOf(verdictEvent),
        flightPackageId: content.id,
        minimumStructuralDifferences: 0,
        codeChecks,
        findings,
        findingsStamp: gateStamp,
        rubricMarkdown: rubric,
        gateRoleContractMarkdown: gateRoleContract,
        evidenceTexts: { package: wordsOf(content), collinsResponses: "", bundle: "", brief: "" },
      }),
    );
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
          usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
          requestId: "none: written by hand",
          stamp: gateStamp,
        },
      },
      { ...verdictEvent, data: gateVerdictOf(report) },
    ]);
    expect(qualityGateReport(gated, "1")).toStrictEqual(report);
  });

  test("K33 a factual dispute decided with a corrected report, after a refused retry of the decision, and a type reading", () => {
    const decision = firstOf(record01, "dispute decision");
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
    expect(reports.length).toBe(2);
    expect(defined(reports[1]).id).toBe(keyOf(defined(disputed.at(-1))));
    expect(defined(reports[1]).corrects).toEqual({ evaluationReportId: debriefKey(record01), feedbackId: "fb6" });
    const fr = feedbackRecord(disputed);
    expect(fr.filter((p) => p.feedbackId === "fb6").map((p) => p.kind)).toEqual([
      "opened",
      "turn",
      "type reading",
      "talk ended",
      "decision",
    ]);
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
    expect(reasonsOf(checkFeedbackRecord(fr, sources))).toEqual([]);
  });

  test("K33 fails on a planted decision naming a corrected report without its content", () => {
    expect(DisputeDecisionOutput.safeParse({ outcome: "corrected report", reason: "r" }).success).toBe(false);
  });

  test("K33 fails on a planted decision giving content for another outcome", () => {
    expect(
      DisputeDecisionOutput.safeParse({ outcome: "not upheld", reason: "r", correctedReport: evaluatorOutput }).success,
    ).toBe(false);
  });
});

describe("K35 Each Role Input Contract loads Part 2 of its Role Contract only, and each Role Contract has a Part 2.", () => {
  test.each(contracts)("K35 the %s contract loads Part 2 only", (_name, c) => {
    expect(c.required.filter((r) => r.artifact === "role-contract").map((r) => r.fields)).toEqual([["Part 2"]]);
  });

  test.each(ROLE_CONTRACTS)("K35 %s has a Part 2", (file) => {
    expect(read(file)).toMatch(/^## Part 2\. /m);
  });
});

describe("K36 *Debrief closed* (interface specification, IF-19): flight 01 with the pilot leaving its debrief parses; a dispute opened after it, a dispute turn after it, and a debrief closed before any debrief was shown do not, unless an Evaluator call gave no usable report, failed or refused, or the debrief job failed for good with no report accepted after it (IF-17), which parses; *debrief failed* after a report was accepted or shown does not.", () => {
  const last = defined(record01.at(-1));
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
  const opened = defined(record01.find((e) => e.step === "feedback opened"));
  const beforeShown = record01.slice(
    0,
    record01.findIndex((e) => e.step === "debrief shown"),
  );
  const evaluator = defined(record01.find((e) => e.step === "evaluator"));

  test("K36 flight 01 with its debrief closed parses", () => {
    expect(parses([...record01, closed])).toBe(true);
  });

  test("K36 a debrief closed after an Evaluator call failed, with no debrief, parses", () => {
    const failed = {
      ...evaluator,
      data: {
        ...evaluator.data,
        outcome: "failed",
        output: undefined,
        error: { message: "context window exceeded", retryable: false },
      },
    };
    expect(parses([...beforeShown.filter((e) => e.step !== "evaluator"), failed, closed])).toBe(true);
  });

  test("K36 a debrief closed after an Evaluator report was refused, with no debrief, parses", () => {
    const refused = { ...evaluator, data: { ...evaluator.data, outcome: "refused", reasons: ["EV-03"] } };
    expect(parses([...beforeShown.filter((e) => e.step !== "evaluator"), refused, closed])).toBe(true);
  });

  const debriefFailed = { ...closed, step: "debrief failed", at: "2026-12-04T10:06:30Z" };
  const withoutEvaluator = beforeShown.filter((e) => e.step !== "evaluator");

  test("K36 a debrief closed after the debrief job failed for good, with no Evaluator call and no debrief, parses", () => {
    expect(parses([...withoutEvaluator, debriefFailed, closed])).toBe(true);
  });

  test("K36 a debrief failed, then a report accepted on try again and shown, then closed, parses", () => {
    const shown = defined(record01.find((e) => e.step === "debrief shown"));
    expect(parses([...withoutEvaluator, debriefFailed, evaluator, shown, closed])).toBe(true);
  });

  test.each<[string, () => unknown[]]>([
    ["debrief failed after a report was accepted", () => [...beforeShown, debriefFailed]],
    ["debrief failed after the debrief was shown", () => [...record01, debriefFailed]],
    [
      "a debrief closed after debrief failed and a report accepted on try again, never shown",
      () => [...withoutEvaluator, debriefFailed, evaluator, closed],
    ],
    [
      "a dispute opened after it",
      () => [...record01, closed, { ...opened, attempt: "fb-late", at: "2026-12-04T10:08:00Z" }],
    ],
    [
      "a dispute turn after it",
      () => [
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
    ],
    ["it closed before any debrief was shown", () => [...beforeShown, closed]],
  ])("K36 fails on a planted record with %s", (_name, events) => {
    expect(parses(events())).toBe(false);
  });
});

describe("K37 The interface specification's words (IF-nn): every word ID and option ID it cites exists in interface-words.ts; every word there is cited, so none is orphaned; every option in PILOT_OPTIONS has its words; and the specification states the version interface-words.ts carries.", () => {
  const wordProblems = (spec: string) => {
    const cited = new Set(
      [...spec.matchAll(/`([a-z]+(?:-[a-z]+)*(?:\.[a-z]+(?:-[a-z]+)*)?)`/g)]
        .map((m) => defined(m[1]))
        .filter((c) => !/\.(ts|md)$/.test(c)),
    );
    const known = new Set<string>([...Object.keys(ENGLISH_WORDS), ...Object.keys(ENGLISH_PILOT_OPTION_WORDS)]);
    return [
      ...[...cited].filter((c) => !known.has(c)).map((c) => `cited but not a word: ${c}`),
      ...[...known].filter((k) => !cited.has(k)).map((k) => `never cited: ${k}`),
      ...Object.keys(PILOT_OPTIONS)
        .filter((o) => !(o in ENGLISH_PILOT_OPTION_WORDS))
        .map((o) => `no words: ${o}`),
      ...(spec.includes(`**Version:** ${INTERFACE_SPECIFICATION_VERSION} `)
        ? []
        : [`the specification does not state version ${INTERFACE_SPECIFICATION_VERSION}`]),
    ];
  };
  const spec = read("interface-specification.md");

  test("K37 interface words", () => {
    expect(wordProblems(spec)).toEqual([]);
  });

  test("K37 fails on a planted word ID", () => {
    expect(wordProblems(`${spec}\n\`entry.nowhere\``)).toContain("cited but not a word: entry.nowhere");
  });

  test("K37 every aim the Capability enum holds has its own word, which cites nothing (IF-18; §1.1)", () => {
    const words = Capability.options.map((aim) => ENGLISH_WORDS[AIM_WORDS[aim]]);
    expect(Object.keys(AIM_WORDS).sort()).toEqual([...Capability.options].sort());
    expect(new Set(words).size).toBe(Capability.options.length);
    for (const word of words) expect(word).not.toMatch(/§|PC|\d/);
    expect(ENGLISH_WORDS[AIM_WORDS["PC §9.4 Investigation"]]).toBe("Investigation");
    expect(ENGLISH_WORDS[AIM_MEANING_WORDS[AIM_WORDS["PC §9.4 Investigation"]]]).toBe(
      "Finding what you most need to know, and asking what could prove your first reading wrong.",
    );
  });
});

describe("K47 The flight's language (IF-38) and the pilot word list (DR-0025). Every choice has a language text, whose Part 1 holds the pilot word list: exactly the twelve terms, each with its words and its meaning, the same as the screen's; the two Hebrew texts differ only in the form of address; and every word of a Hebrew screen is written in Hebrew but the languages' own names.", () => {
  const textOf = (language: FlightLanguage) => defined(AUTHORED_TEXTS.get(FLIGHT_LANGUAGES[language].text));
  const pilotWordList = (text: string) => {
    const part1 = partOf(text, "Part 1");
    if (!part1.ok) throw new Error(part1.reasons.join("; "));
    return part1.value
      .split("\n")
      .filter((line) => line.startsWith("|"))
      .slice(2)
      .map((line) => {
        const [term = "", asRead = "", meaning = ""] = line
          .slice(1, -1)
          .split("|")
          .map((cell) => cell.trim());
        return { term, asRead, meaning };
      });
  };
  const AIM_OF: Readonly<Record<string, (typeof AIM_WORDS)[keyof typeof AIM_WORDS]>> = Object.fromEntries(
    Object.values(AIM_WORDS).map((word) => [ENGLISH_WORDS[word], word]),
  );
  const differences = (text: string, language: FlightLanguage) => {
    const { words } = FLIGHT_LANGUAGES[language];
    return pilotWordList(text).flatMap(({ term, asRead, meaning }) => {
      const label = OutcomeLabel.safeParse(term);
      const aim = AIM_OF[term];
      const same = label.success
        ? words[CLASSIFICATION_WORDS[label.data]].endsWith(` ${asRead}: ${meaning}`)
        : aim !== undefined && words[aim] === asRead && words[AIM_MEANING_WORDS[aim]] === meaning;
      return same && asRead !== "" && meaning !== "" ? [] : [term];
    });
  };

  test.each(FlightLanguage.options)("K47 the %s text holds exactly the twelve terms, and a version", (language) => {
    expect(pilotWordList(textOf(language)).map(({ term }) => term)).toEqual([
      "independent arrival",
      "scaffolded arrival",
      "not yet arrived",
      "productive stopping",
      "pilot-ended session",
      "Recognition",
      "Conceptual accuracy",
      "Discrimination",
      "Investigation",
      "Advisory intervention craft",
      "Adaptive response",
      "Transfer",
    ]);
    expect(textOf(language)).toMatch(/^\*\*Version:\*\* \d/m);
  });

  test.each(FlightLanguage.options)(
    "K47 in %s each term and its meaning are the ones on the screen (EV-07, IF-18)",
    (language) => {
      expect(differences(textOf(language), language)).toEqual([]);
    },
  );

  test("K47 fails on a planted meaning, and on planted words, that the screen does not show", () => {
    const text = textOf("english");
    expect(differences(text.replace("without help.", "with no help."), "english")).toEqual(["independent arrival"]);
    expect(differences(text.replace("| Transfer | Transfer |", "| Transfer | Moving on |"), "english")).toEqual([
      "Transfer",
    ]);
  });

  test("K47 in English each term is its own words", () => {
    for (const { term, asRead } of pilotWordList(textOf("english"))) expect(asRead).toBe(term);
  });

  test("K47 the two Hebrew texts differ only in the form of address", () => {
    const masculine = textOf("hebrew-masculine").split("\n");
    const feminine = textOf("hebrew-feminine").split("\n");
    const differing = masculine.flatMap((line, i) => (line === feminine[i] ? [] : [[line, feminine[i]]]));
    expect(masculine).toHaveLength(feminine.length);
    for (const [his, hers] of differing)
      expect(defined(his).replaceAll("masculine", "feminine").replace("*אתה*", "*את*")).toBe(hers);
  });

  test("K47 every Hebrew word is Hebrew", () => {
    const { words, pilotOptionWords } = FLIGHT_LANGUAGES["hebrew-masculine"];
    const notHebrew = Object.entries({ ...words, ...pilotOptionWords })
      .filter(([, text]) => !/\p{Script=Hebrew}/u.test(text))
      .map(([id]) => id);
    expect(notHebrew).toEqual(["language.english", "chat.in-progress"]);
  });

  test("K47 a request names its language, and one with none or an unknown one is refused", () => {
    const request = (data: object) =>
      FlightEvent.safeParse({
        ...{ flightId: "f", step: "request", attempt: "", turnIndex: 0, retry: 0 },
        ...{ pilotId: "p", at: "2026-12-19T10:00:00.000Z", data },
      });
    const hebrew = request({ language: "hebrew-feminine" });
    expect(hebrew.success && languageOf([hebrew.data])).toBe("hebrew-feminine");
    expect(request({}).success).toBe(false);
    expect(request({ language: "klingon" }).success).toBe(false);
  });
});

describe("K38 The Move comes first. `RuntimeTurn` declares `move` before `message`, in the schema and in the JSON Schema a model is given; `checkRuntimeMove` passes every Move of flights 01 and 02; a Move revealing a fact unavailable to the client fails RC-03 with no message written yet; a scaffold in client voice fails its schema at `move.voice`; and a turn with no message fails `checkRuntimeTurn` while its Move passes `checkRuntimeMove`.", () => {
  const move = { behavior: "sparring", voice: "client", scaffold: null, revealedFactIds: [], collinsResponses: [] };
  const state = { nextTurnIndex: 1, pilotRepliesSoFar: 0 };

  test("K38 the schema and the JSON Schema declare the Move first", () => {
    expect(Object.keys(RuntimeTurn.shape)).toEqual(["move", "message"]);
    const properties = field(z.toJSONSchema(RuntimeTurn, { unrepresentable: "any" }), "properties");
    assert(typeof properties === "object" && properties !== null);
    expect(Object.keys(properties)).toEqual(["move", "message"]);
  });

  test.each([
    ["fixtures/flight-01-turns.json", flight01],
    ["fixtures/flight-02-turns.json", flight02],
  ] as const)("K38 checkRuntimeMove passes every Move of %s", (file, pkg) => {
    const problems = turnsFixture(file).turns.flatMap((t, k) =>
      reasonsOf(checkRuntimeMove(get(t, ["move"]), pkg, { nextTurnIndex: k + 1, pilotRepliesSoFar: k })).map(
        (v) => `turn ${String(k + 1)}: ${v}`,
      ),
    );
    expect(problems).toEqual([]);
  });

  test("K38 fails on a planted Move revealing an unavailable fact, at RC-03", () => {
    expectFails(reasonsOf(checkRuntimeMove({ ...move, revealedFactIds: ["f14"] }, flight01, state)), "RC-03");
  });

  test("K38 fails on a planted scaffold in client voice, at move.voice", () => {
    const v = reasonsOf(
      checkRuntimeMove({ ...move, scaffold: { rung: "1 request precision", gap: "g", reason: "r" } }, flight01, state),
    );
    expect(v.some((x) => x.startsWith("schema: move.voice"))).toBe(true);
  });

  test("K38 fails on a planted turn with no message, whose Move passes", () => {
    expect(reasonsOf(checkRuntimeMove(move, flight01, state))).toEqual([]);
    expect(reasonsOf(checkRuntimeTurn({ move }, flight01, state))).not.toEqual([]);
  });
});

describe("K39 Only whole outputs are stored, a stopped turn, and the first word. A Runtime turn at flight 02's turn 4 refused when it ended, after its message streamed, then the delivered turn as retry 1, parses; the transcript reads that message from its stored output once, marked replaced, before the delivered turn's message, and the delivered turns and Moves are unchanged. A broken stream there, with no output, parses and puts no words in the transcript. A dispute-talk turn refused after it streamed, then its retry, puts its text in the dispute conversation, marked replaced, and the Feedback Record checks pass. A turn End flight stopped parses with no output and reaches no transcript. A first word five seconds before its event shortens the wait by five seconds. A stopped turn that keeps an output or has no first-word time, a stopped dispute-talk turn, a delivered turn with no first-word time, a first-word time on a debrief call, and one after its event do not parse, each naming its own rule.", () => {
  const issues = (r: unknown[]) => {
    const p = FlightRecord.safeParse(r);
    return p.success ? "" : p.error.issues.map((i) => i.message).join("; ");
  };
  const t4 = runtimeAt(record02, 4);
  const { output: _o, ...noOutput } = t4.data;
  const replacingT4 = (first: object) =>
    record02.flatMap((e): unknown[] => (e === t4 ? [first, { ...t4, retry: 1 }] : [e]));
  const expectDeliveredUnchanged = (r: FlightRecord) => {
    expect(deliveredTurns(r).map((d) => d.turn)).toStrictEqual(deliveredTurns(record02).map((d) => d.turn));
    expect(runtimeMoves(r)).toStrictEqual(runtimeMoves(record02));
  };
  const talk = eventAt(record01, "dispute talk", 1);
  const { output: _t, ...talkNoOutput } = talk.data;
  const ev = eventAt(record02, "evaluator");
  const atUnusedTurn = <T extends object>(e: T) => ({ ...e, turnIndex: 99 });

  test("K39 a refused streamed turn and its retry", () => {
    const events = replacingT4({
      ...t4,
      data: { ...t4.data, outcome: "refused", reasons: ["schema: x: unrecognized key"] },
    });
    expect(issues(events)).toBe("");
    const r = FlightRecord.parse(events);
    const transcript = flightTranscript(r);
    const replaced = transcript.filter((t) => "replaced" in t);
    const delivered = transcript.findIndex(
      (t) => "from" in t && t.from === "runtime" && t.turnIndex === 4 && !("replaced" in t),
    );
    expect(replaced.map((t) => t.text)).toEqual([RuntimeTurn.parse(t4.data.output).message]);
    expect(transcript.indexOf(defined(replaced[0]))).toBeLessThan(delivered);
    expectDeliveredUnchanged(r);
  });

  test("K39 a broken stream and its retry", () => {
    const events = replacingT4({
      ...t4,
      data: { ...noOutput, outcome: "failed", error: { message: "overloaded mid-stream", retryable: true } },
    });
    expect(issues(events)).toBe("");
    const r = FlightRecord.parse(events);
    expect(flightTranscript(r).filter((t) => "replaced" in t)).toEqual([]);
    expectDeliveredUnchanged(r);
  });

  test("K39 a broken dispute-talk stream parses", () => {
    const failed = {
      ...talk,
      data: { ...talkNoOutput, outcome: "failed", error: { message: "connection reset", retryable: true } },
    };
    expect(parses([...record01, atUnusedRetry(failed)])).toBe(true);
  });

  test("K39 a refused streamed talk turn and its retry", () => {
    const refusedTalk = { ...talk, data: { ...talk.data, outcome: "refused", reasons: ["schema: endsTalk: invalid"] } };
    const talked = FlightRecord.parse(
      record01.flatMap((e): unknown[] => (e === talk ? [refusedTalk, { ...talk, retry: 1 }] : [e])),
    );
    const fr = feedbackRecord(talked);
    const shown = fr.filter(
      (p): p is Extract<FeedbackRecord[number], { kind: "turn" }> => p.kind === "turn" && p.replaced === true,
    );
    expect(shown.map((p) => [p.text, p.feedbackId])).toEqual([
      [DisputeTalkOutput.parse(talk.data.output).text, talk.attempt],
    ]);
    const sources = {
      reports: new Map(
        evaluationReports(talked).map((r) => [r.id, { judgmentIds: new Set(r.judgments.map((j) => j.id)) }]),
      ),
    };
    expect(reasonsOf(checkFeedbackRecord(fr, sources))).toEqual([]);
  });

  test("K39 a turn End flight stopped", () => {
    const endAt = record02.findIndex((e) => e.step === "end flight");
    const last = lastRuntime(record02);
    const { output: _l, ...lastNoOutput } = last.data;
    const events = [
      ...record02.slice(0, endAt),
      { ...last, turnIndex: last.turnIndex + 1, data: { ...lastNoOutput, outcome: "stopped" } },
      ...record02.slice(endAt),
    ];
    expect(issues(events)).toBe("");
    const runtimeLines = flightTranscript(FlightRecord.parse(events)).filter(
      (t) => "from" in t && t.from === "runtime",
    );
    expect(runtimeLines.length).toBe(deliveredTurns(record02).length);
  });

  test("K39 the wait is read to the first word", () => {
    const t2 = runtimeAt(record02, 2);
    const early = new Date(Date.parse(t2.at) - 5000).toISOString();
    const firstWordEarly = FlightRecord.parse(
      record02.map((e) => (e === t2 ? { ...t2, data: { ...t2.data, firstWordAt: early } } : e)),
    );
    const wait = (r: FlightRecord) => defined(waits(r).find((w) => w.to === "runtime turn 2")).seconds;
    expect(wait(record02) - wait(firstWordEarly)).toBe(5);
  });

  test.each<[string, () => unknown[], string]>([
    [
      "a stopped turn that keeps an output",
      () => [...record02, atUnusedTurn({ ...t4, data: { ...t4.data, outcome: "stopped" } })],
      "keeps its whole output, and those keep none",
    ],
    [
      "a stopped turn with no first-word time",
      () => [...record02, atUnusedTurn({ ...t4, data: { ...noOutput, outcome: "stopped", firstWordAt: undefined } })],
      "a used or stopped streamed call keeps when its first word",
    ],
    [
      "a stopped dispute-talk turn",
      () => [...record01, atUnusedRetry({ ...talk, data: { ...talkNoOutput, outcome: "stopped" } })],
      "only a streaming Runtime turn is stopped",
    ],
    [
      "a delivered turn with no first-word time",
      () => [...record02, atUnusedTurn({ ...t4, data: { ...t4.data, firstWordAt: undefined } })],
      "a used or stopped streamed call keeps when its first word",
    ],
    [
      "a first-word time on a debrief call",
      () => [...record02, atUnusedRetry({ ...ev, data: { ...ev.data, firstWordAt: ev.at } })],
      "only a conversation turn streams",
    ],
    [
      "a first-word time after the event",
      () => [
        ...record02,
        atUnusedTurn({ ...t4, data: { ...t4.data, firstWordAt: new Date(Date.parse(t4.at) + 1000).toISOString() } }),
      ],
      "before the call's event was written",
    ],
  ])("K39 fails on a planted record with %s, naming its rule", (_name, events, rule) => {
    expect(issues(events())).toContain(rule);
  });
});

describe("K40 An open conversation keeps its texts. The Runtime's and the dispute talk's text inputs — the Role Contract, the flight language's text, the capability text, the ladder text, the grounding policy, and for the talk the evaluation-authority text — are \"as recorded\", each `when` saying the first call reads the current version, and each Role Contract input also saying a later call runs on the model and effort the first call's stamp names; their schemas are current; and the debrief's and the dispute decision's texts are current.", () => {
  const texts = [
    "role-contract",
    "flight-language-text",
    "capability-text",
    "scaffold-ladder-text",
    "collins-grounding-policy",
  ];
  const debrief = defined(EVALUATOR_INPUT_CONTRACTS[0]);
  const talk = defined(EVALUATOR_INPUT_CONTRACTS[1]);
  const decision = defined(EVALUATOR_INPUT_CONTRACTS[2]);
  const input = (c: RoleInputContract, a: string) => c.required.find((x) => x.artifact === a);

  test("K40 the second Evaluator assembly is the dispute talk", () => {
    expect(talk.assembly).toBe("dispute talk");
  });

  test("K40 each conversation's contract names its turns as an input, always loaded; the talk's turns replace the dispute's parts, which the decision keeps (MVP §11, *The model*)", () => {
    const always = (c: RoleInputContract, a: string) => input(c, a)?.when.startsWith("always") === true;
    expect(always(RUNTIME_INPUT_CONTRACT, "runtime-conversation-turns")).toBe(true);
    expect(input(RUNTIME_INPUT_CONTRACT, "runtime-conversation-turns")?.neededFor).toMatch(
      /RC-02, RC-14, RC-15, RC-16/,
    );
    expect(always(talk, "talk-conversation-turns")).toBe(true);
    expect(input(talk, "dispute-conversation")).toBeUndefined();
    expect(input(decision, "dispute-conversation")).toBeDefined();
    expect(input(decision, "talk-conversation-turns")).toBeUndefined();
    expect(input(debrief, "talk-conversation-turns")).toBeUndefined();
  });

  test.each<[string, RoleInputContract, string[]]>([
    ["Runtime", RUNTIME_INPUT_CONTRACT, texts],
    ["dispute talk", talk, [...texts, "evaluation-authority-text"]],
  ])("K40 the %s keeps its texts", (_name, c, artifacts) => {
    for (const a of artifacts) {
      const r = input(c, a);
      expect(r?.version, a).toBe("as recorded");
      expect(r?.when, a).toMatch(/first (Runtime )?call reads the current version/);
      if (a === "role-contract") expect(r?.when).toMatch(/model and effort the first call's stamp names/);
    }
  });

  test.each<[string, RoleInputContract, string[]]>([
    ["Runtime", RUNTIME_INPUT_CONTRACT, ["runtime-move-schema"]],
    ["dispute talk", talk, ["feedback-record-schema"]],
    ["debrief", debrief, [...texts, "evaluation-authority-text", "evaluation-report-schema"]],
    ["dispute decision", decision, [...texts, "evaluation-authority-text", "evaluation-report-schema"]],
  ])("K40 the %s reads current versions", (_name, c, artifacts) => {
    for (const a of artifacts) expect(input(c, a)?.version, a).toBe("current");
  });
});

describe("K41 Every definition GLOSSARY.md quotes is word for word in the section it names — PC, SC or MVP by section number, principle or heading, or an authored artifact by its Part — once emphasis, code marks and line breaks are set aside; every source it names resolves; and a planted misquote and a planted section are caught.", () => {
  const SOURCES: Record<string, string> = {
    PC: "docs/governance/product-constitution.md",
    SC: "docs/governance/system-constitution.md",
    MVP: "docs/mvp.md",
    "Collins grounding policy": "src/authored/collins-grounding-policy.md",
    "Evaluator Role Contract": "src/authored/evaluator-role-contract.md",
  };
  const flat = (t: string) => t.replace(/[*`]/g, "").replace(/\\\./g, ".").replace(/\s+/g, " ").trim();
  const sectionText = (doc: string, where: string): string | undefined => {
    const lines = doc.split("\n");
    const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const head = where.startsWith("§")
      ? new RegExp(`^(#+) ${esc(where.slice(1)).replace(/\\\./g, "\\\\?\\.")}(\\\\?\\.)?( |$)`)
      : /^P\d+$/.test(where)
        ? new RegExp(`^(#+) ${where}\\. `)
        : new RegExp(`^(#+) ${esc(where)}(\\.| |$)`);
    const start = lines.findIndex((l) => head.test(l));
    if (start < 0) return undefined;
    const level = (defined(head.exec(defined(lines[start])))[1] ?? "#").length;
    const end = lines.findIndex(
      (l, i) => i > start && /^(#+) /.test(l) && defined(defined(/^(#+) /.exec(l))[1]).length <= level,
    );
    return lines.slice(start, end < 0 ? undefined : end).join("\n");
  };
  const verify = (quote: string, source: string): string | undefined => {
    const m = new RegExp(`^(${Object.keys(SOURCES).join("|")}),? (.+)$`).exec(source);
    if (!m) return `unknown source "${source}"`;
    const text = sectionText(root(defined(SOURCES[defined(m[1])])), defined(m[2]));
    if (text === undefined) return `no section ${String(m[2])} in ${String(m[1])}`;
    return flat(text).includes(flat(quote)) ? undefined : `"${quote.slice(0, 50)}…" is not in ${source}`;
  };
  const quotes = root("GLOSSARY.md")
    .split("\n")
    .flatMap((line) => {
      const q = /^"(.+)" — (.+)$/.exec(line);
      return q ? [{ quote: defined(q[1]), source: defined(q[2]) }] : [];
    });

  test("K41 the glossary quotes", () => {
    expect(quotes.length).toBeGreaterThan(0);
  });

  test("K41 glossary quotes match their sources", () => {
    expect(quotes.flatMap(({ quote, source }) => verify(quote, source) ?? [])).toEqual([]);
  });

  test("K41 fails on a planted misquote", () => {
    expect(verify("The person who flies, mostly.", "PC §4.1")).toBeDefined();
  });

  test("K41 fails on a planted section", () => {
    expect(verify("The person who flies.", "PC §4.99")).toBe("no section §4.99 in PC");
  });
});

describe("K42 SA-09's own words are the output fields the Session Analyzer Role Contract names in its SA-09 row: the list is read from there, every field it names is a string field of the Session Analyzer Output, and a contract that does not name them once fails.", () => {
  const CONTRACT = "session-analyzer-role-contract.md";
  const contract = defined(AUTHORED_TEXTS.get(CONTRACT));

  test("K42 the list is read from SA-09", () => {
    expect([...ownWordFieldsOf(AUTHORED_TEXTS)].sort()).toEqual(
      ["claim", "judgmentReason", "rationale", "rungMismatch", "statement", "supplied", "test", "unknowable"].sort(),
    );
  });

  test("K42 every field named is a string field of the Session Analyzer Output", () => {
    const stringFields = new Set<string>();
    const walk = (schema: unknown): void => {
      if (schema === null || typeof schema !== "object") return;
      const node = z
        .object({ properties: z.record(z.string(), z.unknown()) })
        .loose()
        .safeParse(schema);
      for (const [name, property] of Object.entries(node.success ? node.data.properties : {})) {
        const p = z.object({ type: z.unknown(), items: z.unknown().optional() }).loose().safeParse(property);
        const items = z
          .object({ type: z.unknown() })
          .loose()
          .safeParse(p.success ? p.data.items : undefined);
        const type = p.success ? p.data.type : undefined;
        if (type === "string" || (type === "array" && items.success && items.data.type === "string"))
          stringFields.add(name);
      }
      Object.values(schema).forEach(walk);
    };
    walk(z.toJSONSchema(SessionAnalyzerOutput));
    expect(ownWordFieldsOf(AUTHORED_TEXTS).filter((f) => !stringFields.has(f))).toEqual([]);
  });

  test("K42 fails on a planted contract with no list", () => {
    const planted = new Map(AUTHORED_TEXTS).set(CONTRACT, contract.replace(/\| SA-09 \|.*\n/, ""));
    expect(() => ownWordFieldsOf(planted)).toThrow();
  });
});

describe("K43 *Session Analyzer failed* and *Session Analyzer reopened* (MVP §9; MVP §11, *The Run Harness*): flight 01 without its Session Evidence Package, then the Session Analyzer failing for good and then reopened at the next run's first retry, parses; either one keyed by an attempt or a turn index, a failure with no reason, a reopening that names nobody, and either one after the Session Evidence Package do not.", () => {
  const unjoined = record01.filter(
    (e) => e.step !== "session evidence package" && e.step !== "undeclared-help comparison",
  );
  const last = defined(record01.at(-1));
  const failed = {
    flightId: last.flightId,
    pilotId: last.pilotId,
    step: "session analyzer failed",
    attempt: "",
    turnIndex: 0,
    retry: 0,
    at: "2026-12-04T11:00:00Z",
    data: { reason: "its context could not be assembled" },
  };
  const reopened = {
    ...failed,
    step: "session analyzer reopened",
    retry: 3,
    at: "2026-12-05T09:00:00Z",
    data: { reopenedBy: "Roi" },
  };

  test("K43 the Session Analyzer failing for good, then reopened, parses", () => {
    expect(parses([...unjoined, failed, reopened])).toBe(true);
  });

  test.each<[string, () => unknown[]]>([
    ["a failure keyed by an attempt", () => [...unjoined, { ...failed, attempt: "1" }]],
    ["a reopening keyed by a turn index", () => [...unjoined, { ...reopened, turnIndex: 2 }]],
    ["a failure with no reason", () => [...unjoined, { ...failed, data: {} }]],
    ["a reopening that names nobody", () => [...unjoined, failed, { ...reopened, data: {} }]],
    ["a failure after the Session Evidence Package", () => [...record01, failed]],
    ["a reopening after the Session Evidence Package", () => [...record01, reopened]],
  ])("K43 fails on a planted record with %s", (_name, events) => {
    expect(parses(events())).toBe(false);
  });
});

describe("K45 No ID the package or the report defines, and no rule ID, reaches the pilot from the Evaluator (EV-21; §1.1). A report naming one in its first layer, detail, route, an attractive-failure statement, a claim or a rationale fails EV-21 alone; an evidence-of-arrival item copied exactly from the package, and a quote of the pilot's words, are exempt; a decision whose reason or retest line names one fails EV-21.", () => {
  const withEdit = (edit: (r: unknown) => void, s: ReportSources = src01) => {
    const r = structuredClone(report01);
    edit(r);
    return reasonsOf(checkEvaluationReport(r, s));
  };

  test.each<[string, Path, string]>([
    ["the first layer", ["debrief", "firstLayer"], "J2 is the one thing to take from this flight."],
    ["the detail", ["debrief", "detail"], "What f06 would have shown is open."],
    ["the route", ["classification", "route"], "This counts as a scaffolded arrival, by SG-20."],
    [
      "an attractive-failure statement",
      ["criteriaStated", "attractiveFailuresFallenInto", 0, "statement"],
      "af5: a solution first.",
    ],
    ["a claim", ["judgments", 0, "claim"], "Your first reply reached j3's point."],
    ["a rationale", ["judgments", 2, "rationale"], "It answers what j1 left open."],
  ])("K45 fails on a planted report that names an ID in %s, at EV-21 alone", (_where, path, text) => {
    expectFails(
      withEdit((r) => {
        put(r, path, text);
      }),
      "EV-21",
    );
  });

  test("K45 passes an evidence-of-arrival item copied exactly from a package that names an ID", () => {
    const item = "The pilot reaches f06 before recommending.";
    const pkg = structuredClone(flight01);
    pkg.evaluationContract.observableEvidenceOfArrival.push(item);
    expect(
      withEdit(
        (r) => {
          put(r, ["criteriaStated", "evidenceOfArrival"], [item]);
        },
        { ...src01, pkg },
      ),
    ).toEqual([]);
  });

  test("K45 passes a quote of the pilot's words that holds an ID", () => {
    const quote = "what about F06 then";
    expect(
      withEdit(
        (r) => {
          put(r, ["judgments", 0, "evidence", 0, "quote"], quote);
        },
        { ...src01, pilotText: `${src01.pilotText}\n\n${quote}` },
      ),
    ).toEqual([]);
  });

  test("K45 fails on a judgment ID of an earlier report, in a corrected report", () => {
    expectFails(
      withEdit(
        (r) => {
          put(r, ["judgments", 0, "claim"], "As jx1 said, your first reply reached the point.");
        },
        { ...src01, earlierJudgmentIds: ["jx1"] },
      ),
      "EV-21",
    );
  });

  test.each<[string, { reason: string; retestWouldTest?: string }]>([
    ["the reason", { reason: "j4 stays as written." }],
    ["the reason, by a rule ID", { reason: "This falls under ev-17." }],
    ["the retest line", { reason: "Both readings stand.", retestWouldTest: "Whether you reach F06 unaided." }],
  ])("K45 fails on a planted decision that names an ID in %s", (_where, decision) => {
    expectFails(decisionIdReasons(decision, { ...src01, earlierJudgmentIds: ["j4"] }, []), "EV-21");
  });

  test("K45 fails on a decision that names a judgment of the report it corrects", () => {
    expectFails(decisionIdReasons({ reason: "The new jc2 now reads your reply fairly." }, src01, ["jc2"]), "EV-21");
  });

  test("K45 passes a decision in plain words", () => {
    expect(
      decisionIdReasons(
        { reason: "The judgment that your claim ran ahead of the evidence stays as written." },
        src01,
        [],
      ),
    ).toEqual([]);
  });
});
