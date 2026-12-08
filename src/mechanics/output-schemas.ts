import type { z } from "zod/v4";
import { DesignerTurn1Output, DesignerTurn2Output } from "@/authored/designer-output.schema";
import { EvaluatorOutput } from "@/authored/evaluation-report.schema";
import { DisputeDecisionOutput, DisputeTalkOutput } from "@/authored/feedback-record.schema";
import { GateFindings } from "@/authored/quality-gate-report.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { SessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import type { LlmComponent } from "@/authored/stamp.schema";

/** MVP §11, model rule 2: every schema an LLM output is read under, each sent to the API as that output's shape */
export const LLM_OUTPUT_SCHEMAS = [
  { name: "DesignerTurn1Output", component: "Package Designer", schema: DesignerTurn1Output },
  { name: "DesignerTurn2Output", component: "Package Designer", schema: DesignerTurn2Output },
  { name: "GateFindings", component: "Package Quality Gate", schema: GateFindings },
  { name: "RuntimeTurn", component: "Runtime", schema: RuntimeTurn },
  { name: "EvaluatorOutput", component: "Evaluator", schema: EvaluatorOutput },
  { name: "DisputeTalkOutput", component: "Evaluator", schema: DisputeTalkOutput },
  { name: "DisputeDecisionOutput", component: "Evaluator", schema: DisputeDecisionOutput },
  { name: "SessionAnalyzerOutput", component: "Session Analyzer", schema: SessionAnalyzerOutput },
] as const satisfies readonly { name: string; component: LlmComponent; schema: z.ZodType }[];

/** The API's documented limits on the schemas of one request, as of 8 December 2026: optional fields, and fields of a union type */
export const API_SCHEMA_LIMITS = { optional: 24, union: 16 } as const;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** What one request's JSON Schema holds against the API's documented limits */
export function schemaCounts(jsonSchema: unknown): { optional: number; union: number } {
  const counts = { optional: 0, union: 0 };
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (!isRecord(node)) return;
    const { properties, required, anyOf, oneOf, type } = node;
    if (isRecord(properties)) {
      const kept = new Set(Array.isArray(required) ? required : []);
      counts.optional += Object.keys(properties).filter((key) => !kept.has(key)).length;
    }
    if (Array.isArray(anyOf) || Array.isArray(oneOf) || Array.isArray(type)) counts.union += 1;
    Object.values(node).forEach(walk);
  };
  walk(jsonSchema);
  return counts;
}
