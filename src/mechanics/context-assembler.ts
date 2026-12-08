import { z } from "zod/v4";
import { MODEL_CALL_STEPS, type FlightEvent } from "@/authored/flight-record.schema";
import { InputArtifact, type RoleInputContract } from "@/authored/role-input-contract.schema";
import { partOf } from "./authored-texts";
import { field } from "./field";
import { ok, notOk, notOkWith, type Result } from "./result";

const ContextPart = z.object({
  artifact: InputArtifact,
  version: z.string().min(1),
  content: z.unknown(),
});
export type ContextPart = z.infer<typeof ContextPart>;

const AssembledContext = z.looseObject({
  parts: z.array(ContextPart).min(1),
});

const TextBlock = z.object({
  type: z.literal("text"),
  text: z.string(),
  cache_control: z.object({ type: z.literal("ephemeral"), ttl: z.literal("1h") }).optional(),
});
type TextBlock = z.infer<typeof TextBlock>;

/** A content block of a reply, whole as the API returned it, which a later turn sends back unchanged (#106) */
const ReplyBlock = z.discriminatedUnion("type", [
  TextBlock,
  z.object({ type: z.literal("thinking"), thinking: z.string(), signature: z.string() }),
  z.object({ type: z.literal("redacted_thinking"), data: z.string() }),
]);
type ReplyBlock = z.infer<typeof ReplyBlock>;

type Role = "user" | "assistant";

const Message = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.array(z.union([TextBlock, ReplyBlock])),
});
type Message = z.infer<typeof Message>;

const RenderedRequest = z.object({ system: z.array(TextBlock), messages: z.array(Message) });
type RenderedRequest = z.infer<typeof RenderedRequest>;

const Turn = z.object({ role: z.enum(["user", "assistant"]), texts: z.array(z.string()) });
export type Turn = z.infer<typeof Turn>;
const Conversation = z.object({ turns: z.array(Turn), replaced: z.array(z.string()) });
export type Conversation = z.infer<typeof Conversation>;

const CONVERSATION_TURNS: readonly string[] = ["runtime-conversation-turns", "talk-conversation-turns"];

type Artifact = z.infer<typeof InputArtifact>;

export interface Context {
  parts: ContextPart[];
  request: RenderedRequest;
}

/** A model call's context as the flight record keeps it: its parts, and the request as sent, of which a context is the system prompt and the messages */
export const recordedContext = (stored: unknown): Context => {
  const { parts, request } = z.object({ parts: z.array(ContextPart), request: RenderedRequest }).parse(stored);
  return { parts, request: { system: request.system, messages: request.messages } };
};

/** #106: a conversation whose turns are replies kept whole, which continues its first turn's context */
const BLOCK_CONVERSATIONS: readonly string[] = ["designer-conversation-turns"];

const BlockConversation = z.object({
  turns: z.array(z.object({ role: z.literal("assistant"), blocks: z.array(ReplyBlock).min(1) })).min(1),
});

export interface Source {
  version: string | undefined;
  content: unknown;
}

export type Sources = Partial<Record<z.infer<typeof InputArtifact>, Source>>;

const isAlways = (when: string) => when.startsWith("always");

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

export function assembleContext(
  contract: RoleInputContract,
  sources: Sources,
  eachTurn: readonly Artifact[] = [],
): Result<Context> {
  const required = new Set<string>(contract.required.map((r) => r.artifact));
  const unasked = Object.keys(sources).filter((artifact) => !required.has(artifact));
  if (unasked.length > 0) return notOkWith(unasked.map((a) => `${a} is not an input of the ${contract.role}`));
  const continuing = Object.keys(sources).filter((artifact) => BLOCK_CONVERSATIONS.includes(artifact));
  if (continuing.length > 0) return notOk(`${continuing.join(", ")} continues its first turn's context`);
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
  if (request.messages.some((m) => m.content.some((b) => "text" in b && b.text === "")))
    return notOk("the conversation holds an empty turn");
  return ok({ parts, request });
}

