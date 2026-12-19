import { keyOf, type FlightEvent, type Step } from "@/authored/flight-record.schema";
import type { RoleInputContract } from "@/authored/role-input-contract.schema";
import { INDUSTRIES, ORGANIZATIONAL_FORMS, VARIATION_POLICY_VERSION } from "@/authored/variation-policy";
import { FLIGHT_LANGUAGES, type FlightLanguage } from "@/authored/flight-languages";
import type { LlmComponent } from "@/authored/stamp.schema";
import {
  authoredText,
  constitutionText,
  modelText,
  partOf,
  ROLE_CONTRACT_FILES,
  type AuthoredTexts,
} from "./authored-texts";
import type { Source, Sources } from "./context-assembler";
import type { FlightRecordStore } from "./flight-record-store";
import { lastFlownPackageOnAim } from "./flight-record-views";

export type BriefEvent = Extract<FlightEvent, { step: "practice brief" }>;
export type BundleEvent = Extract<FlightEvent, { step: "bundle" }>;

const LAST_FLOWN_STEPS = [
  "practice brief",
  "bundle",
  "package designer",
  "package flown",
] as const satisfies readonly Step[];

function constitution(texts: AuthoredTexts, reference: string): Source | undefined {
  const found = constitutionText(texts, reference);
  return found === undefined ? undefined : { version: found.version, content: found.text };
}

export const file = (texts: AuthoredTexts, name: string): Source | undefined => {
  const found = authoredText(texts, name);
  return found === undefined ? undefined : { version: found.version, content: modelText(found.text) };
};

/** IF-38 */
export const flightLanguageText = (texts: AuthoredTexts, language: FlightLanguage): Source | undefined => {
  const found = file(texts, FLIGHT_LANGUAGES[language].text);
  return found === undefined ? undefined : { ...found, version: [found.version, language].join(" ") };
};

export const roleContract = (texts: AuthoredTexts, role: LlmComponent): Source | undefined => {
  const found = authoredText(texts, ROLE_CONTRACT_FILES[role]);
  return found === undefined ? undefined : { version: found.version, content: modelText(found.text, "removed") };
};

export function variationPolicy(texts: AuthoredTexts): Source | undefined {
  const policy = authoredText(texts, "variation-policy.md");
  if (policy === undefined) return undefined;
  const text = modelText(policy.text);
  const parts = [...text.matchAll(/^## (Part \d+)\./gm)].flatMap(([, part = ""]) => {
    const found = partOf(text, part);
    return found.ok ? [[part, found.value] as const] : [];
  });
  return {
    version: policy.version === VARIATION_POLICY_VERSION ? policy.version : undefined,
    content: { ...Object.fromEntries(parts), industries: INDUSTRIES, organizationalForms: ORGANIZATIONAL_FORMS },
  };
}

export function briefSources(
  texts: AuthoredTexts,
  contract: RoleInputContract,
  brief: BriefEvent,
  bundle: BundleEvent,
  language: FlightLanguage,
): Sources {
  const formatWhen = contract.required.find((r) => r.artifact === "flight-format-text")?.when ?? "";
  const sources: Partial<Record<keyof Sources, Source | undefined>> = {
    "force-words": file(texts, "force-words.md"),
    "flight-language-text": flightLanguageText(texts, language),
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

export async function lastFlownSource(store: FlightRecordStore, brief: BriefEvent): Promise<Sources> {
  const { aim, scenarioVariationConstraints } = brief.data;
  if (scenarioVariationConstraints.minimumStructuralDifferences === 0) return {};
  const flights = await store.pilotFlights(brief.pilotId, LAST_FLOWN_STEPS);
  const last = lastFlownPackageOnAim(flights, brief.pilotId, aim);
  return last === null ? {} : { "last-flown-package-on-aim": { version: last.id, content: last } };
}
