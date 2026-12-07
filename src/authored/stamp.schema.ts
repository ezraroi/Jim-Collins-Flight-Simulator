/**
 * Stamp schema, version 0.4.
 *
 * Shape only. A stamp says what produced one LLM output: which LLM component,
 * on which model and effort, and the versions of the artifacts its context was
 * built from (SC §5.4; MVP §11, model rule 1). Decided in "The Run Harness"
 * (#46).
 *
 * **No model writes a stamp.** An LLM output's own schema holds content only,
 * and has no field for a stamp (`contracts.test.ts` checks it, K23). Code puts
 * the stamp beside the output when it records it: the model and effort the call
 * ran on — from `MODELS`, the one place in code that holds each component's
 * configuration, or, for a later call in an open conversation, from that
 * conversation's first call's stamp (MVP §11) — and
 * `producedWith` from the Context Assembler, which read those artifacts. The
 * stored event, the output with its stamp, is the generated artifact that
 * retains the references SC §5.4 requires.
 *
 * **What the application adds** ("The flight record", #55; MVP §11): `MODELS`,
 * built from the *Model* and *Effort* lines of the five Role Contracts, so that a
 * contract and its model are one pair under one version; `generate()`, the only
 * path to a model, which makes one attempt and writes one model-call event with
 * the stamp on it (flight-record.schema.ts); and `Generated<T>`, the output with
 * its stamp and key, branded so that code outside `generate()` cannot build one
 * by accident. The brand is a compile-time check on our own write path; it does
 * not survive storage, where this schema is the check.
 *
 * `producedWith` is the one name, across every generated artifact, for the
 * versions that produced it: a code-made artifact (a Practice Brief, a Collins
 * Evidence Bundle, a Quality Gate Report) carries it directly, and an LLM output
 * carries it inside its stamp.
 */
import { z } from "zod/v4";

export const STAMP_SCHEMA_VERSION = "0.4";

const text = z.string().min(1);

/** The five LLM components (MVP §3). */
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
      .refine((v) => Object.keys(v).length > 0, { message: "a stamp names at least one artifact version" })
      .describe(
        "Each artifact the context was built from, and its version, as the Context Assembler loaded it; complete when it names every versioned artifact the Role Input Contract loaded (MVP §11). SC §5.4, §11.4.",
      ),
  })
  .strict();

export type LlmComponent = z.infer<typeof LlmComponent>;
export type Stamp = z.infer<typeof Stamp>;
