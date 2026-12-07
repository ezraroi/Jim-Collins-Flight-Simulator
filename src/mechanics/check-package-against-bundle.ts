// CG-20; SC §15.3
import type { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import type { FlightPackageContent } from "@/authored/flight-package.schema";
import { checked, type Result } from "./result";

export function checkPackageAgainstBundle(
  pkg: FlightPackageContent,
  bundle: CollinsEvidenceBundle,
): Result<FlightPackageContent> {
  const violations: string[] = [];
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
  return checked(pkg, violations);
}
