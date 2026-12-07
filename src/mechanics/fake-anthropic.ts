// #79, *Testing Decisions*; MVP §11, *The model*
import { readFileSync } from "node:fs";
import { FlightPackage } from "@/authored/flight-package.schema";
import type { ModelSettings } from "./config";
import { modelClient, type ModelClient } from "./generate";

export type ScriptedReply = { text: string } | { status: number };

export interface FakeAnthropic {
  client: ModelClient;
  requests: { url: string; body: unknown }[];
}

export const FAKE_SETTINGS: ModelSettings = {
  apiKey: "planted-fake-api-key",
  baseUrl: "http://fake-anthropic.test",
  timeoutMilliseconds: 5000,
  transportRetries: 0,
};

const FIXTURE: unknown = JSON.parse(readFileSync(new URL("./fixtures/flight-01.json", import.meta.url), "utf8"));

// designer-output.schema.ts; fixtures/flight-01.json
export function designerOutputText(): string {
  const { id: _id, references: _references, ...content } = FlightPackage.parse(FIXTURE);
  return JSON.stringify({ package: content, collinsResponses: [] });
}

const parsed = (text: string): unknown => JSON.parse(text);

const replyOf = (scripted: ScriptedReply, model: unknown): Response =>
  "text" in scripted
    ? Response.json({
        id: "msg_fake",
        type: "message",
        role: "assistant",
        model,
        content: [{ type: "text", text: scripted.text }],
        stop_reason: "end_turn",
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      })
    : Response.json(
        {
          type: "error",
          error: { type: scripted.status >= 500 ? "api_error" : "invalid_request_error", message: "scripted" },
        },
        { status: scripted.status },
      );

export function fakeAnthropic(script: ScriptedReply[] = [], settings: Partial<ModelSettings> = {}): FakeAnthropic {
  const requests: FakeAnthropic["requests"] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    const raw = init?.body;
    const body = typeof raw === "string" ? parsed(raw) : null;
    requests.push({ url, body });
    const model: unknown = typeof body === "object" && body !== null ? Reflect.get(body, "model") : null;
    return Promise.resolve(replyOf(script[requests.length - 1] ?? { text: designerOutputText() }, model));
  };
  return { client: modelClient({ ...FAKE_SETTINGS, ...settings }, fetch), requests };
}
