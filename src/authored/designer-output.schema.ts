import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { designerContentFields, designRules, DesignerPackageContent, worldRules } from "./flight-package.schema";

export const DESIGNER_OUTPUT_SCHEMA_VERSION = "0.5";

const collinsResponses = z
  .array(CollinsResponse.extend({ response: z.enum(["withhold", "qualify"]) }).strict())
  .describe("Every Collins claim the Package Designer withheld or qualified for lack of evidence. CG-24.");

export const DesignerOutput = z
  .object({
    package: DesignerPackageContent.describe(
      "The package's content. Code builds the Flight Package from it, with its ID, its references and the simulated client's name.",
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
} = designerContentFields;

/** DC-21 */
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
      .describe("The first part of the package's content. DC-21."),
    collinsResponses: collinsResponses.describe(
      "Every Collins claim the Package Designer withheld or qualified for lack of evidence in this turn. CG-24.",
    ),
  })
  .strict()
  .describe("Turn 1 of 2 of the Designer Output. DC-21.");

export type DesignerTurn1Output = z.infer<typeof DesignerTurn1Output>;

export const DesignerTurn2Output = z
  .object({
    package: z
      .object({ validPerturbations, interactionRequirements, evaluationContract, runtimeBoundaries })
      .strict()
      .check(z.superRefine(designRules))
      .describe("The rest of the package's content. DC-21."),
    collinsResponses: collinsResponses.describe(
      "Every Collins claim the Package Designer withheld or qualified for lack of evidence in this turn. CG-24.",
    ),
  })
  .strict()
  .describe("Turn 2 of 2 of the Designer Output. DC-21.");

export type DesignerTurn2Output = z.infer<typeof DesignerTurn2Output>;

/** DC-21; MVP §11, *How a request is built* */
export const joinedDesignerOutput = (turn1: DesignerTurn1Output, turn2: DesignerTurn2Output) => ({
  package: { ...turn1.package, ...turn2.package },
  collinsResponses: [...turn1.collinsResponses, ...turn2.collinsResponses],
});
