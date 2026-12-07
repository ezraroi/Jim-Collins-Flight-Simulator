// MVP §11, *The Run Harness* ("Versions exist"), *The model* rule 1; SC §11.4; #79, *Context Assembler*
import { z } from "zod/v4";
import { MODEL_CALL_STEPS, type FlightEvent } from "@/authored/flight-record.schema";
import { InputArtifact } from "@/authored/role-input-contract.schema";

// #79, *Context Assembler*
const ContextPart = z.looseObject({
  artifact: InputArtifact,
  version: z.string().min(1).optional(),
});

// #79, *Context Assembler*; MVP §5, row 5
const AssembledContext = z.looseObject({
  parts: z.array(ContextPart).min(1),
});

// MVP §11, *The Run Harness*: a stamp is complete when its producedWith names every versioned artifact loaded
export function stampGaps(event: FlightEvent): string[] {
  if (!(event.step in MODEL_CALL_STEPS) || !("stamp" in event.data)) return [];
  const context = AssembledContext.safeParse(event.data.context);
  if (!context.success) return ["the model call's context is not built as named parts"];
  const { producedWith } = event.data.stamp;
  return context.data.parts.flatMap(({ artifact, version }) =>
    version === undefined || producedWith[artifact] === version
      ? []
      : [`the stamp does not name ${artifact} at version ${version}`],
  );
}
