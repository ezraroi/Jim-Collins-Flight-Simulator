// MVP §11, *The model*, rule 1; CODING_STANDARDS.md
import type { LlmComponent } from "@/authored/stamp.schema";
import { ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";

export interface ModelChoice {
  model: string;
  effort: string;
}

export type Models = Record<LlmComponent, ModelChoice>;

// MVP §11, *The model*
const HEADER = /^\*\*Model:\*\* `([^`]+)` \*\*Effort:\*\* `([^`]+)`$/gm;

export function modelsOf(texts: AuthoredTexts): Models {
  const choiceOf = (component: LlmComponent): ModelChoice => {
    const file = ROLE_CONTRACT_FILES[component];
    const found = [...(texts.get(file) ?? "").matchAll(HEADER)];
    const [header] = found;
    const [, model, effort] = header ?? [];
    if (found.length !== 1 || model === undefined || effort === undefined)
      throw new Error(`${file} does not state its Model and Effort once in its header`);
    return { model, effort };
  };
  return {
    "Package Designer": choiceOf("Package Designer"),
    "Package Quality Gate": choiceOf("Package Quality Gate"),
    Runtime: choiceOf("Runtime"),
    Evaluator: choiceOf("Evaluator"),
    "Session Analyzer": choiceOf("Session Analyzer"),
  };
}
