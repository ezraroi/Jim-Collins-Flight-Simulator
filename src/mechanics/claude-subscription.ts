import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  query,
  type Options,
  type SDKAssistantMessageError,
  type SDKMessage,
  type SDKPartialAssistantMessage,
  type SDKUserMessage,
  type SessionStoreEntry,
} from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod/v4";

// package.json, `@anthropic-ai/claude-agent-sdk`
export const CLAUDE_CODE_VERSION = "2.1.358";

export type RunClaudeCode = (call: {
  prompt: AsyncIterable<SDKUserMessage>;
  options: Options;
}) => AsyncIterable<SDKMessage>;

const Block = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string(),
    cache_control: z.object({ type: z.literal("ephemeral"), ttl: z.literal("1h") }).optional(),
  }),
  z.object({ type: z.literal("thinking"), thinking: z.string(), signature: z.string() }),
  z.object({ type: z.literal("redacted_thinking"), data: z.string() }),
]);
type Block = z.infer<typeof Block>;

const Message = z.object({ role: z.enum(["user", "assistant"]), content: z.array(Block) });
type Message = z.infer<typeof Message>;

const ModelRequest = z.object({
  model: z.string(),
  max_tokens: z.number(),
  stream: z.boolean().optional(),
  system: z.array(z.object({ text: z.string() })),
  messages: z.array(Message),
  output_config: z.object({
    effort: z.enum(["low", "medium", "high", "xhigh", "max"]),
    format: z.object({ schema: z.record(z.string(), z.unknown()) }),
  }),
});
type ModelRequest = z.infer<typeof ModelRequest>;

type StreamEvent = SDKPartialAssistantMessage["event"];
type DeltaEvent = Extract<StreamEvent, { type: "message_delta" }>;
type StopReason = DeltaEvent["delta"]["stop_reason"];

interface Failure {
  type: "failure";
  status: number;
  message: string;
}

const failure = (status: number, message: string): Failure => ({ type: "failure", status, message });

// generate.ts, `atUsageLimit`; #185
const USAGE_LIMIT = failure(429, "the Claude subscription's usage limit is reached");

const STATUSES: Partial<Record<SDKAssistantMessageError, number>> = {
  authentication_failed: 401,
  oauth_org_not_allowed: 403,
  account_on_hold: 403,
  verification_required: 403,
  billing_error: 402,
  invalid_request: 400,
  model_not_found: 404,
  overloaded: 529,
};

function failureIn(message: SDKMessage): Failure | undefined {
  if (message.type === "rate_limit_event") {
    const { status, isUsingOverage } = message.rate_limit_info;
    return status === "rejected" || isUsingOverage === true ? USAGE_LIMIT : undefined;
  }
  if (message.type === "system" && message.subtype === "api_retry")
    return message.usage_limit === undefined ? undefined : USAGE_LIMIT;
  if (message.type === "assistant" && message.error !== undefined && message.error !== "max_output_tokens")
    return message.error === "rate_limit"
      ? USAGE_LIMIT
      : failure(STATUSES[message.error] ?? 500, `Claude Code gave no reply: ${message.error}`);
  if (message.type === "result") return failure(500, `Claude Code gave no reply: ${message.subtype}`);
  return undefined;
}

// Claude Code's documentation, environment variables
const environmentOf = (token: string, folder: string, request: ModelRequest): Record<string, string> => ({
  PATH: "/usr/local/bin:/usr/bin:/bin",
  HOME: folder,
  TMPDIR: folder,
  CLAUDE_CONFIG_DIR: folder,
  CLAUDE_CODE_OAUTH_TOKEN: token,
  CLAUDE_CODE_MAX_OUTPUT_TOKENS: String(request.max_tokens),
  CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1",
  CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
  CLAUDE_CODE_DISABLE_ADVISOR_TOOL: "1",
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  DISABLE_AUTO_COMPACT: "1",
  // Anthropic's API documentation, fine-grained tool streaming; #194
  CLAUDE_CODE_ENABLE_FINE_GRAINED_TOOL_STREAMING: request.stream === true ? "1" : "0",
});

// Anthropic's API documentation, prompt caching; #185
function withFirstBreakpointOnly(messages: readonly Message[]): Message[] {
  let kept = false;
  return messages.map(({ role, content }) => ({
    role,
    content: content.map((block) => {
      if (block.type !== "text" || block.cache_control === undefined) return block;
      if (kept) return { type: block.type, text: block.text };
      kept = true;
      return block;
    }),
  }));
}

const SESSION = "00000000-0000-4000-8000-000000000000";
const entryId = (index: number) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;

const OUTPUT_TOOL = "StructuredOutput";

