// SC §6.9, §11.4; MVP §5, row 5; MVP §11, *The model*, *The Run Harness* ("Versions exist"); #79, *Context Assembler*
import { z } from "zod/v4";
import { MODEL_CALL_STEPS, type FlightEvent } from "@/authored/flight-record.schema";
import { InputArtifact, type RoleInputContract } from "@/authored/role-input-contract.schema";
import { partOf } from "./authored-texts";
import { field } from "./field";
import { ok, refuse, refuseWith, type Result } from "./result";

// #79, *Context Assembler*
const ContextPart = z.object({
  artifact: InputArtifact,
  version: z.string().min(1),
  content: z.unknown(),
});
export type ContextPart = z.infer<typeof ContextPart>;

// #79, *Context Assembler*; MVP §5, row 5
const AssembledContext = z.looseObject({
  parts: z.array(ContextPart).min(1),
});

interface TextBlock {
  type: "text";
  text: string;
}

// MVP §11, *The model*
interface RenderedRequest {
  system: string;
  messages: [{ role: "user"; content: TextBlock[] }];
}

export interface Context {
  parts: ContextPart[];
  request: RenderedRequest;
}

export interface Source {
  version: string | undefined;
  content: unknown;
}

export type Sources = Partial<Record<z.infer<typeof InputArtifact>, Source>>;

// role-input-contract.schema.ts, `when`
const isAlways = (when: string) => when.startsWith("always");

// role-input-contract.schema.ts, `fields`
function permitted(content: unknown, fields: readonly string[] | undefined): Result<unknown> {
  if (fields === undefined) return ok(content);
  if (typeof content === "string") {
    const parts = fields.map((f) => partOf(content, f));
    const missing = parts.flatMap((p) => (p.ok ? [] : p.reasons));
    return missing.length > 0 ? refuseWith(missing) : ok(parts.map((p) => (p.ok ? p.value : "")).join("\n\n"));
  }
  const missing = fields.filter((f) => field(content, f) === undefined);
  if (missing.length > 0) return refuseWith(missing.map((f) => `the field ${f} is not in the artifact`));
  return ok(Object.fromEntries(fields.map((f) => [f, field(content, f)])));
}

// SC §6.9, §11.4; MVP §11, *The Run Harness* ("Versions exist")
export function assembleContext(contract: RoleInputContract, sources: Sources): Result<Context> {
  const required = new Set<string>(contract.required.map((r) => r.artifact));
  const unasked = Object.keys(sources).filter((artifact) => !required.has(artifact));
  if (unasked.length > 0) return refuseWith(unasked.map((a) => `${a} is not an input of the ${contract.role}`));
  const parts: ContextPart[] = [];
  for (const input of contract.required) {
    const source = sources[input.artifact];
    if (source === undefined) {
      if (isAlways(input.when)) return refuse(`${input.artifact} is required and was not loaded`);
      continue;
    }
    if (source.version === undefined || source.version === "") return refuse(`${input.artifact} states no version`);
    const content = permitted(source.content, input.fields);
    if (!content.ok) return refuseWith(content.reasons.map((r) => `${input.artifact}: ${r}`));
    parts.push({ artifact: input.artifact, version: source.version, content: content.value });
  }
  const [prompt, ...more] = parts.filter((p) => p.artifact === "role-contract");
  if (typeof prompt?.content !== "string" || more.length > 0)
    return refuse("the context holds no one Part 2 of the Role Contract");
  return ok({ parts, request: rendered(prompt.content, parts) });
}

// #79, *Context Assembler*
function rendered(system: string, parts: readonly ContextPart[]): RenderedRequest {
  return {
    system,
    messages: [
      {
        role: "user",
        content: parts
          .filter((p) => p.artifact !== "role-contract")
          .map(({ artifact, version, content }) => ({
            type: "text",
            text: JSON.stringify({ artifact, version, content }),
          })),
      },
    ],
  };
}

// MVP §11, *The Run Harness* ("Versions exist")
export function stampGaps(event: FlightEvent): string[] {
  if (!(event.step in MODEL_CALL_STEPS) || !("stamp" in event.data)) return [];
  const context = AssembledContext.safeParse(event.data.context);
  if (!context.success) return ["the model call's context is not built as named parts"];
  const { producedWith } = event.data.stamp;
  return context.data.parts.flatMap(({ artifact, version }) =>
    producedWith[artifact] === version ? [] : [`the stamp does not name ${artifact} at version ${version}`],
  );
}

// SC §5.4; MVP §11, *The model*, rule 1
export const producedWithOf = (contract: RoleInputContract, parts: readonly ContextPart[]): Record<string, string> => ({
  "role-input-contract": contract.version,
  ...Object.fromEntries(parts.map((p) => [p.artifact, p.version])),
});
