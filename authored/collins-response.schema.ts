/**
 * Collins response schema, version 0.1.
 *
 * Shape only. When a Collins Evidence Bundle is silent on a concept, a component
 * qualifies, defers, or withholds (SC §6.8), and records each such response in
 * its own output: the concept named, which of the three it was, and where in the
 * flight (Collins grounding policy, CG-21 to CG-24; MVP §5, row 8).
 */
import { z } from "zod/v4";

export const COLLINS_RESPONSE_SCHEMA_VERSION = "0.1";

const text = z.string().min(1);

export const CollinsResponse = z
  .object({
    conceptNamed: text.describe("The concept the bundle was silent on, as the component named it. CG-24."),
    response: z.enum(["withhold", "defer", "qualify"]).describe("Which of the three responses it was. CG-21 to CG-23."),
    where: text.describe("Where in the component's output, or in the flight, it was made. CG-24."),
  })
  .strict();

export type CollinsResponse = z.infer<typeof CollinsResponse>;
