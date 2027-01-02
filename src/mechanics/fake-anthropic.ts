import { readFileSync } from "node:fs";
import { z } from "zod/v4";
import { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import { DisputeType } from "@/authored/feedback-record.schema";
import { DesignerTurn2Output } from "@/authored/designer-output.schema";
import { DesignerPackageContent, FlightPackage } from "@/authored/flight-package.schema";
import type { ModelSettings } from "./config";
import { field } from "./field";
import { parseRubric } from "./gate-verdict";
import { modelClient, type ModelClient } from "./generate";

type Result = "pass" | "fail" | "not applicable";

interface FindingOverride {
  result: Result;
  change?: string;
  quote?: string;
  from?: "package" | "collins-responses" | "last-flown-package" | "bundle" | "brief";
}

export type ScriptedReply =
  | { text: string; stopReason?: string }
  | { status: number }
  | { findings: Record<string, FindingOverride> }
  | { report: (output: Record<string, unknown>) => object }
  | { decision: (body: unknown) => object }
  | { chunks: string[]; breaks?: Break; pauses?: Pause; stopReason?: string };

type Break = "with an error event" | "with the connection" | "by stalling";

interface Pause {
  before: number;
  until: Promise<void>;
}

type Role =
  | "designer turn 1"
  | "designer turn 2"
  | "gate"
  | "runtime"
  | "consolidator"
  | "evaluator"
  | "session analyzer"
  | "talk"
  | "decision";

export type Script = Partial<Record<Role, ScriptedReply[]>>;

export interface FakeAnthropic {
  client: ModelClient;
  requests: { url: string; body: unknown; role: Role }[];
}

export const FAKE_REQUEST_ID = "req_fake";

export const FAKE_USAGE = {
  input_tokens: 11,
  output_tokens: 7,
  cache_read_input_tokens: 5,
  cache_creation_input_tokens: 3,
} as const;

// Anthropic's API documentation, errors
const errorTypeOf = (status: number) =>
  status === 429 ? "rate_limit_error" : status >= 500 ? "api_error" : "invalid_request_error";

const HEADERS = { "request-id": FAKE_REQUEST_ID } as const;

export const FAKE_SETTINGS: ModelSettings = {
  apiKey: "planted-fake-api-key",
  baseUrl: "http://fake-anthropic.test",
  timeoutMilliseconds: 5000,
  transportRetries: 0,
};

const FIXTURE: unknown = JSON.parse(readFileSync(new URL("./fixtures/flight-01.json", import.meta.url), "utf8"));

export const FLIGHT_01_TURNS = z
  .object({ turns: z.array(z.unknown()).min(1) })
  .parse(JSON.parse(readFileSync(new URL("./fixtures/flight-01-turns.json", import.meta.url), "utf8"))).turns;

/** DC-01; PS-13 */
export function designerContentOf(pkg: FlightPackage): DesignerPackageContent {
  const { id: _id, references: _references, ...content } = pkg;
  const { name: _name, ...client } = content.scenarioWorld.simulatedClient;
  return DesignerPackageContent.parse({
    ...content,
    scenarioWorld: { ...content.scenarioWorld, simulatedClient: client },
  });
}

function designerOutputText(change: (pkg: Record<string, unknown>) => Record<string, unknown> = (p) => p): string {
  return JSON.stringify({ package: change(designerContentOf(FlightPackage.parse(FIXTURE))), collinsResponses: [] });
}

const SECOND_TURN_FIELDS: readonly string[] = Object.keys(DesignerTurn2Output.shape);

// DC-21
export function designerTurnTexts(change: (pkg: Record<string, unknown>) => Record<string, unknown> = (p) => p): {
  first: string;
  second: string;
} {
  const pkg = z.record(z.string(), z.unknown()).parse(field(JSON.parse(designerOutputText(change)), "package"));
  const half = (second: boolean) =>
    Object.fromEntries(Object.entries(pkg).filter(([key]) => SECOND_TURN_FIELDS.includes(key) === second));
  return {
    first: JSON.stringify({ ...half(false), collinsResponses: [] }),
    second: JSON.stringify({ ...half(true), collinsResponses: [] }),
  };
}

// Anthropic's API documentation, extended thinking
export const FAKE_THINKING = { type: "thinking", thinking: "", signature: "fake-signature" } as const;

const Part = z.object({ artifact: z.string(), version: z.string(), content: z.unknown() });

const TAG = /^<artifact name="([^"]+)" version="([^"]*)">\n([\s\S]*)\n<\/artifact>$/;

const contentIn = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

export function partsOf(body: unknown): z.infer<typeof Part>[] {
  const messages = z
    .array(z.object({ role: z.string(), content: z.array(z.unknown()) }))
    .parse(field(body, "messages"));
  return messages
    .filter((m) => m.role === "user")
    .flatMap((m) => z.array(z.object({ text: z.string() })).parse(m.content))
    .flatMap((block) => {
      const tag = TAG.exec(block.text);
      if (tag === null) return [];
      const [, artifact = "", version = "", content = ""] = tag;
      return [
        Part.parse({
          artifact,
          version: version.replaceAll("&quot;", '"').replaceAll("&amp;", "&"),
          content: contentIn(content),
        }),
      ];
    });
}

const contentOf = (body: unknown, artifact: string): unknown =>
  partsOf(body).find((p) => p.artifact === artifact)?.content;

const disputeRoleOf = (body: unknown): Role | undefined =>
  contentOf(body, "evaluation-report") === undefined
    ? undefined
    : contentOf(body, "evaluation-report-schema") === undefined
      ? "talk"
      : "decision";

const roleOf = (body: unknown): Role =>
  disputeRoleOf(body) ??
  (contentOf(body, "runtime-move-schema") !== undefined
    ? "runtime"
    : contentOf(body, "evaluation-report-schema") !== undefined
      ? "evaluator"
      : contentOf(body, "session-analyzer-output-schema") !== undefined
        ? "session analyzer"
        : contentOf(body, "consolidator-output-schema") !== undefined
          ? "consolidator"
          : contentOf(body, "gate-findings-schema") !== undefined
            ? "gate"
            : contentOf(body, "designer-turn-2-schema") === undefined
              ? "designer turn 1"
              : "designer turn 2");

const TranscriptEntry = z.object({ from: z.enum(["pilot", "runtime"]), turnIndex: z.number(), text: z.string() });

function evaluatorOutputOf(body: unknown, change: (output: Record<string, unknown>) => object = (o) => o): string {
  const said = z
    .array(z.unknown())
    .parse(contentOf(body, "flight-transcript"))
    .flatMap((entry) => {
      const parsed = TranscriptEntry.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    });
  const pilot = said.find((e) => e.from === "pilot")?.text ?? "";
  const runtime = said.find((e) => e.from === "runtime")?.text ?? "";
  const pkg = FlightPackage.parse(contentOf(body, "flight-package"));
  const bundle = CollinsEvidenceBundle.parse(contentOf(body, "collins-evidence-bundle"));
  const collinsText = bundle.entries.flatMap((e) => e.sections.map((s) => s.text)).find((t) => t !== "") ?? "";
  const quote = (text: string) => text.slice(0, 30);
  return JSON.stringify(
    change({
      debrief: { firstLayer: "You asked before you advised.", detail: "The rest of the debrief." },
      classification: {
        label: "not yet arrived",
        route: "The flight ended before a defensible move.",
        judgmentIds: ["j1", "j2"],
      },
      criteriaStated: {
        aim: pkg.references.capability,
        evidenceOfArrival: pkg.evaluationContract.observableEvidenceOfArrival.slice(0, 1),
        attractiveFailuresFallenInto: [],
      },
      judgments: [
        {
          id: "j1",
          kind: "direct",
          claim: "You asked a question first.",
          evidence: [{ from: "pilot", quote: quote(pilot) }],
        },
        {
          id: "j2",
          kind: "contestable",
          claim: "The question was plausibly the right one.",
          rationale: "Given the available evidence.",
          evidence: [
            { from: "pilot", quote: quote(pilot) },
            { from: "runtime", quote: quote(runtime) },
            { from: "bundle", quote: quote(collinsText) },
          ],
        },
      ],
      undeclaredHelp: [],
      packageProblems: [],
      collinsResponses: [],
    }),
  );
}

// CG-12; session-evidence-checks.ts, `holdsSection`
const restsOn = ({ nodeId, sections }: CollinsEvidenceBundle["entries"][number]) => ({
  nodeId,
  section: sections[0]?.heading ?? "position 1",
});

const SceneSource = z.object({ sceneSource: z.object({ modelledOn: z.array(z.string()).optional() }) });

// consolidator-output.schema.ts; CO-03, CO-04, CO-06, CO-08
function consolidatorOutputOf(body: unknown, change: (output: Record<string, unknown>) => object = (o) => o): string {
  const said = z
    .array(z.unknown())
    .parse(contentOf(body, "flight-transcript"))
    .flatMap((entry) => {
      const parsed = TranscriptEntry.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    });
  const pilot = said.find((e) => e.from === "pilot");
  const bundle = CollinsEvidenceBundle.parse(contentOf(body, "collins-evidence-bundle"));
  const entry = (nodeId: string) => bundle.entries.find((e) => e.nodeId === nodeId);
  const concept = entry(bundle.drawnConceptId);
  if (concept === undefined) throw new Error("the bundle holds no entry for its drawn concept");
  const cases = (SceneSource.parse(contentOf(body, "flight-package")).sceneSource.modelledOn ?? []).flatMap((id) => {
    const found = entry(id);
    return found === undefined ? [] : [found];
  });
  const quote = (text: string) => text.slice(0, 30);
  return JSON.stringify(
    change({
      concept: { meaning: "What Collins means by the concept, briefly.", restsOn: [restsOn(concept)] },
      appearances: [
        pilot === undefined
          ? {
              kind: "limit",
              part: "where it stops",
              statement: "The conversation showed where the concept stops.",
              evidence: [{ from: "runtime", quote: quote(said.find((e) => e.from === "runtime")?.text ?? "") }],
            }
          : {
              kind: "followed",
              part: "its mechanism",
              statement: "Your question reads as close to the concept's mechanism.",
              evidence: [{ from: "pilot", quote: quote(pilot.text) }],
            },
      ],
      ...(cases.length === 0
        ? {}
        : { modelledOn: { statement: "Collins saw the same structure in a case.", restsOn: cases.map(restsOn) } }),
      contrasts: [],
      collinsResponses: [],
    }),
  );
}

const MovesView = z.array(z.object({ turnIndex: z.number(), scaffold: z.unknown() }));

function sessionAnalyzerOutputOf(
  body: unknown,
  change: (output: Record<string, unknown>) => object = (o) => o,
): string {
  const said = z
    .array(z.unknown())
    .parse(contentOf(body, "flight-transcript"))
    .flatMap((entry) => {
      const parsed = TranscriptEntry.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    });
  const reply = (k: number) => said.find((e) => e.from === "pilot" && e.turnIndex === k)?.text;
  const quote = (text: string) => text.slice(0, 30);
  const first = said.find((e) => e.from === "pilot") ?? said.find((e) => e.from === "runtime");
  const declaredScaffolds = MovesView.parse(contentOf(body, "runtime-moves-view"))
    .filter((m) => m.scaffold !== null)
    .map(({ turnIndex }) => {
      const followed = reply(turnIndex);
      return {
        turnIndex,
        source: "declared and confirmed",
        kind: "attention-directing support",
        supplied: "It pointed the pilot at the gap.",
        judgmentReason: "Its words named the gap and no answer to it.",
        followingReply:
          followed === undefined
            ? { contributed: "no reply followed", evidence: [] }
            : { contributed: "cannot tell", evidence: [{ from: "pilot", quote: quote(followed) }] },
      };
    });
  return JSON.stringify(
    change({
      declaredScaffolds,
      detectedHelp: [],
      givenFacts: [],
      observations: [
        {
          id: "o1",
          statement: "The pilot spoke.",
          evidence: [{ from: first?.from ?? "pilot", quote: quote(first?.text ?? "") }],
        },
      ],
      interpretations: [],
      transferTests: [],
      unknowable: ["What the pilot weighed between turns."],
      collinsClaims: [],
      collinsResponses: [],
    }),
  );
}

function runtimeTurnText(body: unknown): string {
  const next = z
    .number()
    .int()
    .min(1)
    .parse(field(contentOf(body, "run-state"), "nextTurnIndex"));
  return JSON.stringify(FLIGHT_01_TURNS[Math.min(next, FLIGHT_01_TURNS.length) - 1]);
}

const CHUNK = 7;
const chunked = (text: string) =>
  Array.from({ length: Math.ceil(text.length / CHUNK) }, (_, i) => text.slice(i * CHUNK, (i + 1) * CHUNK));

function streamed(
  chunks: readonly string[],
  model: unknown,
  breaks?: Break,
  signal?: AbortSignal | null,
  pauses?: Pause,
  stopReason = "end_turn",
): Response {
  const event = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  const body = [
    event("message_start", {
      message: {
        id: "msg_fake",
        type: "message",
        role: "assistant",
        model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { ...FAKE_USAGE, output_tokens: 1 },
      },
    }),
    event("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
    ...chunks.map((text) => event("content_block_delta", { index: 0, delta: { type: "text_delta", text } })),
  ].join("");
  if (breaks === "with the connection") {
    const encoded = new TextEncoder().encode(body);
    let sent = false;
    return new Response(
      new ReadableStream<Uint8Array>({
        pull(controller) {
          if (sent) controller.error(new TypeError("terminated"));
          else controller.enqueue(encoded);
          sent = true;
        },
      }),
      { headers: { ...HEADERS, "content-type": "text/event-stream" } },
    );
  }
  if (breaks === "by stalling") {
    const encoded = new TextEncoder().encode(body);
    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoded);
          signal?.addEventListener("abort", () => {
            controller.error(new DOMException("This operation was aborted", "AbortError"));
          });
        },
      }),
      { headers: { ...HEADERS, "content-type": "text/event-stream" } },
    );
  }
  if (breaks === "with an error event")
    return new Response(body + event("error", { error: { type: "overloaded_error", message: "scripted" } }), {
      headers: { ...HEADERS, "content-type": "text/event-stream" },
    });
  const end = [
    event("content_block_stop", { index: 0 }),
    event("message_delta", {
      delta: { stop_reason: stopReason, stop_sequence: null },
      usage: { output_tokens: FAKE_USAGE.output_tokens },
    }),
    event("message_stop", {}),
  ].join("");
  if (pauses !== undefined) {
    const encoder = new TextEncoder();
    const parts = [
      body.slice(0, body.indexOf("event: content_block_delta")),
      ...chunks.map((text) => event("content_block_delta", { index: 0, delta: { type: "text_delta", text } })),
      end,
    ];
    let next = 0;
    return new Response(
      new ReadableStream<Uint8Array>({
        async pull(controller) {
          if (next === pauses.before + 1) await pauses.until;
          const part = parts[next++];
          if (part === undefined) controller.close();
          else controller.enqueue(encoder.encode(part));
        },
      }),
      { headers: { ...HEADERS, "content-type": "text/event-stream" } },
    );
  }
  return new Response(body + end, { headers: { ...HEADERS, "content-type": "text/event-stream" } });
}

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

