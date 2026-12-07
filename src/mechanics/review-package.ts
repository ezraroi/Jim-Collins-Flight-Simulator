// SC §15; MVP §5, rows 2 and 5; MVP §11, *The Run Harness*; package-quality-gate-role-contract.md; package-quality-gate-input-contract.ts
import { z } from "zod/v4";
import type { DesignerOutput } from "@/authored/designer-output.schema";
import { PACKAGE_QUALITY_GATE_INPUT_CONTRACT } from "@/authored/package-quality-gate-input-contract";
import {
  type CodeCheck,
  GateFindings,
  QUALITY_GATE_REPORT_SCHEMA_VERSION,
  type QualityGateReport,
} from "@/authored/quality-gate-report.schema";
import { authoredText, ROLE_CONTRACT_FILES } from "./authored-texts";
import { assembleContext, type Context, type Sources } from "./context-assembler";
import type { DesignServices } from "./design-package";
import { assembleReport, findingsGaps, wordsOf, type FindingsInput } from "./gate-verdict";
import { generate } from "./generate";
import { briefSources, file, lastFlownSource, type BriefEvent, type BundleEvent } from "./preparation-sources";
import { retried } from "./retry";
import { keyAt } from "./flight-record-store";

// package-quality-gate-input-contract.ts, `designer-output`; SC §8.17
export interface UnderReview {
  attempt: string;
  designerKey: string;
  output: DesignerOutput;
  codeChecks: CodeCheck[];
  reportId: string;
}

// package-quality-gate-input-contract.ts
async function sourcesFor(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  review: UnderReview,
): Promise<Sources> {
  const { texts, store } = services;
  return {
    ...briefSources(texts, PACKAGE_QUALITY_GATE_INPUT_CONTRACT, brief, bundle),
    "role-contract": file(texts, ROLE_CONTRACT_FILES["Package Quality Gate"]),
    "package-quality-rubric": file(texts, "package-quality-rubric.md"),
    "gate-findings-schema": {
      version: `quality-gate-report.schema ${QUALITY_GATE_REPORT_SCHEMA_VERSION}`,
      content: z.toJSONSchema(GateFindings),
    },
    "designer-output": { version: review.designerKey, content: review.output },
    ...(await lastFlownSource(store, brief)),
  };
}

const contentOf = (context: Context, artifact: string): unknown =>
  context.parts.find((p) => p.artifact === artifact)?.content;

// GC-01
function evidenceTextsOf(context: Context): FindingsInput["evidenceTexts"] {
  const output = contentOf(context, "designer-output");
  const lastFlown = contentOf(context, "last-flown-package-on-aim");
  return {
    package: wordsOf(Reflect.get(Object(output), "package")),
    collinsResponses: wordsOf(Reflect.get(Object(output), "collinsResponses")),
    ...(lastFlown === undefined ? {} : { lastFlownPackage: wordsOf(lastFlown) }),
    bundle: wordsOf(contentOf(context, "collins-evidence-bundle")),
    brief: wordsOf(contentOf(context, "practice-brief")),
  };
}

// GC-01 to GC-08; SC §15.2; MVP §11, *The Run Harness*, *Errors, retries and logs*
export async function reviewPackage(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  review: UnderReview,
): Promise<QualityGateReport | undefined> {
  const context = assembleContext(
    PACKAGE_QUALITY_GATE_INPUT_CONTRACT,
    await sourcesFor(services, brief, bundle, review),
  );
  if (!context.ok)
    throw new Error(`the Package Quality Gate's context cannot be assembled: ${context.reasons.join("; ")}`);
  const input = (findings: GateFindings): FindingsInput => ({
    minimumStructuralDifferences: brief.data.scenarioVariationConstraints.minimumStructuralDifferences,
    codeChecks: review.codeChecks,
    findings,
    rubricMarkdown: authoredText(services.texts, "package-quality-rubric.md")?.text ?? "",
    gateRoleContractMarkdown: authoredText(services.texts, ROLE_CONTRACT_FILES["Package Quality Gate"])?.text ?? "",
    evidenceTexts: evidenceTextsOf(context.value),
  });
  const generation = await retried((retry) =>
    generate(services, {
      pilotId: brief.pilotId,
      key: keyAt(brief.flightId, "package quality gate", { attempt: review.attempt, retry }),
      component: "Package Quality Gate",
      contract: PACKAGE_QUALITY_GATE_INPUT_CONTRACT,
      context: context.value,
      model: services.models["Package Quality Gate"],
      output: {
        name: "GateFindings",
        version: QUALITY_GATE_REPORT_SCHEMA_VERSION,
        schema: GateFindings,
        check: (findings) => findingsGaps(input(findings)),
      },
    }),
  );
  if (generation.outcome !== "accepted") return undefined;
  const { output, stamp } = generation.generated;
  const report = assembleReport({
    ...input(output),
    id: review.reportId,
    flightPackageId: review.designerKey,
    findingsStamp: stamp,
  });
  if (!report.ok) throw new Error(`accepted findings give no report: ${report.reasons.join("; ")}`);
  return report.value;
}