// #185
const sessionOf = (earlier: readonly Message[], folder: string, model: string): SessionStoreEntry[] =>
  earlier.map(({ role, content }, index) => ({
    type: role,
    uuid: entryId(index),
    parentUuid: index === 0 ? null : entryId(index - 1),
    sessionId: SESSION,
    cwd: folder,
    isSidechain: false,
    userType: "external",
    timestamp: "2026-01-01T00:00:00.000Z",
    message:
      role === "user"
        ? { role, content }
        : {
            id: `msg_${String(index)}`,
            type: "message",
            role,
            model,
            content,
            stop_reason: "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 0, output_tokens: 0 },
          },
  }));

function lastTurn(messages: readonly Message[]): SDKUserMessage {
  const content = (messages.at(-1)?.content ?? []).flatMap((block) => (block.type === "text" ? [block] : []));
  return { type: "user", message: { role: "user", content }, parent_tool_use_id: null, client_composed: true };
}

async function* only<T>(value: T): AsyncGenerator<T> {
  yield await Promise.resolve(value);
}

async function* claudeCode(
  run: RunClaudeCode,
  token: string,
  request: ModelRequest,
  abortController: AbortController,
): AsyncGenerator<SDKMessage> {
  const folder = await mkdtemp(join(tmpdir(), "claude-code-"));
  try {
    const messages = withFirstBreakpointOnly(request.messages);
    const earlier = messages.slice(0, -1);
    yield* run({
      prompt: only(lastTurn(messages)),
      options: {
        abortController,
        cwd: folder,
        env: environmentOf(token, folder, request),
        model: request.model,
        effort: request.output_config.effort,
        systemPrompt: request.system.map((block) => block.text).join("\n\n"),
        outputFormat: { type: "json_schema", schema: request.output_config.format.schema },
        tools: [],
        settingSources: [],
        strictMcpConfig: true,
        includePartialMessages: true,
        verbatimPrompts: true,
        ...(earlier.length === 0
          ? { persistSession: false }
          : {
              resume: SESSION,
              sessionStore: {
                append: () => Promise.resolve(),
                load: () => Promise.resolve(sessionOf(earlier, folder, request.model)),
              },
            }),
      },
    });
  } finally {
    abortController.abort();
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  }
}

// RFC 8259, section 7; Anthropic's API documentation, fine-grained tool streaming
function controlCharactersEscaped(): (json: string) => string {
  let inString = false;
  let afterBackslash = false;
  return (json) =>
    Array.from(json, (character) => {
      const escaped = afterBackslash;
      afterBackslash = inString && !escaped && character === "\\";
      if (character === '"' && !escaped) inString = !inString;
      return inString && character < " " ? JSON.stringify(character).slice(1, -1) : character;
    }).join("");
}

const known = (usage: object) => Object.fromEntries(Object.entries(usage).filter(([, count]) => count !== null));

const outputStop = (reason: StopReason) => (reason === "tool_use" ? "end_turn" : reason);

const COUNTS = [
  "input_tokens",
  "output_tokens",
  "cache_read_input_tokens",
  "cache_creation_input_tokens",
] as const satisfies readonly (keyof DeltaEvent["usage"])[];
type Counts = Partial<Record<(typeof COUNTS)[number], number | null>>;

const added = <U extends Counts>(usage: U, before: Counts): U => ({
  ...usage,
  ...Object.fromEntries(
    COUNTS.flatMap((count) => (usage[count] == null ? [] : [[count, usage[count] + (before[count] ?? 0)]])),
  ),
});

// Anthropic's API documentation, streaming; #185
async function* oneReply(messages: AsyncIterable<SDKMessage>): AsyncGenerator<StreamEvent | Failure> {
  let held: StreamEvent[] = [];
  let output: number | undefined;
  let plain = "";
  let spent: Counts = {};
  let usage: Counts = {};
  const escaped = controlCharactersEscaped();
  for await (const message of messages) {
    const failed = failureIn(message);
    if (failed !== undefined) {
      yield failed;
      return;
    }
    if (message.type !== "stream_event") continue;
    const { event } = message;
    if (output !== undefined && event.type === "message_start") {
      yield failure(500, "Claude Code began a second reply before the first one ended");
      return;
    }
    switch (event.type) {
      case "message_start":
        usage = added(event.message.usage, spent);
        held = [{ ...event, message: { ...event.message, usage: added(event.message.usage, spent) } }];
        plain = "";
        break;
      case "content_block_start":
        if (output !== undefined) break;
        if (event.content_block.type === "tool_use" && event.content_block.name === OUTPUT_TOOL) {
          output = event.index;
          yield* held;
          yield { ...event, content_block: { type: "text", text: "", citations: null } };
        } else if (event.content_block.type !== "text") held.push(event);
        break;
      case "content_block_delta":
        if (event.index === output && event.delta.type === "input_json_delta")
          yield { ...event, delta: { type: "text_delta", text: escaped(event.delta.partial_json) } };
        else if (event.delta.type === "text_delta") plain += event.delta.text;
        else if (output === undefined) held.push(event);
        break;
      case "content_block_stop":
        if (event.index === output) yield event;
        break;
      case "message_delta": {
        usage = { ...usage, ...known(added(event.usage, spent)) };
        const ended = { ...event, usage: added(event.usage, spent) };
        if (output !== undefined) {
          yield { ...ended, delta: { ...event.delta, stop_reason: outputStop(event.delta.stop_reason) } };
          yield { type: "message_stop" };
          return;
        }
        if (event.delta.stop_reason !== "end_turn") {
          yield* held;
          yield { type: "content_block_start", index: 0, content_block: { type: "text", text: "", citations: null } };
          yield { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: plain } };
          yield ended;
          yield { type: "message_stop" };
          return;
        }
        spent = usage;
        break;
      }
      case "message_stop":
        break;
    }
  }
  yield failure(500, "Claude Code ended before its reply did");
}

