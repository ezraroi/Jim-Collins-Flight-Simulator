/**
 * Rebuilds the product's copy of the Collins graph from a markdown export of
 * the AnyType JIM COLLINS space, and the Atlas from the copy.
 *
 *   npm run refresh-collins -- <export folder> <version> [<export date, YYYY-MM-DD>]
 *
 * One pass, by hand. It copies; it never summarizes or rewrites. If any link
 * points at a missing node, or a node has an unknown type, it writes nothing.
 */
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parse as parseYaml } from "yaml";
import { renderAtlas } from "./collins-atlas";
import {
  COLLINS_SCHEMA_VERSION,
  CollinsLink,
  CollinsManifest,
  CollinsNode,
  NodeType,
  type LinkRole,
  type Section,
  type SectionKind,
} from "./collins.schema";

const [exportDir, versionArg, dateArg] = process.argv.slice(2);
const stamp = /^Anytype\.(\d{4})(\d{2})(\d{2})\./.exec(basename(exportDir ?? ""));
const exportDate = dateArg ?? (stamp ? stamp.slice(1, 4).join("-") : undefined);
if (!exportDir || !/^\d+$/.test(versionArg ?? "") || !exportDate) {
  console.error("usage: npm run refresh-collins -- <export folder> <version> [<export date, YYYY-MM-DD>]");
  process.exit(1);
}

/**
 * SC §8.7's relationship role, worked out from the node types at the two ends.
 * A link between two cases is the one exception: see matchedPair below.
 */
const ROLES: Record<string, LinkRole> = {
  "Case Study>Concept": "demonstrates",
  "Case Study>Case Study": "matched pair",
  "Case Study>Article": "appears in",
  "Tool>Concept": "operationalizes",
  "Concept>Stage": "belongs to",
  "Concept>Concept": "adjacent concept",
};

