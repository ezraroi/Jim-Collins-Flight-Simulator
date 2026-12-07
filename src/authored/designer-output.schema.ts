/** SC §12.1; MVP §5, row 8; flight-package.schema.ts; runtime-input-contract.ts; CG-22, CG-24; SC §11.3 */
import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { FlightPackageContent } from "./flight-package.schema";

export const DESIGNER_OUTPUT_SCHEMA_VERSION = "0.3";

export const DesignerOutput = z
  .object({
    package: FlightPackageContent.describe(
      "The package's content. Code builds the Flight Package from it, with its ID and references.",
    ),
    collinsResponses: z
      .array(CollinsResponse.extend({ response: z.enum(["withhold", "qualify"]) }).strict())
      .describe("Every Collins claim the Package Designer withheld or qualified for lack of evidence. CG-24."),
  })
  .strict();

export type DesignerOutput = z.infer<typeof DesignerOutput>;