const errorBody = ({ status, message }: Failure) => ({
  type: "error",
  error: { type: status === USAGE_LIMIT.status ? "rate_limit_error" : "api_error", message },
});

const failedWith = (failed: Failure) => Response.json(errorBody(failed), { status: failed.status });

// Anthropic's API documentation, streaming
async function wholeReply(events: AsyncIterable<StreamEvent | Failure>): Promise<Response> {
  const blocks = new Map<number, Record<string, unknown>>();
  let message: { id: string; usage: object } | undefined;
  let stopReason: string | null = null;
  const add = (index: number, field: string, more: string) => {
    const block = blocks.get(index) ?? {};
    const held = block[field];
    blocks.set(index, { ...block, [field]: `${typeof held === "string" ? held : ""}${more}` });
  };
  for await (const event of events) {
    if (event.type === "failure") return failedWith(event);
    if (event.type === "message_start") message = event.message;
    if (event.type === "content_block_start") blocks.set(event.index, { ...event.content_block });
    if (event.type === "content_block_delta") {
      const { delta, index } = event;
      if (delta.type === "text_delta") add(index, "text", delta.text);
      if (delta.type === "thinking_delta") add(index, "thinking", delta.thinking);
      if (delta.type === "signature_delta") add(index, "signature", delta.signature);
    }
    if (event.type === "message_delta" && message !== undefined) {
      stopReason = event.delta.stop_reason;
      message = { ...message, usage: { ...message.usage, ...known(event.usage) } };
    }
  }
  return Response.json(
    { ...message, content: [...blocks.values()], stop_reason: stopReason },
    { headers: { "request-id": message?.id ?? "" } },
  );
}

const nextOf = (events: AsyncGenerator<StreamEvent | Failure>): Promise<IteratorResult<StreamEvent | Failure>> =>
  events.next().then(
    (next) => next,
    () => ({ done: false, value: failure(500, "Claude Code stopped before its reply ended") }),
  );

const line = (event: StreamEvent | Failure) =>
  event.type === "failure"
    ? `event: error\ndata: ${JSON.stringify(errorBody(event))}\n\n`
    : `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;

async function streamedReply(events: AsyncGenerator<StreamEvent | Failure>): Promise<Response> {
  const first = await events.next();
  if (first.done === true) return failedWith(failure(500, "Claude Code gave no reply"));
  const opening = first.value;
  if (opening.type === "failure") {
    await events.return(undefined);
    return failedWith(opening);
  }
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      controller.enqueue(encoder.encode(line(opening)));
    },
    async pull(controller) {
      const next = await nextOf(events);
      if (next.done === true) controller.close();
      else controller.enqueue(encoder.encode(line(next.value)));
    },
    async cancel() {
      await events.return(undefined);
    },
  });
  return new Response(body, {
    headers: {
      "content-type": "text/event-stream",
      ...(opening.type === "message_start" ? { "request-id": opening.message.id } : {}),
    },
  });
}

// MVP §11, *The model*; #185
export function claudeSubscription(token: string, run: RunClaudeCode = query): typeof globalThis.fetch {
  return async (_input, init) => {
    const request = ModelRequest.parse(JSON.parse(z.string().parse(init?.body)));
    const signal = init?.signal ?? new AbortController().signal;
    const abortController = new AbortController();
    const stopped = new Promise<never>((_, reject) => {
      const stop = () => {
        abortController.abort();
        reject(new DOMException("the call was stopped", "AbortError"));
      };
      if (signal.aborted) stop();
      else signal.addEventListener("abort", stop, { once: true });
    });
    const events = oneReply(claudeCode(run, token, request, abortController));
    return Promise.race([request.stream === true ? streamedReply(events) : wholeReply(events), stopped]);
  };
}
