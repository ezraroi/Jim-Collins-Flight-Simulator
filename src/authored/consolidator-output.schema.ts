import { z } from "zod/v4";
import { Section } from "./collins.schema";
import { CollinsResponse } from "./collins-response.schema";
import { Evidence } from "./evaluation-report.schema";

export const CONSOLIDATOR_OUTPUT_SCHEMA_VERSION = "0.1";

const id = z.string().min(1);
const text = z.string().min(1);

/** CO-03, CO-09; CG-12 */
const RestsOn = z
  .object({
    nodeId: id.describe("A bundle entry's node ID."),
    section: text.describe(
      "The section's heading as written, or `position N` (counting from 1) for a section with none. CG-12.",
    ),
  })
  .strict();

/** CO-04 to CO-06; PC §12.10 */
const Appearance = z
  .object({
    kind: z
      .enum(["followed", "passed by", "limit"])
      // PC §12.10; #121, R3
      .describe(
        "followed: a move of the pilot's followed the concept's mechanism; passed by: the conversation held the concept and the pilot passed it by; limit: the conversation showed where the concept stops. CO-04.",
      ),
    part: text.describe(
      "The part of the concept it concerns, one `concept.meaning` already gives, in plain words, never how well. CO-04, CO-05.",
    ),
    statement: text.describe(
      "Where the concept appeared, as your own reading in calibrated words, the point first. Never a verdict on the pilot. CO-05, CO-06, CO-11.",
    ),
    evidence: z
      .array(Evidence)
      .min(1)
      .describe(
        "The exact words it rests on: the pilot's, the Runtime's, or a fact of the package a question would have opened. CO-06, CO-07.",
      ),
  })
  .strict()
  .check(
    z.superRefine((a, ctx) => {
      if (a.kind === "followed" && !a.evidence.some((e) => e.from === "pilot")) {
        ctx.addIssue({
          code: "custom",
          path: ["evidence"],
          message: "a move the pilot made is quoted in the pilot's own words (PC §12.10; CO-06)",
        });
      }
      if (a.evidence.some((e) => e.from === "bundle")) {
        ctx.addIssue({
          code: "custom",
          path: ["evidence"],
          message: "where the concept appeared is quoted from the conversation or the scene, never the bundle (CO-04)",
        });
      }
    }),
  );

/** CO-09; PC §12.10 */
const Contrast = z
  .object({
    conceptNamed: text.describe("The concept the pilot reached for, as the bundle names it."),
    statement: text.describe("How it differs from the flight's concept, as a contrast only. CO-09."),
    restsOn: z.array(RestsOn).min(1),
  })
  .strict();

/** MVP §5; MVP §11, *The model*; SC §12.6 */
export const ConsolidatorOutput = z
  .object({
    concept: z
      .object({
        // PC §12.10; CO-03
        meaning: text.describe("What Collins means by the flight's concept, briefly, the point first. CO-03, CO-11."),
        restsOn: z.array(RestsOn).min(1).describe("CO-03; CG-12."),
      })
      .strict(),
    // PC §12.10; CO-04
    appearances: z
      .array(Appearance)
      .min(1)
      .describe("Each place the concept appeared, where the flight holds it. CO-04."),
    modelledOn: z
      .object({
        statement: text.describe("Where Collins saw the same structure: each case, named. CO-08."),
        restsOn: z.array(RestsOn).min(1),
      })
      .strict()
      .optional()
      .describe("Written exactly when the scene was modelled on a case, resting on each such case. CO-08."),
    contrasts: z
      .array(Contrast)
      .describe("Empty where the pilot reached for no other concept the bundle holds. CO-09."),
    collinsResponses: z
      .array(CollinsResponse)
      .describe(
        "Each Collins concept the bundle is silent on that this output deferred or qualified. CG-21 to CG-24; CO-09.",
      ),
  })
  .strict();

/** IF-34 */
const Link = z
  .object({
    nodeId: id,
    name: text.describe("The name the link carries on screen: the concept's or the case's, as the bundle names it."),
    sections: z
      .array(Section)
      .min(1)
      .describe("The bundle text the name opens, each section with its kind. #121's forks; CG-14."),
  })
  .strict();

/** SC §8.18; MVP §5 */
export const Consolidation = z
  .object({
    id: id.describe("Code gives it from the event's key."),
    flightId: id,
    output: ConsolidatorOutput,
    concept: Link.describe("The drawn concept (CG-01), from the bundle."),
    cases: z.array(Link).describe("Each case the scene was modelled on (`sceneSource.modelledOn`), from the bundle."),
  })
  .strict();

/** #121's forks: the consolidation locates, the Evaluator weighs */
export const SharedQuotes = z
  .object({
    flightId: id,
    consolidationId: id,
    evaluationReportId: id,
    shared: z
      .array(
        z
          .object({
            quote: text.describe("A pilot quote both texts cite, exactly."),
            appearanceIndexes: z.array(z.number().int().min(0)).min(1),
            judgmentIds: z.array(id).min(1),
          })
          .strict(),
      )
      .describe("Each pilot quote the consolidation and the Evaluation Report both cite. Empty where none is shared."),
    callsForDesignTeamRead: z
      .boolean()
      .describe("True where any quote is shared; the design-team read compares the two."),
  })
  .strict();

export type ConsolidatorOutput = z.infer<typeof ConsolidatorOutput>;
export type Consolidation = z.infer<typeof Consolidation>;
export type SharedQuotes = z.infer<typeof SharedQuotes>;