const replyOf = (
  scripted: ScriptedReply,
  body: unknown,
  model: unknown,
  role: Role,
  signal?: AbortSignal | null,
): Response => {
  if ("status" in scripted)
    return Response.json(
      {
        type: "error",
        error: { type: errorTypeOf(scripted.status), message: "scripted" },
      },
      { status: scripted.status, headers: HEADERS },
    );
  if (field(body, "stream") === true)
    return "chunks" in scripted
      ? streamed(scripted.chunks, model, scripted.breaks, signal, scripted.pauses, scripted.stopReason)
      : streamed(
          chunked("text" in scripted ? scripted.text : ""),
          model,
          undefined,
          undefined,
          undefined,
          "text" in scripted ? scripted.stopReason : undefined,
        );
  const text =
    "text" in scripted
      ? scripted.text
      : "chunks" in scripted
        ? scripted.chunks.join("")
        : "report" in scripted
          ? role === "session analyzer"
            ? sessionAnalyzerOutputOf(body, scripted.report)
            : role === "consolidator"
              ? consolidatorOutputOf(body, scripted.report)
              : evaluatorOutputOf(body, scripted.report)
          : "decision" in scripted
            ? JSON.stringify(scripted.decision(body))
            : gateFindingsText(body, scripted.findings);
  return Response.json(
    {
      id: "msg_fake",
      type: "message",
      role: "assistant",
      model,
      content:
        role === "designer turn 1" || role === "designer turn 2"
          ? [FAKE_THINKING, { type: "text", text }]
          : [{ type: "text", text }],
      stop_reason: ("text" in scripted || "chunks" in scripted ? scripted.stopReason : undefined) ?? "end_turn",
      stop_sequence: null,
      usage: FAKE_USAGE,
    },
    { headers: HEADERS },
  );
};

