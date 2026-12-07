// #79, *Testing Decisions*; MVP §11, *The model*
import { readFileSync } from "node:fs";
import { z } from "zod/v4";
import { FlightPackage } from "@/authored/flight-package.schema";
import type { ModelSettings } from "./config";
import { field } from "./field";
import { parseRubric } from "./gate-verdict";
import { modelClient, type ModelClient } from "./generate";

type Result = "pass" | "fail" | "not applicable";

// quality-gate-report.schema.ts, `GateFindings`
interface FindingOverride {
  result: Result;
  change?: string;
  quote?: string;
  from?: "package" | "collins-responses" | "last-flown-package" | "bundle" | "brief";
}

export type ScriptedReply = { text: string } | { status: number } | { findings: Record<string, FindingOverride> };

// package-designer-input-contract.ts; package-quality-gate-input-contract.ts
type Role = "designer" | "gate";

export type Script = Partial<Record<Role, ScriptedReply[]>>;

export interface FakeAnthropic {
  client: ModelClient;
  requests: { url: string; body: unknown; role: Role }[];
}

export const FAKE_SETTINGS: ModelSettings = {
  apiKey: "planted-fake-api-key",
  baseUrl: "http://fake-anthropic.test",
  timeoutMilliseconds: 5000,
  transportRetries: 0,
};

const FIXTURE: unknown = JSON.parse(readFileSync(new URL("./fixtures/flight-01.json", import.meta.url), "utf8"));

// designer-output.schema.ts; fixtures/flight-01.json
export function designerOutputText(
  change: (pkg: Record<string, unknown>) => Record<string, unknown> = (p) => p,
): string {
  const { id: _id, references: _references, ...content } = FlightPackage.parse(FIXTURE);
  return JSON.stringify({ package: change(content), collinsResponses: [] });
}

const Part = z.object({ artifact: z.string(), version: z.string(), content: z.unknown() });

// #79, *Context Assembler*
export function partsOf(body: unknown): z.infer<typeof Part>[] {
  const [message] = z
    .array(z.object({ content: z.array(z.object({ text: z.string() })) }))
    .parse(field(body, "messages"));
  return (message?.content ?? []).map((block) => Part.parse(JSON.parse(block.text)));
}

const contentOf = (body: unknown, artifact: string): unknown =>
  partsOf(body).find((p) => p.artifact === artifact)?.content;

const roleOf = (body: unknown): Role => (contentOf(body, "gate-findings-schema") === undefined ? "designer" : "gate");

// GC-01, GC-03; package-quality-rubric.md
function gateFindingsText(body: unknown, overrides: Record<string, FindingOverride> = {}): string {
  const rubric = z.string().parse(contentOf(body, "package-quality-rubric"));
  const scene = z.string().parse(field(field(contentOf(body, "designer-output"), "package"), "initialScene"));
  const minimum = field(
    field(contentOf(body, "practice-brief"), "scenarioVariationConstraints"),
    "minimumStructuralDifferences",
  );
  const findings = [...parseRubric(rubric).keys()].map((ruleId) => {
    const notJudged = minimum === 0 && (ruleId === "VP-03" || ruleId === "VP-04");
    const { result, change, quote, from } = overrides[ruleId] ?? { result: notJudged ? "not applicable" : "pass" };
    return {
      ruleId,
      result,
      evidence: result === "not applicable" ? [] : [{ from: from ?? "package", quote: quote ?? scene.slice(0, 40) }],
      ...(change === undefined ? {} : { change }),
    };
  });
  return JSON.stringify({ findings });
}

const parsed = (text: string): unknown => JSON.parse(text);

const replyOf = (scripted: ScriptedReply, body: unknown, model: unknown): Response => {
  if ("status" in scripted)
    return Response.json(
      {
        type: "error",
        error: { type: scripted.status >= 500 ? "api_error" : "invalid_request_error", message: "scripted" },
      },
      { status: scripted.status },
    );
  const text = "text" in scripted ? scripted.text : gateFindingsText(body, scripted.findings);
  return Response.json({
    id: "msg_fake",
    type: "message",
    role: "assistant",
    model,
    content: [{ type: "text", text }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  });
};

const DEFAULTS: Record<Role, ScriptedReply> = { designer: { text: designerOutputText() }, gate: { findings: {} } };

export function fakeAnthropic(script: Script = {}, settings: Partial<ModelSettings> = {}): FakeAnthropic {
  const requests: FakeAnthropic["requests"] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    const raw = init?.body;
    const body = typeof raw === "string" ? parsed(raw) : null;
    const role = roleOf(body);
    requests.push({ url, body, role });
    const index = requests.filter((r) => r.role === role).length - 1;
    const model = field(body, "model");
    return Promise.resolve(replyOf(script[role]?.[index] ?? DEFAULTS[role], body, model));
  };
  return { client: modelClient({ ...FAKE_SETTINGS, ...settings }, fetch), requests };
}
