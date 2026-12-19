import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import type { z } from "zod/v4";
import { OutcomeLabel } from "@/authored/evaluation-report.schema";
import { FLIGHT_LANGUAGES, FlightLanguage } from "@/authored/flight-languages";
import { Capability } from "@/authored/flight-package.schema";
import { AIM_MEANING_WORDS, AIM_WORDS, CLASSIFICATION_WORDS } from "@/authored/interface-words";
import { RoleInputContract, type InputArtifact } from "@/authored/role-input-contract.schema";
import {
  constitutionSections,
  constitutionText,
  loadAuthoredTexts,
  partOf,
  ROLE_CONTRACT_FILES,
  SCAFFOLD_LADDER,
  type AuthoredTexts,
} from "./authored-texts";
import { assembleContext, continuedContext, type Context, type Source, type Sources } from "./context-assembler";
import { CONSTITUTION_SECTIONS } from "./debrief";
import { modelRequest } from "./generate";
import { modelsOf } from "./models";
import { LLM_OUTPUT_SCHEMAS } from "./output-schemas";
import { file, flightLanguageText, roleContract, variationPolicy } from "./preparation-sources";
import { SCHEMA_SOURCES } from "./schema-sources";

/** #127; MVP §11, *How a request is built* */

type Artifact = z.infer<typeof InputArtifact>;

const TEXTS = loadAuthoredTexts();
const MODELS = modelsOf(TEXTS);

const CONSTITUTION_COPIES: readonly string[] = [
  "capability-text",
  "flight-format-text",
  "scaffold-ladder-text",
  "evaluation-authority-text",
];

const ofSections = (texts: AuthoredTexts, references: readonly string[]): Source | undefined => {
  const found = constitutionSections(texts, references);
  return found === undefined ? undefined : { version: found.version, content: found.text };
};

type Build = (texts: AuthoredTexts, contract: RoleInputContract, aim: string) => Source | undefined;

const AUTHORED_SOURCES: Partial<Record<Artifact, Build>> = {
  "role-contract": (texts, contract) => roleContract(texts, contract.role),
  "force-words": (texts) => file(texts, "force-words.md"),
  "flight-language-text": (texts) => flightLanguageText(texts, "english"),
  "scenario-grammar": (texts) => file(texts, "scenario-grammar.md"),
  "collins-grounding-policy": (texts) => file(texts, "collins-grounding-policy.md"),
  "package-quality-rubric": (texts) => file(texts, "package-quality-rubric.md"),
  "variation-policy": (texts) => variationPolicy(texts),
  "capability-text": (texts, _, aim) => ofSections(texts, [aim]),
  "flight-format-text": (texts, contract) =>
    ofSections(texts, [contract.required.find((r) => r.artifact === "flight-format-text")?.when ?? ""]),
  "scaffold-ladder-text": (texts) => ofSections(texts, SCAFFOLD_LADDER),
  "evaluation-authority-text": (texts) => ofSections(texts, CONSTITUTION_SECTIONS["evaluation-authority-text"]),
  ...Object.fromEntries(
    Object.entries(SCHEMA_SOURCES).map(([artifact, source]): [string, Build] => [artifact, () => source]),
  ),
};

const AUTHORED: ReadonlySet<string> = new Set(Object.keys(AUTHORED_SOURCES));

const CONVERSATIONS: readonly string[] = ["runtime-conversation-turns", "talk-conversation-turns"];

function placeholder(artifact: Artifact, fields: readonly string[] | undefined): Source {
  if (CONVERSATIONS.includes(artifact))
    return { version: "1", content: { turns: [{ role: "user", texts: ["placeholder"] }], replaced: [] } };
  if (fields !== undefined) return { version: "1", content: Object.fromEntries(fields.map((f) => [f, "placeholder"])) };
  return { version: "1", content: "placeholder" };
}

const isAlways = (when: string) => when.startsWith("always");

function sourcesFor(texts: AuthoredTexts, contract: RoleInputContract, aim: string, full: boolean): Sources {
  const sources: Sources = {};
  for (const input of contract.required) {
    if (!full && !isAlways(input.when)) continue;
    const build = AUTHORED_SOURCES[input.artifact];
    const found = build === undefined ? placeholder(input.artifact, input.fields) : build(texts, contract, aim);
    if (found === undefined) throw new Error(`${input.artifact} has no text for the ${contract.role}`);
    sources[input.artifact] = found;
  }
  return sources;
}

const modeOf = (c: RoleInputContract) => (c.assembly === undefined ? c.role : `${c.role}, ${c.assembly}`);

