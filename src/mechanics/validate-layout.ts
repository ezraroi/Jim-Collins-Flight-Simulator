/**
 * Checks the layout decided in "Where the application lives" (#54) and "One
 * package" (#71; MVP §11): one npm package, its code in four folders under
 * `src/`, and dependencies that run one way.
 *
 * - `src/authored/` imports nothing of ours outside itself, and of libraries
 *   only those it is allowed, so an authored artifact never rests on the code
 *   that runs the product.
 * - `src/mechanics/` imports only `src/authored/` and itself.
 * - `src/app/` and `src/worker/` may import both, and never each other.
 * - No file lies in a folder of `src/` that MVP §11's table does not list: a
 *   folder a tool needs joins the table, with its import rule, first.
 *
 * Each import is resolved to the folder it lands in, whether it is written with
 * the `@/` alias or as a relative path, so the rules hold for both forms.
 *
 * It also checks the one path to a model ("The flight record", #55; MVP §11,
 * model rule 1): no file but `generate()`'s, `src/mechanics/generate.ts`,
 * imports the Anthropic SDK.
 *
 * `src/app/`, `src/worker/` and `generate.ts` do not exist yet, so until they
 * do, their rules are tested only by the planted imports below.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

/** The repository root: the folder the application runs in (MVP §11). */
const ROOT = process.cwd();
const SRC = join(ROOT, "src");

const FOLDERS = ["authored", "mechanics", "app", "worker"] as const;
type Folder = (typeof FOLDERS)[number];

/** The folders of ours each folder may import, itself included. */
const MAY_IMPORT: Record<Folder, Folder[]> = {
  authored: ["authored"],
  mechanics: ["authored", "mechanics"],
  app: ["authored", "mechanics", "app"],
  worker: ["authored", "mechanics", "worker"],
};

/** The only libraries `src/authored/` may import. */
const AUTHORED_PACKAGES = ["zod", "zod/v4", "yaml"];

const SDK = /^@anthropic-ai\//;
const GENERATE = "src/mechanics/generate.ts";

/** Every module a file imports: `from "x"`, `import "x"` and `import("x")`. */
export function importsOf(source: string): string[] {
  const found: string[] = [];
  const patterns = [
    /^\s*(?:import|export)\b[^;]*?\bfrom\s+["']([^"']+)["']/gm,
    /^\s*import\s+["']([^"']+)["']/gm,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const re of patterns) for (const m of source.matchAll(re)) found.push(m[1]!);
  return found;
}

/** The folder of ours a path lies in, `outside` if it lies elsewhere in the repository. */
function folderOf(absolute: string): Folder | "outside" {
  const rel = relative(SRC, absolute);
  if (rel.startsWith("..")) return "outside";
  const top = rel.split(sep)[0] as Folder;
  return FOLDERS.includes(top) ? top : "outside";
}

const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
const exists = (absolute: string) => EXTENSIONS.some((ext) => existsSync(absolute + ext));

/** Where an import lands: a Node built-in, a library, or a file in the repository. */
function targetOf(spec: string, fromFile: string): { kind: "builtin" } | { kind: "package"; name: string } | { kind: "file"; path: string } {
  if (spec.startsWith("node:")) return { kind: "builtin" };
  if (spec.startsWith("@/")) return { kind: "file", path: join(SRC, spec.slice(2)) };
  if (spec.startsWith(".")) return { kind: "file", path: resolve(dirname(fromFile), spec) };
  return { kind: "package", name: spec };
}

/** What is wrong with one import of a file, or nothing. */
export function problemWith(spec: string, fromFile: string): string | undefined {
  const from = folderOf(fromFile);
  if (from === "outside") return undefined;
  const target = targetOf(spec, fromFile);
  if (target.kind === "builtin") return undefined;
  if (target.kind === "package") {
    if (SDK.test(target.name) && relative(ROOT, fromFile) !== GENERATE) return `imports the Anthropic SDK; only ${GENERATE} may`;
    if (from === "authored" && !AUTHORED_PACKAGES.includes(target.name)) return `imports the library ${target.name}; src/authored/ may import only ${AUTHORED_PACKAGES.join(", ")}`;
    return undefined;
  }
  const to = folderOf(target.path);
  if (to === "outside") return `imports ${spec}, outside the four folders of src/`;
  if (!MAY_IMPORT[from].includes(to)) return `imports ${spec}; src/${from}/ may import only ${MAY_IMPORT[from].map((f) => `src/${f}/`).join(" and ")}`;
  if (!exists(target.path)) return `imports ${spec}, which is no file`;
  return undefined;
}

