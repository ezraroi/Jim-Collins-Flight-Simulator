/**
 * Collins Evidence Bundle schema, version 0.1.
 *
 * Shape only. A bundle is the part of the product's copy of the Collins graph
 * that one flight loads (SC §8.7, MVP §6). Which nodes and sections it holds is
 * stated by the Collins grounding policy (collins-grounding-policy.md, "CG-nn"),
 * and compose-bundle.ts builds it.
 *
 * What an entry cannot hold of SC §8.7's list, because the copy does not hold
 * it: an identifier for the Collins work a text came from, a locator finer than
 * a section, and a permitted use or known limitation. The source identifier
 * here is the node ID with the section heading.
 */
import { z } from "zod/v4";
import { LinkRole, NodeType, Section } from "./collins.schema";

export const COLLINS_EVIDENCE_BUNDLE_SCHEMA_VERSION = "0.1";

const id = z.string().min(1);
const text = z.string().min(1);

/**
 * Why an entry is in the bundle. CG-03 to CG-07.
 * - drawn concept: the concept the Practice Selection Policy drew for this flight.
 * - a link role: the role of the link that brought the node in. SC §8.7.
 */
export const EntryRole = z.union([z.literal("drawn concept"), LinkRole]);

export const BundleEntry = z
  .object({
    nodeId: id.describe(
      "The node's ID in the copy. With a section heading, what a role names when it says what a claim rests on. CG-12.",
    ),
    nodeName: text.describe("Exact node name. SC §8.7."),
    nodeType: NodeType.describe("SC §8.7."),
    casePolarity: z
      .string()
      .optional()
      .describe("Case Study nodes only: the case type, as the graph words it. SC §8.7."),
    role: EntryRole.describe("Relationship role. SC §8.7."),
    relatedToNodeId: id.optional().describe("The node the role relates this entry to. Absent for the drawn concept."),
    wholeNode: z.boolean().describe("False where the bundle holds only some of the node's sections. CG-05, CG-16."),
    sections: z
      .array(Section)
      .min(1)
      .describe(
        "The text, each section with its kind. SC §8.7: usable evidence excerpts, concept mechanism or boundary.",
      ),
  })
  .strict();

export const CollinsEvidenceBundle = z
  .object({
    id,
    producedWith: z
      .object({
        collinsCopy: z
          .number()
          .int()
          .positive()
          .describe("The version of the copy the bundle came from. SC §5.4, MVP §6."),
        collinsSchema: text,
        collinsEvidenceBundleSchema: text,
        collinsGroundingPolicy: text,
      })
      .strict(),
    drawnConceptId: id.describe("CG-01."),
    seed: text.describe(
      "What the case draw ran on. The same concept, seed and copy give the same bundle. CG-06; SC §11.4.",
    ),
    entries: z.array(BundleEntry).min(1),
  })
  .strict()
  .check(
    z.superRefine((bundle, ctx) => {
      const seen = new Set<string>();
      bundle.entries.forEach((entry, i) => {
        if (seen.has(entry.nodeId)) {
          ctx.addIssue({
            code: "custom",
            path: ["entries", i, "nodeId"],
            message: `node "${entry.nodeId}" is entered twice`,
          });
        }
        seen.add(entry.nodeId);
        if ((entry.role === "drawn concept") !== (entry.nodeId === bundle.drawnConceptId)) {
          ctx.addIssue({
            code: "custom",
            path: ["entries", i, "role"],
            message: 'exactly the drawn concept\'s entry carries the role "drawn concept"',
          });
        }
        if ((entry.role === "drawn concept") === (entry.relatedToNodeId !== undefined)) {
          ctx.addIssue({
            code: "custom",
            path: ["entries", i, "relatedToNodeId"],
            message: "every entry but the drawn concept's names the node it relates to",
          });
        }
      });
      if (!seen.has(bundle.drawnConceptId)) {
        ctx.addIssue({ code: "custom", path: ["drawnConceptId"], message: "the drawn concept has no entry" });
      }
      bundle.entries.forEach((entry, i) => {
        if (entry.relatedToNodeId !== undefined && !seen.has(entry.relatedToNodeId)) {
          ctx.addIssue({
            code: "custom",
            path: ["entries", i, "relatedToNodeId"],
            message: `related node "${entry.relatedToNodeId}" has no entry`,
          });
        }
      });
    }),
  );

export type BundleEntry = z.infer<typeof BundleEntry>;
export type CollinsEvidenceBundle = z.infer<typeof CollinsEvidenceBundle>;