const OUTPUTS: Readonly<Record<string, string>> = {
  "Package Designer, turn 1": "DesignerTurn1Output",
  "Package Designer, turn 2": "DesignerTurn2Output",
  "Package Quality Gate": "GateFindings",
  Runtime: "RuntimeTurn",
  "Evaluator, debrief": "EvaluatorOutput",
  "Evaluator, dispute talk": "DisputeTalkOutput",
  "Evaluator, dispute decision": "DisputeDecisionOutput",
  "Session Analyzer": "SessionAnalyzerOutput",
  Consolidator: "ConsolidatorOutput",
};

async function everyContract(): Promise<RoleInputContract[]> {
  const folder = join(process.cwd(), "src", "authored");
  const found: RoleInputContract[] = [];
  for (const name of readdirSync(folder).filter((n) => n.endsWith("-input-contract.ts"))) {
    const exported: unknown = await import(/* @vite-ignore */ join(folder, name));
    for (const value of typeof exported === "object" && exported !== null ? Object.values(exported) : []) {
      const parsed = RoleInputContract.safeParse(value);
      if (parsed.success && !found.some((c) => modeOf(c) === modeOf(parsed.data))) found.push(parsed.data);
    }
  }
  return found;
}

function contextFor(
  texts: AuthoredTexts,
  contracts: readonly RoleInputContract[],
  contract: RoleInputContract,
  aim: string,
  full: boolean,
): Context {
  const assembled = (c: RoleInputContract) => {
    const built = assembleContext(c, sourcesFor(texts, c, aim, full));
    if (!built.ok) throw new Error(`${modeOf(c)}: ${built.reasons.join("; ")}`);
    return built.value;
  };
  if (!contract.required.some((r) => r.artifact === "designer-conversation-turns")) return assembled(contract);
  const first = contracts.find((c) => modeOf(c) === "Package Designer, turn 1");
  if (first === undefined) throw new Error("the Package Designer has no first turn");
  const continued = continuedContext(contract, assembled(first), {
    "designer-conversation-turns": {
      version: "1",
      content: { turns: [{ role: "assistant", blocks: [{ type: "text", text: "placeholder" }] }] },
    },
    "designer-turn-2-schema": SCHEMA_SOURCES["designer-turn-2-schema"],
  });
  if (!continued.ok) throw new Error(continued.reasons.join("; "));
  return continued.value;
}

interface Scanned {
  artifact: string;
  text: string;
}

const wordsIn = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, v]) => (key === "enum" || key === "const" ? [] : [key, ...wordsIn(v)]));
};

function readable(body: string): string {
  try {
    return wordsIn(JSON.parse(body)).join("\n");
  } catch {
    return body;
  }
}

