import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, test, vi } from "vitest";
import { z } from "zod/v4";
import { CLAUDE_CODE_VERSION, claudeSubscription } from "./claude-subscription";
import { FAKE_SETTINGS, FAKE_THINKING, FAKE_USAGE } from "./fake-anthropic";
import { fakeClaudeCode, type ClaudeCodeReply } from "./fake-claude-code";
import { modelClient, modelRequest } from "./generate";

const Word = z.object({ word: z.string() });
const CACHED = { type: "ephemeral", ttl: "1h" } as const;
const text = (said: string, cached = false) => ({
  type: "text" as const,
  text: said,
  ...(cached ? { cache_control: CACHED } : {}),
});
const CONVERSATION = [
  { role: "user" as const, content: [text("the material"), text("its end", true)] },
  { role: "assistant" as const, content: [FAKE_THINKING, text('{"word":"first"}')] },
  { role: "user" as const, content: [text("the second message", true), text("run state")] },
];
const requestOf = (messages: Parameters<typeof modelRequest>[0]["request"]["messages"]) =>
  modelRequest(
    { parts: [], request: { system: [text("the contract", true)], messages } },
    { model: "claude-fake", effort: "medium", maxOutputTokens: 2400 },
    "Runtime",
    Word,
  );
const REQUEST = requestOf([{ role: "user", content: [text("hello")] }]);

const clientOn = (fake: ReturnType<typeof fakeClaudeCode>, timeoutMilliseconds = 5000) =>
  modelClient(
    { ...FAKE_SETTINGS, timeoutMilliseconds, subscriptionToken: "planted-token" },
    claudeSubscription("planted-token", fake.run),
  );

const whole = (reply: ClaudeCodeReply[]) => clientOn(fakeClaudeCode(reply)).messages.create(REQUEST);

async function streamedBy(fake: ReturnType<typeof fakeClaudeCode>) {
  const pieces: string[] = [];
  const stream = await clientOn(fake).messages.create({ ...REQUEST, stream: true });
  for await (const event of stream)
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") pieces.push(event.delta.text);
  return pieces;
}

describe("a model call on the Claude subscription answers in the API's own shape (MVP §11, *The model*; #185)", () => {
  test("a whole reply holds the signed thinking, the output as text, its stop reason, its usage and the reply's ID", async () => {
    const { data, request_id } = await clientOn(fakeClaudeCode([{ output: ['{"word":', '"yes"}'] }]))
      .messages.create(REQUEST)
      .withResponse();
    expect(data.content).toMatchObject([FAKE_THINKING, { type: "text", text: '{"word":"yes"}' }]);
    expect(data.stop_reason).toBe("end_turn");
    expect(data.usage).toMatchObject(FAKE_USAGE);
    expect(request_id).toBe("msg_fake_1_1");
  });

  test("a streamed reply arrives piece by piece", async () => {
    expect(await streamedBy(fakeClaudeCode([{ output: ['{"word":', '"yes"}'] }]))).toEqual(['{"word":', '"yes"}']);
  });

  test("control characters inside a string, which Claude Code leaves raw, are escaped, across pieces too", async () => {
    const pieces = await streamedBy(fakeClaudeCode([{ output: ['{\n"word": "a\n\\', '"b\t\\\\"', "\n}"] }]));
    expect(JSON.parse(pieces.join(""))).toEqual({ word: 'a\n"b\t\\' });
  });

  test("a reply cut off at its maximum output length says so", async () => {
    expect((await whole([{ output: ['{"wo'], stopReason: "max_tokens" }])).stop_reason).toBe("max_tokens");
    expect((await whole([{ plain: "I can't", stopReason: "refusal" }])).stop_reason).toBe("refusal");
  });
});

