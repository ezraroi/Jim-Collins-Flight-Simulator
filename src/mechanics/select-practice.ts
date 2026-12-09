import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { authoredText, type AuthoredTexts } from "./authored-texts";
import type { Collins } from "./collins";
import { drawableConcepts } from "./compose-bundle";
import { PracticeBrief, Aim, PRACTICE_BRIEF_SCHEMA_VERSION } from "@/authored/practice-brief.schema";
import {
  INDUSTRIES,
  MINIMUM_STRUCTURAL_DIFFERENCES,
  ORGANIZATIONAL_FORMS,
  SIMULATED_CLIENT_NAMES,
  VARIATION_POLICY_VERSION,
  type Industry,
  type OrganizationalForm,
} from "@/authored/variation-policy";

const STRATEGY = "practice-selection-strategy.md";

export interface Strategy {
  version: string;
  patternWindow: number;
}

export function strategyOf(texts: AuthoredTexts): Strategy {
  const found = authoredText(texts, STRATEGY);
  const window = found?.text.match(/^\|[^|]+\|\s*(\d+)\s*\|\s*PS-09\s*\|$/m)?.[1];
  if (found?.version === undefined || window === undefined)
    throw new Error(`${STRATEGY} does not state its version, or PS-09's window in its Parameters`);
  return { version: found.version, patternWindow: Number(window) };
}

export type AimValue = (typeof Aim)["options"][number];

export type FlightHistoryEntry = {
  aim: AimValue;
  conceptId: string;
  industry: Industry;
  organizationalForm: OrganizationalForm;
};

function unit(seed: string, stream: string): number {
  const digest = createHash("sha256").update(`${seed}:${stream}`).digest();
  return digest.readUInt32BE(0) / 2 ** 32;
}

function weightedDraw<T extends string>(candidates: readonly T[], timesMet: (c: T) => number, u: number): T {
  const weight = (c: T) => 1 / (1 + timesMet(c));
  const total = candidates.map(weight).reduce((a, b) => a + b, 0);
  let point = u * total;
  for (const candidate of candidates) {
    point -= weight(candidate);
    if (point < 0) return candidate;
  }
  const last = candidates.at(-1);
  assert(last !== undefined, "the draw has no candidates");
  return last;
}

function uniformDraw<T>(candidates: readonly T[], u: number): T {
  const drawn = candidates[Math.min(candidates.length - 1, Math.floor(u * candidates.length))];
  assert(drawn !== undefined, "the draw has no candidates");
  return drawn;
}

/** PS-13 */
function drawName(seed: string) {
  const culture = uniformDraw(SIMULATED_CLIENT_NAMES, unit(seed, "culture"));
  const first = uniformDraw(culture.firstNames, unit(seed, "first name"));
  const family = uniformDraw(culture.familyNames, unit(seed, "family name"));
  return { name: `${first} ${family}`, culture: culture.culture };
}

const count = <T>(items: readonly T[], is: (item: T) => boolean) => items.filter(is).length;

export function selectPractice(
  collins: Collins,
  strategy: Strategy,
  history: readonly FlightHistoryEntry[],
  seed: string,
): PracticeBrief {
  const aims = [...Aim.options].sort();
  const aim = weightedDraw(aims, (a) => count(history, (h) => h.aim === a), unit(seed, "aim"));
  const concepts = drawableConcepts(collins)
    .map((c) => c.id)
    .sort();
  const conceptId = weightedDraw(concepts, (c) => count(history, (h) => h.conceptId === c), unit(seed, "concept"));
  const recent = history.slice(-strategy.patternWindow);
  const industries = INDUSTRIES.filter((i) => recent.some((h) => h.industry === i));
  const organizationalForms = ORGANIZATIONAL_FORMS.filter((f) => recent.some((h) => h.organizationalForm === f));
  const aimMet = count(history, (h) => h.aim === aim);
  const minimumStructuralDifferences = aimMet > 0 ? MINIMUM_STRUCTURAL_DIFFERENCES : 0;

  const client = drawName(seed);

  const conceptName = collins.node(conceptId)?.name;
  assert(conceptName !== undefined, `${conceptId} is not in the copy`);
  return PracticeBrief.parse({
    id: `practice-brief:${seed}`,
    producedWith: {
      practiceBriefSchema: PRACTICE_BRIEF_SCHEMA_VERSION,
      practiceSelectionStrategy: strategy.version,
      variationPolicy: VARIATION_POLICY_VERSION,
      collinsCopy: String(collins.manifest.version),
    },
    aim,
    flightFormat: "conversational simulation",
    collinsRetrievalDirection: { conceptId, seed },
    patternsToAvoid: { industries, organizationalForms },
    scenarioVariationConstraints: { minimumStructuralDifferences, simulatedClientName: client.name },
    selectionRationale:
      `Aim "${aim}" drawn with weight 1/(1+${String(aimMet)}) over ${String(aims.length)} aims; ` +
      `concept "${conceptName}" drawn with weight 1/(1+${String(count(history, (h) => h.conceptId === conceptId))}) over ${String(concepts.length)} concepts; ` +
      `simulated client's name "${client.name}" drawn uniformly from the ${client.culture} lists; ` +
      `patterns to avoid read from the last ${String(recent.length)} of ${String(history.length)} flights met.`,
  });
}
