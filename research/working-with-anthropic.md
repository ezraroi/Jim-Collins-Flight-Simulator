# Working with Anthropic's API: options judged against the fixed model-call principles

Research for "The stack and the deployment" (#57). Read on 2026-12-06.

## Scope and sources

The question asks how the application should work with Anthropic's API. Each option is judged against the five principles fixed for every model call. It is not judged against the current `generate()` function.

The five principles, as named in this note:

- **P1, stamp by code.** No model writes its own stamp. Code records the component, model, effort and artifact versions of each output.
- **P2, one place for model and effort.** One place holds each component's model and effort.
- **P3, Zod is the authority.** Our Zod schemas are the authority on every output.
- **P4, keyed once.** Our code keys every attempt and writes it exactly once.
- **P5, full context kept.** The full assembled context of every call is kept.

The five pipeline steps: preparation, flight, debrief, dispute, analysis.

Sources: Anthropic's own docs (platform.claude.com, code.claude.com), its pricing page, and the official TypeScript SDK source on GitHub. Every page was read on **2026-12-06**. Pages were downloaded as Markdown and quoted from the raw text. The TypeScript SDK was read at release `sdk-v1.17.0` (published 2026-12-03). The `src/helpers/zod.ts` file was read at commit `b09766c9770dc709af5db264e6d65d587f3f8f6b`.

Source keys used below:

| Key | URL |
| --- | --- |
| [BATCH] | https://platform.claude.com/docs/en/build-with-claude/batch-processing |
| [BATCH-API] | https://platform.claude.com/docs/en/api/messages/batches/create |
| [RATE] | https://platform.claude.com/docs/en/api/rate-limits |
| [CACHE] | https://platform.claude.com/docs/en/build-with-claude/prompt-caching |
| [SO] | https://platform.claude.com/docs/en/build-with-claude/structured-outputs |
| [STREAM] | https://platform.claude.com/docs/en/build-with-claude/streaming |
| [ERR] | https://platform.claude.com/docs/en/api/errors |
| [EFFORT] | https://platform.claude.com/docs/en/build-with-claude/effort |
| [REFUSE] | https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback |
| [PRICE] | https://platform.claude.com/docs/en/about-claude/pricing |
| [RETAIN] | https://platform.claude.com/docs/en/manage-claude/api-and-data-retention |
| [WEBHOOK] | https://platform.claude.com/docs/en/manage-claude/organization-webhooks and https://platform.claude.com/docs/en/api/beta/organization/webhooks/create |
| [MA] | https://platform.claude.com/docs/en/managed-agents/overview |
| [MA-SESS] | https://platform.claude.com/docs/en/managed-agents/sessions |
| [MA-REF] | https://platform.claude.com/docs/en/managed-agents/reference |
| [SDK-OV] | https://code.claude.com/docs/en/agent-sdk/overview |
| [SDK-SESS] | https://code.claude.com/docs/en/agent-sdk/sessions |
| [SDK-FEAT] | https://code.claude.com/docs/en/agent-sdk/claude-code-features |
| [SDK-SO] | https://code.claude.com/docs/en/agent-sdk/structured-outputs |
| [TS-ZOD] | https://github.com/anthropics/anthropic-sdk-typescript/blob/b09766c9770dc709af5db264e6d65d587f3f8f6b/src/helpers/zod.ts |
| [TS-PARSER] | https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/parser.ts (read 2026-12-06) |
| [TS-PKG] | https://github.com/anthropics/anthropic-sdk-typescript/blob/main/package.json (read 2026-12-06) |

Model names and prices below are those the docs listed on 2026-12-06. They change often.

---

## 1. Facts that apply to every call, whatever the option

These facts bear on the principles before any option is chosen.

**The SDK retries without asking.** "By default, the SDK retries a failed request up to two times (three attempts in all)." It retries "connection errors, timeouts, and the statuses 408, 409, 429, and 500 and above." `maxRetries` set to `0` "turns retries off." [ERR] Each hidden retry is a model attempt that our code never keyed. This strains P4 unless `maxRetries: 0` is set and our code owns every retry.

**No idempotency key is documented on the pages read.** I searched the errors page, the batch-create reference and the docs index (`llms.txt`) for "idempot". I found nothing. This is a finding from absence on those pages only. It is not proof that no such key exists. If none exists, a call that crashes after it is sent and before its output is stored will be paid for again when re-run. The record still holds it once (P4 keeps), but the model ran twice.

**Every response carries a request ID.** "Every API response includes a unique `request-id` header." The TypeScript SDK exposes it as `_request_id`. [ERR] It is cheap to store beside each output. This is outside the five principles.

**Server-side fallback can change the serving model.** It is opt-in and in beta. With `fallbacks` set, "the API retries a declined request on the fallback model Anthropic recommends." "The top-level `model` field reports the model that produced the returned message, whether that is the requested model or a fallback." After a fallback, sticky routing sends later requests in that conversation straight to the fallback model. Sticky routing "is retained for approximately 1 hour" and "is best-effort." [REFUSE] So a stamp taken from configuration can be wrong when fallbacks are on. P1 keeps only if code stamps from `response.model`, or if fallbacks stay off. P2 strains when fallbacks are on: a second model is named in the request, outside the one place. P4 strains too: a fallback hop is a second model run inside one API call, which our code never keyed. The response marks it with a `fallback` content block, and `usage.iterations` carries a `fallback_message` entry. [REFUSE]

**A refusal is a success at the HTTP level.** "A refusal is a successful HTTP 200 response with `stop_reason: "refusal"`." [REFUSE] In a batch, a refusal "comes back as `result.type: "succeeded"` with `stop_reason: "refusal"`." [REFUSE]

**Effort has model-dependent defaults.** Effort is set with `output_config.effort`. "With no value, the model's default level applies." [EFFORT] "Most Claude models default to high effort ... Claude Opus 5.5 and Claude Haiku 5.5 default to medium." [EFFORT] So an omitted effort means different things on different models. A stamp that records "effort: default" is ambiguous. P2 and P1 hold best if code always sends an explicit effort.

**Long calls need streaming or batch.** "Consider using the streaming Messages API or Message Batches API for long-running requests, especially those over 10 minutes." The SDK "validates that your non-streaming Messages API requests are not expected to exceed a 10-minute timeout." [ERR]

**Data retention by Anthropic.** "Conversation content (your prompts and Claude's outputs) is not retained by default," with an exception for "Covered Models." [RETAIN] Batches are different (see section 2). Anthropic's retention never replaces our record. P5 is our code's job under every option.

---

## 2. The Message Batches API

### What the docs say

**Turnaround, as documented.** The docs give these statements, and only these:

- "most batches finishing in less than 1 hour" (intro). [BATCH]
- "The system processes each batch as fast as possible, with most batches completing within 1 hour. You can access batch results when all messages have completed or after 24 hours, whichever comes first. Batches expire if processing does not complete within 24 hours." [BATCH]
- FAQ: "Batches might take up to 24 hours for processing, but many complete sooner. Actual processing time depends on the size of the batch, current demand, and your request volume. It is possible for a batch to expire and not complete within 24 hours." [BATCH]
- "processing might be slowed down based on current demand and your request volume. In that case, you might see more requests expiring after 24 hours." [BATCH]
- The API reference: "Batches can take up to 24 hours to complete." [BATCH-API]

**Turnaround in practice: unverified.** No document gives a measured distribution. I did not run a test batch, because it would spend money nobody authorized. The only safe reading is this: a result may take up to 24 hours, or may never come (expired). "Most" finish within an hour, but there is no promise for any one batch.

**Result shape.** Each request ends with one of four result types: `succeeded` ("Includes the message result"), `errored`, `canceled`, `expired`. "You aren't billed" for errored, canceled or expired requests. [BATCH] Results are a `.jsonl` file at `results_url`, one result per line, e.g. `{"custom_id":"test-1","result":{"type":"succeeded",…}}`. [BATCH] The batch object has `processing_status` (`in_progress`, `canceling`, `ended`) and `request_counts`. [BATCH-API]

**Matching a result to its request.** Only by `custom_id`. "Batch results can be returned in any order ... always use the `custom_id` field." [BATCH] Rules on `custom_id`: "Must be 1 to 64 characters and contain only alphanumeric characters, hyphens, and underscores (matching `^[a-zA-Z0-9_-]{1,64}$`)." [BATCH] "Must be unique for each request within the Message Batch." [BATCH-API]

**No batch-level tag.** The batch object's fields are `id`, `archived_at`, `cancel_initiated_at`, `created_at`, `ended_at`, `expires_at`, `processing_status`, `request_counts` and `results_url`. [BATCH-API] I found no user metadata field on the batch. The per-request `metadata` holds only `user_id`, which "Anthropic may use ... to help detect abuse." [BATCH-API]

**No completion push.** The organization webhook event types listed are `external_key.*`, `external_storage.*` and `user_profile.*`. None is about batches. [WEBHOOK] Completion must be found by polling the retrieve endpoint. [BATCH]

**Price.** "All usage is charged at 50 percent of the standard API prices." [BATCH] Examples from the pricing page: Opus 5.5 is $4 input / $20 output per MTok standard and $2 / $10 in batch. Sonnet 5.5 is $2 / $10 standard and $1 / $5 in batch. [PRICE] Caching multipliers "stack with ... the Batch API discount." [CACHE]

**Limits.**
- "A Message Batch is limited to either 100,000 Message requests or 256 MB in size, whichever is reached first." [BATCH]
- Batch rate limits are separate and shared across models. At the Start tier: 1,000 RPM, 200,000 batch requests in the processing queue, 100,000 per batch. [RATE]
- "Usage of the Batches API does not affect rate limits in the Messages API." [BATCH]
- "The Message Batches API isn't subject to ramp limits." [RATE]
- Batches "might go slightly over the spend limit." [BATCH]
- Not allowed in a batch: `stream: true`, `speed`, `fallbacks`, `max_tokens: 0`. [BATCH] A batch item that sends `fallbacks` "produces a per-item errored result." [REFUSE]
- A batch "cannot be modified" once submitted. Cancellation "might not take immediate effect." [BATCH]
- Structured outputs work with batches. [SO]

**Terms and data handling.**
- "Batch processing stores request and response data for up to 29 days after batch creation." [BATCH]
- Batches are "Not eligible" for zero data retention. [BATCH]
- "Batch results are available for 29 days after creation." [BATCH]
- Batches are scoped to a Workspace. [BATCH]
- Delete is possible after processing with `DELETE /v1/messages/batches/{batch_id}`. [BATCH]
- Batches are "Not available" in Managed Agents. [BATCH]

### Judged against the principles

- **P1 stamp by code: keeps.** Code builds each request and stamps it. Fallback is barred in batches, so the requested model is the serving model. Each result carries a `Message` with its `model` field [BATCH, REFUSE], so code can check this.
- **P2 one place: keeps.** Model and effort sit inside each request's `params`, which code builds from the one place.
- **P3 Zod authority: keeps.** `output_config.format` works in batches [SO]. Our code validates each result with Zod after download.
- **P4 keyed once: strains.** There are four reasons.
  1. A five-part key may not fit `^[a-zA-Z0-9_-]{1,64}$`. It may need an encoding or a hash, kept in a lookup our code owns.
  2. `custom_id` is unique only within one batch. Uniqueness across batches is our job.
  3. Batch create has no documented idempotency key and the batch has no tag. Suppose the process dies after the POST and before the batch ID is stored. Then a batch exists that the record does not know. The docs show `custom_id`s only in results, and results exist only after a batch ends. So matching an unrecorded batch is possible only after it ends: list the workspace's batches, then read each result file. Whether an in-progress batch's requests can be read is unverified. The other choice is to accept a duplicate paid batch.
  4. Completion arrives only by polling.

  None of this breaks P4. Code can still write each attempt exactly once, and an `expired` or `errored` result is a clean, unbilled failed attempt. But the gap between "submitted" and "recorded" must be designed for.
- **P5 full context kept: keeps.** Code assembles each request before it submits it, and can store it first. Anthropic's own 29-day copy is a second store, but it is not ours and it lapses.

**Where it has force.** Analysis, which nobody waits for. Half price. Its own rate limits that do not touch the flight's limits. No ramp limits. A clean failure model. It also fits L3 well: no request stays open while the work runs.

**Where it goes flat.**
- Any step a pilot waits for: preparation, the debrief, a dispute decision. The documented bound is 24 hours, with expiry possible.
- The flight, because streaming is barred.
- Preparation's generator-then-reviewer loop. Each round would wait on its own batch.
- Zero data retention, if that is ever wanted.
- The prompt cache: an entry "would likely expire before the follow-up request runs" [BATCH]. Hit rates are "best-effort," typically "30 percent to 98 percent" [BATCH].

---

## 3. Prompt caching

### What the docs say

**What it caches.** "Prompt caching covers the full prefix: `tools`, `system`, and `messages` (in that order), up to and including the block designated with `cache_control`." [CACHE] "Cache hits require 100 percent identical prompt segments." [CACHE] It changes nothing in the answer: "The response you receive is identical to what you would get if prompt caching were not used." [CACHE]

**Two ways to mark it.** Automatic caching uses one top-level `cache_control`, and "the cache point moves forward automatically as conversations grow." [CACHE] Explicit breakpoints allow "up to 4." "The lookback window is 20 blocks." "Cache writes occur only at your breakpoint." [CACHE]

**Lifetimes.** "By default, the cache has a 5-minute lifetime. The cache is refreshed for no additional cost each time the cached content is used." The lifetime "is measured from the start of the request that writes or reads the cache entry, not from the end of its response." A 1-hour TTL is available with `"ttl": "1h"`. [CACHE] Entries have "a minimum lifetime of 5 minutes (standard) or 1 hour (extended), after which they are promptly, though not immediately, deleted." [CACHE]

**Price.** A 5-minute write costs 1.25x base input. A 1-hour write costs 2x. A read costs 0.1x, except "Cache hits and refreshes on Claude Opus 5.5 and Claude Sonnet 5.5 are priced at 0.05x." [CACHE, PRICE] For example, Opus 5.5 is $4 base, $5 for a 5m write, $8 for a 1h write and $0.20 for a hit. [PRICE]

**Minimum size.** 512 tokens on Opus 5.5, Sonnet 5.5 and Haiku 5.5. Shorter prompts "are processed without caching, and no error is returned." [CACHE]

**What breaks it.** The order is `tools` → `system` → `messages`. "Changes at each level invalidate that level and all subsequent levels." A change in the effort setting "can invalidate message blocks, and on some models tool and system caches too." [CACHE] Changing `output_config.format` "invalidates any prompt cache for that conversation thread." [SO]

**Rate limits.** "The API's default ITPM rate limits count only uncached input tokens." [RATE]

**Isolation and data.** Caches are isolated by organization and, on the Claude API, by workspace. [CACHE] Caching is ZDR-eligible. "KV (key-value) cache representations and cryptographic hashes of cached content are held in memory only." [CACHE]

**With batches.** Supported, "best-effort." The docs advise the 1-hour duration for batches with shared context. [BATCH]

### Judged against the principles

Caching is a modifier on a call, not a way of calling. It keeps all five principles.

- **P1 keeps.** It changes nothing about who stamps.
- **P2 keeps.** Model and effort are unaffected. Changing effort does cost cache, which is a reason to hold effort steady per component.
- **P3 keeps.** The output is identical with or without caching.
- **P4 keeps.** It does not add or hide attempts.
- **P5 keeps.** The full context is still sent and can be stored. The usage fields (`cache_read_input_tokens`, `cache_creation_input_tokens`) let the record show what was cached. [CACHE]

It also fits L1. The longest lifetime is one hour, and a flight may stay open for days. So the cache can never be state. It can only save money and time.

**Where it has force.**
- The flight. Each turn resends a growing history, and automatic caching moves forward with it.
- Preparation's repeated generator and reviewer calls, if the 2.8 MB corpus slice or the rules form a stable prefix.
- Dispute talk, which is multi-turn.

**Where it goes flat.**
- A pilot who answers after more than 5 minutes, or more than 1 hour, finds the cache gone. Each such return pays a fresh write.
- Batches give "best-effort" hits only.
- Prompts under 512 tokens get nothing.

**Bearing on the open pinned-versus-rolled-forward question.** This is a cost fact, not a verdict. A prompt rolled forward mid-flight changes the `system` block, which invalidates the system and message caches from there on. [CACHE] A pinned flight keeps its prefix stable.

---

## 4. Streaming

### What the docs say

- "Set `"stream": true` to incrementally stream the response using server-sent events." [STREAM]
- The event flow is `message_start`, then content blocks (`content_block_start`, deltas, `content_block_stop`), then `message_delta`, then `message_stop`. "The token counts shown in the `usage` field of the `message_delta` event are *cumulative*." [STREAM]
- The SDK can stream internally and return the whole `Message`. "This is especially useful for requests with large `max_tokens` values, where the SDK requires streaming to avoid HTTP timeouts." In TypeScript this is `stream.finalMessage()`. [STREAM]
- Errors can arrive inside the stream, e.g. `overloaded_error`. [STREAM] "The SDK doesn't retry an error in a stream." [ERR]
- **Recovery.** For "Claude 4.6 and later models," the documented recovery is to "add a user message that instructs the model to continue from where it left off." "Tool use and thinking blocks cannot be partially recovered." [STREAM]
- Structured outputs work with streaming. [SO]

### Judged against the principles

- **P1 keeps.** The final `Message` carries `model` and `usage`.
- **P2 keeps.**
- **P3 keeps.** Validate the final message with Zod, after `message_stop`.
- **P4 strains on one path.** A stream that breaks mid-way leaves a partial output. The documented "continue" recovery splices two calls into one output. The second call's context also differs from the first: it holds the partial answer and an instruction. If the record keys each call as its own attempt, P4 holds. If it splices them and stores one output, it does not. The clean path is to treat a broken stream as a failed attempt and start a new keyed attempt.
- **P5 keeps** if the context is stored before the stream opens. It strains if a continuation call's context is not stored as its own event.

**Where it has force.**
- The flight. The pilot sees words arrive.
- Any long call, through `finalMessage()`, because non-streaming calls over 10 minutes are refused by the SDK. [ERR]

**Where it goes flat.**
- Deltas are not record events. A pilot who leaves mid-stream and returns finds only what the record holds, which is nothing until the output is written. If the screen is rebuilt only from the record, the live stream is a view the worker relays. The screen never holds it.
- Streaming needs an open connection for the length of the call. Under L3 that connection must belong to a worker, not to a request the web service is serving. A redeploy that kills the worker mid-stream loses the partial output. Under L2 that is a failed attempt to re-run.

---

## 5. Structured (constrained) output

### What the docs say

**Two features.**
- JSON outputs, via `output_config.format`.
- Strict tool use, via `strict: true`. It is used to "Guarantee schema validation on tool names and inputs." [SO]

"Structured outputs guarantee schema-compliant responses through constrained decoding." [SO]

**The guarantee has stated exceptions.** "Although structured outputs guarantee schema compliance in most cases, there are scenarios where the output might not match your schema." [SO]
- Refusal: "The output might not match your schema because the refusal message takes precedence."
- `max_tokens`: "The output might be incomplete and not match your schema."
- Enum casing: "Structured outputs don't guarantee the capitalization of string `enum` and `const` values ... The response completes normally, with no error." [SO]

**Schema limits.**
- Not supported:
  - recursive schemas, `oneOf`, `not`;
  - numerical constraints (`minimum`, `maximum`, `multipleOf`);
  - string constraints (`minLength`, `maxLength`);
  - array constraints beyond `minItems` of 0 or 1;
  - `additionalProperties` set to anything other than `false`;
  - external `$ref`;
  - complex types within enums.
- "If you use an unsupported feature, you'll receive a 400 error." [SO]
- Regex: no backreferences, no lookaround, no `\b`. "Complex patterns might result in 400 errors." [SO]
- Explicit complexity limits per request:
  - 20 strict tools;
  - 24 optional parameters in total;
  - 16 parameters with union types in total.
- Beyond those: "Schema is too complex for compilation" errors, and "a compilation timeout of 180 seconds." [SO]
- "Required properties appear first, followed by optional properties" in the output's property order. [SO]

**Hidden prompt and schema caching.**
- "Claude automatically receives an additional system prompt explaining the expected output format." [SO]
- "The first time you use a specific schema, there is additional latency while the grammar compiles."
- "Compiled grammars are cached for 24 hours from last use." [SO]

**Compatibility.**
- Works with batch processing, streaming and token counting.
- Incompatible with citations: "The API returns a 400 error if citations are enabled with `output_config.format`." Also incompatible with prefilling.
- "Managed Agents: Not available." [SO]

**The TypeScript SDK's Zod helper.**
- `zodOutputFormat()` converts the Zod schema with `z.toJSONSchema(zodObject, { reused: 'ref' })`, then runs `transformJSONSchema`. Its `parse` calls `zodObject.safeParse(parsed)` and throws `AnthropicError` on failure. [TS-ZOD]
- The transform does three things [SO]:
  - it moves unsupported constraints into descriptions;
  - it adds `additionalProperties: false`;
  - it filters string formats.
- The helper "validate[s] responses against your original schema and all its constraints." [SO]
- It imports `zod/v4`. The package's peer dependency is `"zod": "^3.25.0 || ^4.0.0"`, which is optional. [TS-ZOD, TS-PKG]
- `messages.parse()` throws when parsing fails. The thrown `AnthropicError` carries a message string only, and the raw `Message` is not returned with it. [TS-PARSER] The helper's comment says it "can be passed directly to the `.create()` method but will not result in any automatic parsing." [TS-ZOD]

### Judged against the principles

- **P1 keeps.**
- **P2 keeps.**
- **P3 keeps, with care.** Zod stays the authority. The API enforces a simplified schema, and our Zod schema is checked locally by `safeParse`. [TS-ZOD] Two cautions follow.
  1. Do not let `parse()` stand between the API and the record. It throws without returning the raw output. A failed output would then never reach the record. The safer shape is: call `create()`, or `stream().finalMessage()`, with the `zodOutputFormat` schema. Store the raw output. Then validate with our own Zod `safeParse`.
  2. The constrained decoding is a convenience. It is not the authority. Refusals, truncation and enum casing can still fail Zod.
- **P4 keeps.** One call is one attempt. Our code decides on a retry after a Zod failure.
- **P5 strains.** The API adds a system prompt our code never sees. The schema sent is the transformed one, not our Zod source. The record can store the transformed schema actually sent, but not the injected prompt. So "the full context" is known only up to the part Anthropic adds. The same is true of thinking blocks the API drops on some requests. [CACHE]

**Conditional limits.** I cannot see the application's schemas. So the schema limits are a risk, not a finding. A Zod schema with recursion, many optional fields or many nullable unions could be refused. Also, `.min()`, `.max()` and length checks are not enforced by the decoder, though the local Zod check still applies them.

**Citations.** If the product needs the API's citations feature to prove which corpus text grounds a claim, it cannot be combined with `output_config.format` on the same call. [SO]

**Where it has force.** Every step whose output is a schema: preparation (package and review), the debrief, the dispute decision, analysis. Possibly a flight turn too, if a turn carries a hidden structured part.

**Where it goes flat.** Free chat text, unless it is wrapped in a schema. Schemas past the complexity limits. Any call that needs citations.

---

## 6. Anthropic's agent tooling

### Claude Agent SDK

**What the docs say.**
- It is "A library that runs the Claude Code binary, with Claude Code's capabilities, such as built-in tools, permissions, sessions, and hooks." [SDK-OV]
- "When you omit `settingSources`, `query()` reads the same filesystem settings as the Claude Code CLI: user, project, and local settings, CLAUDE.md files, and `.claude/` skills." [SDK-FEAT]
- Some inputs "are read regardless of its value": `~/.claude.json`, and auto memory "Loaded into the system prompt at session start." [SDK-FEAT]
- The docs warn: "Do not rely on default `query()` options for multi-tenant isolation." [SDK-FEAT]
- Sessions: "The SDK writes it to disk automatically," under `~/.claude/projects/<encoded-cwd>/*.jsonl`. `persistSession: false` keeps a session in memory only, and is TypeScript only. [SDK-SESS]
- Structured output comes through a tool the SDK adds, named `StructuredOutput`. It retries internally and ends with `error_max_structured_output_retries` when "No valid output remained after multiple attempts." [SDK-SO] "The SDK validates schemas with JSON Schema draft-07," so Zod needs `target: "draft-7"`. [SDK-SO]
- Terms: governed by "Anthropic's Commercial Terms of Service." Third parties may not offer "claude.ai login or rate limits" without approval. [SDK-OV]

**Judged against the principles.**
- **P1 strains.** Claude Code may switch models on its own fallback. [SDK-SO]
- **P2 keeps.** Model and effort can be set per call.
- **P3 strains.** The SDK checks a draft-07 JSON Schema, not our Zod schema, and retries on its own.
- **P4 breaks.** Hidden structured-output retries, and the agent loop's own model calls, are attempts our code never keys.
- **P5 breaks.** Claude Code builds its own system prompt and adds tools. It can load memory and settings from the host. Our code does not assemble the context, so it cannot keep it.

It also pulls against L4 (it writes its own session files), against L5/R7 (it reads `~/.claude` from the host unless every source is shut off), and against L1.

**Where it has force.** Work that needs file, shell or web tools on its own. No pipeline step in the brief asks for that.

**Where it goes flat.** All five steps, given these principles.

### Claude Managed Agents

**What the docs say.**
- It is a "Pre-built, configurable agent harness that runs in managed infrastructure." [MA]
- Status: "beta," with header `managed-agents-2026-04-01`. [MA]
- "The Managed Agents service keeps the event history, and you can fetch it in full." [MA]
- ZDR: "Not eligible ... Sessions are stateful resources; transcripts persist until you delete them." [MA]
- "The harness supports built-in prompt caching, compaction." [MA] One event type is `agent.thread_context_compacted`: "Conversation history was compacted to fit the context window." [MA-REF]
- `span.model_request_end` "Includes `model_usage` ... with token counts." [MA-REF]
- I found no event that carries each model request's full input. Whether the history holds the exact context of each model call is **unverified**.
- Agents are versioned. "To pin a session to a specific agent version, pass an object." A session can also override the model or system prompt. [MA-SESS]
- Effort is set "on the agent's model object, or in a session's model override." [EFFORT]
- Structured outputs: "Not available." [SO] Batches: "Not available." [BATCH]
- Price: tokens at standard rates plus "$0.08 USD per session-hour," measured as "`running` status duration." There is no batch discount. [PRICE]
- Rate limits: 300 create requests and 1,200 read requests per minute. [RATE]

**Judged against the principles.**
- **P1 strains.** The service, not our code, holds the agent version and model per session. Our code can still copy them into its stamp.
- **P2 strains.** The agent object is one place for model and effort, but it lives in Anthropic's store, not in our release. A session can also override the model.
- **P3 breaks.** There are no structured outputs. Zod could check text after the fact, with no constrained decoding.
- **P4 strains.** The harness makes its own model calls inside a session. Our code keys the events it sends, not each model call.
- **P5 breaks.** Compaction means the model sees a context our record does not hold. The history is Anthropic's, not ours, and it does not clearly hold each call's full input (unverified).

It also creates a second record. That pulls against L1 and L4.

**Where it has force.**
- **Pinning.** Per-session agent-version pinning maps directly onto the open question of whether a flight is pinned or rolled forward.
- **Billing.** Runtime is billed only while a session is `running`. So a flight that sits idle for days costs little in runtime (from the price note).
- **Durability.** The service survives our process restarts, which fits R1 and R2.

**Where it goes flat.**
- The five principles, chiefly P3 and P5.
- Zero data retention.
- Beta status.

### Client SDK tool runner

It is mentioned in [SDK-OV] as a beta helper that "drive[s]" the tool loop. **Not read; unverified.** No step in the brief calls tools, so I did not pursue it.

---

## 7. Synchronous (non-streaming) Messages API, as the baseline

- One request returns one `Message`, with `model`, `usage`, `stop_reason` and a `request-id`. [ERR, REFUSE]
- The SDK refuses non-streaming calls expected to exceed 10 minutes. [ERR]
- It keeps all five principles when the SDK's own retries are off (`maxRetries: 0`), effort is explicit, and fallbacks are off or stamped from `response.model`.
- **Where it has force:** short calls a worker makes, with no live view needed. Examples are the reviewer in preparation, the dispute decision and the debrief, if their outputs are short.
- **Where it goes flat:** long outputs. There it becomes streaming with `finalMessage()`, which is the same principle profile without the 10-minute risk.

---

## 8. What I could not verify

- **Batch turnaround in practice.** The docs say only "most" finish within 1 hour, with a 24-hour bound and possible expiry. There is no distribution, and no measurement was made.
- **An idempotency key on the Messages or Batches API.** None was found on the pages read. That is absence on those pages, not proof.
- **A way to tag a batch or recover an unrecorded batch ID** other than listing workspace batches. I did not read the list endpoint's fields.
- **Whether the Managed Agents event history holds each model call's full input.** No such event was found in the catalogue read.
- **Whether the application's Zod schemas fit the structured-output limits.** I cannot see the schemas.
- **The Client SDK tool runner.** Not read.
- **The exact injected system prompt** that structured outputs add. The docs say it exists; they do not show it.

---

## 9. Summary table

Rows 1 to 3 are ways of calling. Rows 4 to 7 are modifiers on a call; they are not alternatives to rows 1 to 3. Rows 8 and 9 are agent tooling.

| Option | P1 stamp by code | P2 one place for model and effort | P3 Zod is the authority | P4 keyed once | P5 full context kept | Suits |
| --- | --- | --- | --- | --- | --- | --- |
| 1. Sync Messages API | keeps: `response.model` and `request-id` per call | keeps if effort is always explicit | keeps: validate locally | keeps if `maxRetries: 0`; else strains (hidden SDK retries) | keeps: code assembles and stores before the call | debrief, dispute decision, preparation reviewer (short outputs) |
| 2. Streaming (+ `finalMessage()`) | keeps | keeps | keeps: validate after `message_stop` | strains: a broken stream is not retried by the SDK; "continue" recovery splices two calls | keeps; strains if a continuation call's context is not stored | flight; any long call (preparation generator, debrief) |
| 3. Message Batches | keeps: fallback barred, `model` in each result | keeps | keeps | strains: 64-char `custom_id`, unique only per batch, no create idempotency documented, no batch tag, polling only | keeps; Anthropic also holds a 29-day copy | analysis only; documented bound is 24 h with expiry possible |
| 4. Prompt caching (modifier) | keeps | keeps (effort changes cost cache) | keeps: output identical | keeps | keeps: usage shows cache reads and writes | flight, preparation, dispute talk; weak in batches ("best-effort") |
| 5. Structured outputs, JSON (modifier) | keeps | keeps | keeps if raw output is stored and our Zod `safeParse` decides; strains if `parse()` throws before the record | keeps | strains: injected system prompt and transformed schema are not fully ours | preparation, debrief, dispute decision, analysis |
| 6. Strict tool use (modifier) | keeps | keeps | keeps on the same terms as row 5 | keeps | strains on the same terms as row 5 | any step that passes tools; none named in the brief |
| 7. Server-side fallback (modifier, beta) | strains: serving model may differ; keeps only if stamped from `response.model` | strains: a second model is named outside the one place | keeps: Zod still validates locally | strains: a fallback hop is a second, unkeyed model run inside one call (`fallback` block, `usage.iterations`) | keeps | unclear for every step; barred in batches |
| 8. Claude Agent SDK | strains: own fallback can switch model | keeps | strains: draft-07 check, own retries | breaks: hidden retries and loop calls | breaks: Claude Code builds its own prompt and may load host memory | none of the five, under these principles |
| 9. Claude Managed Agents (beta) | strains: version held by the service | strains: config lives in Anthropic's store | breaks: no structured outputs | strains: harness makes unkeyed calls | breaks: compaction; per-call input not shown to be exposed (unverified) | none cleanly; its version pinning bears on the pinned-or-rolled-forward question |
| Tool runner (beta) | unknown | unknown | unknown | unknown | unknown | not read |
