import type { DesignerOutput } from "@/authored/designer-output.schema";
import type { FlightLanguage } from "@/authored/flight-languages";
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
import {
  briefSources,
  file,
  roleContract,
  lastFlownSource,
  type BriefEvent,
  type BundleEvent,
} from "./preparation-sources";
import { retried } from "./retry";
import { keyAt } from "./flight-record-store";
import { SCHEMA_SOURCES } from "./schema-sources";

export interface UnderReview {
  attempt: string;
  designerKey: string;
  output: DesignerOutput;
  codeChecks: CodeCheck[];
  reportId: string;
}

async function sourcesFor(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  language: FlightLanguage,
  review: UnderReview,
): Promise<Sources> {
  const { texts, store } = services;
  return {
    ...briefSources(texts, PACKAGE_QUALITY_GATE_INPUT_CONTRACT, brief, bundle, language),
    "role-contract": roleContract(texts, "Package Quality Gate"),
    "package-quality-rubric": file(texts, "package-quality-rubric.md"),
    "gate-findings-schema": SCHEMA_SOURCES["gate-findings-schema"],
    "designer-output": { version: review.designerKey, content: review.output },
    ...(await lastFlownSource(store, brief)),
  };
}

const contentOf = (context: Context, artifact: string): unknown =>
  context.parts.find((p) => p.artifact === artifact)?.content;

// GC-01: the words are copied from the input as the Gate read it, its JSON included
const quotable = (content: unknown) => `${wordsOf(content)}\n${JSON.stringify(content, null, 2)}`;

function evidenceTextsOf(context: Context): FindingsInput["evidenceTexts"] {
  const output = contentOf(context, "designer-output");
  const lastFlown = contentOf(context, "last-flown-package-on-aim");
  return {
    package: quotable(Reflect.get(Object(output), "package")),
    collinsResponses: quotable(Reflect.get(Object(output), "collinsResponses")),
    ...(lastFlown === undefined ? {} : { lastFlownPackage: quotable(lastFlown) }),
    bundle: quotable(contentOf(context, "collins-evidence-bundle")),
    brief: quotable(contentOf(context, "practice-brief")),
  };
}

export async function reviewPackage(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  language: FlightLanguage,
  review: UnderReview,
): Promise<QualityGateReport | undefined> {
  const context = assembleContext(
    PACKAGE_QUALITY_GATE_INPUT_CONTRACT,
    await sourcesFor(services, brief, bundle, language, review),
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
