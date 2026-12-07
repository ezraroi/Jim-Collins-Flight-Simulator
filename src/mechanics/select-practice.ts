/**
 * The Practice Selection Strategy's code (practice-selection-strategy.md, PS-01
 * to PS-12), which the Practice Selection Policy runs: from a pilot's flight
 * history and a seed, one Practice Brief.
 *
 * Code, never an LLM (MVP §7). The same history, seed and copy give the same
 * Brief (PS-08). It reads which aims, concepts, industries and organizational
 * forms a pilot has met and nothing else: `FlightHistoryEntry` has no field for
 * how the pilot performed, so the policy cannot read it (PS-02).
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Collins } from "./collins";
import { drawableConcepts } from "./compose-bundle";
import { PracticeBrief, Aim, PRACTICE_BRIEF_SCHEMA_VERSION } from "@/authored/practice-brief.schema";
import {
  INDUSTRIES,
  MINIMUM_STRUCTURAL_DIFFERENCES,
  ORGANIZATIONAL_FORMS,
  VARIATION_POLICY_VERSION,
  type Industry,
  type OrganizationalForm,
} from "@/authored/variation-policy";

const PRACTICE_SELECTION_STRATEGY_VERSION = "0.5";

/** PS-09: how many of the pilot's most recent flights the patterns to avoid are read from. */
export const PATTERN_WINDOW = 5;

export type AimValue = (typeof Aim)["options"][number];

/**
 * One flight the pilot met, in order, oldest first (PS-03: a flight that
 * reached the Runtime). No field here describes how the pilot did (PS-02).
 */
export type FlightHistoryEntry = {
  aim: AimValue;
  conceptId: string;
  industry: Industry;
  organizationalForm: OrganizationalForm;
};

/** A number in [0, 1) that depends only on the seed and the stream name. */
function unit(seed: string, stream: string): number {
  const digest = createHash("sha256").update(`${seed}:${stream}`).digest();
  return digest.readUInt32BE(0) / 2 ** 32;
}

/**
 * PS-06: weight 1 / (1 + times met). Candidates are taken in a fixed order, so
 * the draw is a function of the history and the seed alone.
 */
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

const count = <T>(items: readonly T[], is: (item: T) => boolean) => items.filter(is).length;

export function selectPractice(collins: Collins, history: readonly FlightHistoryEntry[], seed: string): PracticeBrief {
  // PS-05
  const aims = [...Aim.options].sort();
  const aim = weightedDraw(aims, (a) => count(history, (h) => h.aim === a), unit(seed, "aim"));
  // PS-07, CG-02
  const concepts = drawableConcepts(collins)
    .map((c) => c.id)
    .sort();
  const conceptId = weightedDraw(concepts, (c) => count(history, (h) => h.conceptId === c), unit(seed, "concept"));
  // PS-09
  const recent = history.slice(-PATTERN_WINDOW);
  const industries = INDUSTRIES.filter((i) => recent.some((h) => h.industry === i));
  const organizationalForms = ORGANIZATIONAL_FORMS.filter((f) => recent.some((h) => h.organizationalForm === f));
  // PS-10
  const aimMet = count(history, (h) => h.aim === aim);
  const minimumStructuralDifferences = aimMet > 0 ? MINIMUM_STRUCTURAL_DIFFERENCES : 0;

  const conceptName = collins.node(conceptId)?.name;
  assert(conceptName !== undefined, `${conceptId} is not in the copy`);
  return PracticeBrief.parse({
    id: `practice-brief:${seed}`,
    producedWith: {
      practiceBriefSchema: PRACTICE_BRIEF_SCHEMA_VERSION,
      practiceSelectionStrategy: PRACTICE_SELECTION_STRATEGY_VERSION,
      variationPolicy: VARIATION_POLICY_VERSION,
      collinsCopy: String(collins.manifest.version),
    },
    aim,
    flightFormat: "conversational simulation",
    collinsRetrievalDirection: { conceptId, seed },
    patternsToAvoid: { industries, organizationalForms },
    scenarioVariationConstraints: { minimumStructuralDifferences },
    selectionRationale:
      `Aim "${aim}" drawn with weight 1/(1+${String(aimMet)}) over ${String(aims.length)} aims; ` +
      `concept "${conceptName}" drawn with weight 1/(1+${String(count(history, (h) => h.conceptId === conceptId))}) over ${String(concepts.length)} concepts; ` +
      `patterns to avoid read from the last ${String(recent.length)} of ${String(history.length)} flights met.`,
  });
}
