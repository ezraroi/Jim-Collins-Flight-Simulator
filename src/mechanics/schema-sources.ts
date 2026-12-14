import { z } from "zod/v4";
import { COLLINS_RESPONSE_SCHEMA_VERSION } from "@/authored/collins-response.schema";
import { CONSOLIDATOR_OUTPUT_SCHEMA_VERSION, ConsolidatorOutput } from "@/authored/consolidator-output.schema";
import {
  DESIGNER_OUTPUT_SCHEMA_VERSION,
  DesignerOutput,
  DesignerTurn1Output,
  DesignerTurn2Output,
} from "@/authored/designer-output.schema";
import { EVALUATION_REPORT_SCHEMA_VERSION, EvaluatorOutput } from "@/authored/evaluation-report.schema";
import {
  DECISION_OUTCOMES,
  DisputeDecisionOutput,
  DisputeTalkOutput,
  FEEDBACK_RECORD_SCHEMA_VERSION,
} from "@/authored/feedback-record.schema";
import { FLIGHT_PACKAGE_SCHEMA_VERSION, FlightPackage } from "@/authored/flight-package.schema";
import { GateFindings, QUALITY_GATE_REPORT_SCHEMA_VERSION } from "@/authored/quality-gate-report.schema";
import type { InputArtifact } from "@/authored/role-input-contract.schema";
import { RUNTIME_MOVE_SCHEMA_VERSION, RuntimeTurn } from "@/authored/runtime-move.schema";
import {
  SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION,
  SessionAnalyzerOutput,
} from "@/authored/session-analyzer-output.schema";
import type { Source } from "./context-assembler";

const COLLINS = `collins-response.schema ${COLLINS_RESPONSE_SCHEMA_VERSION}`;
const EVALUATION = `evaluation-report.schema ${EVALUATION_REPORT_SCHEMA_VERSION}`;
const DESIGNER = `designer-output.schema ${DESIGNER_OUTPUT_SCHEMA_VERSION}, ${COLLINS}`;

export const SCHEMA_SOURCES = {
  "flight-package-schema": { version: FLIGHT_PACKAGE_SCHEMA_VERSION, content: z.toJSONSchema(FlightPackage) },
  "designer-output-schema": { version: DESIGNER, content: z.toJSONSchema(DesignerOutput) },
  "designer-turn-1-schema": { version: DESIGNER, content: z.toJSONSchema(DesignerTurn1Output) },
  "designer-turn-2-schema": { version: DESIGNER, content: z.toJSONSchema(DesignerTurn2Output) },
  "gate-findings-schema": {
    version: `quality-gate-report.schema ${QUALITY_GATE_REPORT_SCHEMA_VERSION}`,
    content: z.toJSONSchema(GateFindings),
  },
  "runtime-move-schema": {
    version: `runtime-move.schema ${RUNTIME_MOVE_SCHEMA_VERSION}, ${COLLINS}`,
    content: z.toJSONSchema(RuntimeTurn),
  },
  "evaluation-report-schema": { version: `${EVALUATION}, ${COLLINS}`, content: z.toJSONSchema(EvaluatorOutput) },
  "feedback-record-schema": {
    version: `feedback-record.schema ${FEEDBACK_RECORD_SCHEMA_VERSION}, ${EVALUATION}, ${COLLINS}`,
    content: {
      disputeTalkOutput: z.toJSONSchema(DisputeTalkOutput),
      disputeDecisionOutput: z.toJSONSchema(DisputeDecisionOutput),
      decisionOutcomes: DECISION_OUTCOMES,
    },
  },
  "session-analyzer-output-schema": {
    version: `session-analyzer-output.schema ${SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION}, ${EVALUATION}, ${COLLINS}`,
    content: z.toJSONSchema(SessionAnalyzerOutput),
  },
  "consolidator-output-schema": {
    version: `consolidator-output.schema ${CONSOLIDATOR_OUTPUT_SCHEMA_VERSION}, ${EVALUATION}, ${COLLINS}`,
    content: z.toJSONSchema(ConsolidatorOutput),
  },
} as const satisfies Partial<Record<z.infer<typeof InputArtifact>, Source>>;
