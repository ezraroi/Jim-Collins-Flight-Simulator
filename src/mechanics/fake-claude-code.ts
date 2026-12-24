import { z } from "zod/v4";
import type { RunClaudeCode } from "./claude-subscription";
import { FAKE_THINKING, FAKE_USAGE } from "./fake-anthropic";

type Call = Parameters<RunClaudeCode>[0];
type Message = ReturnType<RunClaudeCode> extends AsyncIterable<infer M> ? M : never;

export type ClaudeCodeReply =
  | { output: string[]; stopReason?: string; stalls?: true; breaks?: true; cut?: true }
  | { plain: string; stopReason?: string }
  | { message: Record<string, unknown> };

const Any = z.custom<Message>();
const streamed = (event: Record<string, unknown>) =>
  Any.parse({ type: "stream_event", event, parent_tool_use_id: null, uuid: "fake", session_id: "fake" });

function messagesOf(reply: ClaudeCodeReply, id: string): Message[] {
  if ("message" in reply) return [Any.parse(reply.message)];
  const { thinking, signature, type } = FAKE_THINKING;
  const start = { id, type: "message", role: "assistant", model: "fake", content: [], usage: FAKE_USAGE };
  const plain = "plain" in reply;
  const pieces = plain ? [reply.plain] : reply.output;
  return [
    streamed({ type: "message_start", message: { ...start, stop_reason: null } }),
    streamed({ type: "content_block_start", index: 0, content_block: { type, thinking: "", signature: "" } }),
    streamed({ type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking } }),
    streamed({ type: "content_block_delta", index: 0, delta: { type: "signature_delta", signature } }),
    streamed({ type: "content_block_stop", index: 0 }),
    streamed({
      type: "content_block_start",
      index: 1,
      content_block: plain
        ? { type: "text", text: "" }
        : { type: "tool_use", id: "toolu_fake", name: "StructuredOutput", input: {} },
    }),
    ...pieces.map((piece) =>
      streamed({
        type: "content_block_delta",
        index: 1,
        delta: plain ? { type: "text_delta", text: piece } : { type: "input_json_delta", partial_json: piece },
      }),
    ),
    ...("stalls" in reply || "breaks" in reply || "cut" in reply
      ? []
      : [
          streamed({ type: "content_block_stop", index: 1 }),
          streamed({
            type: "message_delta",
            delta: { stop_reason: reply.stopReason ?? (plain ? "end_turn" : "tool_use"), stop_sequence: null },
            usage: { ...FAKE_USAGE, input_tokens: null },
          }),
          streamed({ type: "message_stop" }),
        ]),
  ];
}

// Claude Code's documentation, structured outputs
export function fakeClaudeCode(...runs: ClaudeCodeReply[][]) {
  const calls: { options: Call["options"]; prompt: unknown[]; earlier: unknown[] }[] = [];
  async function* run({ prompt, options }: Call): AsyncGenerator<Message> {
    const replies = runs[calls.length] ?? [];
    const said: unknown[] = [];
    for await (const message of prompt) said.push(message);
    const earlier =
      (await options.sessionStore?.load({ projectKey: "fake", sessionId: options.resume ?? "", subpath: undefined })) ??
      [];
    calls.push({ options, prompt: said, earlier });
    for (const [index, reply] of replies.entries()) {
      for (const message of messagesOf(reply, `msg_fake_${String(calls.length)}_${String(index + 1)}`)) {
        yield message;
      }
      if ("breaks" in reply) throw new Error("Claude Code process exited");
      if ("stalls" in reply)
        await new Promise<void>((_, reject) => {
          const stop = () => {
            reject(new Error("Claude Code was stopped"));
          };
          if (options.abortController?.signal.aborted === true) stop();
          options.abortController?.signal.addEventListener("abort", stop);
        });
    }
  }
  return { run, calls };
}
