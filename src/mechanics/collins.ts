// PC §8.1; MVP §6
import { readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  CollinsLink,
  CollinsManifest,
  CollinsNode,
  type LinkRole,
  type NodeType,
  type Section,
  type SectionKind,
} from "@/authored/collins.schema";

// MVP §6; MVP §11
const DEFAULT_DIR = new URL("src/authored/collins/", pathToFileURL(`${process.cwd()}/`));

export function loadCollins(dir: URL = DEFAULT_DIR) {
  const read = (path: string): unknown => JSON.parse(readFileSync(new URL(path, dir), "utf8"));
  const manifest = CollinsManifest.parse(read("manifest.json"));
  const links = CollinsLink.array().parse(read("links.json"));
  const nodes = new Map<string, CollinsNode>();
  for (const file of readdirSync(new URL("nodes/", dir)).filter((f) => f.endsWith(".json"))) {
    const node = CollinsNode.parse(read(`nodes/${file}`));
    if (nodes.has(node.id)) throw new Error(`Two node files hold the id ${node.id}`);
    nodes.set(node.id, node);
  }

  return {
    manifest,

    node(id: string): CollinsNode | undefined {
      return nodes.get(id);
    },

    sections(id: string, filter: { kind?: SectionKind; heading?: string } = {}): Section[] {
      return (nodes.get(id)?.sections ?? []).filter(
        (s) =>
          (filter.kind === undefined || s.kind === filter.kind) &&
          (filter.heading === undefined || s.heading === filter.heading),
      );
    },

    links(id: string, filter: { direction?: "from" | "to"; role?: LinkRole | null } = {}): CollinsLink[] {
      return links.filter(
        (l) =>
          ((filter.direction !== "to" && l.from === id) || (filter.direction !== "from" && l.to === id)) &&
          (filter.role === undefined || l.role === filter.role),
      );
    },

    list(filter: { type?: NodeType; caseType?: string } = {}): CollinsNode[] {
      return [...nodes.values()].filter(
        (n) =>
          (filter.type === undefined || n.type === filter.type) &&
          (filter.caseType === undefined || n.caseType === filter.caseType),
      );
    },
  };
}

export type Collins = ReturnType<typeof loadCollins>;
