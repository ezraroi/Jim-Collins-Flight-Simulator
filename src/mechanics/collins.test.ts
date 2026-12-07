// MVP §6; collins.schema.ts
import { describe, expect, test } from "vitest";
import { NodeType } from "@/authored/collins.schema";
import { loadCollins } from "./collins";

const collins = loadCollins();
const nodes = collins.list();
const linksFrom = nodes.flatMap((node) =>
  collins.links(node.id, { direction: "from" }).map((link) => ({ node, link })),
);

describe("the product's copy of the Collins graph parses against its schema and agrees with its manifest", () => {
  test.each(NodeType.options)("the manifest's count of %s nodes is the copy's", (type) => {
    expect(collins.list({ type }).length).toBe(collins.manifest.nodeCounts[type]);
  });

  test("the manifest's count of links is the copy's", () => {
    expect(linksFrom.length).toBe(collins.manifest.linkCount);
  });

  test("every link ends at a node of the copy, and states both nodes' types", () => {
    const failures = linksFrom.flatMap(({ node, link }) => {
      const to = collins.node(link.to);
      if (!to) return [`${node.name}: link to a missing node ${link.to}`];
      if (to.type !== link.toType || node.type !== link.fromType)
        return [`${node.name}: link to ${to.name} states the wrong node types`];
      return [];
    });
    expect(failures).toEqual([]);
  });

  test("every stage a node names is a Stage node", () => {
    const failures = nodes.flatMap((node) =>
      node.stageIds
        .filter((stageId) => collins.node(stageId)?.type !== "Stage")
        .map((stageId) => `${node.name}: stage ${stageId} is not a Stage node`),
    );
    expect(failures).toEqual([]);
  });
});
