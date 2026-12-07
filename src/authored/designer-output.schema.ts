/**
 * Package Designer output schema, version 0.2.
 *
 * Shape only. What one run of the Package Designer produces (SC §12.1): a Flight
 * Package's content, with no identifier code knows (flight-package.schema.ts),
 * and a record of each Collins claim it withheld or qualified for lack
 * of evidence (CG-24, MVP §5 row 8). The Runtime receives the package and never
 * the record, which is why the record is not a field of the package.
 *
 * The Package Designer addresses no pilot, so it has no occasion to defer
 * (CG-22) and its record admits two responses. The Designer's reasoning is not
 * part of the output: the Package Quality Gate must not receive it (SC §11.3),
 * and an output with no field for it cannot carry it to the Gate.
 */
import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { FlightPackageContent } from "./flight-package.schema";

export const DESIGNER_OUTPUT_SCHEMA_VERSION = "0.2";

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
