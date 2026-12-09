import { DesignerOutput } from "@/authored/designer-output.schema";
import type { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { checkPackageAgainstBrief } from "./check-package-against-brief";
import { checkPackageAgainstBundle } from "./check-package-against-bundle";
import { checkPackageForIds } from "./check-package-ids";
import { reasonsOf } from "./result";
import type { CodeCheck } from "@/authored/quality-gate-report.schema";

export const CODE_CHECKS = ["schema", "VP-02", "CG-20", "DC-22"] as const;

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
  const result = (check: string, found: string[]): CodeCheck => ({
    check,
    passed: found.length === 0,
    ...(found.length > 0 ? { detail: found.join("; ") } : {}),
  });
  return [
    { check: "schema", passed: true },
    result("VP-02", reasonsOf(checkPackageAgainstBrief(pkg, brief))),
    result("CG-20", reasonsOf(checkPackageAgainstBundle(pkg, bundle))),
    result("DC-22", reasonsOf(checkPackageForIds(pkg))),
  ];
}
