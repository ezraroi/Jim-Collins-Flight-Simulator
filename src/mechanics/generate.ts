import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod/v4";
import {
  FlightEvent,
  keyOf,
  type MODEL_CALL_STEPS,
  type PaidBy,
  type Usage as UsageSchema,
} from "@/authored/flight-record.schema";
import type { RoleInputContract } from "@/authored/role-input-contract.schema";
import type { LlmComponent, Stamp } from "@/authored/stamp.schema";
import { CLAUDE_CODE_VERSION, claudeSubscription } from "./claude-subscription";
import type { ClockAndIds } from "./clock-and-ids";
import { paidByOf, type ModelSettings } from "./config";
import { producedWithOf, type Context } from "./context-assembler";
import { written, type AndThen, type FlightRecordStore, type Key } from "./flight-record-store";
import type { Connection } from "./jobs";
import type { ModelChoice } from "./models";
import { streamedFields } from "./streamed-fields";

export type ModelClient = Pick<Anthropic, "messages" | "timeout"> & { paidBy: PaidBy };

export function modelClient(
  settings: ModelSettings,
  fetch = settings.subscriptionToken === undefined ? undefined : claudeSubscription(settings.subscriptionToken),
): ModelClient {
  const client = new Anthropic({
    apiKey: settings.apiKey,
    baseURL: settings.baseUrl,
    timeout: settings.timeoutMilliseconds,
    maxRetries: settings.transportRetries,
    logLevel: "off",
    webhookKey: null,
    ...(fetch === undefined ? {} : { fetch }),
  });
  return Object.assign(client, { paidBy: paidByOf(settings) });
}

type ModelStep = keyof typeof MODEL_CALL_STEPS;

class GeneratedOutput<T> {
  readonly #brand = true;
  constructor(
    readonly output: T,
    readonly stamp: Stamp,
    readonly key: string,
  ) {}
}
export type Generated<T> = GeneratedOutput<T>;

export type Generation<T> =
  | { outcome: "accepted"; generated: Generated<T> }
  | { outcome: "refused"; reasons: [string, ...string[]] }
  | { outcome: "failed"; error: { message: string; retryable: boolean; atUsageLimit?: true | undefined } }
  | { outcome: "stopped" };

interface Streamed {
  checkedFirst?: { field: string; check: (value: unknown) => readonly string[]; passed: (value: unknown) => void };
  words: string;
  sendWords: (words: string) => void;
  // IF-14
  ended?: { check: () => Promise<boolean>; reason: string };
  // MVP §11, *The Run Harness*
  taken?: { check: () => Promise<boolean>; reason: string };
}

export interface ModelCall<T> {
  pilotId: string;
  key: Key & { step: ModelStep };
  component: LlmComponent;
  contract: RoleInputContract;
  context: Context;
  model: ModelChoice;
  output: { name: string; version: string; schema: z.ZodType<T>; check?: (output: T) => readonly string[] };
  streamed?: Streamed;
  // MVP §11, *How a request is built*; #106
  keepsReply?: true;
  // MVP §11, *The Run Harness*
  whenUsed?: (output: T, connection: Connection) => Promise<void>;
}

export interface GenerateServices {
  store: FlightRecordStore;
  client: ModelClient;
  clockAndIds: ClockAndIds;
}

const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const satisfies readonly NonNullable<
  Anthropic.OutputConfig["effort"]
>[];

const isEffort = (effort: string): effort is (typeof EFFORTS)[number] => EFFORTS.some((e) => e === effort);

// MVP §11, *The Run Harness*
const isRetryable = (status: number | undefined) =>
  status === undefined || status === 408 || status === 409 || status === 429 || status >= 500;

const statusOf = (error: Error): number | undefined => {
  const status: unknown = Reflect.get(error, "status");
  return typeof status === "number" ? status : undefined;
};

type Read<T> = { output: unknown; outcome: "accepted" | "refused"; reasons?: [string, ...string[]]; value?: T };

const notJson = <T>(raw: string): Read<T> => ({ output: raw, outcome: "refused", reasons: ["the output is not JSON"] });

