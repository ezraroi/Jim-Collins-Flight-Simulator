import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { INPUT_ARTIFACT_SOURCES } from "@/authored/role-input-contract.schema";
import type { LlmComponent } from "@/authored/stamp.schema";
import { notOk, ok, type Result } from "./result";

const AUTHORED = join("src", "authored");
const CONSTITUTION_TEXTS = "constitution-texts.md";

export type AuthoredTexts = ReadonlyMap<string, string>;

export function loadAuthoredTexts(root: string = process.cwd()): AuthoredTexts {
  const texts = new Map<string, string>();
  for (const name of readdirSync(join(root, AUTHORED)).filter((n) => n.endsWith(".md")))
    texts.set(name, readFileSync(join(root, AUTHORED, name), "utf8"));
  return texts;
}

export const ROLE_CONTRACT_FILES = {
  "Package Designer": "package-designer-role-contract.md",
  "Package Quality Gate": "package-quality-gate-role-contract.md",
  Runtime: "runtime-role-contract.md",
  Evaluator: "evaluator-role-contract.md",
  "Session Analyzer": "session-analyzer-role-contract.md",
} as const satisfies Record<LlmComponent, string>;

export interface AuthoredText {
  text: string;
  version: string | undefined;
}

export function authoredText(texts: AuthoredTexts, name: string): AuthoredText | undefined {
  const text = texts.get(name);
  if (text === undefined) return undefined;
  return { text, version: /^\*\*Version:\*\*\s*([0-9][0-9.]*)/m.exec(text)?.[1] };
}

export function partOf(text: string, part: string): Result<string> {
  return sectionOf(text, new RegExp(`^## ${escaped(part)}\\.`), `${part} is not in the text`);
}

export function constitutionText(texts: AuthoredTexts, reference: string): AuthoredText | undefined {
  const copy = authoredText(texts, CONSTITUTION_TEXTS);
  const section = /§(\d+\.\d+)/.exec(reference)?.[1];
  if (copy === undefined || section === undefined) return undefined;
  const { text, version } = copy;
  const found = sectionOf(text, new RegExp(`^##? ${escaped(section)}\\\\?\\.? `), `§${section} is not in the text`);
  if (!found.ok) return undefined;
  return { text: found.value, version };
}

export function constitutionSections(texts: AuthoredTexts, references: readonly string[]): AuthoredText | undefined {
  const found = references.map((reference) => constitutionText(texts, reference));
  const [first] = found;
  if (first === undefined || found.some((f) => f === undefined)) return undefined;
  return { version: first.version, text: found.map((f) => f?.text).join("\n\n") };
}

const referencesIn = (source: string) => [...source.matchAll(/§\d+(?:\.\d+)*/g)].map(([section]) => `PC ${section}`);

export const SCAFFOLD_LADDER = referencesIn(INPUT_ARTIFACT_SOURCES["scaffold-ladder-text"]);

const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function sectionOf(text: string, heading: RegExp, missing: string): Result<string> {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return notOk(missing);
  const level = /^#+/.exec(lines[start] ?? "")?.[0].length ?? 2;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => {
    const depth = /^(#+) /.exec(line)?.[1]?.length;
    return line.trim() === "---" || (depth !== undefined && depth <= level);
  });
  return ok([lines[start], ...(end === -1 ? rest : rest.slice(0, end))].join("\n").trim());
}

/**
 * #127: what a model reads of an authored text's rule tables. Each Force cell keeps its force words only,
 * without the citations in parentheses and the *own* marker, which hold the rule's warrant for people. A
 * Read from cell loses its citations the same way; a Role Contract's Read from, which says where people check
 * a rule, is removed whole.
 */
const READ_FROM = "Read from";
const FORCE = "Force";

const cellsOf = (line: string) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");

function withoutCitations(cell: string): string {
  let words = cell;
  for (let before = ""; before !== words;) {
    before = words;
    words = words.replace(/\s*\([^()]*\)/g, "");
  }
  return ` ${words
    .replace(/\bown,\s*/g, "")
    .replace(/\s+/g, " ")
    .trim()} `;
}

export function modelText(text: string, readFrom: "kept" | "removed" = "kept"): string {
  const lines = text.split("\n");
  let columns: string[] = [];
  return lines
    .map((line, i) => {
      if (!line.trimStart().startsWith("|")) return line;
      if (!(lines[i - 1] ?? "").trimStart().startsWith("|")) columns = cellsOf(line).map((c) => c.trim());
      if (!columns.includes(READ_FROM) && !columns.includes(FORCE)) return line;
      const isSeparator = /^\s*\|[\s:|-]+\|\s*$/.test(line);
      const cells = cellsOf(line).flatMap((cell, at) => {
        const column = columns[at];
        if (column === READ_FROM && readFrom === "removed") return [];
        const isCited = column === FORCE || column === READ_FROM;
        if (isCited && !isSeparator && cell.trim() !== column) return [withoutCitations(cell)];
        return [cell];
      });
      return `|${cells.join("|")}|`;
    })
    .join("\n");
}
