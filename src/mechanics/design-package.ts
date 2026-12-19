import { z } from "zod/v4";
import {
  DESIGNER_OUTPUT_SCHEMA_VERSION,
  DesignerOutput,
  DesignerTurn1Output,
  DesignerTurn2Output,
  joinedDesignerOutput,
} from "@/authored/designer-output.schema";
import type { FlightLanguage } from "@/authored/flight-languages";
import { keyOf } from "@/authored/flight-record.schema";
import {
  PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT,
  PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT,
} from "@/authored/package-designer-input-contract";
import type { QualityGateReport } from "@/authored/quality-gate-report.schema";
import { type AuthoredTexts } from "./authored-texts";
import { assembleContext, continuedContext, recordedContext, type Sources } from "./context-assembler";
import { keyAt } from "./flight-record-store";
import { designerOutput, usedDesignerTurn } from "./flight-record-views";
import { generate, type GenerateServices, type Generated } from "./generate";
import { firstCallChoice, type Models } from "./models";
import { briefSources, roleContract, lastFlownSource, type BriefEvent, type BundleEvent } from "./preparation-sources";
import { notOk, ok, type Result } from "./result";
import { retried } from "./retry";
import { SCHEMA_SOURCES } from "./schema-sources";

export interface DesignServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

export interface SentBack {
  designerKey: string;
  output: DesignerOutput;
  report: QualityGateReport;
}

export interface DesignedPackage {
  key: string;
  output: DesignerOutput;
  turns: [Generated<DesignerTurn1Output>, Generated<DesignerTurn2Output>];
}

async function firstTurnSources(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  language: FlightLanguage,
  sentBack: SentBack | undefined,
): Promise<Sources> {
  const { texts, store } = services;
  return {
    ...briefSources(texts, PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, brief, bundle, language),
    "role-contract": roleContract(texts, "Package Designer"),
    "designer-output-schema": SCHEMA_SOURCES["designer-output-schema"],
    "flight-package-schema": SCHEMA_SOURCES["flight-package-schema"],
    ...(await lastFlownSource(store, brief)),
    ...(sentBack === undefined
      ? {}
      : {
          "rejected-package": { version: sentBack.designerKey, content: sentBack.output },
          "quality-gate-report": { version: sentBack.report.id, content: sentBack.report },
        }),
    "designer-turn-1-schema": SCHEMA_SOURCES["designer-turn-1-schema"],
  };
}

const issuesOf = (error: z.ZodError): string[] =>
  error.issues.map((i) => `${i.path.map(String).join(".")}: ${i.message}`);

// DC-25; RB-04
function unreachableSeparatingFacts({ package: pkg }: DesignerTurn1Output): string[] {
  const { separatingFactIds } = pkg.strategicStructure;
  return pkg.scenarioWorld.facts
    .filter((f) => separatingFactIds.includes(f.id))
    .filter((f) => f.status === "explicitly-unknown" || f.status === "unavailable-to-client")
    .map((f) => `separating fact "${f.id}" is ${f.status}, so no question reaches it`);
}

// MVP §11, *The Run Harness*, *How a request is built*; #106
export async function designPackage(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  language: FlightLanguage,
  attempt: string,
  sentBack?: SentBack,
): Promise<Result<DesignedPackage>> {
  const { pilotId, flightId } = brief;
  const first = await retried(async (retry) => {
    const context = assembleContext(
      PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT,
      await firstTurnSources(services, brief, bundle, language, sentBack),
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
      output: {
        name: "DesignerTurn1Output",
        version: DESIGNER_OUTPUT_SCHEMA_VERSION,
        schema: DesignerTurn1Output,
        check: unreachableSeparatingFacts,
      },
      keepsReply: true,
    });
  });
  if (first.outcome !== "accepted") return notOk("the Package Designer's first turn gave no usable output");
  const firstTurn = usedDesignerTurn(await services.store.flight(pilotId, flightId), attempt, 1);
  const firstOutput = first.generated.output;
  const second = await retried(async (retry) => {
    const context = continuedContext(PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT, recordedContext(firstTurn.data.context), {
      "designer-conversation-turns": {
        version: keyOf(firstTurn),
        content: { turns: [{ role: "assistant", blocks: firstTurn.data.reply }] },
      },
      "designer-turn-2-schema": SCHEMA_SOURCES["designer-turn-2-schema"],
    });
    if (!context.ok)
      throw new Error(`the Package Designer's second turn cannot be assembled: ${context.reasons.join("; ")}`);
    return generate(services, {
      pilotId,
      key: keyAt(flightId, "package designer", { attempt, turnIndex: 2, retry }),
      component: "Package Designer",
      contract: PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT,
      context: context.value,
      model: firstCallChoice(firstTurn.data),
      output: {
        name: "DesignerTurn2Output",
        version: DESIGNER_OUTPUT_SCHEMA_VERSION,
        schema: DesignerTurn2Output,
        // SC §8.3; DC-21
        check: (rest) => {
          const joined = DesignerOutput.safeParse(joinedDesignerOutput(firstOutput, rest));
          return joined.success ? [] : issuesOf(joined.error);
        },
      },
    });
  });
  if (second.outcome !== "accepted") return notOk("the Package Designer's second turn gave no usable output");
  const { key, output } = designerOutput(await services.store.flight(pilotId, flightId), attempt);
  return ok({ key, output, turns: [first.generated, second.generated] });
}
