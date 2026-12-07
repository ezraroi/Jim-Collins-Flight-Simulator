// SC §6.9, §11.4; MVP §5, row 5; MVP §11, *The model*, *The Run Harness* ("Versions exist"); #79, *Context Assembler*
import { z } from "zod/v4";
import { MODEL_CALL_STEPS, type FlightEvent } from "@/authored/flight-record.schema";
import { InputArtifact, type RoleInputContract } from "@/authored/role-input-contract.schema";
import { partOf } from "./authored-texts";
import { field } from "./field";
import { ok, notOk, notOkWith, type Result } from "./result";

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
  cache_control?: { type: "ephemeral"; ttl: "1h" };
}

type Role = "user" | "assistant";

interface Message {
  role: Role;
  content: TextBlock[];
}

// MVP §11, *The model*
interface RenderedRequest {
  system: TextBlock[];
  messages: Message[];
}

// MVP §11, *The model*; role-input-contract.schema.ts, `runtime-conversation-turns`, `talk-conversation-turns`
const Turn = z.object({ role: z.enum(["user", "assistant"]), texts: z.array(z.string()) });
export type Turn = z.infer<typeof Turn>;
const Conversation = z.object({ turns: z.array(Turn), replaced: z.array(z.string()) });
export type Conversation = z.infer<typeof Conversation>;

// role-input-contract.schema.ts, `runtime-conversation-turns`, `talk-conversation-turns`
const CONVERSATION_TURNS: readonly string[] = ["runtime-conversation-turns", "talk-conversation-turns"];

type Artifact = z.infer<typeof InputArtifact>;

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
    return missing.length > 0 ? notOkWith(missing) : ok(parts.map((p) => (p.ok ? p.value : "")).join("\n\n"));
  }
  const missing = fields.filter((f) => field(content, f) === undefined);
  if (missing.length > 0) return notOkWith(missing.map((f) => `the field ${f} is not in the artifact`));
  return ok(Object.fromEntries(fields.map((f) => [f, field(content, f)])));
}

// SC §6.9, §11.4; MVP §11, *The Run Harness* ("Versions exist")
export function assembleContext(
  contract: RoleInputContract,
  sources: Sources,
  eachTurn: readonly Artifact[] = [],
): Result<Context> {
  const required = new Set<string>(contract.required.map((r) => r.artifact));
  const unasked = Object.keys(sources).filter((artifact) => !required.has(artifact));
  if (unasked.length > 0) return notOkWith(unasked.map((a) => `${a} is not an input of the ${contract.role}`));
  const parts: ContextPart[] = [];
  for (const input of contract.required) {
    const source = sources[input.artifact];
    if (source === undefined) {
      if (isAlways(input.when)) return notOk(`${input.artifact} is required and was not loaded`);
      continue;
    }
    if (source.version === undefined || source.version === "") return notOk(`${input.artifact} states no version`);
    const content = permitted(source.content, input.fields);
    if (!content.ok) return notOkWith(content.reasons.map((r) => `${input.artifact}: ${r}`));
    parts.push({ artifact: input.artifact, version: source.version, content: content.value });
  }
  const [prompt, ...more] = parts.filter((p) => p.artifact === "role-contract");
  if (typeof prompt?.content !== "string" || more.length > 0)
    return notOk("the context holds no one Part 2 of the Role Contract");
  const turns = parts.filter((p) => CONVERSATION_TURNS.includes(p.artifact));
  if (turns.length > 1) return notOk("the context holds more than one conversation");
  const [turnsPart] = turns;
  const conversation = turnsPart === undefined ? undefined : Conversation.safeParse(turnsPart.content);
  if (conversation?.success === false) return notOk(`${turnsPart?.artifact ?? ""} is not built as turns`);
  const request = rendered(prompt.content, parts, conversation?.data, eachTurn);
  if (request.messages.at(-1)?.role !== "user") return notOk("the conversation does not end on a user turn");
  if (request.messages.some((m) => m.content.some((b) => b.text === "")))
    return notOk("the conversation holds an empty turn");
  return ok({ parts, request });
}

// MVP §11, *The model*
const CACHED = { type: "ephemeral", ttl: "1h" } as const;

const block = (text: string): TextBlock => ({ type: "text", text });

const attribute = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

// MVP §11, *The model*
const tagged = ({ artifact, version, content }: ContextPart): TextBlock =>
  block(
    `<artifact name="${artifact}" version="${attribute(version)}">\n${
      typeof content === "string" ? content : JSON.stringify(content, null, 2)
    }\n</artifact>`,
  );

// MVP §11, *The model*
function cachedAtEnd(messages: Message[]): void {
  const last = messages.at(-1)?.content.at(-1);
  if (last !== undefined) last.cache_control = CACHED;
}

function appended(messages: Message[], role: Role, blocks: TextBlock[]): void {
  if (blocks.length === 0) return;
  const last = messages.at(-1);
  if (last?.role === role) last.content.push(...blocks);
  else messages.push({ role, content: blocks });
}

// MVP §11, *The model*
function rendered(
  system: string,
  parts: readonly ContextPart[],
  conversation: Conversation | undefined,
  eachTurns: readonly Artifact[],
): RenderedRequest {
  const material = parts.filter((p) => p.artifact !== "role-contract" && !CONVERSATION_TURNS.includes(p.artifact));
  const prompt = [{ ...block(system), cache_control: CACHED }];
  if (conversation === undefined)
    return { system: prompt, messages: [{ role: "user", content: material.map(tagged) }] };
  const eachTurn = new Set<string>(eachTurns);
  const messages: Message[] = [];
  appended(messages, "user", material.filter((p) => !eachTurn.has(p.artifact)).map(tagged));
  cachedAtEnd(messages);
  for (const turn of conversation.turns) appended(messages, turn.role, turn.texts.map(block));
  cachedAtEnd(messages);
  appended(messages, "user", [
    ...conversation.replaced.map(block),
    ...material.filter((p) => eachTurn.has(p.artifact)).map(tagged),
  ]);
  return { system: prompt, messages };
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