export const TALK_TEXT = "Tell me which part of the judgment you read differently.";

function decisionOf(body: unknown): object {
  const opened = z
    .array(z.object({ kind: z.string(), disputeType: DisputeType.optional() }).loose())
    .parse(contentOf(body, "dispute-conversation"))
    .find((p) => p.kind === "opened");
  const reason = "The record bears out the judgment as written.";
  switch (opened?.disputeType) {
    case "professional-judgment dispute":
      return {
        outcome: "contested",
        reason,
        rationales: { evaluator: "As judged.", pilot: "As the pilot read it." },
        retestWouldTest: "Whether the move holds in another scene.",
      };
    case "criterion or product-design dispute":
      return { outcome: "routed to the design-team read", reason };
    case "Collins/content correction":
      return { outcome: "to the design team by hand", reason };
    case "factual or transcript correction":
    case "experience authority":
    case undefined:
      return { outcome: "not upheld", reason };
  }
}

const defaultReply = (role: Role, body: unknown): ScriptedReply =>
  role === "talk"
    ? { text: JSON.stringify({ text: TALK_TEXT }) }
    : role === "decision"
      ? { text: JSON.stringify(decisionOf(body)) }
      : role === "designer turn 1"
        ? { text: designerTurnTexts().first }
        : role === "designer turn 2"
          ? { text: designerTurnTexts().second }
          : role === "gate"
            ? { findings: {} }
            : role === "evaluator"
              ? { text: evaluatorOutputOf(body) }
              : role === "session analyzer"
                ? { text: sessionAnalyzerOutputOf(body) }
                : role === "consolidator"
                  ? { text: consolidatorOutputOf(body) }
                  : { text: runtimeTurnText(body) };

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
    return Promise.resolve(replyOf(script[role]?.[index] ?? defaultReply(role, body), body, model, role, init?.signal));
  };
  return { client: modelClient({ ...FAKE_SETTINGS, ...settings }, fetch), requests };
}
