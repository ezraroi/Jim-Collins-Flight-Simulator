/**
 * Schema for the product's copy of the Collins graph, version 0.1.
 *
 * The copy is a mechanical snapshot of the AnyType JIM COLLINS space (MVP §6).
 * Shape only. Each piece states what kind of text it is and where it came from,
 * so PC P13's kinds stay apart and nothing reads as better warranted than it is
 * (PC P15). Where the graph holds no source for a node, the copy holds none.
 */
import { z } from "zod/v4";

export const COLLINS_SCHEMA_VERSION = "0.1";

const id = z.string().min(1);

/** The graph's five node types. PC §8.1's layers are read from these. */
export const NodeType = z.enum(["Concept", "Case Study", "Stage", "Tool", "Article"]);

/**
 * What kind of text a section is. PC P13, §8.4.
 * - source text: Collins's own published words, as the graph holds them.
 * - generated report: written by a model from the sources, in the graph's build.
 * - not classified: the refresh had no rule for this section. Never guessed.
 */
export const SectionKind = z.enum(["source text", "generated report", "not classified"]);

/**
 * The role of a link. SC §8.7. The graph's links carry no type; a role is
 * worked out from the node types at the two ends, and is null where neither
 * SC §8.7 nor the graph's own record has a word for that pair.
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
    tags: z.array(z.string()),
    direction: z.enum(["Input", "Output"]).optional().describe("Concepts only. PC §8.1, architecture."),
    action: z.string().optional().describe("Concepts only."),
    caseType: z.string().optional().describe("Cases only: the case's polarity. SC §8.7."),
    stageIds: z.array(id).describe("Concepts only: the stages the graph places the concept in."),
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
