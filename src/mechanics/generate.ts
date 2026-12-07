// MVP §11, *The model*, rule 1 and 2; *The Run Harness*; *Errors, retries and logs*; #55; #79, *generate()*
import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod/v4";
import { FlightEvent, keyOf, type MODEL_CALL_STEPS } from "@/authored/flight-record.schema";
import type { RoleInputContract } from "@/authored/role-input-contract.schema";
import type { LlmComponent, Stamp } from "@/authored/stamp.schema";
import type { ClockAndIds } from "./clock-and-ids";
import type { ModelSettings } from "./config";
import { producedWithOf, type Context } from "./context-assembler";
import { written, type AndThen, type FlightRecordStore, type Key } from "./flight-record-store";
import type { Connection } from "./jobs";
import type { ModelChoice } from "./models";
import { streamedFields } from "./streamed-fields";

export type ModelClient = Pick<Anthropic, "messages" | "timeout">;

// MVP §11, *The model*, rule 1; #79, *Config module*
export function modelClient(settings: ModelSettings, fetch?: typeof globalThis.fetch): ModelClient {
  return new Anthropic({
    apiKey: settings.apiKey,
    baseURL: settings.baseUrl,
    timeout: settings.timeoutMilliseconds,
    maxRetries: settings.transportRetries,
    logLevel: "off",
    webhookKey: null,
    ...(fetch === undefined ? {} : { fetch }),
  });
}

type ModelStep = keyof typeof MODEL_CALL_STEPS;

// MVP §11, *The model*, rule 1
class GeneratedOutput<T> {
  readonly #brand = true;
  constructor(
    readonly output: T,
    readonly stamp: Stamp,
    readonly key: string,
  ) {}
}
type Generated<T> = GeneratedOutput<T>;

export type Generation<T> =
  | { outcome: "accepted"; generated: Generated<T> }
  | { outcome: "refused"; reasons: [string, ...string[]] }
  | { outcome: "failed"; error: { message: string; retryable: boolean } }
  | { outcome: "stopped" };

// MVP §11, *How the application runs*: conversation turns stream, the Move first
interface Streamed {
  // the field checked, once it has closed, before any word reaches the pilot; a dispute-talk turn has none
  checkedFirst?: { field: string; check: (value: unknown) => readonly string[]; passed: (value: unknown) => void };
  // the field whose words stream to the pilot once the check has passed
  words: string;
  sendWords: (words: string) => void;
  // IF-14: whether the conversation has ended, read from the record, and the reason a turn arriving after it is refused
  ended?: { check: () => Promise<boolean>; reason: string };
  // MVP §11, *The Run Harness*: whether a used output already stands at this turn, read from the record, and the reason a second one is refused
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
  // MVP §11, *The Run Harness*: run in the transaction that writes a used output, and never on a re-run
  whenUsed?: (output: T, connection: Connection) => Promise<void>;
}

export interface GenerateServices {
  store: FlightRecordStore;
  client: ModelClient;
  clockAndIds: ClockAndIds;
}

// MVP §11, *The model*
const MAX_OUTPUT_TOKENS = 32_000;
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

// MVP §11, *The model*, rule 1
const notJson = <T>(raw: string): Read<T> => ({ output: raw, outcome: "refused", reasons: ["the output is not JSON"] });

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

// flight-record.schema.ts, `firstWordAt`
interface Shown {
  firstWordAt?: string;
  refused?: [string, ...string[]];
  timedOut?: boolean;
  // IF-14
  stopped?: true;
}

// MVP §11, *How the application runs*: a streamed call is bounded, whole, by the model call's timeout; #91
const TIMED_OUT = "the streamed call ran past the model call's timeout";

const firstWord = (shown: Shown) => (shown.firstWordAt === undefined ? {} : { firstWordAt: shown.firstWordAt });

// MVP §11, *How the application runs*: a streamed call is bounded, whole, by the model call's timeout; #91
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

// MVP §11, *How the application runs*: the Move is checked as soon as it is complete, and only then do the words stream; a refused output is still read whole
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
  const stream = await client.messages.create({ ...request, stream: true }, { signal });
  for await (const event of stream) {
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

// MVP §11, *The model*, rule 1: the model and effort sent explicitly, and no server-side fallback
export function modelRequest(context: Context, model: ModelChoice, component: LlmComponent) {
  const { effort } = model;
  if (!isEffort(effort)) throw new Error(`the ${component}'s effort is not one the API takes`);
  return {
    ...context.request,
    model: model.model,
    max_tokens: MAX_OUTPUT_TOKENS,
    output_config: { effort },
  };
}

// MVP §11, *The model*, rule 1
export async function generate<T>(services: GenerateServices, call: ModelCall<T>): Promise<Generation<T>> {
  const { store, client, clockAndIds } = services;
  const stored = await store.eventAt(call.pilotId, call.key);
  if (stored !== undefined) return generationOf(stored, call.output.schema);
  const request = modelRequest(call.context, call.model, call.component);
  const sent = call.streamed === undefined ? request : { ...request, stream: true };
  const stamp: Stamp = {
    component: call.component,
    model: call.model.model,
    effort: call.model.effort,
    producedWith: producedWithOf(call.contract, call.context.parts),
  };
  const base = {
    context: { parts: call.context.parts, request: sent },
    outputSchema: { name: call.output.name, version: call.output.version },
    stamp,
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
        ? textOf(await client.messages.create(request))
        : await streamedText(client, request, call.streamed, clockAndIds, shown, jsonOf);
    if (shown.stopped === true && shown.firstWordAt !== undefined) {
      const event = FlightEvent.parse({
        ...call.key,
        pilotId: call.pilotId,
        at: clockAndIds.now(),
        data: { ...base, outcome: "stopped", firstWordAt: shown.firstWordAt },
      });
      return await writtenCall(store, event, call);
    }
    if (shown.refused === undefined && call.streamed?.ended !== undefined && (await call.streamed.ended.check()))
      shown.refused = [call.streamed.ended.reason];
    const parsed = jsonOf(raw);
    const json = parsed === undefined ? undefined : { output: parsed.value };
    const { output, outcome, reasons } =
      json === undefined
        ? notJson(raw)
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
    };
  } catch (error) {
    if (!(error instanceof Anthropic.APIError)) throw error;
    data = {
      ...base,
      outcome: "failed" as const,
      error: {
        message: shown.timedOut === true ? TIMED_OUT : error.message || error.constructor.name,
        retryable: isRetryable(statusOf(error)),
      },
      ...firstWord(shown),
    };
  }
  const event = FlightEvent.parse({ ...call.key, pilotId: call.pilotId, at: clockAndIds.now(), data });
  return writtenCall(store, event, call);
}

// MVP §11, *The Run Harness*: the first write at a key stands, and a used streamed turn the record refuses is kept as refused when the flight ended meanwhile (IF-14) or another used output already stands at its turn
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
