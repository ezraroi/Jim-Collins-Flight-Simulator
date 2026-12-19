import { z } from "zod/v4";

export const STAMP_SCHEMA_VERSION = "0.5";

const text = z.string().min(1);

/** MVP §3; SC §12.6 */
export const LlmComponent = z.enum([
  "Package Designer",
  "Package Quality Gate",
  "Runtime",
  "Evaluator",
  "Session Analyzer",
  "Consolidator",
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
        "Each artifact the context was built from, and its version, as the Context Assembler loaded it; complete when it names every versioned artifact the Role Input Contract loaded (MVP §11). The version of the flight language's text also names the language (IF-38). SC §5.4, §11.4.",
      ),
  })
  .strict();

export type LlmComponent = z.infer<typeof LlmComponent>;
export type Stamp = z.infer<typeof Stamp>;
