// MVP §11, *The model*, rule 1; CODING_STANDARDS.md
import { z } from "zod/v4";
import type { LlmComponent } from "@/authored/stamp.schema";
import { ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";

export interface ModelChoice {
  model: string;
  effort: string;
  maxOutputTokens: number;
}

export type Models = Record<LlmComponent, ModelChoice>;

// MVP §11, *The model*
const HEADER = /^\*\*Model:\*\* `([^`]+)` \*\*Effort:\*\* `([^`]+)` \*\*Maximum output tokens:\*\* `([1-9]\d*)`$/gm;

export function modelsOf(texts: AuthoredTexts): Models {
  const choiceOf = (component: LlmComponent): ModelChoice => {
    const file = ROLE_CONTRACT_FILES[component];
    const found = [...(texts.get(file) ?? "").matchAll(HEADER)];
    const [header] = found;
    const [, model, effort, maxOutputTokens] = header ?? [];
    if (found.length !== 1 || model === undefined || effort === undefined || maxOutputTokens === undefined)
      throw new Error(`${file} does not state its Model, Effort and Maximum output tokens once in its header`);
    return { model, effort, maxOutputTokens: Number(maxOutputTokens) };
  };
  return {
    "Package Designer": choiceOf("Package Designer"),
    "Package Quality Gate": choiceOf("Package Quality Gate"),
    Runtime: choiceOf("Runtime"),
    Evaluator: choiceOf("Evaluator"),
    "Session Analyzer": choiceOf("Session Analyzer"),
  };
}

const FirstCall = z.object({
  context: z.object({ request: z.object({ max_tokens: z.number().int().positive() }) }),
  stamp: z.object({ model: z.string(), effort: z.string() }),
});

// MVP §11, *How the application runs*: an open conversation runs on its first call's model, effort and maximum output length
export function firstCallChoice(data: unknown): ModelChoice {
  const { context, stamp } = FirstCall.parse(data);
  return { model: stamp.model, effort: stamp.effort, maxOutputTokens: context.request.max_tokens };
}
