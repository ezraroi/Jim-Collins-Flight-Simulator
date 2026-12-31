import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod/v4";
import { LlmComponent } from "@/authored/stamp.schema";

export interface ModelChoice {
  model: string;
  effort: string;
  maxOutputTokens: number;
}

export type Models = Record<LlmComponent, ModelChoice>;

export const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

const MODELS_FILE = join("src", "mechanics", "models.json");

const ModelsFile = z.record(
  LlmComponent,
  z.strictObject({
    model: z.string().regex(/^claude-/),
    effort: z.enum(EFFORTS),
    maxOutputTokens: z.number().int().positive(),
  }),
);

// MVP §11, *The model*
export function loadModels(root: string = process.cwd()): Models {
  const result = ModelsFile.safeParse(JSON.parse(readFileSync(join(root, MODELS_FILE), "utf8")));
  if (!result.success)
    throw new Error(`${MODELS_FILE} fails its check: ${result.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  return result.data;
}

const FirstCall = z.object({
  context: z.object({ request: z.object({ max_tokens: z.number().int().positive() }) }),
  stamp: z.object({ model: z.string(), effort: z.string() }),
});

export function firstCallChoice(data: unknown): ModelChoice {
  const { context, stamp } = FirstCall.parse(data);
  return { model: stamp.model, effort: stamp.effort, maxOutputTokens: context.request.max_tokens };
}