// MVP §11, *The model*, rule 1; #106
const STOPS_REFUSED: Readonly<Record<string, string>> = {
  max_tokens: "the reply hit its output limit",
  refusal: "the model declined to answer",
  schema_enforcement_failed: "the reply never matched its schema",
};

const refusedShort = <T>(raw: string, reason: string): Read<T> => ({
  output: raw,
  outcome: "refused",
  reasons: [reason],
});

const refusedFor = (stopReason: string | undefined) =>
  stopReason === undefined ? undefined : STOPS_REFUSED[stopReason];

// MVP §11, *The model*, rule 1; flight-record.schema.ts, `refused`
function read<T>(output: unknown, schema: z.ZodType<T>, check: (output: T) => readonly string[] = () => []): Read<T> {
  const parsed = schema.safeParse(output);
  if (parsed.success) {
    const [failed, ...more] = check(parsed.data);
    if (failed !== undefined) return { output, outcome: "refused", reasons: [failed, ...more] };
    return { output, outcome: "accepted", value: parsed.data };
  }
  const [first, ...rest] = parsed.error.issues.map((i) => `${i.path.map(String).join(".")}: ${i.message}`);
  return { output, outcome: "refused", reasons: [first ?? "the output fails its schema", ...rest] };
}

function generationOf<T>(event: FlightEvent, schema: z.ZodType<T>): Generation<T> {
  if (!("outcome" in event.data) || !("stamp" in event.data)) throw new Error(`"${event.step}" is no model call`);
  const { outcome, output, reasons, error, stamp } = event.data;
  if (outcome === "failed" && error !== undefined) return { outcome, error };
  if (outcome === "stopped") return { outcome };
  if (outcome === "refused" && reasons !== undefined) {
    const [first, ...rest] = reasons;
    if (first !== undefined) return { outcome, reasons: [first, ...rest] };
  }
  if (outcome === "accepted" || outcome === "delivered")
    return { outcome: "accepted", generated: new GeneratedOutput(schema.parse(output), stamp, keyOf(event)) };
  throw new Error(`the model call at "${keyOf(event)}" holds no outcome generate() reads`);
}

const textOf = (reply: Anthropic.Message) =>
  reply.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");

type Usage = z.infer<typeof UsageSchema>;

interface ApiUsage {
  input_tokens: number | null;
  output_tokens: number;
  cache_read_input_tokens: number | null;
  cache_creation_input_tokens: number | null;
}

const usageOf = (usage: ApiUsage, before?: Usage): Usage => ({
  input: usage.input_tokens ?? before?.input ?? 0,
  output: usage.output_tokens,
  cacheRead: usage.cache_read_input_tokens ?? before?.cacheRead ?? 0,
  cacheWrite: usage.cache_creation_input_tokens ?? before?.cacheWrite ?? 0,
});

interface Shown {
  firstWordAt?: string;
  stopReason?: string;
  usage?: Usage;
  requestId?: string;
  reply?: unknown[];
  refused?: [string, ...string[]];
  timedOut?: boolean;
  stopped?: true;
}

const TIMED_OUT = "the streamed call ran past the model call's timeout";

const requestIdOf = (shown: Shown, error: { requestID: string | null | undefined }) => {
  const requestId = shown.requestId ?? error.requestID;
  return requestId ? { requestId } : {};
};

const firstWord = (shown: Shown) => (shown.firstWordAt === undefined ? {} : { firstWordAt: shown.firstWordAt });

// MVP §11, *How the application runs*; #92
async function streamedText(
  client: ModelClient,
  request: Anthropic.MessageCreateParamsNonStreaming,
  streamed: Streamed,
  clockAndIds: ClockAndIds,
  shown: Shown,
  jsonOf: (raw: string) => { value: unknown } | undefined,
): Promise<string> {
  const bound = new AbortController();
  const timer = setTimeout(() => {
    shown.timedOut = true;
    bound.abort();
  }, client.timeout);
  try {
    const raw = await streamedWithin(client, request, streamed, clockAndIds, shown, jsonOf, bound.signal);
    if (shown.timedOut === true) throw new Anthropic.APIConnectionTimeoutError({ message: TIMED_OUT });
    return raw;
  } finally {
    clearTimeout(timer);
  }
}

