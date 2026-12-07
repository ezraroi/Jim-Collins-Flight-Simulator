// VP-02; SC §15.3
import type { FlightPackageContent } from "@/authored/flight-package.schema";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { checked, type Result } from "./result";

export function checkPackageAgainstBrief(
  pkg: FlightPackageContent,
  brief: PracticeBrief,
): Result<FlightPackageContent> {
  const violations: string[] = [];
  if (brief.patternsToAvoid.industries.includes(pkg.organization.industry)) {
    violations.push(`VP-02: industry "${pkg.organization.industry}" is among the Brief's patterns to avoid`);
  }
  if (brief.patternsToAvoid.organizationalForms.includes(pkg.organization.organizationalForm)) {
    violations.push(
      `VP-02: organizational form "${pkg.organization.organizationalForm}" is among the Brief's patterns to avoid`,
    );
  }
  return checked(pkg, violations);
}
