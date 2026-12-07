/**
 * Runs the code half of the Package Quality Gate on one Designer Output and
 * returns one CodeCheck for each of the three checks (SC §15.3): the schema,
 * VP-02 and CG-20. The package's references need no check: code fills them when
 * it builds the package (flight-package.schema.ts). gate-verdict.ts refuses a report that lacks any.
 */
import { DesignerOutput } from "@/authored/designer-output.schema";
import type { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { checkPackageAgainstBrief } from "./check-package-against-brief";
import { checkPackageAgainstBundle } from "./check-package-against-bundle";
import type { CodeCheck } from "@/authored/quality-gate-report.schema";

export const CODE_CHECKS = ["schema", "VP-02", "CG-20"] as const;

export function runCodeChecks(output: unknown, brief: PracticeBrief, bundle: CollinsEvidenceBundle): CodeCheck[] {
  const parsed = DesignerOutput.safeParse(output);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    return [
      { check: "schema", passed: false, detail },
      ...CODE_CHECKS.filter((c) => c !== "schema").map((check) => ({
        check,
        passed: false,
        detail: "not run: the output does not conform to its schema",
      })),
    ];
  }
  const pkg = parsed.data.package;
  const violations = [...checkPackageAgainstBrief(pkg, brief), ...checkPackageAgainstBundle(pkg, bundle)];
  const of = (prefix: string) => violations.filter((v) => v.startsWith(prefix));
  const result = (check: string, found: string[]): CodeCheck => ({
    check,
    passed: found.length === 0,
    ...(found.length > 0 ? { detail: found.join("; ") } : {}),
  });
  return [{ check: "schema", passed: true }, result("VP-02", of("VP-02:")), result("CG-20", of("CG-20:"))];
}
