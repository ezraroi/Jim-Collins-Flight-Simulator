import { loadCollins } from "./collins";
import { NodeType } from "@/authored/collins.schema";

// loadCollins parses every file through the schema and throws on the first that does not fit.
const collins = loadCollins();
const nodes = collins.list();
const failures: string[] = [];

for (const type of NodeType.options) {
  const actual = collins.list({ type }).length;
  if (actual !== collins.manifest.nodeCounts[type]) failures.push(`manifest says ${collins.manifest.nodeCounts[type]} ${type} nodes; the copy has ${actual}`);
}
let linkCount = 0;
for (const node of nodes) {
  for (const link of collins.links(node.id, { direction: "from" })) {
    linkCount++;
    const to = collins.node(link.to);
    if (!to) failures.push(`${node.name}: link to a missing node ${link.to}`);
    else if (to.type !== link.toType || node.type !== link.fromType) failures.push(`${node.name}: link to ${to.name} states the wrong node types`);
  }
  for (const stageId of node.stageIds) {
    if (collins.node(stageId)?.type !== "Stage") failures.push(`${node.name}: stage ${stageId} is not a Stage node`);
  }
}
if (linkCount !== collins.manifest.linkCount) failures.push(`manifest says ${collins.manifest.linkCount} links; the copy has ${linkCount}`);

if (failures.length) {
  console.log(failures.map((f) => `FAIL ${f}`).join("\n"));
  process.exit(1);
}
console.log(`PASS copy version ${collins.manifest.version}: ${nodes.length} nodes, ${linkCount} links`);