async function streamedWithin(
  client: ModelClient,
  request: Anthropic.MessageCreateParamsNonStreaming,
  streamed: Streamed,
  clockAndIds: ClockAndIds,
  shown: Shown,
  jsonOf: (raw: string) => { value: unknown } | undefined,
  signal: AbortSignal,
): Promise<string> {
  const fields = streamedFields();
  let raw = "";
  let passed = streamed.checkedFirst === undefined;
  let sent = 0;
  const { data: stream, request_id } = await client.messages
    .create({ ...request, stream: true }, { signal })
    .withResponse();
  if (request_id) shown.requestId = request_id;
  for await (const event of stream) {
    if (event.type === "message_start") shown.usage = usageOf(event.message.usage);
    if (event.type === "message_delta") {
      shown.usage = usageOf(event.usage, shown.usage);
      if (event.delta.stop_reason !== null) shown.stopReason = event.delta.stop_reason;
    }
    if (event.type !== "content_block_delta" || event.delta.type !== "text_delta") continue;
    raw += event.delta.text;
    const { closed, text } = fields.push(event.delta.text);
    if (!passed && shown.refused === undefined && streamed.checkedFirst !== undefined) {
      const { field, check } = streamed.checkedFirst;
      const first = closed.get(field);
      if (first === undefined) continue;
      const json = jsonOf(first);
      const [reason, ...more] = json === undefined ? [`${field} is not JSON`] : check(json.value);
      if (reason !== undefined) {
        shown.refused = [reason, ...more];
        continue;
      }
      if (streamed.ended !== undefined && (await streamed.ended.check())) {
        shown.refused = [streamed.ended.reason];
        continue;
      }
      passed = true;
      streamed.checkedFirst.passed(json?.value);
    }
    if (!passed) continue;
    const words = text.get(streamed.words) ?? "";
    if (words.length <= sent) continue;
    if (shown.firstWordAt !== undefined && streamed.ended !== undefined && (await streamed.ended.check())) {
      shown.stopped = true;
      break;
    }
    shown.firstWordAt ??= clockAndIds.now();
    streamed.sendWords(words.slice(sent));
    sent = words.length;
  }
  return raw;
}

// MVP §11, *The model*, rule 2
export function outputFormatOf(schema: z.ZodType) {
  const { type, schema: jsonSchema } = zodOutputFormat(schema);
  return { type, schema: jsonSchema };
}

// MVP §11, *The model*, rules 1 and 2
export function modelRequest(context: Context, model: ModelChoice, component: LlmComponent, output: z.ZodType) {
  const { effort } = model;
  if (!isEffort(effort)) throw new Error(`the ${component}'s effort is not one the API takes`);
  return {
    ...context.request,
    model: model.model,
    max_tokens: model.maxOutputTokens,
    output_config: { effort, format: outputFormatOf(output) },
  };
}

// MVP §11, model rule 1
export const stampOf = (call: Pick<ModelCall<unknown>, "component" | "contract" | "context" | "model">): Stamp => ({
  component: call.component,
  model: call.model.model,
  effort: call.model.effort,
  producedWith: producedWithOf(call.contract, call.context.parts),
});