const TAGGED = /<artifact name="([^"]+)" version="[^"]*">\n([\s\S]*?)\n<\/artifact>/g;

function scanned(request: ReturnType<typeof modelRequest>): Scanned[] {
  const parts: Scanned[] = request.system.map((b) => ({ artifact: "role-contract", text: b.text }));
  for (const message of request.messages)
    for (const b of message.content) {
      if (b.type !== "text") continue;
      for (const [, name, body] of b.text.matchAll(TAGGED))
        if (name !== undefined && body !== undefined && AUTHORED.has(name))
          parts.push({ artifact: name, text: readable(body) });
    }
  parts.push({ artifact: "output schema", text: wordsIn(request.output_config.format.schema).join("\n") });
  return parts;
}

const REFUSED: readonly (readonly [string, RegExp])[] = [
  ["an issue number", /#\d+/g],
  ["the MVP Definition", /\bMVP\b/g],
  ["the System Constitution", /\bSC\b|System Constitution/g],
  ["a file name", /\b[\w-]+(?:\.[\w-]+)*\.(?:ts|md)\b/g],
  ["a check ID", /\bK\d+\b/g],
  ["an acceptance test ID", /\bAT-\d+/g],
];

const UNRESOLVED: readonly (readonly [string, RegExp])[] = [
  ["an open question", /\b[A-Z]{2,4}-OQ-\d+/g],
  ["a decision record", /\bDR-\d+/g],
  ["a principle", /\bP\d{1,2}\b/g],
];

const SECTION = /(\b(?:MVP|SC)\b[^§\n]{0,16})?§\s?(\d+(?:\.\d+)*)/g;
const RULE_ID = /\b(?!AT-|DR-)[A-Z]{2,4}-\d+\b/g;

function headingsIn(parts: readonly Scanned[]): Set<string> {
  const headings = new Set<string>();
  for (const p of parts.filter((p) => CONSTITUTION_COPIES.includes(p.artifact)))
    for (const [, number] of p.text.matchAll(/^#+ (\d+(?:\.\d+)*)\\?\.? /gm))
      if (number !== undefined) headings.add(number);
  return headings;
}

function idsIn(parts: readonly Scanned[]): Set<string> {
  const ids = new Set<string>();
  for (const p of parts)
    for (const [, id] of p.text.matchAll(/^(?:\| *|\*\*)\**([A-Z]{2,4}-\d+)/gm)) if (id !== undefined) ids.add(id);
  return ids;
}

function refusedIn(parts: readonly Scanned[]): string[] {
  const headings = headingsIn(parts);
  const ids = idsIn(parts);
  const found: string[] = [];
  for (const { artifact, text } of parts) {
    const refuse = (what: string, match: string) => found.push(`${artifact}: ${what}: "${match}"`);
    for (const [what, pattern] of REFUSED) for (const [match] of text.matchAll(pattern)) refuse(what, match);
    if (CONSTITUTION_COPIES.includes(artifact)) continue;
    for (const [what, pattern] of UNRESOLVED) for (const [match] of text.matchAll(pattern)) refuse(what, match);
    for (const [match, other, number] of text.matchAll(SECTION))
      if (other === undefined && number !== undefined && !headings.has(number))
        refuse("a section not in the context", match);
    for (const [id] of text.matchAll(RULE_ID)) if (!ids.has(id)) refuse("a rule ID not in the context", id);
  }
  return found;
}

interface Case {
  mode: string;
  aim: string;
  context: "minimal" | "full";
  contract: RoleInputContract;
}

function requestFor(texts: AuthoredTexts, contracts: readonly RoleInputContract[], c: Case) {
  const output = LLM_OUTPUT_SCHEMAS.find((o) => o.name === OUTPUTS[c.mode]);
  if (output === undefined) throw new Error(`no output schema is named for ${c.mode}`);
  const context = contextFor(texts, contracts, c.contract, c.aim, c.context === "full");
  return modelRequest(context, MODELS[c.contract.role], c.contract.role, output.schema);
}

const contracts = await everyContract();
const aims = Capability.options.filter((aim) => constitutionText(TEXTS, aim) !== undefined);
const cases: Case[] = contracts.flatMap((contract) =>
  aims.flatMap((aim) =>
    (["minimal", "full"] as const).map((context) => ({ mode: modeOf(contract), aim, context, contract })),
  ),
);

const rowsOf = (part2: string) =>
  part2
    .split("\n")
    .filter((line) => /^\| [A-Z]{2,4}-\d+ \|/.test(line))
    .map((line) =>
      line
        .slice(1, -1)
        .split("|")
        .map((cell) => cell.trim()),
    );

describe("what a model reads holds no project history and no reference it cannot open (#127)", () => {
  test("every mode of every Role Input Contract has a case, and every output schema is read in one", () => {
    expect(contracts.map(modeOf).sort()).toEqual(Object.keys(OUTPUTS).sort());
    expect(LLM_OUTPUT_SCHEMAS.map((o) => o.name).sort()).toEqual(Object.values(OUTPUTS).sort());
    expect(aims.length).toBeGreaterThan(0);
  });

  test.each(cases)("$mode, $aim, $context context", (c) => {
    const refused = refusedIn(scanned(requestFor(TEXTS, contracts, c)));
    expect(refused, `\n${refused.join("\n")}\n`).toHaveLength(0);
  });

  // IF-38
  test.each(
    FlightLanguage.options.flatMap((language) =>
      contracts.map((contract) => ({ language, mode: modeOf(contract), contract })),
    ),
  )("$language, $mode", ({ language, mode, contract }) => {
    const text = TEXTS.get(FLIGHT_LANGUAGES[language].text) ?? "";
    const texts = new Map([...TEXTS, [FLIGHT_LANGUAGES.english.text, text]]);
    const request = requestFor(texts, contracts, { mode, aim: aims[0] ?? "", context: "full", contract });
    const parts = scanned(request);
    const part1 = partOf(text, "Part 1");
    expect(parts.filter((p) => p.artifact === "flight-language-text").map((p) => p.text)).toEqual([
      part1.ok ? part1.value : "",
    ]);
    const refused = refusedIn(parts);
    expect(refused, `\n${refused.join("\n")}\n`).toHaveLength(0);
  });

  // DR-0025
  const WRITES_FOR_THE_PILOT: Readonly<Record<string, string>> = {
    "Package Designer, turn 1": "DC-27",
    "Package Designer, turn 2": "DC-27",
    Runtime: "RC-23",
    "Evaluator, debrief": "EV-23",
    "Evaluator, dispute talk": "EV-23",
    "Evaluator, dispute decision": "EV-23",
    Consolidator: "CO-16",
  };
  test.each(
    FlightLanguage.options.flatMap((language) =>
      Object.entries(WRITES_FOR_THE_PILOT).map(([mode, rule]) => ({ language, mode, rule })),
    ),
  )("$language, $mode: the context holds the pilot word list, its rule, and $rule, which binds it", (c) => {
    const contract = contracts.find((found) => modeOf(found) === c.mode);
    if (contract === undefined) throw new Error(`no contract for ${c.mode}`);
    const texts = new Map([
      ...TEXTS,
      [FLIGHT_LANGUAGES.english.text, TEXTS.get(FLIGHT_LANGUAGES[c.language].text) ?? ""],
    ]);
    const request = requestFor(texts, contracts, { mode: c.mode, aim: aims[0] ?? "", context: "minimal", contract });
    const sent = scanned(request);
    const language = sent.find((p) => p.artifact === "flight-language-text")?.text ?? "";
    const { words } = FLIGHT_LANGUAGES[c.language];
    for (const id of Object.values(AIM_WORDS))
      expect(language).toContain(`| ${words[id]} | ${words[AIM_MEANING_WORDS[id]]} |`);
    for (const label of OutcomeLabel.options) {
      const [, meaning = "no meaning"] = words[CLASSIFICATION_WORDS[label]].split(": ");
      const row = language.split("\n").find((line) => line.startsWith(`| ${label} |`));
      expect(row?.endsWith(`| ${meaning} |`), label).toBe(true);
    }
    expect(language).toContain(
      "use a term from the list with the meaning it has there, or say the thing in plain words. Never use another working term",
    );
    expect(sent.find((p) => p.artifact === "role-contract")?.text).toMatch(
      new RegExp(`^\\| ${c.rule} \\|.*pilot word list`, "m"),
    );
  });

  test("the rule of the pilot word list is the same in every language", () => {
    const rules = FlightLanguage.options.map(
      (language) => (TEXTS.get(FLIGHT_LANGUAGES[language].text) ?? "").split("**The rule of the pilot word list**")[1],
    );
    expect(rules[0]).toBeDefined();
    expect(new Set(rules).size).toBe(1);
  });

  test.each(Object.entries(ROLE_CONTRACT_FILES))(
    "the %s reads each rule's ID, text and force words, and not its Read from",
    (role, name) => {
      const contract = contracts.find((c) => c.role === role);
      if (contract === undefined) throw new Error(`no contract for the ${role}`);
      const part2 = partOf(TEXTS.get(name) ?? "", "Part 2");
      if (!part2.ok) throw new Error(part2.reasons.join("; "));
      const rows = rowsOf(part2.value);
      expect(rows.length).toBeGreaterThan(0);
      const aim = aims[0] ?? "";
      const system = requestFor(TEXTS, contracts, { mode: modeOf(contract), aim, context: "full", contract })
        .system.map((b) => b.text)
        .join("\n");
      const sent = new Map(rowsOf(system).map(([id, ...cells]) => [id, cells]));
      for (const [id = "", rule, force = ""] of rows) {
        const [sentRule, sentForce, ...more] = sent.get(id) ?? [];
        expect(sentRule).toBe(rule);
        expect(more).toEqual([]);
        expect(sentForce).toMatch(/\b(MUST|SHOULD|MAY)\b/);
        expect(sentForce).not.toMatch(/[()]/);
        if (!force.includes("(")) expect(sentForce).toBe(force.replace(/\bown,\s*/g, ""));
      }
    },
  );

  const withEv03 = (replace: (row: string) => string): AuthoredTexts => {
    const name = ROLE_CONTRACT_FILES.Evaluator;
    const text = TEXTS.get(name) ?? "";
    const row = text.split("\n").find((line) => line.startsWith("| EV-03 |")) ?? "";
    return new Map([...TEXTS, [name, text.replace(row, replace(row))]]);
  };
  const debrief = (texts: AuthoredTexts) => {
    const contract = contracts.find((c) => modeOf(c) === "Evaluator, debrief");
    if (contract === undefined) throw new Error("no Evaluator debrief contract");
    const aim = aims[0] ?? "";
    return requestFor(texts, contracts, { mode: "Evaluator, debrief", aim, context: "minimal", contract });
  };

  test("an issue number in a rule's text is refused, naming the artifact and the text", () => {
    const texts = withEv03((row) => row.replace("| EV-03 | Every judgment", "| EV-03 | Per #37, every judgment"));
    expect(refusedIn(scanned(debrief(texts)))).toContain('role-contract: an issue number: "#37"');
  });

  test("a Force cell reaches the model as its force words only, and a Read from cell not at all", () => {
    const texts = withEv03((row) => {
      const [, id, rule, , readFrom] = row.split("|");
      return `|${id ?? ""}|${rule ?? ""}| own, MUST NOT (FORCE-SENTINEL (nested)) |${readFrom ?? ""} READ-FROM-SENTINEL |`;
    });
    const sent = JSON.stringify(debrief(texts));
    expect(sent).toContain("| MUST NOT |");
    expect(sent).not.toContain("FORCE-SENTINEL");
    expect(sent).not.toContain("READ-FROM-SENTINEL");
  });
});
