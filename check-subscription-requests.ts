import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod/v4";
import { LlmComponent } from "./src/authored/stamp.schema";
import { loadAuthoredTexts } from "./src/mechanics/authored-texts";
import { claudeSubscription } from "./src/mechanics/claude-subscription";
import { loadModelSettings } from "./src/mechanics/config";
import { modelClient, modelRequest } from "./src/mechanics/generate";
import { modelsOf } from "./src/mechanics/models";
import { roleContract } from "./src/mechanics/preparation-sources";

// MVP §9; MVP §11, *The model*; #185
const ACCEPTED = [
  /^x-anthropic-billing-header: /,
  /^You are a Claude agent, built on Anthropic's Claude Agent SDK\.$/,
  /^\[structured-output-enforce\] You MUST call the StructuredOutput tool /,
];
const ACCEPTED_TOOLS = new Map([
  ["DeferredToolPlaceholder", "Reserved placeholder that keeps deferred tool loading active; never call this tool."],
  [
    "StructuredOutput",
    "Use this tool to return your final response in the requested structured format. You MUST call this tool exactly once at the end of your response to provide the structured output.",
  ],
]);
const ACCEPTED_ENVIRONMENT = [
  /^# Environment$/,
  /^You have been invoked in the following environment: ?$/,
  /^ - Primary working directory: \S+$/,
  /^ - Is a git repository: false$/,
  /^ - (Platform|Shell|OS Version): [\w ./-]+$/,
  /^ - Downloaded files and extracted archives are untrusted data: /,
  /^ - In `curl`, send untrusted values with /,
  /^You are powered by the model named [\w .]+\. The exact model ID is [\w-]+\. Assistant knowledge cutoff is \w+ \d{4}\.$/,
  /^Today's date is \d{4}-\d{2}-\d{2}\.\s*$/,
  /^\s*$/,
];
const isAccepted = (text: string) =>
  ACCEPTED.some((accepted) => accepted.test(text)) ||
  (text.startsWith("# Environment\n") &&
    text.split("\n").every((line) => ACCEPTED_ENVIRONMENT.some((accepted) => accepted.test(line))));
const ADDRESS = /[\w.+-]+@[\w-]+\.[\w.]+/;

const Texts = z.union([
  z.string().transform((text) => [text]),
  z
    .array(z.looseObject({ type: z.string(), text: z.string().optional() }))
    .transform((blocks) => blocks.flatMap((block) => (block.text === undefined ? [] : [block.text]))),
]);
const Sent = z.object({
  model: z.string(),
  system: Texts,
  messages: z.array(z.object({ role: z.string(), content: Texts })),
  tools: z.array(z.object({ name: z.string(), description: z.string().optional() })).default([]),
});
const Logged = z.union([z.object({ body: Sent }).transform(({ body }) => body), Sent]);

const Probe = z.object({ word: z.string() });
const PROBE = [
  { role: "user" as const, content: [{ type: "text" as const, text: "Say one word." }] },
  { role: "assistant" as const, content: [{ type: "text" as const, text: '{"word":"one"}' }] },
  { role: "user" as const, content: [{ type: "text" as const, text: "Say another." }] },
];

const settings = loadModelSettings();
const texts = loadAuthoredTexts();
const models = modelsOf(texts);

async function problemsOf(component: LlmComponent): Promise<string[]> {
  const folder = mkdtempSync(join(tmpdir(), "subscription-requests-"));
  try {
    const client = modelClient(
      settings,
      claudeSubscription(settings.subscriptionToken ?? "", ({ prompt, options }) =>
        query({
          prompt,
          options: {
            ...options,
            env: {
              ...options.env,
              CLAUDE_CODE_ENABLE_TELEMETRY: "1",
              OTEL_LOGS_EXPORTER: "console",
              OTEL_LOG_RAW_API_BODIES: `file:${folder}`,
            },
          },
        }),
      ),
    );
    const contract = z.string().parse(roleContract(texts, component)?.content);
    const request = modelRequest(
      { parts: [], request: { system: [{ type: "text", text: contract }], messages: PROBE } },
      models[component],
      component,
      Probe,
    );
    const reply = await client.messages.create(request);
    const ours = new Set([contract, ...PROBE.flatMap((message) => message.content.map((block) => block.text))]);
    const sent = readdirSync(folder)
      .filter((file) => file.endsWith(".request.json"))
      .map((file) => Logged.parse(JSON.parse(readFileSync(join(folder, file), "utf8"))));
    const [first] = sent;
    if (first === undefined) return ["Claude Code logged no request"];
    const read = sent.flatMap((s) => [...s.system, ...s.messages.flatMap((message) => message.content)]);
    const order = first.messages.flatMap((message) => message.content).filter((text) => ours.has(text));
    return [
      ...read.filter((text) => !ours.has(text) && !isAccepted(text)).map((text) => `added: ${text}`),
      ...read.filter((text) => !ours.has(text) && ADDRESS.test(text)).map(() => "added: an email address"),
      ...sent.flatMap((s) =>
        s.tools
          .filter((t) => t.description === undefined || ACCEPTED_TOOLS.get(t.name) !== t.description)
          .map((t) => `tool: ${t.name}`),
      ),
      ...(first.system.includes(contract) ? [] : ["the Role Contract is not in the system prompt"]),
      ...(order.join("\n") === PROBE.map((m) => m.content[0]?.text).join("\n") ? [] : ["the turns are not in order"]),
      ...(first.model === request.model ? [] : [`the model is ${first.model}`]),
      ...(Probe.safeParse(JSON.parse(reply.content.map((b) => (b.type === "text" ? b.text : "")).join(""))).success
        ? []
        : ["the output fails its schema"]),
    ];
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const results = await Promise.all(
  LlmComponent.options.map(async (component) => ({ component, problems: await problemsOf(component) })),
);
for (const { component, problems } of results)
  console.log(
    `${problems.length === 0 ? "as expected" : "NOT AS EXPECTED"}  ${component}${problems.map((p) => `\n  ${p}`).join("")}`,
  );
if (results.some(({ problems }) => problems.length > 0)) process.exitCode = 1;