describe("one call gives one reply, however often Claude Code asks the model (#185)", () => {
  test("a reply in plain words is dropped, the next one is used, and the usage counts both", async () => {
    const replies: ClaudeCodeReply[] = [{ plain: "Yes." }, { output: ['{"word":"yes"}'] }];
    expect(await streamedBy(fakeClaudeCode(replies))).toEqual(['{"word":"yes"}']);
    const reply = await whole(replies);
    expect(reply.content).toMatchObject([FAKE_THINKING, { type: "text", text: '{"word":"yes"}' }]);
    expect(reply.usage).toMatchObject({ input_tokens: 22, output_tokens: 14, cache_read_input_tokens: 10 });
  });

  test("a second reply that begins before the first one's output ended fails the call, and none of its words follow", async () => {
    const pieces: string[] = [];
    const fake = fakeClaudeCode([{ output: ['{"word":"Hel'], cut: true }, { output: ['{"word":"Good day"}'] }]);
    const stream = await clientOn(fake).messages.create({ ...REQUEST, stream: true });
    const read = async () => {
      for await (const event of stream)
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") pieces.push(event.delta.text);
    };
    await expect(read()).rejects.toThrow(/second reply/);
    expect(pieces).toEqual(['{"word":"Hel']);
  });

  test("nothing follows the first reply that gives an output", async () => {
    const fake = fakeClaudeCode([{ output: ['{"wrong":1}'] }, { output: ['{"word":"yes"}'] }]);
    expect(await streamedBy(fake)).toEqual(['{"wrong":1}']);
    expect(fake.calls[0]?.options.abortController?.signal.aborted).toBe(true);
  });
});

describe("what Claude Code is given (#185)", () => {
  const givenFor = async (messages: Parameters<typeof requestOf>[0]) => {
    const fake = fakeClaudeCode([{ output: ['{"word":"yes"}'] }]);
    await clientOn(fake).messages.create(requestOf(messages));
    const [call] = fake.calls;
    if (call === undefined) throw new Error("Claude Code was not run");
    return call;
  };

  test("its environment is a fixed list, and holds no API key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "planted-key");
    vi.stubEnv("PLANTED", "planted");
    const { options } = await givenFor(CONVERSATION);
    vi.unstubAllEnvs();
    expect(Object.keys(options.env ?? {}).sort()).toEqual([
      "CLAUDE_CODE_DISABLE_ADVISOR_TOOL",
      "CLAUDE_CODE_DISABLE_AUTO_MEMORY",
      "CLAUDE_CODE_DISABLE_CLAUDE_MDS",
      "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC",
      "CLAUDE_CODE_ENABLE_FINE_GRAINED_TOOL_STREAMING",
      "CLAUDE_CODE_MAX_OUTPUT_TOKENS",
      "CLAUDE_CODE_OAUTH_TOKEN",
      "CLAUDE_CONFIG_DIR",
      "DISABLE_AUTO_COMPACT",
      "HOME",
      "PATH",
      "TMPDIR",
    ]);
    expect(JSON.stringify(options.env)).not.toContain("planted-key");
    expect(options.env?.CLAUDE_CODE_OAUTH_TOKEN).toBe("planted-token");
  });

  test("only a streamed call takes its output as the model writes it, unchecked (#194)", async () => {
    const settingFor = async (stream: boolean) => {
      const fake = fakeClaudeCode([{ output: ['{"word":"yes"}'] }]);
      if (stream) await streamedBy(fake);
      else await clientOn(fake).messages.create(REQUEST);
      return fake.calls[0]?.options.env?.CLAUDE_CODE_ENABLE_FINE_GRAINED_TOOL_STREAMING;
    };
    expect(await settingFor(true)).toBe("1");
    expect(await settingFor(false)).toBe("0");
  });

  test("the contract, the model, the effort, the output length and the output's schema are the request's, with no tool, setting or fallback model", async () => {
    const { options } = await givenFor(CONVERSATION);
    expect(options).toMatchObject({
      systemPrompt: "the contract",
      model: "claude-fake",
      effort: "medium",
      env: { CLAUDE_CODE_MAX_OUTPUT_TOKENS: "2400" },
      outputFormat: { type: "json_schema", schema: REQUEST.output_config.format.schema },
      tools: [],
      settingSources: [],
      strictMcpConfig: true,
    });
    expect(options.fallbackModel).toBeUndefined();
  });

  test("a conversation's earlier turns go in order, signed thinking included, then the last turn, with the first cache breakpoint only", async () => {
    const { earlier, prompt } = await givenFor(CONVERSATION);
    expect(earlier).toMatchObject([
      { type: "user", parentUuid: null, message: CONVERSATION[0] },
      { type: "assistant", message: { role: "assistant", content: CONVERSATION[1]?.content } },
    ]);
    const [first, second] = z.array(z.object({ uuid: z.string(), parentUuid: z.string().nullable() })).parse(earlier);
    expect(second?.parentUuid).toBe(first?.uuid);
    expect(prompt).toMatchObject([{ message: { content: [text("the second message"), text("run state")] } }]);
    expect(JSON.stringify(prompt)).not.toContain("cache_control");
  });

  test("a call with no earlier turn stores no session", async () => {
    const { options, earlier } = await givenFor([{ role: "user", content: [text("hello")] }]);
    expect(options).toMatchObject({ persistSession: false });
    expect(options.resume).toBeUndefined();
    expect(earlier).toEqual([]);
  });

  test("its folder is gone once the call is over, whether it succeeded or not", async () => {
    const fake = fakeClaudeCode(
      [{ output: ['{"word":"yes"}'] }],
      [{ message: { type: "result", subtype: "success" } }],
    );
    const client = clientOn(fake);
    await client.messages.create(REQUEST);
    await expect(client.messages.create(REQUEST)).rejects.toMatchObject({ status: 500 });
    const folders = fake.calls.map((c) => c.options.cwd ?? "");
    expect(new Set(folders).size).toBe(2);
    expect(folders.filter((folder) => existsSync(folder))).toEqual([]);
  });

  test("the recorded version of Claude Code is the installed one", () => {
    const { claudeCodeVersion } = z
      .object({ claudeCodeVersion: z.string() })
      .parse(JSON.parse(readFileSync(manifestPath(), "utf8")));
    expect(CLAUDE_CODE_VERSION).toBe(claudeCodeVersion);
  });
});