/** Every file under `src/`, of any kind, and the TypeScript among them. */
const allFiles = existsSync(SRC)
  ? readdirSync(SRC, { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile() && !join(d.parentPath, d.name).split(sep).includes("node_modules"))
      .map((d) => join(d.parentPath, d.name))
  : [];
const files = allFiles.filter((f) => /\.(ts|tsx)$/.test(f));
const failures: string[] = [];

/** What is wrong with where a file lies, or nothing. */
export function locationProblem(file: string): string | undefined {
  return folderOf(file) === "outside"
    ? `lies outside the folders MVP §11's table lists (${FOLDERS.map((f) => `src/${f}/`).join(", ")}); add its folder to the table, with its import rule, first`
    : undefined;
}

for (const file of allFiles) {
  const where = locationProblem(file);
  if (where) failures.push(`${relative(ROOT, file)} ${where}`);
}
for (const file of files) {
  for (const spec of importsOf(readFileSync(file, "utf8"))) {
    const problem = problemWith(spec, file);
    if (problem) failures.push(`${relative(ROOT, file)} ${problem}`);
  }
}

// The check must fail on what it exists to catch: one or more planted imports for each rule.
const planted: [Folder, string, string][] = [
  ["authored", "x.ts", `import { loadCollins } from "@/mechanics/collins";`],
  ["authored", "x.ts", `import { selectPractice } from "../mechanics/select-practice";`],
  ["authored", "x.ts", `const m = await import("./select-practice");`],
  ["authored", "x.ts", `import { NextResponse } from "next/server";`],
  ["mechanics", "x.ts", `import Page from "@/app/page";`],
  ["mechanics", "x.ts", `import { run } from "../worker/run";`],
  ["app", "page.tsx", `import { run } from "@/worker/run";`],
  ["worker", "run.ts", `import Page from "../app/page";`],
  ["mechanics", "x.ts", `import Anthropic from "@anthropic-ai/sdk";`],
];
const missed = planted.filter(([folder, name, line]) => importsOf(line).every((spec) => !problemWith(spec, join(SRC, folder, name))));
for (const [folder, name, line] of missed) failures.push(`a planted import passed in src/${folder}/${name}: ${line}`);
const plantedFiles = ["components/ui/button.tsx", "lib/utils.ts", "db/schema.ts", "x.ts"];
const unflagged = plantedFiles.filter((f) => !locationProblem(join(SRC, f)));
for (const f of unflagged) failures.push(`a planted file outside the table passed: src/${f}`);
if (locationProblem(join(SRC, "worker", "run.ts"))) failures.push("a file in a listed folder was refused: src/worker/run.ts");
// And must pass what is allowed.
const allowed: [Folder, string, string][] = [
  ["authored", "x.ts", `import { z } from "zod/v4";`],
  ["mechanics", "x.ts", `import { FlightPackage } from "@/authored/flight-package.schema";`],
  ["mechanics", "x.ts", `import { FlightPackage } from "../authored/flight-package.schema";`],
  ["mechanics", "generate.ts", `import Anthropic from "@anthropic-ai/sdk";`],
];
const refused = allowed.filter(([folder, name, line]) => importsOf(line).some((spec) => problemWith(spec, join(SRC, folder, name))));
for (const [folder, name, line] of refused) failures.push(`an allowed import was refused in src/${folder}/${name}: ${line}`);

if (failures.length) {
  for (const f of failures) console.log(`FAIL ${f}`);
  process.exit(1);
}
const count = (folder: Folder) => files.filter((f) => folderOf(f) === folder).length;
const present = FOLDERS.filter((f) => count(f) > 0);
const absent = FOLDERS.filter((f) => count(f) === 0);
console.log(`PASS each folder imports only what it may — ${present.map((f) => `src/${f}/ ${count(f)} files`).join(", ")}; ${planted.length - 1} planted imports caught, ${allowed.length} allowed imports passed`);
console.log(`PASS every file under src/ lies in a folder the table lists — ${allFiles.length} files; ${plantedFiles.length} planted files outside it caught`);
console.log(`PASS no file but ${GENERATE} imports the Anthropic SDK — ${files.some((f) => relative(ROOT, f) === GENERATE) ? "" : "none does yet, since generate() is not built; "}the planted import is caught`);
if (absent.length) console.log(`NOTE ${absent.map((f) => `src/${f}/`).join(" and ")} hold no files yet, so their rules are tested by planted imports only`);
