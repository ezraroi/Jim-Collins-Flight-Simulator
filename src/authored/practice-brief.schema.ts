/**
 * Practice Brief schema, version 0.3.
 *
 * Shape only. A Practice Brief is the output of the Practice Selection Policy
 * (SC §8.1) and what the Package Designer reads. Which values the policy puts in
 * each field is stated by the Practice Selection Strategy,
 * practice-selection-strategy.md ("PS-nn"), and select-practice.ts builds it.
 *
 * It holds the fields the MVP uses (practice-selection-strategy.md, PS-11), and no
 * field can carry a prediction about the pilot: SC §8.1's Invariant.
 */
import { z } from "zod/v4";
import { INDUSTRIES, ORGANIZATIONAL_FORMS } from "./variation-policy";
import { Capability, FlightFormat } from "./flight-package.schema";

export const PRACTICE_BRIEF_SCHEMA_VERSION = "0.3";

const id = z.string().min(1);
const text = z.string().min(1);

/** The aims the draw runs over: the five PC §11.2 lists for a conversational simulation. PS-05. */
export const Aim = Capability.extract([
  "PC §9.2 Conceptual accuracy",
  "PC §9.3 Discrimination",
  "PC §9.4 Investigation",
  "PC §9.5 Advisory intervention craft",
  "PC §9.6 Adaptive response",
]);

/** SC §5.4: a generated artifact retains references to the versions that produced it. */
export const BriefProducedWith = z
  .object({
    practiceBriefSchema: text,
    practiceSelectionStrategy: text,
    variationPolicy: text,
  })
  .catchall(text);

export const PracticeBrief = z
  .object({
    id,
    producedWith: BriefProducedWith,
    aim: Aim.describe("The aimed capability, as a PC §9 reference. SC §8.1; PS-05."),
    flightFormat: FlightFormat.describe("SC §8.1; PS-04."),
    collinsRetrievalDirection: z
      .object({
        conceptId: id.describe(
          "The concept drawn for this flight, a node ID in the product's copy of the Collins graph. CG-01.",
        ),
        seed: text.describe("The seed the case draw runs on. CG-06; composeBundle."),
      })
      .strict()
      .describe("SC §8.1; Collins grounding policy, CG-01."),
    patternsToAvoid: z
      .object({
        industries: z.array(z.enum(INDUSTRIES)),
        organizationalForms: z.array(z.enum(ORGANIZATIONAL_FORMS)),
      })
      .strict()
      .describe("Recently overused patterns to avoid. SC §8.1; PS-09; VP-02."),
    scenarioVariationConstraints: z
      .object({
        minimumStructuralDifferences: z
          .number()
          .int()
          .min(0)
          .describe(
            "How many structural dimensions the package must differ in from the pilot's last flown package on this aim. 0 where the pilot has not met the aim. VP-03; PS-10.",
          ),
      })
      .strict()
      .describe("Scenario variation constraints. SC §8.1."),
    selectionRationale: text.describe("Why these values were drawn. SC §8.1; PS-12."),
  })
  .strict();

export type PracticeBrief = z.infer<typeof PracticeBrief>;
