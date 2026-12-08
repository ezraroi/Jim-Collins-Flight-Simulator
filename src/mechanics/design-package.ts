import { z } from "zod/v4";
import { COLLINS_RESPONSE_SCHEMA_VERSION } from "@/authored/collins-response.schema";
import {
  DESIGNER_OUTPUT_SCHEMA_VERSION,
  DesignerOutput,
  DesignerTurn1Output,
  DesignerTurn2Output,
  joinedDesignerOutput,
} from "@/authored/designer-output.schema";
import { FLIGHT_PACKAGE_SCHEMA_VERSION, FlightPackage } from "@/authored/flight-package.schema";
import { keyOf } from "@/authored/flight-record.schema";
import {
  PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT,
  PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT,
} from "@/authored/package-designer-input-contract";
import type { QualityGateReport } from "@/authored/quality-gate-report.schema";
import { ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";
import { assembleContext, continuedContext, recordedContext, type Sources } from "./context-assembler";
import { keyAt } from "./flight-record-store";
import { designerOutput, usedDesignerTurn } from "./flight-record-views";
import { generate, type GenerateServices, type Generated } from "./generate";
import { firstCallChoice, type Models } from "./models";
import { briefSources, file, lastFlownSource, type BriefEvent, type BundleEvent } from "./preparation-sources";
import { retried } from "./retry";

export interface DesignServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

export interface SentBack {
  designerKey: string;
  output: DesignerOutput;
  report: QualityGateReport;
}

/** #106: one package, written in the Package Designer's two turns and joined by code */
export interface DesignedPackage {
  key: string;
  output: DesignerOutput;
  turns: [Generated<DesignerTurn1Output>, Generated<DesignerTurn2Output>];
}

const schemaVersion = `designer-output.schema ${DESIGNER_OUTPUT_SCHEMA_VERSION}, collins-response.schema ${COLLINS_RESPONSE_SCHEMA_VERSION}`;

async function firstTurnSources(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  sentBack: SentBack | undefined,
): Promise<Sources> {
  const { texts, store } = services;
  return {
    ...briefSources(texts, PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, brief, bundle),
    "role-contract": file(texts, ROLE_CONTRACT_FILES["Package Designer"]),
    "designer-output-schema": { version: schemaVersion, content: z.toJSONSchema(DesignerOutput) },
    "flight-package-schema": { version: FLIGHT_PACKAGE_SCHEMA_VERSION, content: z.toJSONSchema(FlightPackage) },
    ...(await lastFlownSource(store, brief)),
    ...(sentBack === undefined
      ? {}
      : {
          "rejected-package": { version: sentBack.designerKey, content: sentBack.output },
          "quality-gate-report": { version: sentBack.report.id, content: sentBack.report },
        }),
    "designer-turn-1-schema": { version: schemaVersion, content: z.toJSONSchema(DesignerTurn1Output) },
  };
}

const issuesOf = (error: z.ZodError): string[] =>
  error.issues.map((i) => `${i.path.map(String).join(".")}: ${i.message}`);

// MVP §11, *The Run Harness*: a refused turn re-runs only itself, and the second turn is built from the first as the
// record keeps it, never from memory
export async function designPackage(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  attempt: string,
  sentBack?: SentBack,
): Promise<DesignedPackage | undefined> {
  const { pilotId, flightId } = brief;
  const first = await retried(async (retry) => {
    const context = assembleContext(
      PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT,
      await firstTurnSources(services, brief, bundle, sentBack),
    );
    if (!context.ok)
      throw new Error(`the Package Designer's context cannot be assembled: ${context.reasons.join("; ")}`);
    return generate(services, {
      pilotId,
      key: keyAt(flightId, "package designer", { attempt, turnIndex: 1, retry }),
      component: "Package Designer",
      contract: PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT,
      context: context.value,
      model: services.models["Package Designer"],
      output: { name: "DesignerTurn1Output", version: DESIGNER_OUTPUT_SCHEMA_VERSION, schema: DesignerTurn1Output },
      keepsReply: true,
    });
  });
  if (first.outcome !== "accepted") return undefined;
  const kept = usedDesignerTurn(await services.store.flight(pilotId, flightId), attempt, 1);
  const begun = first.generated.output;
  const second = await retried(async (retry) => {
    const context = continuedContext(PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT, recordedContext(kept.data.context), {
      "designer-conversation-turns": {
        version: keyOf(kept),
        content: { turns: [{ role: "assistant", blocks: kept.data.reply }] },
      },
      "designer-turn-2-schema": { version: schemaVersion, content: z.toJSONSchema(DesignerTurn2Output) },
    });
    if (!context.ok)
      throw new Error(`the Package Designer's second turn cannot be assembled: ${context.reasons.join("; ")}`);
    return generate(services, {
      pilotId,
      key: keyAt(flightId, "package designer", { attempt, turnIndex: 2, retry }),
      component: "Package Designer",
      contract: PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT,
      context: context.value,
      model: firstCallChoice(kept.data),
      output: {
        name: "DesignerTurn2Output",
        version: DESIGNER_OUTPUT_SCHEMA_VERSION,
        schema: DesignerTurn2Output,
        // a rule that crosses the seam is the second turn's refusal
        check: (rest) => {
          const joined = DesignerOutput.safeParse(joinedDesignerOutput(begun, rest));
          return joined.success ? [] : issuesOf(joined.error);
        },
      },
    });
  });
  if (second.outcome !== "accepted") return undefined;
  const { key, output } = designerOutput(await services.store.flight(pilotId, flightId), attempt);
  return { key, output, turns: [first.generated, second.generated] };
}
