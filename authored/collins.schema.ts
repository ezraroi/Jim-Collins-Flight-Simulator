/**
 * Schema for the product's copy of the Collins graph, version 0.2.
 *
 * The copy is a mechanical snapshot of the Collins graph (the AnyType JIM
 * COLLINS space), made by refresh-collins.ts from a markdown export of that
 * space (MVP §6). Shape only.
 *
 * What the copy states: for each section of text, its kind; for each link, its
 * role. That keeps the two kinds of text apart, so nothing reads as better warranted
 * than it is (PC P15).
 *
 * What the copy does not state: which Collins work a text came from. The graph
 * has no such field. A book or article is named only inside a heading or in
 * prose, and a case's source is a node only where an "appears in" link exists.
 */
import { z } from "zod/v4";

export const COLLINS_SCHEMA_VERSION = "0.2";

const id = z.string().min(1);

/** The graph's five node types. PC §8.1's layers are read from these. */
export const NodeType = z.enum(["Concept", "Case Study", "Stage", "Tool", "Article"]);

/**
 * What kind of text a section is. PC §8.4.
 * - source text: Collins's own published words, as the graph holds them.
 * - generated report: written by a model from the sources, when the graph was
 *   made. Many are in Collins's first person; they are not his words.
 * - not classified: refresh-collins.ts has no rule for this section. Never guessed.
 */
export const SectionKind = z.enum(["source text", "generated report", "not classified"]);

/**
 * The role of a link. SC §8.7. The graph's links carry no type; a role is
 * worked out from the node types at the two ends, and is null where neither
 * SC §8.7 nor the graph's own description of its links has a word for that
 * pair. So every role is an inference from node types, with one exception. A
 * link between two cases is a matched pair only where one of the two names the
 * other on a line of its text that says "matched pair"; any other link between
 * two cases has no role. A matched pair can run one way: the case named may
 * itself name a third.
 */
export const LinkRole = z.enum([
  "demonstrates",
  "matched pair",
  "appears in",
  "operationalizes",
  "belongs to",
  "adjacent concept",
]);

export const Section = z
  .object({
    heading: z.string().nullable().describe("The heading as written; null for text before the first heading."),
    level: z.number().int().min(0).max(6).describe("Heading level; 0 where heading is null."),
    kind: SectionKind,
    text: z.string().describe("The section's text exactly as exported. Links inside it name other nodes by slug."),
  })
  .strict();

export const CollinsNode = z
  .object({
    id: id.describe("The AnyType object ID. What a Flight Package and a Collins Evidence Bundle name."),
    name: z.string().min(1).describe("Exact node name, as written in the graph. SC §8.7."),
    type: NodeType.describe("SC §8.7."),
    slug: z.string().min(1).describe("The node's file name in the export, which links inside section text use."),
    tags: z.array(z.string()).describe("The graph's topic tags. Empty where the node has none."),
    direction: z.enum(["Input", "Output"]).optional().describe("Concept nodes only. PC §8.1, architecture."),
    action: z.string().optional().describe("Concept nodes only: the graph's one-line imperative for the concept."),
    caseType: z.string().optional().describe("Case Study nodes only: the case's polarity, as the graph words it. SC §8.7."),
    stageIds: z.array(id).describe("The stages the graph places a Concept node in. Empty for every other node."),
    sections: z.array(Section),
  })
  .strict();

export const CollinsLink = z
  .object({
    from: id,
    to: id,
    fromType: NodeType,
    toType: NodeType,
    role: LinkRole.nullable(),
  })
  .strict();

export const CollinsManifest = z
  .object({
    version: z.number().int().positive().describe("Raised by hand at each refresh. SC §5.4."),
    exportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    schemaVersion: z.literal(COLLINS_SCHEMA_VERSION),
    nodeCounts: z.record(NodeType, z.number().int().nonnegative()),
    linkCount: z.number().int().nonnegative(),
  })
  .strict();

export type CollinsNode = z.infer<typeof CollinsNode>;
export type CollinsLink = z.infer<typeof CollinsLink>;
export type CollinsManifest = z.infer<typeof CollinsManifest>;
export type Section = z.infer<typeof Section>;
export type NodeType = z.infer<typeof NodeType>;
export type SectionKind = z.infer<typeof SectionKind>;
export type LinkRole = z.infer<typeof LinkRole>;
