/**
 * SC §5.4; MVP §11, model rule 1; #46; #55; flight-record.schema.ts
 *
 * `producedWith` is the one name, across every generated artifact, for the
 * versions that produced it: a code-made artifact (a Practice Brief, a Collins
 * Evidence Bundle, a Quality Gate Report) carries it directly, and an LLM output
 * carries it inside its stamp.
 */
import { z } from "zod/v4";

export const STAMP_SCHEMA_VERSION = "0.3";

const text = z.string().min(1);

/** MVP §3 */
export const LlmComponent = z.enum([
  "Package Designer",
  "Package Quality Gate",
  "Runtime",
  "Evaluator",
  "Session Analyzer",
]);

export const Stamp = z
  .object({
    component: LlmComponent,
    model: text.describe("The model ID as configured, such as claude-opus-5-5. MVP §11."),
    effort: text.describe("The effort as configured. MVP §11."),
    producedWith: z
      .record(z.string(), text)
      .refine((v) => Object.keys(v).length > 0, { error: "a stamp names at least one artifact version" })
      .describe(
        "Each artifact the context was built from, and its version, as the Context Assembler loaded it; complete when it names every versioned artifact the Role Input Contract loaded (MVP §11). SC §5.4, §11.4.",
      ),
  })
  .strict();

export type LlmComponent = z.infer<typeof LlmComponent>;
export type Stamp = z.infer<typeof Stamp>;
