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