const HEADING = /^(#{1,6})[ \t]+(\S.*?)[ \t]*$/;
/** A heading without its number and emphasis marks, for matching only. */
const plain = (heading: string) =>
  heading
    .replace(/[*_]/g, "")
    .replace(/^\d+\.\s*/, "")
    .trim()
    .toLowerCase();

/** The fixed table: a section's kind from its node type and heading. No judgment. */
function classify(type: NodeType, sections: Omit<Section, "kind">[]): Section[] {
  let sourceBelow = 0; // inside a Concept's excerpts: the level that ends them
  let inArticle = false;
  return sections.map((s) => {
    const name = s.heading === null ? null : plain(s.heading);
    let kind: SectionKind;
    if (type === "Case Study" || type === "Stage") kind = "generated report";
    else if (type === "Tool") kind = "source text";
    else if (type === "Concept") {
      if (name?.startsWith("excerpts from")) sourceBelow = s.level;
      else if (sourceBelow && s.level <= sourceBelow) sourceBelow = 0;
      kind = sourceBelow ? "source text" : "generated report";
    } else {
      if (name === "article") inArticle = true;
      kind = inArticle ? "source text" : name === "concepts" ? "generated report" : "not classified";
    }
    return { ...s, kind };
  });
}

function splitBody(body: string): { name: string | undefined; sections: Omit<Section, "kind">[] } {
  const lines = body.split("\n");
  const first = lines.findIndex((l) => l.trim() !== "");
  const title = HEADING.exec(lines[first] ?? "");
  const name = title?.[1] === "#" ? title[2] : undefined;
  const sections: Omit<Section, "kind">[] = [];
  let current: { heading: string | null; level: number; lines: string[] } = { heading: null, level: 0, lines: [] };
  const close = () => {
    const text = current.lines.join("\n");
    if (current.heading !== null || text.trim() !== "")
      sections.push({ heading: current.heading, level: current.level, text });
  };
  for (const line of lines.slice(name ? first + 1 : 0)) {
    const h = HEADING.exec(line);
    if (h?.[1] !== undefined && h[2] !== undefined) {
      close();
      current = { heading: h[2], level: h[1].length, lines: [] };
    } else current.lines.push(line);
  }
  close();
  return { name, sections };
}

const list = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : typeof value === "string"
      ? [value]
      : [];
const mdOnly = (value: unknown) => list(value).filter((v) => v.endsWith(".md"));
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

// --- read ---
const errors: string[] = [];
const raw = readdirSync(exportDir)
  .filter((f) => f.endsWith(".md"))
  .sort()
  .map((file) => {
    const text = readFileSync(join(exportDir, file), "utf8");
    const fm = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*\n?([\s\S]*)$/.exec(text);
    if (!fm) errors.push(`${file}: no front matter`);
    const parsed: unknown = fm?.[1] !== undefined ? parseYaml(fm[1]) : {};
    const meta = isRecord(parsed) ? parsed : {};
    const type = NodeType.safeParse(list(meta["Object type"])[0]);
    if (!type.success) errors.push(`${file}: unknown node type "${String(list(meta["Object type"])[0])}"`);
    const { name, sections } = splitBody(fm?.[2] ?? "");
    if (!name) errors.push(`${file}: no name`);
    const id = typeof meta.id === "string" ? meta.id : undefined;
    if (id === undefined) errors.push(`${file}: no id`);
    return { file, meta, id, type: type.data, name, sections };
  });

const idOf = new Map(raw.map((r) => [r.file, r.id]));
const typeOf = new Map(raw.map((r) => [r.file, r.type]));
const resolve = (from: string, target: string) => {
  const id = idOf.get(target);
  if (id === undefined) errors.push(`${from}: link to a missing node "${target}"`);
  return id;
};

// --- build ---
const nodes: CollinsNode[] = [];
const links: CollinsLink[] = [];
for (const r of raw) {
  if (!r.type || !r.name || r.id === undefined) continue;
  const text = (key: string) => {
    const value = r.meta[key];
    return typeof value === "string" ? value : undefined;
  };
  const candidate = {
    id: r.id,
    name: r.name,
    type: r.type,
    slug: r.file,
    tags: list(r.meta.Tag),
    direction: text("Direction"),
    action: text("Action"),
    caseType: text("Case Type"),
    stageIds: mdOnly(r.meta.Stage).map((t) => resolve(r.file, t)),
    sections: classify(r.type, r.sections),
  };
  const node = CollinsNode.safeParse(candidate);
  if (node.success) nodes.push({ ...candidate, direction: node.data.direction, stageIds: node.data.stageIds });
  else errors.push(`${r.file}: ${node.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  for (const target of mdOnly(r.meta.Links)) {
    const toType = typeOf.get(target);
    const to = resolve(r.file, target);
    if (toType && to !== undefined)
      links.push({
        from: r.id,
        to,
        fromType: r.type,
        toType,
        role: ROLES[`${r.type}>${toType}`] ?? null,
      });
  }
}

/**
 * A link between two cases is a matched pair only where one of the two names
 * the other on a line that says "matched pair". The graph also links cases that
 * are merely related, and a case whose line says it has no matched pair.
 */
const slugOf = new Map(nodes.map((n) => [n.id, n.slug]));
const pairLines = new Map(
  nodes.map((n) => [n.id, n.sections.flatMap((s) => s.text.split("\n")).filter((l) => /matched[- ]pair/i.test(l))]),
);
const namesAsPair = (a: string, b: string) => {
  const slug = slugOf.get(b);
  return slug !== undefined && (pairLines.get(a) ?? []).some((line) => line.includes(slug));
};
for (const link of links) {
  if (link.role === "matched pair" && !namesAsPair(link.from, link.to) && !namesAsPair(link.to, link.from))
    link.role = null;
}

const parsedManifest = CollinsManifest.safeParse({
  version: Number(versionArg),
  exportDate,
  schemaVersion: COLLINS_SCHEMA_VERSION,
  nodeCounts: Object.fromEntries(NodeType.options.map((t) => [t, nodes.filter((n) => n.type === t).length])),
  linkCount: links.length,
});

// --- check, then write ---
if (new Set(nodes.map((n) => n.id)).size !== nodes.length) errors.push("two nodes share an id");
if (!parsedManifest.success) errors.push("manifest does not fit its schema");
if (errors.length) {
  console.error(errors.map((e) => `ERROR ${e}`).join("\n"));
  console.error(`${String(errors.length)} errors. Nothing was written.`);
  process.exit(1);
}
assert(parsedManifest.success);
const manifest = parsedManifest.data;

// Paths are found from the folder the script runs in, the repository root (MVP §11).
const out = join(process.cwd(), "src/authored/collins");
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
rmSync(join(out, "nodes"), { recursive: true, force: true });
mkdirSync(join(out, "nodes"), { recursive: true });
for (const n of nodes) writeFileSync(join(out, "nodes", `${n.id}.json`), json(n));
writeFileSync(join(out, "links.json"), json(links));
writeFileSync(join(out, "manifest.json"), json(manifest));
writeFileSync(join(process.cwd(), "docs/tooling/jim-collins-atlas.md"), renderAtlas(manifest, nodes, links));

console.log(
  `Copy version ${String(manifest.version)} (export of ${exportDate}): ${String(nodes.length)} nodes, ${String(links.length)} links.`,
);
for (const n of nodes) {
  const open = n.sections.filter((s) => s.kind === "not classified");
  if (open.length) console.log(`NOT CLASSIFIED ${n.name}: ${String(open.length)} section(s)`);
}
