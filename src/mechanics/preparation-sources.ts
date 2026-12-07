// package-designer-input-contract.ts; package-quality-gate-input-contract.ts; role-input-contract.schema.ts, `INPUT_ARTIFACT_SOURCES`
import { keyOf, type FlightEvent, type Step } from "@/authored/flight-record.schema";
import type { RoleInputContract } from "@/authored/role-input-contract.schema";
import { INDUSTRIES, ORGANIZATIONAL_FORMS, VARIATION_POLICY_VERSION } from "@/authored/variation-policy";
import { authoredText, constitutionText, type AuthoredTexts } from "./authored-texts";
import type { Source, Sources } from "./context-assembler";
import type { FlightRecordStore } from "./flight-record-store";
import { lastFlownPackageOnAim } from "./flight-record-views";

export type BriefEvent = Extract<FlightEvent, { step: "practice brief" }>;
export type BundleEvent = Extract<FlightEvent, { step: "bundle" }>;

// VP-03; PS-10
const LAST_FLOWN_STEPS = [
  "practice brief",
  "bundle",
  "package designer",
  "package flown",
] as const satisfies readonly Step[];

// INPUT_ARTIFACT_SOURCES, `capability-text`, `flight-format-text`
function constitution(texts: AuthoredTexts, reference: string): Source | undefined {
  const found = constitutionText(texts, reference);
  return found === undefined ? undefined : { version: found.version, content: found.text };
}

export const file = (texts: AuthoredTexts, name: string): Source | undefined => {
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

// INPUT_ARTIFACT_SOURCES
export function briefSources(
  texts: AuthoredTexts,
  contract: RoleInputContract,
  brief: BriefEvent,
  bundle: BundleEvent,
): Sources {
  const formatWhen = contract.required.find((r) => r.artifact === "flight-format-text")?.when ?? "";
  const sources: Partial<Record<keyof Sources, Source | undefined>> = {
    "scenario-grammar": file(texts, "scenario-grammar.md"),
    "variation-policy": variationPolicy(texts),
    "collins-grounding-policy": file(texts, "collins-grounding-policy.md"),
    "capability-text": constitution(texts, brief.data.aim),
    "flight-format-text": constitution(texts, formatWhen),
    "practice-brief": { version: keyOf(brief), content: brief.data },
    "collins-evidence-bundle": { version: keyOf(bundle), content: bundle.data },
  };
  const loaded: [string, Source | undefined][] = Object.entries(sources);
  return Object.fromEntries(loaded.filter(([, source]) => source !== undefined));
}

// VP-03; INPUT_ARTIFACT_SOURCES, `last-flown-package-on-aim`; SC §16.8
export async function lastFlownSource(store: FlightRecordStore, brief: BriefEvent): Promise<Sources> {
  const { aim, scenarioVariationConstraints } = brief.data;
  if (scenarioVariationConstraints.minimumStructuralDifferences === 0) return {};
  const flights = await store.pilotFlights(brief.pilotId, LAST_FLOWN_STEPS);
  const last = lastFlownPackageOnAim(flights, brief.pilotId, aim);
  return last === null ? {} : { "last-flown-package-on-aim": { version: last.id, content: last } };
}
