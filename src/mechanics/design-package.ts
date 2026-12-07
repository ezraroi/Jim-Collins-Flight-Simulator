// SC §12.1, §15.2; MVP §5, rows 2 and 5; MVP §11, *The Run Harness*; package-designer-role-contract.md; package-designer-input-contract.ts
import { z } from "zod/v4";
import { COLLINS_RESPONSE_SCHEMA_VERSION } from "@/authored/collins-response.schema";
import { DESIGNER_OUTPUT_SCHEMA_VERSION, DesignerOutput } from "@/authored/designer-output.schema";
import { FLIGHT_PACKAGE_SCHEMA_VERSION, FlightPackage } from "@/authored/flight-package.schema";
import { keyOf, type FlightEvent, type Step } from "@/authored/flight-record.schema";
import { PACKAGE_DESIGNER_INPUT_CONTRACT } from "@/authored/package-designer-input-contract";
import { INDUSTRIES, ORGANIZATIONAL_FORMS, VARIATION_POLICY_VERSION } from "@/authored/variation-policy";
import { authoredText, constitutionSection, ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";
import { assembleContext, type Source, type Sources } from "./context-assembler";
import { lastFlownPackageOnAim } from "./flight-record-views";
import { generate, type GenerateServices, type Generation } from "./generate";
import type { Models } from "./models";
import { retried } from "./retry";

export interface DesignServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

type BriefEvent = Extract<FlightEvent, { step: "practice brief" }>;
type BundleEvent = Extract<FlightEvent, { step: "bundle" }>;

// VP-03; PS-10
const LAST_FLOWN_STEPS = [
  "practice brief",
  "bundle",
  "package designer",
  "package flown",
] as const satisfies readonly Step[];

const sectionIn = (reference: string) => /§(\d+\.\d+)/.exec(reference)?.[1];

// INPUT_ARTIFACT_SOURCES, `capability-text`, `flight-format-text`
function constitution(texts: AuthoredTexts, reference: string): Source | undefined {
  const pc = authoredText(texts, "product-constitution.md");
  const section = sectionIn(reference);
  if (pc === undefined || section === undefined) return undefined;
  const text = constitutionSection(pc.text, section);
  return text.ok ? { version: pc.version, content: text.value } : undefined;
}

const file = (texts: AuthoredTexts, name: string): Source | undefined => {
  const found = authoredText(texts, name);
  return found === undefined ? undefined : { version: found.version, content: found.text };
};

// INPUT_ARTIFACT_SOURCES, `variation-policy`
function variationPolicy(texts: AuthoredTexts): Source | undefined {
  const policy = authoredText(texts, "variation-policy.md");
  if (policy === undefined) return undefined;
  return {
    version: policy.version === VARIATION_POLICY_VERSION ? policy.version : undefined,
    content: { text: policy.text, industries: INDUSTRIES, organizationalForms: ORGANIZATIONAL_FORMS },
  };
}

const formatWhen = PACKAGE_DESIGNER_INPUT_CONTRACT.required.find((r) => r.artifact === "flight-format-text")?.when;

// package-designer-input-contract.ts
async function sourcesFor(services: DesignServices, brief: BriefEvent, bundle: BundleEvent): Promise<Sources> {
  const { texts, store } = services;
  const { aim, scenarioVariationConstraints } = brief.data;
  const sources: Partial<Record<keyof Sources, Source | undefined>> = {
    "role-contract": file(texts, ROLE_CONTRACT_FILES["Package Designer"]),
    "scenario-grammar": file(texts, "scenario-grammar.md"),
    "variation-policy": variationPolicy(texts),
    "collins-grounding-policy": file(texts, "collins-grounding-policy.md"),
    "designer-output-schema": {
      version: `designer-output.schema ${DESIGNER_OUTPUT_SCHEMA_VERSION}, collins-response.schema ${COLLINS_RESPONSE_SCHEMA_VERSION}`,
      content: z.toJSONSchema(DesignerOutput),
    },
    "flight-package-schema": { version: FLIGHT_PACKAGE_SCHEMA_VERSION, content: z.toJSONSchema(FlightPackage) },
    "capability-text": constitution(texts, aim),
    "flight-format-text": constitution(texts, formatWhen ?? ""),
    "practice-brief": { version: keyOf(brief), content: brief.data },
    "collins-evidence-bundle": { version: keyOf(bundle), content: bundle.data },
  };
  if (scenarioVariationConstraints.minimumStructuralDifferences > 0) {
    const flights = await store.pilotFlights(brief.pilotId, LAST_FLOWN_STEPS);
    const last = lastFlownPackageOnAim(flights, brief.pilotId, aim);
    if (last !== null) sources["last-flown-package-on-aim"] = { version: last.id, content: last };
  }
  const loaded: [string, Source | undefined][] = Object.entries(sources);
  return Object.fromEntries(loaded.filter(([, source]) => source !== undefined));
}

// DC-01; MVP §11, *The Run Harness*, *Errors, retries and logs*
export async function designPackage(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
): Promise<Generation<DesignerOutput>> {
  const context = assembleContext(PACKAGE_DESIGNER_INPUT_CONTRACT, await sourcesFor(services, brief, bundle));
  if (!context.ok) throw new Error(`the Package Designer's context cannot be assembled: ${context.reasons.join("; ")}`);
  return retried((retry) =>
    generate(services, {
      pilotId: brief.pilotId,
      key: { flightId: brief.flightId, step: "package designer", attempt: "1", turnIndex: 0, retry },
      component: "Package Designer",
      contract: PACKAGE_DESIGNER_INPUT_CONTRACT,
      context: context.value,
      model: services.models["Package Designer"],
      output: { name: "DesignerOutput", version: DESIGNER_OUTPUT_SCHEMA_VERSION, schema: DesignerOutput },
    }),
  );
}
