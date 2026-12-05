/**
 * The code half of the Package Quality Gate's check of a Flight Package against
 * the Practice Brief it was generated from (SC §15.3: references resolve, output
 * conforms). It reads the Variation Policy's rule VP-02, which code can decide
 * from declared values, and the Brief's own fields. VP-01, the closed lists, is
 * the Flight Package schema's.
 *
 * The package's own shape is the schema's (flight-package.schema.ts). This
 * check needs the Brief as well, which the schema does not hold.
 */
import type { FlightPackage } from "authored/flight-package.schema";
import type { PracticeBrief } from "authored/practice-brief.schema";

/** One violation per string, each naming the rule it breaks. Empty means the package passes. */
export function checkPackageAgainstBrief(pkg: FlightPackage, brief: PracticeBrief): string[] {
  const violations: string[] = [];
  if (pkg.references.practiceBriefId !== brief.id) {
    violations.push(`references: the package names Practice Brief "${pkg.references.practiceBriefId}", not "${brief.id}"`);
  }
  if (pkg.references.capability !== brief.aim) {
    violations.push(`references: the package aims at "${pkg.references.capability}", the Brief at "${brief.aim}"`);
  }
  if (pkg.references.flightFormat !== brief.flightFormat) {
    violations.push(`references: the package's flight format is not the Brief's`);
  }
  if (brief.patternsToAvoid.industries.includes(pkg.organization.industry)) {
    violations.push(`VP-02: industry "${pkg.organization.industry}" is among the Brief's patterns to avoid`);
  }
  if (brief.patternsToAvoid.organizationalForms.includes(pkg.organization.organizationalForm)) {
    violations.push(`VP-02: organizational form "${pkg.organization.organizationalForm}" is among the Brief's patterns to avoid`);
  }
  return violations;
}
