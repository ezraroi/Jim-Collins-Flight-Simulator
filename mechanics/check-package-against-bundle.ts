/**
 * The code half of the Package Quality Gate's check of a Flight Package against
 * the Collins Evidence Bundle it was generated from (SC §15.3: source references
 * resolve). It reads Collins grounding policy rule CG-20, which code can decide
 * from declared values.
 *
 * Whether the claims in the package rest on the text the bundle holds is not
 * decided here: CG-12, CG-13 and the rules after them are the Gate's LLM's,
 * judged as the Package Quality Rubric says.
 */
import type { CollinsEvidenceBundle } from "authored/collins-evidence-bundle.schema";
import type { FlightPackage } from "authored/flight-package.schema";

/** One violation per string, each naming the rule it breaks. Empty means the package passes. */
export function checkPackageAgainstBundle(pkg: FlightPackage, bundle: CollinsEvidenceBundle): string[] {
  const violations: string[] = [];
  if (pkg.references.collinsEvidenceBundleId !== bundle.id) {
    violations.push(`references: the package names bundle "${pkg.references.collinsEvidenceBundleId}", not "${bundle.id}"`);
  }
  const nodeIds = new Set(bundle.entries.map((e) => e.nodeId));
  const caseIds = new Set(bundle.entries.filter((e) => e.nodeType === "Case Study").map((e) => e.nodeId));

  for (const fact of pkg.scenarioWorld.facts) {
    if (fact.source.kind !== "graph-grounded") continue;
    const ref = fact.source.sourceRef;
    if (![...nodeIds].some((id) => ref.includes(id))) {
      violations.push(`CG-20: fact "${fact.id}" is graph-grounded and its source "${ref}" names no node in the bundle`);
    }
  }
  for (const id of pkg.sceneSource.modelledOn ?? []) {
    if (!caseIds.has(id)) violations.push(`CG-20: the scene is modelled on "${id}", which is not a case in the bundle`);
  }
  return violations;
}
