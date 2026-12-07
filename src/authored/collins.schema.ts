/** MVP §6 */
import { z } from "zod/v4";

export const COLLINS_SCHEMA_VERSION = "0.2";

const id = z.string().min(1);

/** MVP §6; PC §8.1 */
export const NodeType = z.enum(["Concept", "Case Study", "Stage", "Tool", "Article"]);

/** MVP §6; PC §8.4 */
export const SectionKind = z.enum(["source text", "generated report", "not classified"]);

/** MVP §6; SC §8.7 */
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