/**
 * #106; MVP §11, *How a request is built*: the next turn of a conversation whose turns are replies kept whole. Its first
 * turn's parts and request are copied as the record keeps them, so a text that rolled forward since does not reach it
 * (MVP §11, *How the application runs*); the reply follows unchanged as the role's own turn, and the new parts are the
 * final user turn. The contract must require every part, and no cache mark is added.
 */
export function continuedContext(contract: RoleInputContract, first: Context, sources: Sources): Result<Context> {
  const required = new Set<string>(contract.required.map((r) => r.artifact));
  const kept: string[] = first.parts.map((p) => p.artifact);
  const unasked = [...kept, ...Object.keys(sources)].filter((artifact) => !required.has(artifact));
  if (unasked.length > 0) return notOkWith(unasked.map((a) => `${a} is not an input of the ${contract.role}`));
  const again = Object.keys(sources).filter((artifact) => kept.includes(artifact));
  if (again.length > 0) return notOkWith(again.map((a) => `${a} is already in the conversation`));
  const added: ContextPart[] = [];
  for (const input of contract.required) {
    if (kept.includes(input.artifact)) continue;
    const source = sources[input.artifact];
    if (source === undefined) {
      if (isAlways(input.when)) return notOk(`${input.artifact} is required and was not loaded`);
      continue;
    }
    if (source.version === undefined || source.version === "") return notOk(`${input.artifact} states no version`);
    const content = permitted(source.content, input.fields);
    if (!content.ok) return notOkWith(content.reasons.map((r) => `${input.artifact}: ${r}`));
    added.push({ artifact: input.artifact, version: source.version, content: content.value });
  }
  const [conversationPart, ...more] = added.filter((p) => BLOCK_CONVERSATIONS.includes(p.artifact));
  if (conversationPart === undefined || more.length > 0) return notOk("the context continues no one conversation");
  const conversation = BlockConversation.safeParse(conversationPart.content);
  if (!conversation.success) return notOk(`${conversationPart.artifact} is not built as replies kept whole`);
  const said = added.filter((p) => p !== conversationPart).map(tagged);
  if (said.length === 0) return notOk("the conversation does not end on a user turn");
  const messages: Message[] = [
    ...structuredClone(first.request.messages),
    ...conversation.data.turns.map((turn): Message => ({ role: turn.role, content: turn.blocks })),
    { role: "user", content: said },
  ];
  return ok({
    parts: [...first.parts, ...added],
    request: { system: structuredClone(first.request.system), messages },
  });
}

const CACHED = { type: "ephemeral", ttl: "1h" } as const;

const block = (text: string): TextBlock => ({ type: "text", text });

const attribute = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const tagged = ({ artifact, version, content }: ContextPart): TextBlock =>
  block(
    `<artifact name="${artifact}" version="${attribute(version)}">\n${
      typeof content === "string" ? content : JSON.stringify(content, null, 2)
    }\n</artifact>`,
  );

function cachedAtEnd(messages: Message[]): void {
  const last = messages.at(-1)?.content.at(-1);
  if (last?.type === "text") last.cache_control = CACHED;
}

function appended(messages: Message[], role: Role, blocks: Message["content"]): void {
  if (blocks.length === 0) return;
  const last = messages.at(-1);
  if (last?.role === role) last.content.push(...blocks);
  else messages.push({ role, content: blocks });
}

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

export function stampGaps(event: FlightEvent): string[] {
  if (!(event.step in MODEL_CALL_STEPS) || !("stamp" in event.data)) return [];
  const context = AssembledContext.safeParse(event.data.context);
  if (!context.success) return ["the model call's context is not built as named parts"];
  const { producedWith } = event.data.stamp;
  return context.data.parts.flatMap(({ artifact, version }) =>
    producedWith[artifact] === version ? [] : [`the stamp does not name ${artifact} at version ${version}`],
  );
}

export const producedWithOf = (contract: RoleInputContract, parts: readonly ContextPart[]): Record<string, string> => ({
  "role-input-contract": contract.version,
  ...Object.fromEntries(parts.map((p) => [p.artifact, p.version])),
});
