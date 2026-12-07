/**
 * Composes one flight's Collins Evidence Bundle from the product's copy of the
 * Collins graph, by the composition rules of the Collins grounding policy
 * (collins-grounding-policy.md, CG-01 to CG-08).
 *
 * Code, never an LLM (MVP §6). The same concept, seed and copy give the same
 * bundle (SC §11.4).
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Collins } from "./collins";
import { COLLINS_SCHEMA_VERSION, type CollinsNode, type LinkRole, type Section } from "@/authored/collins.schema";
import {
  COLLINS_EVIDENCE_BUNDLE_SCHEMA_VERSION,
  CollinsEvidenceBundle,
  type BundleEntry,
} from "@/authored/collins-evidence-bundle.schema";

const COLLINS_GROUNDING_POLICY_VERSION = "0.6";

/** CG-06: how many cases the draw takes. */
const DRAWN_CASES = 2;

/** CG-05: the two sections an adjacent concept brings, with or without the graph's number prefix. */
const ADJACENT_SECTIONS = [/^(\d+\.\s*)?essence$/i, /^(\d+\.\s*)?what it is not$/i];

/** CG-02: the concepts the draw runs over. */
export function drawableConcepts(collins: Collins): CollinsNode[] {
  return collins.list({ type: "Concept" }).filter((c) => c.direction !== "Output");
}

/** A section with the deeper sections under it. */
function withDescendants(sections: Section[], matches: (heading: string) => boolean): Section[] {
  const out: Section[] = [];
  let under: number | null = null;
  for (const section of sections) {
    if (under !== null && section.level > under) {
      out.push(section);
      continue;
    }
    under = null;
    if (section.heading !== null && matches(section.heading.replace(/[*_]/g, "").trim())) {
      out.push(section);
      under = section.level;
    }
  }
  return out;
}

/** Orders ids by a hash of the seed and the id: a draw that needs no state. */
function drawOrder(ids: string[], seed: string): string[] {
  const key = (id: string) => createHash("sha256").update(`${seed}:${id}`).digest("hex");
  return [...ids].sort((a, b) => key(a).localeCompare(key(b)));
}

export function composeBundle(collins: Collins, conceptId: string, seed: string): CollinsEvidenceBundle {
  const concept = collins.node(conceptId);
  assert(concept?.type === "Concept", `${conceptId} is not a Concept node`);
  assert(concept.direction !== "Output", `${concept.name} is an Output concept; the draw does not run over it (CG-02)`);
  const nodeOf = (id: string): CollinsNode => {
    const node = collins.node(id);
    assert(node !== undefined, `${id} is not in the copy`);
    return node;
  };

  const entries: BundleEntry[] = [];
  const entered = new Set<string>();
  const enter = (node: CollinsNode, role: BundleEntry["role"], relatedTo: string | undefined, sections: Section[]) => {
    if (entered.has(node.id) || sections.length === 0) return;
    entered.add(node.id);
    entries.push({
      nodeId: node.id,
      nodeName: node.name,
      nodeType: node.type,
      ...(node.caseType !== undefined ? { casePolarity: node.caseType } : {}),
      role,
      ...(relatedTo !== undefined ? { relatedToNodeId: relatedTo } : {}),
      wholeNode: sections.length === node.sections.length,
      sections,
    });
  };
  const linked = (id: string, role: LinkRole): CollinsNode[] => {
    const ids = collins.links(id, { role }).map((l) => (l.from === id ? l.to : l.from));
    return [...new Set(ids)].sort().map((other) => nodeOf(other));
  };

  // CG-03
  enter(concept, "drawn concept", undefined, concept.sections);
  // CG-04
  for (const tool of linked(concept.id, "operationalizes")) enter(tool, "operationalizes", concept.id, tool.sections);
  // CG-07
  for (const stage of linked(concept.id, "belongs to")) enter(stage, "belongs to", concept.id, stage.sections);
  // CG-06
  const cases = linked(concept.id, "demonstrates");
  const order = drawOrder(
    cases.map((c) => c.id),
    seed,
  );
  for (const caseId of order.slice(0, DRAWN_CASES)) {
    const drawn = nodeOf(caseId);
    enter(drawn, "demonstrates", concept.id, drawn.sections);
    const pairs = linked(drawn.id, "matched pair");
    const pairId = drawOrder(
      pairs.map((p) => p.id),
      seed,
    )[0];
    if (pairId !== undefined) {
      const pair = nodeOf(pairId);
      enter(pair, "matched pair", drawn.id, pair.sections);
    }
  }
  // CG-05
  for (const adjacent of linked(concept.id, "adjacent concept")) {
    enter(
      adjacent,
      "adjacent concept",
      concept.id,
      withDescendants(adjacent.sections, (h) => ADJACENT_SECTIONS.some((re) => re.test(h))),
    );
  }

  return CollinsEvidenceBundle.parse({
    id: `collins-evidence-bundle:${String(collins.manifest.version)}:${concept.id}:${seed}`,
    producedWith: {
      collinsCopy: collins.manifest.version,
      collinsSchema: COLLINS_SCHEMA_VERSION,
      collinsEvidenceBundleSchema: COLLINS_EVIDENCE_BUNDLE_SCHEMA_VERSION,
      collinsGroundingPolicy: COLLINS_GROUNDING_POLICY_VERSION,
    },
    drawnConceptId: concept.id,
    seed,
    entries,
  });
}
