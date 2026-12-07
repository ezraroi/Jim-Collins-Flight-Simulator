// SC §12.1, §15.2; MVP §5, rows 2 and 5; MVP §11, *The Run Harness*; package-designer-role-contract.md; package-designer-input-contract.ts
import { z } from "zod/v4";
import { COLLINS_RESPONSE_SCHEMA_VERSION } from "@/authored/collins-response.schema";
import { DESIGNER_OUTPUT_SCHEMA_VERSION, DesignerOutput } from "@/authored/designer-output.schema";
import { FLIGHT_PACKAGE_SCHEMA_VERSION, FlightPackage } from "@/authored/flight-package.schema";
import { PACKAGE_DESIGNER_INPUT_CONTRACT } from "@/authored/package-designer-input-contract";
import type { QualityGateReport } from "@/authored/quality-gate-report.schema";
import { ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";
import { assembleContext, type Sources } from "./context-assembler";
import { generate, type GenerateServices, type Generation } from "./generate";
import type { Models } from "./models";
import { briefSources, file, lastFlownSource, type BriefEvent, type BundleEvent } from "./preparation-sources";
import { retried } from "./retry";
import { keyAt } from "./flight-record-store";

export interface DesignServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

// DC-17; SC §15.2; package-designer-input-contract.ts, `rejected-package`, `quality-gate-report`
export interface SentBack {
  designerKey: string;
  output: DesignerOutput;
  report: QualityGateReport;
}

// package-designer-input-contract.ts
async function sourcesFor(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  sentBack: SentBack | undefined,
): Promise<Sources> {
  const { texts, store } = services;
  return {
    ...briefSources(texts, PACKAGE_DESIGNER_INPUT_CONTRACT, brief, bundle),
    "role-contract": file(texts, ROLE_CONTRACT_FILES["Package Designer"]),
    "designer-output-schema": {
      version: `designer-output.schema ${DESIGNER_OUTPUT_SCHEMA_VERSION}, collins-response.schema ${COLLINS_RESPONSE_SCHEMA_VERSION}`,
      content: z.toJSONSchema(DesignerOutput),
    },
    "flight-package-schema": { version: FLIGHT_PACKAGE_SCHEMA_VERSION, content: z.toJSONSchema(FlightPackage) },
    ...(await lastFlownSource(store, brief)),
    ...(sentBack === undefined
      ? {}
      : {
          "rejected-package": { version: sentBack.designerKey, content: sentBack.output },
          "quality-gate-report": { version: sentBack.report.id, content: sentBack.report },
        }),
  };
}

// DC-01, DC-17; MVP §11, *The Run Harness*, *Errors, retries and logs*
export async function designPackage(
  services: DesignServices,
  brief: BriefEvent,
  bundle: BundleEvent,
  attempt: string,
  sentBack?: SentBack,
): Promise<Generation<DesignerOutput>> {
  return retried(async (retry) => {
    const context = assembleContext(
      PACKAGE_DESIGNER_INPUT_CONTRACT,
      await sourcesFor(services, brief, bundle, sentBack),
    );
    if (!context.ok)
      throw new Error(`the Package Designer's context cannot be assembled: ${context.reasons.join("; ")}`);
    return generate(services, {
      pilotId: brief.pilotId,
      key: keyAt(brief.flightId, "package designer", { attempt, retry }),
      component: "Package Designer",
      contract: PACKAGE_DESIGNER_INPUT_CONTRACT,
      context: context.value,
      model: services.models["Package Designer"],
      output: { name: "DesignerOutput", version: DESIGNER_OUTPUT_SCHEMA_VERSION, schema: DesignerOutput },
    });
  });
}