function manifestPath(): string {
  const entry = createRequire(import.meta.url).resolve("@anthropic-ai/claude-agent-sdk");
  return entry.replace(/[^/]+$/, "package.json");
}

describe("a call Claude Code cannot make fails with a status the Run Harness reads (MVP §11, *The Run Harness*; #185)", () => {
  const limit = (info: object) => ({ message: { type: "rate_limit_event", rate_limit_info: info } });
  const failed = (error: string) => ({ message: { type: "assistant", message: { content: [] }, error } });
  test.each<[string, ClaudeCodeReply, number]>([
    ["the usage limit is reached", limit({ status: "rejected" }), 429],
    ["the call would be paid beyond the subscription", limit({ status: "allowed", isUsingOverage: true }), 429],
    [
      "Claude Code waits for the limit to reset",
      { message: { type: "system", subtype: "api_retry", usage_limit: { resets_at: 1 } } },
      429,
    ],
    ["a rate limit", failed("rate_limit"), 429],
    ["the token is refused", failed("authentication_failed"), 401],
    ["the API is overloaded", failed("overloaded"), 529],
    ["the API fails", failed("server_error"), 500],
  ])("%s", async (_what, reply, status) => {
    await expect(whole([reply])).rejects.toMatchObject({ status });
    await expect(streamedBy(fakeClaudeCode([reply]))).rejects.toMatchObject({ status });
  });

  test("an allowed limit event and Claude Code's own retry of an overload go on to the reply", async () => {
    const replies: ClaudeCodeReply[] = [
      limit({ status: "allowed_warning", isUsingOverage: false }),
      { message: { type: "system", subtype: "api_retry", error: "overloaded" } },
      { output: ['{"word":"yes"}'] },
    ];
    expect(await streamedBy(fakeClaudeCode(replies))).toEqual(['{"word":"yes"}']);
  });

  test("a call past its timeout is stopped", async () => {
    const fake = fakeClaudeCode([{ output: ['{"wo'], stalls: true }]);
    await expect(clientOn(fake, 50).messages.create(REQUEST)).rejects.toThrow(/timed out/);
    expect(fake.calls[0]?.options.abortController?.signal.aborted).toBe(true);
  });
});
