import { existsSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

export const ROOT = process.cwd();
export const SRC = join(ROOT, "src");

const FOLDERS = ["authored", "mechanics", "app", "worker", "back-office", "components", "lib"] as const;
export type Folder = (typeof FOLDERS)[number];

const MAY_IMPORT: Record<Folder, Folder[]> = {
  authored: ["authored"],
  mechanics: ["authored", "mechanics"],
  app: ["authored", "mechanics", "app", "components", "lib"],
  worker: ["authored", "mechanics", "worker"],
  "back-office": ["authored", "mechanics", "back-office", "components", "lib"],
  components: ["components", "lib"],
  lib: ["lib"],
};

const AUTHORED_PACKAGES = ["zod", "zod/v4", "yaml"];

const SDK = /^@anthropic-ai\//;
export const GENERATE = "src/mechanics/generate.ts";
const AGENT_SDK = /^@anthropic-ai\/claude-agent-sdk(\/|$)/;
export const CLAUDE_SUBSCRIPTION = "src/mechanics/claude-subscription.ts";

export function importsOf(source: string): string[] {
  const found: string[] = [];
  const patterns = [
    /^\s*(?:import|export)\b[^;]*?\bfrom\s+["']([^"']+)["']/gm,
    /^\s*import\s+["']([^"']+)["']/gm,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const re of patterns) for (const m of source.matchAll(re)) if (m[1] !== undefined) found.push(m[1]);
  return found;
}

const isFolder = (name: string | undefined): name is Folder => FOLDERS.some((f) => f === name);

function folderOf(absolute: string): Folder | "outside" {
  const rel = relative(SRC, absolute);
  if (rel.startsWith("..")) return "outside";
  const top = rel.split(sep)[0];
  return isFolder(top) ? top : "outside";
}

const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
const exists = (absolute: string) => EXTENSIONS.some((ext) => existsSync(absolute + ext));

function targetOf(
  spec: string,
  fromFile: string,
): { kind: "builtin" } | { kind: "package"; name: string } | { kind: "file"; path: string } {
  if (spec.startsWith("node:")) return { kind: "builtin" };
  if (spec.startsWith("@/")) return { kind: "file", path: join(SRC, spec.slice(2)) };
  if (spec.startsWith(".")) return { kind: "file", path: resolve(dirname(fromFile), spec) };
  return { kind: "package", name: spec };
}

export function problemWith(spec: string, fromFile: string): string | undefined {
  const from = folderOf(fromFile);
  if (from === "outside") return undefined;
  const target = targetOf(spec, fromFile);
  if (target.kind === "builtin") return undefined;
  if (target.kind === "package") {
    if (AGENT_SDK.test(target.name))
      return relative(ROOT, fromFile) === CLAUDE_SUBSCRIPTION
        ? undefined
        : `imports the Claude Agent SDK; only ${CLAUDE_SUBSCRIPTION} may`;
    if (SDK.test(target.name) && relative(ROOT, fromFile) !== GENERATE)
      return `imports the Anthropic SDK; only ${GENERATE} may`;
    if (from === "authored" && !AUTHORED_PACKAGES.includes(target.name))
      return `imports the library ${target.name}; src/authored/ may import only ${AUTHORED_PACKAGES.join(", ")}`;
    return undefined;
  }
  const to = folderOf(target.path);
  if (to === "outside") return `imports ${spec}, outside the folders of src/ MVP §11's table lists`;
  if (!MAY_IMPORT[from].includes(to))
    return `imports ${spec}; src/${from}/ may import only ${MAY_IMPORT[from].map((f) => `src/${f}/`).join(" and ")}`;
  if (!exists(target.path)) return `imports ${spec}, which is no file`;
  return undefined;
}

export function locationProblem(file: string): string | undefined {
  return folderOf(file) === "outside"
    ? `lies outside the folders MVP §11's table lists (${FOLDERS.map((f) => `src/${f}/`).join(", ")}); add its folder to the table, with its import rule, first`
    : undefined;
}

export function filesUnderSrc(): string[] {
  return existsSync(SRC)
    ? readdirSync(SRC, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile() && !join(d.parentPath, d.name).split(sep).includes("node_modules"))
        .map((d) => join(d.parentPath, d.name))
    : [];
}
