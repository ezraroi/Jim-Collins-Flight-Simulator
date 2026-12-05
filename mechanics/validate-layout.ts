/**
 * Checks the layout decided in "Where the application lives" (#54; MVP §11):
 * the `authored/` folder depends on nothing outside itself. Every import in a
 * TypeScript file there is another file in that folder, a Node built-in, or one
 * of the libraries it declares.
 *
 * Dependencies run one way — the application shell imports `mechanics/` and
 * the `authored/` folder, and `mechanics/` imports the `authored/` folder —
 * so an authored artifact never rests on the code that runs the product.
 *
 * It also checks the one path to a model ("The flight record", #55; MVP §11,
 * model rule 1): no file but `generate()`'s, `generate.ts` in `mechanics/`,
 * imports the Anthropic SDK. No `generate()` exists yet, so until it does this
 * half passes without testing anything but its planted import.
 */
import { readdirSync, readFileSync } from "node:fs";

const AUTHORED = new URL("../authored/", import.meta.url);
const ALLOWED_PACKAGES = ["zod", "zod/v4", "yaml"];

const files = readdirSync(AUTHORED).filter((f) => f.endsWith(".ts"));
const local = new Set(files.map((f) => f.slice(0, -3)));
const failures: string[] = [];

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

export function outsideImports(source: string, localFiles: Set<string>): string[] {
  return importsOf(source).filter((spec) => {
    if (spec.startsWith("node:")) return false;
    if (ALLOWED_PACKAGES.includes(spec)) return false;
    if (spec.startsWith("./") && !spec.slice(2).includes("/")) return !localFiles.has(spec.slice(2).replace(/\.(ts|js)$/, ""));
    return true;
  });
}

for (const file of files) {
  for (const spec of outsideImports(readFileSync(new URL(file, AUTHORED), "utf8"), local)) failures.push(`${file} imports ${spec}`);
}

// The check must fail on what it exists to catch.
const planted = [
  `import { loadCollins } from "mechanics/collins";`,
  `import { selectPractice } from "../mechanics/select-practice";`,
  `const m = await import("./select-practice");`,
];
for (const line of planted) if (outsideImports(line, local).length === 0) failures.push(`a planted import passed: ${line}`);

// The one path to a model: only generate.ts imports the Anthropic SDK.
const SDK = /^@anthropic-ai\//;
const GENERATE = "mechanics/generate.ts";
const importsSdk = (source: string) => importsOf(source).some((spec) => SDK.test(spec));
const codeFiles = (folder: string) => readdirSync(new URL(`../${folder}/`, import.meta.url), { recursive: true, encoding: "utf8" })
  .filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes("node_modules"))
  .map((f) => `${folder}/${f}`);
const sdkFiles = ["authored", "mechanics"].flatMap(codeFiles).filter((f) => f !== GENERATE && importsSdk(readFileSync(new URL(`../${f}`, import.meta.url), "utf8")));
for (const f of sdkFiles) failures.push(`${f} imports the Anthropic SDK; only ${GENERATE} may`);
if (!importsSdk(`import Anthropic from "@anthropic-ai/sdk";`)) failures.push("a planted SDK import passed");

if (failures.length) {
  for (const f of failures) console.log(`FAIL ${f}`);
  process.exit(1);
}
console.log(`PASS the authored/ folder imports nothing outside itself — ${files.length} files; ${planted.length} planted imports caught`);
console.log(`PASS no file but ${GENERATE} imports the Anthropic SDK — none does yet, since generate() is not built; the planted import is caught`);
