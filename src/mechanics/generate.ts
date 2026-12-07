// MVP §11, *The model*, rule 1 and 2; *The Run Harness*; *Errors, retries and logs*; #55; #79, *generate()*
import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod/v4";
import { FlightEvent, keyOf, type MODEL_CALL_STEPS } from "@/authored/flight-record.schema";
import type { RoleInputContract } from "@/authored/role-input-contract.schema";
import type { LlmComponent, Stamp } from "@/authored/stamp.schema";
import type { ClockAndIds } from "./clock-and-ids";
import type { ModelSettings } from "./config";
import { producedWithOf, type Context } from "./context-assembler";
import type { FlightRecordStore } from "./flight-record-store";
import type { ModelChoice } from "./models";

export type ModelClient = Pick<Anthropic, "messages">;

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
type Key = Pick<FlightEvent, "flightId" | "attempt" | "turnIndex" | "retry"> & { step: ModelStep };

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
  | { outcome: "failed"; error: { message: string; retryable: boolean } };

export interface ModelCall<T> {
  pilotId: string;
  key: Key;
  component: LlmComponent;
  contract: RoleInputContract;
  context: Context;
  model: ModelChoice;
  output: { name: string; version: string; schema: z.ZodType<T>; check?: (output: T) => readonly string[] };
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
  if (outcome === "refused" && reasons !== undefined) {
    const [first, ...rest] = reasons;
    if (first !== undefined) return { outcome, reasons: [first, ...rest] };
  }
  if (outcome === "accepted" || outcome === "delivered")
    return { outcome: "accepted", generated: new GeneratedOutput(schema.parse(output), stamp, keyOf(event)) };
  throw new Error(`the model call at "${keyOf(event)}" holds no outcome generate() reads`);
}

// MVP §11, *The model*, rule 1
export async function generate<T>(services: GenerateServices, call: ModelCall<T>): Promise<Generation<T>> {
  const { store, client, clockAndIds } = services;
  const stored = await store.eventAt(call.pilotId, call.key);
  if (stored !== undefined) return generationOf(stored, call.output.schema);
  if (!isEffort(call.model.effort)) throw new Error(`the ${call.component}'s effort is not one the API takes`);
  const request = {
    ...call.context.request,
    model: call.model.model,
    max_tokens: MAX_OUTPUT_TOKENS,
    output_config: { effort: call.model.effort },
  };
  const stamp: Stamp = {
    component: call.component,
    model: call.model.model,
    effort: call.model.effort,
    producedWith: producedWithOf(call.contract, call.context.parts),
  };
  const base = {
    context: { parts: call.context.parts, request },
    outputSchema: { name: call.output.name, version: call.output.version },
    stamp,
  };
  let data;
  try {
    const reply = await client.messages.create(request);
    const raw = reply.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
    let json: { output: unknown } | undefined;
    try {
      json = { output: JSON.parse(raw) };
    } catch {
      json = undefined;
    }
    const { output, outcome, reasons } =
      json === undefined ? notJson(raw) : read(json.output, call.output.schema, call.output.check);
    data = { ...base, outcome, output, ...(reasons === undefined ? {} : { reasons }) };
  } catch (error) {
    if (!(error instanceof Anthropic.APIError)) throw error;
    data = {
      ...base,
      outcome: "failed" as const,
      error: { message: error.message || error.constructor.name, retryable: isRetryable(statusOf(error)) },
    };
  }
  const event = FlightEvent.parse({ ...call.key, pilotId: call.pilotId, at: clockAndIds.now(), data });
  const written = await store.append(event);
  if (written.ok) return generationOf(written.value, call.output.schema);
  const raced = await store.eventAt(call.pilotId, call.key);
  if (raced === undefined) throw new Error(`the record refused "${call.key.step}": ${written.reasons.join("; ")}`);
  return generationOf(raced, call.output.schema);
}
