import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { MessageCreateParamsNonStreaming } from "@anthropic-ai/sdk/resources/messages";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod/v4";
import { DESIGNER_OUTPUT_SCHEMA_VERSION, DesignerTurn1Output } from "./src/authored/designer-output.schema";
import { FlightEvent } from "./src/authored/flight-record.schema";
import { claudeSubscription } from "./src/mechanics/claude-subscription";
import { loadModelSettings } from "./src/mechanics/config";
import { modelClient } from "./src/mechanics/generate";

// The first call of each stored flight of the trial on #167, sent again as it was stored, with one Claude Code setting off.
const CALLS = 8;
const AT_ONCE = 4;
const SETTING = "CLAUDE_CODE_ENABLE_FINE_GRAINED_TOOL_STREAMING";

const [baseline, folder, mode] = process.argv.slice(2);
if (baseline === undefined || folder === undefined) throw new Error("name the stored records' folder and the results'");
const dry = mode === "--dry";
const settings = loadModelSettings();
if (settings.subscriptionToken === undefined) throw new Error("this trial runs on the Claude subscription only");
const token = settings.subscriptionToken;
mkdirSync(folder, { recursive: true });
writeFileSync(join(folder, ".gitignore"), "*\n");

const Sent = z.object({ tools: z.array(z.looseObject({ name: z.string() })) });
const Logged = z.union([z.object({ body: Sent }).transform(({ body }) => body), Sent]);

const Context = z.object({
  request: z.custom<MessageCreateParamsNonStreaming>((r) => typeof r === "object" && r !== null && "messages" in r),
});

const stored = readdirSync(baseline)
  .filter((name) => name.endsWith(".json"))
  .sort()
  .slice(0, CALLS)
  .map((name) => {
    const events = z.array(z.unknown()).parse(JSON.parse(readFileSync(join(baseline, name), "utf8")));
    const first = events.map((e) => FlightEvent.parse(e)).find((e) => e.step === "package designer");
    if (first?.step !== "package designer" || first.turnIndex !== 1) throw new Error(`${name} holds no first call`);
    if (first.data.outputSchema.version !== DESIGNER_OUTPUT_SCHEMA_VERSION)
      throw new Error(`${name} was made on another Designer Output schema`);
    return { name, before: { ...first.data, ...Context.parse(first.data.context) } };
  });
if (stored.length < CALLS) throw new Error(`only ${String(stored.length)} stored flights`);

async function again({ name, before }: (typeof stored)[number]): Promise<boolean> {
  const file = join(folder ?? "", name);
  const logs = mkdtempSync(join(tmpdir(), "trial-"));
  try {
    const client = modelClient(
      settings,
      claudeSubscription(token, ({ prompt, options }) =>
        query({
          prompt,
          options: {
            ...options,
            env: {
              ...options.env,
              [SETTING]: "0",
              CLAUDE_CODE_ENABLE_TELEMETRY: "1",
              OTEL_LOGS_EXPORTER: "console",
              OTEL_LOG_RAW_API_BODIES: `file:${logs}`,
              ...(dry ? { HTTPS_PROXY: "http://127.0.0.1:9", CLAUDE_CODE_MAX_RETRIES: "0" } : {}),
            },
          },
        }),
      ),
    );
    const reply = await client.messages.create({ ...before.request, stream: false }).then(
      (message) => ({ message }),
      (error: unknown) => ({ error: error instanceof Error ? error.message : String(error) }),
    );
    const tools = readdirSync(logs)
      .filter((log) => log.endsWith(".request.json"))
      .flatMap((log) => Logged.parse(JSON.parse(readFileSync(join(logs, log), "utf8"))).tools);
    const settingWasOff =
      tools.some((tool) => tool.name === "StructuredOutput") && !tools.some((tool) => "eager_input_streaming" in tool);
    const text =
      "message" in reply ? reply.message.content.map((b) => (b.type === "text" ? b.text : "")).join("") : undefined;
    let now = "failed";
    let reasons: string[] = "error" in reply ? [reply.error] : [];
    if (text !== undefined) {
      try {
        const parsed = DesignerTurn1Output.safeParse(JSON.parse(text));
        now = parsed.success ? "fits the schema" : "refused";
        reasons = parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.map(String).join(".")}: ${i.message}`);
      } catch {
        [now, reasons] = ["refused", ["the output is not JSON"]];
      }
    }
    writeFileSync(file, JSON.stringify({ now, reasons, settingWasOff, reply }, null, 1));
    console.log(
      JSON.stringify({
        name,
        before: { outcome: before.outcome, reasons: before.reasons },
        now,
        reasons,
        settingWasOff,
        end: text?.slice(-12),
        ...("message" in reply ? { stopReason: reply.message.stop_reason, usage: reply.message.usage } : {}),
      }),
    );
    return "error" in reply && reply.error.includes("usage limit");
  } finally {
    rmSync(logs, { recursive: true, force: true });
  }
}

const done = new Set(readdirSync(folder));
const waiting = stored.filter(({ name }) => !done.has(name));
const run = { limited: false };
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let next = waiting.shift(); next !== undefined && !run.limited; next = waiting.shift())
      if (await again(next)) run.limited = true;
  }),
);
process.exitCode = run.limited ? 2 : 0;