export async function generate<T>(services: GenerateServices, call: ModelCall<T>): Promise<Generation<T>> {
  const { store, client, clockAndIds } = services;
  if (call.keepsReply && call.streamed !== undefined) throw new Error("a streamed call keeps no reply whole");
  const stored = await store.eventAt(call.pilotId, call.key);
  if (stored !== undefined) return generationOf(stored, call.output.schema);
  const request = modelRequest(call.context, call.model, call.component, call.output.schema);
  const sent = call.streamed === undefined ? request : { ...request, stream: true };
  const stamp = stampOf(call);
  const base = {
    context: { parts: call.context.parts, request: sent },
    outputSchema: { name: call.output.name, version: call.output.version },
    stamp,
    paidBy: client.paidBy,
    ...(client.paidBy === "subscription" ? { claudeCodeVersion: CLAUDE_CODE_VERSION } : {}),
  };
  const jsonOf = (raw: string): { value: unknown } | undefined => {
    try {
      return { value: JSON.parse(raw) };
    } catch {
      return undefined;
    }
  };
  const shown: Shown = {};
  let data;
  try {
    const raw =
      call.streamed === undefined
        ? await client.messages
            .create(request)
            .withResponse()
            .then(({ data: reply, request_id }) => {
              if (request_id) shown.requestId = request_id;
              if (reply.stop_reason !== null) shown.stopReason = reply.stop_reason;
              shown.usage = usageOf(reply.usage);
              shown.reply = reply.content;
              return textOf(reply);
            })
        : await streamedText(client, request, call.streamed, clockAndIds, shown, jsonOf);
    if (shown.stopped === true && shown.firstWordAt !== undefined) {
      const event = FlightEvent.parse({
        ...call.key,
        pilotId: call.pilotId,
        at: clockAndIds.now(),
        data: {
          ...base,
          outcome: "stopped",
          firstWordAt: shown.firstWordAt,
          ...(shown.requestId === undefined ? {} : { requestId: shown.requestId }),
        },
      });
      return await writtenCall(store, event, call);
    }
    if (shown.refused === undefined && call.streamed?.ended !== undefined && (await call.streamed.ended.check()))
      shown.refused = [call.streamed.ended.reason];
    const cutShort = refusedFor(shown.stopReason);
    if (shown.refused === undefined && cutShort !== undefined) shown.refused = [cutShort];
    const parsed = jsonOf(raw);
    const json = parsed === undefined ? undefined : { output: parsed.value };
    const { output, outcome, reasons } =
      json === undefined
        ? cutShort === undefined
          ? notJson<T>(raw)
          : refusedShort<T>(raw, cutShort)
        : shown.refused === undefined
          ? read(json.output, call.output.schema, call.output.check)
          : { output: json.output, outcome: "refused" as const, reasons: shown.refused };
    const used = outcome === "accepted" && call.key.step === "runtime" ? "delivered" : outcome;
    data = {
      ...base,
      outcome: used,
      output,
      ...(reasons === undefined ? {} : { reasons }),
      ...firstWord(shown),
      ...(shown.stopReason === undefined ? {} : { stopReason: shown.stopReason }),
      ...(shown.usage === undefined ? {} : { usage: shown.usage }),
      ...(shown.requestId === undefined ? {} : { requestId: shown.requestId }),
      ...(call.keepsReply && used === "accepted" && shown.reply !== undefined ? { reply: shown.reply } : {}),
    };
  } catch (error) {
    if (!(error instanceof Anthropic.APIError)) throw error;
    data = {
      ...base,
      outcome: "failed" as const,
      error: {
        message: shown.timedOut === true ? TIMED_OUT : error.message || error.constructor.name,
        retryable: isRetryable(statusOf(error)),
        ...(client.paidBy === "subscription" && error.type === "rate_limit_error"
          ? { atUsageLimit: true as const }
          : {}),
      },
      ...firstWord(shown),
      ...requestIdOf(shown, error),
    };
  }
  const event = FlightEvent.parse({ ...call.key, pilotId: call.pilotId, at: clockAndIds.now(), data });
  return writtenCall(store, event, call);
}

async function writtenCall<T>(
  store: FlightRecordStore,
  event: FlightEvent,
  call: ModelCall<T>,
): Promise<Generation<T>> {
  const { whenUsed } = call;
  const used = "outcome" in event.data && (event.data.outcome === "accepted" || event.data.outcome === "delivered");
  const andThen: AndThen | undefined =
    used && whenUsed !== undefined
      ? (connection) =>
          whenUsed(call.output.schema.parse("output" in event.data ? event.data.output : undefined), connection)
      : undefined;
  const stands = await written(store, event, andThen);
  if (stands.ok) return generationOf(stands.value.event, call.output.schema);
  if (call.streamed !== undefined && "outcome" in event.data && ["delivered", "accepted"].includes(event.data.outcome))
    for (const kept of [call.streamed.ended, call.streamed.taken])
      if (kept !== undefined && (await kept.check()))
        return writtenCall(
          store,
          FlightEvent.parse({ ...event, data: { ...event.data, outcome: "refused", reasons: [kept.reason] } }),
          call,
        );
  throw new Error(`the record refused "${call.key.step}": ${stands.reasons.join("; ")}`);
}
