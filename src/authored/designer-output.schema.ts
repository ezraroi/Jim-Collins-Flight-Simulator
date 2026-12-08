import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { contentFields, designRules, FlightPackageContent, worldRules } from "./flight-package.schema";

export const DESIGNER_OUTPUT_SCHEMA_VERSION = "0.4";

const collinsResponses = z
  .array(CollinsResponse.extend({ response: z.enum(["withhold", "qualify"]) }).strict())
  .describe("Every Collins claim the Package Designer withheld or qualified for lack of evidence. CG-24.");

export const DesignerOutput = z
  .object({
    package: FlightPackageContent.describe(
      "The package's content. Code builds the Flight Package from it, with its ID and references.",
    ),
    collinsResponses,
  })
  .strict();

export type DesignerOutput = z.infer<typeof DesignerOutput>;

const {
  initialScene,
  organization,
  pilotRole,
  consequentialTension,
  requestedResponse,
  sceneSource,
  strategicStructure,
  scenarioWorld,
  validPerturbations,
  interactionRequirements,
  evaluationContract,
  runtimeBoundaries,
} = contentFields;

/** #106: the Package Designer writes the Designer Output in two turns of one conversation, each with its own schema */
export const DesignerTurn1Output = z
  .object({
    package: z
      .object({
        initialScene,
        organization,
        pilotRole,
        consequentialTension,
        requestedResponse,
        sceneSource,
        strategicStructure,
        scenarioWorld,
      })
      .strict()
      .check(z.superRefine(worldRules))
      .describe("The first part of the package's content: the scene, its strategic structure and its Scenario World."),
    collinsResponses: collinsResponses.describe(
      "Every Collins claim withheld or qualified for lack of evidence in writing this turn. CG-24.",
    ),
  })
  .strict()
  .describe(
    "Turn 1 of 2 of the Designer Output. Write the first part of the package below, and record the Collins claims you withheld or qualified in writing it. Your second turn writes the rest of the same package: its perturbations, Interaction Requirements, Evaluation Contract and runtime boundaries.",
  );

export type DesignerTurn1Output = z.infer<typeof DesignerTurn1Output>;

export const DesignerTurn2Output = z
  .object({
    package: z
      .object({ validPerturbations, interactionRequirements, evaluationContract, runtimeBoundaries })
      .strict()
      .check(z.superRefine(designRules))
      .describe("The rest of the package's content, for the scene and the Scenario World of turn 1."),
    collinsResponses: collinsResponses.describe(
      "Every Collins claim withheld or qualified for lack of evidence in writing this turn, and none recorded in turn 1. CG-24.",
    ),
  })
  .strict()
  .describe(
    "Turn 2 of 2 of the Designer Output. With your first turn before you, write the rest of the same package, consistent with it, and record the Collins claims you withheld or qualified in writing it. A fact perturbation introduces only facts of turn 1's Scenario World, and every revealable fact with no reveal condition is introduced by a perturbation. Code joins the two turns into one Designer Output.",
  );

export type DesignerTurn2Output = z.infer<typeof DesignerTurn2Output>;

/** #106: code joins the two turns; the Designer Output is the authority on the result */
export const joinedDesignerOutput = (turn1: DesignerTurn1Output, turn2: DesignerTurn2Output) => ({
  package: { ...turn1.package, ...turn2.package },
  collinsResponses: [...turn1.collinsResponses, ...turn2.collinsResponses],
});
