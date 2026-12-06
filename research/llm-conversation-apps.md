# Research: how LLM conversation applications are built, and which TypeScript frameworks would carry ours

All sources were read on 6 December 2026. Versions are from the npm registry on that date (`https://registry.npmjs.org/<package>/latest`). Where a claim comes from a package tarball, the URL names the version. "Unverified" means I could not confirm the claim from a primary source. "Inferred" means it is my reading of a source, not the source's own words.

The brief was the only input. No project document was read.

---

## 1. Scope and method

- The question: how chat applications on an LLM are built, and which established TypeScript frameworks would carry ours.
- Sources: each framework's own docs, source and npm entries, and Anthropic's own docs. No blogs, forums or third-party guides are cited.
- Candidates covered in depth: Anthropic TypeScript SDK, Vercel AI SDK (with `resumable-stream`), assistant-ui, LangGraph.js, Mastra, Workflow SDK (Vercel), Inngest, Trigger.dev, Temporal, pg-boss and graphile-worker.
- Candidates named but not researched are listed in §5.11.

Versions read:

| Package | Version | License |
|---|---|---|
| `@anthropic-ai/sdk` | 1.17.0 | Apache-2.0 |
| `ai` / `@ai-sdk/anthropic` / `@ai-sdk/react` | 7.1.1 / 4.0.115 / 4.0.196 | Apache-2.0 |
| `resumable-stream` | 2.2.13 | ISC |
| `@assistant-ui/react` | 0.15.38 | MIT |
| `@langchain/langgraph` / `-checkpoint-postgres` | 1.7.7 / 1.2.0 | MIT |
| `@mastra/core` / `@mastra/pg` | 1.87.0 / 1.39.0 | Apache-2.0 (npm field) |
| `workflow` | 5.9.0 | Apache-2.0 |
| `inngest` (SDK) | 4.27.0 | Apache-2.0 (SDK). The server is SSPL, see §5.7 |
| `@trigger.dev/sdk` | 4.9.3 | MIT |
| `@temporalio/client` | 1.27.0 | MIT |
| `pg-boss` | 12.41.0 | MIT |
| `graphile-worker` | 0.18.1 | MIT |

---

## 2. How the common pattern actually works

The best-known open template is Vercel's Chatbot (`github.com/vercel/chatbot`, about 21k stars, last push 3 Nov 2026). It uses Next.js, the AI SDK, Postgres through Drizzle, and Auth.js. Source: [README](https://github.com/vercel/chatbot/blob/main/README.md) and [lib/db/schema.ts](https://github.com/vercel/chatbot/blob/main/lib/db/schema.ts), read 6 Dec 2026.

The pattern runs like this:

1. **Storage.** The application owns its tables: `User`, `Chat`, `Message_v2`, `Stream` and others ([schema.ts](https://github.com/vercel/chatbot/blob/main/lib/db/schema.ts)). The AI SDK recommends storing messages in its `UIMessage` format, and says the storage is the developer's: "In a real-world application, you would use a database or a cloud storage service." ([message persistence](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence))
2. **The turn runs inside the web request.** The chat route (`app/(chat)/api/chat/route.ts`) calls the model and streams the answer back in the same request. It sets `export const maxDuration = 60` and saves messages in `onEnd` ([route.ts](https://github.com/vercel/chatbot/blob/main/app/(chat)/api/chat/route.ts)).
3. **A disconnected browser.** The AI SDK tells you to call `result.consumeStream()`, so the model stream runs to completion and `onEnd` still fires after the client leaves. Without it, "the stream from the LLM will be aborted and the conversation may end up in a broken state." ([message persistence](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence))
4. **Resuming a stream.** The `resumable-stream` package keeps a stream alive after the client leaves. It uses Redis as a pub/sub, and the template enables it only when `REDIS_URL` is set ([route.ts](https://github.com/vercel/chatbot/blob/main/app/(chat)/api/chat/route.ts)). The client's `useChat({ resume: true })` calls a GET endpoint on mount to reattach ([resume streams](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-resume-streams)).
5. **Model route.** The template reaches models through Vercel AI Gateway. Its README says you can switch to direct providers such as Anthropic "with just a few lines of code" ([README](https://github.com/vercel/chatbot/blob/main/README.md)). So R9's direct Anthropic calls are supported, but they are not the template's default.
6. **Rebuilding the screen.** On reload, the page reads stored messages from the database and hands them to `useChat` as initial messages ([message persistence](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence)).

**Background jobs** are not part of this template. The ordinary pattern is a job queue: the request inserts a job, and a separate worker process runs it. pg-boss describes it this way: "Some work doesn't belong inside a web request … A job queue lets you hand that work off … if it fails it is retried, so the work isn't lost when a process restarts" ([pg-boss introduction](https://github.com/timgit/pg-boss/blob/master/docs/introduction.md)).

**How the screen learns a job finished.** There are three common ways:
- The browser polls an endpoint.
- The server pushes over SSE or WebSocket, fed by a pub/sub. PostgreSQL `LISTEN/NOTIFY` is one such pub/sub. It delivers "not … until and unless the transaction is committed," and a payload must be under 8000 bytes by default, so the docs advise sending a key and storing the data in a table ([NOTIFY, PostgreSQL 19 docs](https://www.postgresql.org/docs/current/sql-notify.html)). A session that is not listening does not get the notification (inferred from the same page).
- A hosted "realtime" feature of a job framework (Inngest Realtime, Trigger.dev Realtime; see §5).

**Where the common pattern meets the laws.** The template's turn runs inside a request the web service is serving. So a restart or redeploy of the web service ends the turn in flight. The `resumable-stream` README says "The producer will always complete the stream," and the producer is the process that started it ([README, v2.2.13](https://unpkg.com/resumable-stream@2.2.13/README.md)). That keeps a turn going across a browser disconnect. The README does not say what happens when the producer process itself dies (unverified). My inference is that the stream is lost with it. This is the point where the ordinary pattern meets L3 and R8.

---

## 3. The five topics, across frameworks

### 3.1 Sessions or threads

- **AI SDK:** the developer stores chats and `UIMessage[]` in their own database ([persistence](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence)). It does not own a store. By default, `useChat` makes message IDs on the client. The docs say: "for persistence, you should use IDs that are stable before messages are stored." Server-side generation is available through `generateMessageId` or a `start` part (same page).
- **LangGraph.js:** a `thread_id` keys a series of checkpoints, which are snapshots of graph state saved at each super-step ([checkpointers](https://docs.langchain.com/oss/javascript/langgraph/checkpointers.md)). The Postgres saver writes its own tables: `checkpoints`, `checkpoint_blobs`, `checkpoint_writes` and `checkpoint_migrations`. Its SQL includes `ON CONFLICT … DO UPDATE`, `UPDATE … SET parent_checkpoint_id = NULL` and `DELETE FROM` ([dist/sql.js and dist/migrations.js, v1.2.0](https://unpkg.com/@langchain/langgraph-checkpoint-postgres@1.2.0/dist/sql.js)). So it cannot live in an add-only table.
- **Mastra:** memory is keyed by `resource` (the user) and `thread` (one conversation) ([memory overview](https://mastra.ai/docs/memory/overview)). With `@mastra/pg` it writes its own tables (storage "domains"; [storage docs bundled in @mastra/core 1.87.0](https://unpkg.com/@mastra/core@1.87.0/dist/docs/references/docs-storage.md)).
- **Workflow SDK:** a run is the unit. It stores runs, events, steps, hooks and stream chunks in its own Postgres tables ([Postgres World, workflow 5.9.0](https://unpkg.com/workflow@5.9.0/docs/worlds/postgres.mdx)). For chat, its docs offer two models. In the first, the application owns history and each turn is a new run. In the second, one long run owns the session ([chat session modeling](https://unpkg.com/workflow@5.9.0/docs/ai/chat-session-modeling.mdx)).
- **assistant-ui ExternalStoreRuntime:** "You own the state, and the adapter translates between your format and assistant-ui's." ([external store](https://www.assistant-ui.com/docs/runtimes/custom/external-store))

So the store can be our own PostgreSQL record with the AI SDK, assistant-ui, a plain queue or the plain Anthropic SDK. With LangGraph, Mastra, Workflow SDK, Inngest, Trigger.dev and Temporal, the framework keeps its own second copy of state or step data beside our record.

### 3.2 Where a turn runs

- **In the request (the common case):** the Vercel template, as in §2.
- **In a worker:** every durable engine moves the work out of the web request:
  - Workflow SDK runs steps on a graphile-worker queue.
  - Inngest and Trigger.dev run functions on their own orchestrators.
  - Temporal runs activities on workers.
  - Mastra has worker processes.
- **The AI SDK's own docs** say the default agent loop "runs in the process that started it. If that process exits, the application must recover the interrupted work." ([durability, ai 7.1.1](https://unpkg.com/ai@7.1.1/docs/03-agents/07-durability.mdx))

**A caution on "in a worker".** In two engines, the worker calls back into the app over HTTP:
- **Workflow SDK Postgres World:** the worker "delivers every job over HTTP," by default to the app's own route `/.well-known/workflow/v1/flow`. "A delivery executes the workflow body inline, so the handler responds only once that work is done." ([Postgres World](https://unpkg.com/workflow@5.9.0/docs/worlds/postgres.mdx)) A setting `WORKFLOW_POSTGRES_SKIP_WORKERS` keeps a process from claiming jobs, so workers can run in separate processes (same page).
- **Inngest:** "In standard orchestration, each step runs in a separate request to your app." In TypeScript SDK v4 the default is checkpointing instead: steps run back to back in one handler invocation, with a fallback to standard orchestration on a retry or for parallel steps ([how functions are executed](https://www.inngest.com/docs/learn/how-functions-are-executed)). Either way, the handler is an HTTP request into the app. A "connect" worker mode also exists ([self-hosting](https://www.inngest.com/docs/self-hosting)). I did not research it.

In both cases the long work runs inside an HTTP request. Unless the workers are deployed as their own service, restarting the web service interrupts that work. This bears on L3 directly.

### 3.3 Streaming to the browser and resuming

| Option | Where the stream lives | Survives what |
|---|---|---|
| AI SDK + `resumable-stream` | In the producing process, with Redis as pub/sub ([README](https://unpkg.com/resumable-stream@2.2.13/README.md)) | A browser disconnect or reload. A producer crash: not stated (unverified) |
| Workflow SDK streams | Chunks stored in Postgres, read with `startIndex` ([resumable streams](https://unpkg.com/workflow@5.9.0/docs/ai/resumable-streams.mdx)). On a lost `LISTEN` connection the World "re-reads persisted chunks" ([Postgres World](https://unpkg.com/workflow@5.9.0/docs/worlds/postgres.mdx)) | Disconnect, reload, process restart (the chunks are in the database) |
| Mastra durable agents | PubSub plus a replay cache, in-memory by default. Redis is needed for "reconnects across processes" ([durable agents](https://unpkg.com/@mastra/core@1.87.0/dist/docs/references/docs-harness-durable-agents.md)) | In-process only, unless Redis is configured |
| Inngest Realtime | Server-minted token, channels and topics ([realtime](https://www.inngest.com/docs/features/realtime)) | Replay after a disconnect: not stated (unverified) |
| Trigger.dev Realtime | Run updates through Electric SQL (HTTP sync of Postgres). Streams are defined with `streams.define()` ([realtime](https://trigger.dev/docs/realtime/overview)) | Stream replay after a reconnect: not stated (unverified) |
| Our record + `LISTEN/NOTIFY` + SSE | Our tables | Anything the record survives. The screen re-reads the record on reconnect |

**Ending a turn.** In the AI SDK, "stop" with resumable streams only closes the HTTP connection. A true stop needs its own endpoint that persists the partial message and cancels the producer ([resume streams](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-resume-streams)).

### 3.4 Background jobs beside the chat

- **Plain queue (pg-boss, graphile-worker):**
  - Delivery is at least once: "If a worker crashes, or a job runs past its expiration, the job is retried … Write handlers so that running one twice does no harm." ([pg-boss intro](https://github.com/timgit/pg-boss/blob/master/docs/introduction.md))
  - A job can be sent "in the same transaction as the data change it belongs to" (same page).
  - Recovery time after a crash: pg-boss `expireInSeconds` defaults to 15 minutes. An optional heartbeat (≥10 s) detects a dead worker sooner ([pg-boss jobs API](https://github.com/timgit/pg-boss/blob/master/docs/api/jobs.md)).
  - graphile-worker reacts to new jobs through `LISTEN/NOTIFY`, "typically under 3ms" ([docs](https://worker.graphile.org/docs)). Its stale-lock reset is 4 hours, as quoted by the Workflow SDK docs ([Postgres World](https://unpkg.com/workflow@5.9.0/docs/worlds/postgres.mdx)). I did not read that in graphile-worker's own docs.
- **Durable engines:** the job becomes a function or workflow with memoized steps (Workflow SDK, Inngest, Temporal, Trigger.dev, Mastra workflows).
- **Telling the screen:** as in §2. This means polling, a push over SSE fed by `NOTIFY`, or the engine's realtime feature.

### 3.5 Sub-conversations (a dispute)

None of the frameworks has a "dispute" concept. The closest features are these:
- **LangGraph "fork":** `updateState` on a past checkpoint "creates a new checkpoint that branches from the specified point. The original execution history remains intact." ([time travel](https://docs.langchain.com/oss/javascript/langgraph/use-time-travel.md)) This is a branch of the same thread, not a second conversation about the first.
- **Mastra:** `memory.cloneThread()` copies a thread's messages into a new thread, with filters, and keeps the clone relationship ([message history, @mastra/core 1.87.0](https://unpkg.com/@mastra/core@1.87.0/dist/docs/references/docs-memory-message-history.md)).
- **Workflow SDK:** has child workflows (`cookbook/advanced/child-workflows.mdx` in the [workflow 5.9.0 tarball](https://unpkg.com/workflow@5.9.0/docs/cookbook/advanced/child-workflows.mdx)). I did not read it in full.

The ordinary approach, which is inferred and needs no framework, is a second conversation row with a pointer to its parent and to the point it was opened from. Our code holds the pointer and assembles the context. This works with every option.

---

## 4. A fact that holds across every engine: an interrupted step runs again from its start

The brief records that a LangGraph.js step re-runs from its start after a crash. Every source I read says the same of its own engine:

- **AI SDK:** "Work interrupted **before its result was committed** may still run again; durability is not an exactly-once guarantee." ([durability](https://unpkg.com/ai@7.1.1/docs/03-agents/07-durability.mdx))
- **Workflow SDK:** "workflow and step handlers must tolerate at-least-once execution." ([Postgres World](https://unpkg.com/workflow@5.9.0/docs/worlds/postgres.mdx)) Every step has a stable `stepId` to use as an idempotency key ([idempotency](https://unpkg.com/workflow@5.9.0/docs/foundations/idempotency.mdx)).
- **Mastra:** "Any model response that wasn't saved is requested again, and the model provider bills it again." ([durable agents](https://unpkg.com/@mastra/core@1.87.0/dist/docs/references/docs-harness-durable-agents.md))
- **LangGraph:** on resume after an interrupt, "The interrupted node starts again from its beginning" ([checkpointers](https://docs.langchain.com/oss/javascript/langgraph/checkpointers.md)). The `"sync"` mode "can still lose recent checkpoints" on a crash mid-run (same page, durability modes).
- **Inngest:** "a refund can succeed before Inngest saves the step result and retries the step" ([execution](https://www.inngest.com/docs/learn/how-functions-are-executed)). That an unfinished step re-runs whole is inferred from this.
- **pg-boss:** delivery is at least once (§3.4).

So no engine removes the need for our code to key each model output and reuse it on a re-run. An engine can reduce how much is repeated. It cannot make a model call exactly-once.

---

## 5. Frameworks, each in both directions

### 5.1 Anthropic TypeScript SDK (`@anthropic-ai/sdk` 1.17.0)

**What it is.** The vendor's client for the Messages API ([SDK docs](https://platform.claude.com/docs/en/api/sdks/typescript)).

**Where it has force:**
- Transport retries are built in: "By default, the SDK retries certain errors up to two times … connection errors, timeouts, 408 … 409 … 429 … and 5xx." This is configurable with `maxRetries` (same page). This matches the principle "the SDK makes transport retries."
- Streaming with `messages.stream()` and `finalMessage()`.
- Every response carries `_request_id`.
- Structured outputs: `output_config.format` with `zodOutputFormat()` and `messages.parse()`. "`parse()` validates the response and returns the parsed result in `parsed_output`." Constrained decoding is described as "Always valid" ([structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)).
- Cautions from the same page:
  - `z.record()` is sent as an object with empty `properties`, so "Claude can only return `{}`."
  - Unsupported constraints (for example `minimum`) are moved into descriptions. Our Zod schema then checks them on the response.

**Where it goes flat.** It is a client, not an application framework. It holds no conversations, runs no jobs and has no UI.

### 5.2 Vercel AI SDK (`ai` 7.1.1, `@ai-sdk/anthropic` 4.0.115, `@ai-sdk/react`)

**Where it has force:**
- It is the most common TypeScript chat stack. It supplies `useChat`, a stream protocol, a message format, `validateUIMessages` and `convertToModelMessages` ([persistence](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence)).
- The Anthropic provider calls the Messages API directly with `ANTHROPIC_API_KEY`. It supports effort, adaptive thinking, prompt caching and native structured outputs (`structuredOutputMode: "outputFormat"`) ([Anthropic provider](https://ai-sdk.dev/providers/ai-sdk-providers/anthropic)).
- It stores nothing itself, so the record can be ours.
- `Output.object({ schema })` throws `NoObjectGeneratedError` when the response "could not be validated against the schema" ([error reference, ai 7.1.1](https://unpkg.com/ai@7.1.1/docs/07-reference/05-ai-sdk-errors/ai-no-object-generated-error.mdx)).

**Where it goes flat:**
- By default, "request bodies, request messages, and response bodies are excluded." Keeping the exact body sent needs `include: { requestBody: true }` ([generateText reference](https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-text)).
- `maxRetries` defaults to 2. The reference does not say which errors it retries (unverified).
- It adds a translation layer between our context and Anthropic's request. The provider page notes that on some newer models "the `"jsonTool"` mode cannot be used."
- Its resumable streams need Redis.
- Its ordinary use runs the turn inside the request (§2).
- Its own "durability" doc sends you to an outside runtime. It names two: `WorkflowAgent` on Workflow DevKit, and Azure Durable Task "plus a separate long-lived Node.js worker" ([durability, ai 7.1.1](https://unpkg.com/ai@7.1.1/docs/03-agents/07-durability.mdx)).
- The default route to models in the Vercel stack is AI Gateway, not Anthropic directly. The provider page says the docs recommend Gateway, and to "Use the direct provider for provider-specific APIs or custom connection settings" ([Anthropic provider](https://ai-sdk.dev/providers/ai-sdk-providers/anthropic)). Calling Anthropic directly is supported, but it is a choice we would make.

### 5.3 assistant-ui (`@assistant-ui/react` 0.15.38)

**Where it has force.** It is a React chat UI kit. With `ExternalStoreRuntime`, "You provide messages and callbacks; the runtime renders whatever you give it." So the screen can be built from our record ([external store](https://www.assistant-ui.com/docs/runtimes/custom/external-store)). It also has runtimes for the AI SDK (`useChatRuntime`) and others (same page).

**Where it goes flat.** It is UI only. It makes no model calls and runs no jobs. Our code still builds every API it calls.

### 5.4 LangGraph.js (`@langchain/langgraph` 1.7.7) and the LangSmith Agent Server

**Where it has force:**
- It provides graph scheduling, checkpoints per super-step, and "pending writes," so successful sibling nodes are not re-run ([checkpointers](https://docs.langchain.com/oss/javascript/langgraph/checkpointers.md)).
- `interrupt()` pauses and waits "indefinitely" for input, and the resume value can be validated with Zod ([interrupts](https://docs.langchain.com/oss/javascript/langgraph/interrupts.md)).
- Any code can run in a node, including the plain Anthropic SDK.

**Where it goes flat:**
- The checkpointer is a second store, and it updates and deletes rows (§3.1).
- A thread whose process dies before its first checkpoint is "indistinguishable from a thread that was never invoked." The docs advise recording admission "outside the checkpointer, for example by committing an outbox row to your own store" ([checkpointers](https://docs.langchain.com/oss/javascript/langgraph/checkpointers.md)).
- The library documents no worker or queue of its own. Restarting a crashed run is our code calling `invoke` again (inferred from the same page's "Resume" table).
- The hosted or self-hosted **Agent Server** adds threads, runs, a task queue and streaming. It needs PostgreSQL and Redis ([Agent Server](https://docs.langchain.com/langsmith/agent-server)).
- LangChain's support article says self-hosted LangSmith needs an Enterprise licence key ([support article](https://support.langchain.com/articles/7011309930-how-do-i-obtain-a-self-hosted-langsmith-license-key)). Whether a standalone Agent Server alone needs one is unverified.

### 5.5 Mastra (`@mastra/core` 1.87.0)

**Where it has force.** It is a full agent framework:
- agents, memory (threads, working memory, semantic recall), workflows with suspend and resume, durable agents, scheduled workflows and worker processes;
- Postgres storage through `@mastra/pg`;
- Anthropic models as `anthropic/<model>` with `ANTHROPIC_API_KEY`.

Sources: [agents overview](https://unpkg.com/@mastra/core@1.87.0/dist/docs/references/docs-agents-overview.md), [workers](https://unpkg.com/@mastra/core@1.87.0/dist/docs/references/docs-deployment-workers.md).

**Where it goes flat:**
- Memory assembles the context for you (working memory, recall, processors). One built-in processor rewrites Anthropic tool-call IDs "in the outbound request only" ([processors](https://unpkg.com/@mastra/core@1.87.0/dist/docs/references/docs-agents-processors.md)). So "the full assembled context" is partly built by Mastra, and we must capture what was actually sent.
- The default in-process worker mode "doesn't survive process crashes."
- Split workers need "a distributed PubSub backend": Redis Streams, Valkey Streams or Google Cloud Pub/Sub. That is a backing service beyond Postgres ([workers](https://unpkg.com/@mastra/core@1.87.0/dist/docs/references/docs-deployment-workers.md)).
- Workers and durable agents are marked **Beta** (same pages).
- The GitHub license field reads NOASSERTION. I did not read the repository licence text.

### 5.6 Workflow SDK (Vercel, `workflow` 5.9.0) with the Postgres World

**Where it has force:**
- Durable `"use workflow"` and `"use step"` functions, step results kept in an event log, retries, hooks, sleeps and durable streams ([workflows and steps](https://workflow-sdk.dev/docs/foundations/workflows-and-steps)).
- The Postgres World needs only PostgreSQL. It runs graphile-worker inside your server and recovers active runs on start ([Postgres World](https://unpkg.com/workflow@5.9.0/docs/worlds/postgres.mdx)).
- Streams are stored and resumable by index (§3.3).
- It is built to pair with AI SDK's `WorkflowAgent` and `WorkflowChatTransport`.
- `WorkflowAgent` accepts a provider model instance as well as a Gateway string. The docs show `openai(...)` ([workflow-agent, ai 7.1.1](https://unpkg.com/ai@7.1.1/docs/03-agents/07-workflow-agent.mdx)). That `anthropic(...)` from `@ai-sdk/anthropic` works the same way is inferred, not shown. The docs' own examples use Gateway strings such as `'anthropic/claude-sonnet-5.5'`, so the direct route is not the default. A step also has full Node access, so the plain Anthropic SDK can run inside one.

**Where it goes flat:**
- The docs call the Postgres World a "**reference implementation** … not optimized for scale, speed, or security, and it ships with **no authentication** on the workflow HTTP routes." They "recommend cloning it and adapting it" ([Postgres World](https://unpkg.com/workflow@5.9.0/docs/worlds/postgres.mdx)). That is not well-trodden.
- Step inputs and outputs are stored "in your database in readable form" in its own tables. That is a second copy of model outputs.
- After a crash, a run's orchestrator job is redelivered after 300 seconds without lock renewal. Step jobs hold no delivery lease. Unless `WORKFLOW_POSTGRES_JOB_LOCK_STALE_SECONDS` is set, a step job held by a killed worker "waits for Graphile Worker's 4 hour reset or the next restart" (same page). Model calls would run in step jobs.
- Steps retry 3 times by default ([workflows and steps](https://workflow-sdk.dev/docs/foundations/workflows-and-steps)). These retries are separate from the SDK's transport retries.
- On deploys, see §6.3.

### 5.7 Inngest (SDK `inngest` 4.27.0; self-hosted server)

**Where it has force:**
- Durable functions with `step.run` memoization. A retry repeats only the failed step ([execution](https://www.inngest.com/docs/learn/how-functions-are-executed)).
- On a deploy, runs continue on the new code and reuse completed steps by ID: "When a run resumes, Inngest uses the current code and reuses results from completed steps whose IDs still match." ([versioning](https://www.inngest.com/docs/learn/versioning))
- Realtime to the browser ([realtime](https://www.inngest.com/docs/features/realtime)).
- Self-hosting is a single binary. SQLite is the default and Postgres is optional (`--postgres-uri`). It runs an in-memory Redis by default ([self-hosting](https://www.inngest.com/docs/self-hosting)).

**Where it goes flat:**
- It adds a server to run and keep alive.
- The server licence is "Server Side Public License, Version 1.0 … Apache 2.0 Future License" ([LICENSE.md](https://github.com/inngest/inngest/blob/main/LICENSE.md), read 6 Dec 2026).
- "Inngest's support team does not guarantee direct support for self-hosted instances." ([self-hosting](https://www.inngest.com/docs/self-hosting))
- In standard orchestration, steps run as HTTP requests into the app (§3.2).
- It stores step results, a second copy.

### 5.8 Trigger.dev (`@trigger.dev/sdk` 4.9.3)

**Where it has force:**
- Tasks run on separate worker infrastructure.
- Realtime run updates and typed streams to React hooks ([realtime](https://trigger.dev/docs/realtime/overview)).
- Apache-2.0 repository.

**Where it goes flat:**
- "When a task run starts it is locked to the latest version … it won't change versions, even if you deploy new versions." Apps and tasks "deploy separately" ([versioning](https://trigger.dev/docs/versioning)).
- Self-hosting means a webapp, Postgres, Redis, a supervisor and runners, plus ClickHouse for logs. **Checkpoints are Cloud-only.** "You assume all responsibility and risk for your deployment." ([self-hosting](https://trigger.dev/docs/self-hosting/overview))

### 5.9 Temporal (`@temporalio/*` 1.27.0)

**Where it has force.** It is the most established durable-execution engine. It replays event history and runs activities on workers.

**Where it goes flat:**
- Workflow code must replay deterministically. Changes for open executions need `patched()` and `deprecatePatch()`, or Worker Versioning with pinning ([TS versioning](https://docs.temporal.io/develop/typescript/versioning)).
- Self-hosting is a cluster of services with a database (PostgreSQL among the options). "Treat the service like a database," off the public internet ([self-hosted deployment](https://docs.temporal.io/self-hosted-guide/deployment)).
- It is heavy for two users. That judgment is mine, not the source's.

### 5.10 pg-boss (12.41.0) and graphile-worker (0.18.1)

**Where they have force:**
- Each is a job queue in our own PostgreSQL: one backing service, MIT licence ([pg-boss intro](https://github.com/timgit/pg-boss/blob/master/docs/introduction.md), [graphile-worker](https://worker.graphile.org/docs)).
- A job holds only what we enqueue, so it can be a pointer.
- Jobs can be added in our own transaction.
- They provide retries, expiry, heartbeats, deduplication keys (`singletonKey`, `job_key`) and cron.
- A job runs whatever code the worker process has. So a deploy rolls forward by construction (inferred; neither has a version concept).

**Where they go flat:**
- They are not durable execution. A job that dies is retried from its start.
- Multi-step progress inside a job is ours to record and reuse. Our record and keys already do this.
- They add nothing for streaming or the UI.

### 5.11 Named but not researched

- `@openai/agents` 0.23.1 (OpenAI Agents SDK JS).
- `@copilotkit/react-core` 1.91.0 (UI and agent kit).
- `@inngest/agent-kit` 0.13.2 (agent layer on Inngest).
- `@anthropic-ai/claude-agent-sdk` 0.3.337. Its licence field reads "SEE LICENSE IN README.md".

Versions are from `https://registry.npmjs.org/<name>/latest`. I did not read their docs, so I make no claim about them.

---

## 6. What separates the options

### 6.1 Who keeps a second copy of the data (L1, L4)

- **None:** the Anthropic SDK, the AI SDK, assistant-ui and the plain queues. For the queues, the job row holds only what we put in it.
- **The framework's own state store:**
  - LangGraph checkpoints, with UPDATE and DELETE;
  - Mastra memory and workflow snapshots;
  - Workflow SDK runs, steps and stream chunks;
  - Inngest step results;
  - Trigger.dev run payloads and outputs (inferred);
  - Temporal event history.

  Under L1 these are a "scheduler's working copy" and may be lost. Under L4 only our code writes the record. So with these engines, our code must still write each output to the record. The engine's copy must never be the one the screen or the next step reads.

### 6.2 Where the long work runs (L3)

- In the common template, it runs in the web request.
- In Workflow SDK's Postgres World and Inngest's standard mode, it runs in an HTTP request into the app, from a worker. Separate worker processes avoid this (`SKIP_WORKERS`, Inngest connect).
- In Trigger.dev, Temporal, Mastra split workers and plain queues, it runs in a separate worker process.

### 6.3 What a deploy does to an open run (L8)

| Engine | Default on deploy | Source |
|---|---|---|
| Trigger.dev | Run locked to the version it started on | [versioning](https://trigger.dev/docs/versioning) |
| Workflow SDK | "Workflow runs are pinned to the deployment that starts them." In the Postgres World, with `WORKFLOW_POSTGRES_DEPLOYMENT_ID` unset, "A run started before a deploy then continues on the new code, which must replay it the same way." | [versioning](https://unpkg.com/workflow@5.9.0/docs/foundations/versioning.mdx), [Postgres World](https://unpkg.com/workflow@5.9.0/docs/worlds/postgres.mdx) |
| Inngest | New code, completed steps reused by step ID | [versioning](https://www.inngest.com/docs/learn/versioning) |
| Temporal | Replay must match. Patch or pin | [TS versioning](https://docs.temporal.io/develop/typescript/versioning) |
| LangGraph (library) | New code loads the old checkpoint. State-shape compatibility is ours (inferred) | [checkpointers](https://docs.langchain.com/oss/javascript/langgraph/checkpointers.md) |
| pg-boss, graphile-worker | The next job runs on whatever code the worker has (inferred) | — |

**The granularity matters.** Workflow SDK's chat guide says this directly. With one run per turn, "Each turn should run on the latest deployment." With one run per session, the run stays on "Deployment that started the run" ([chat session modeling](https://unpkg.com/workflow@5.9.0/docs/ai/chat-session-modeling.mdx)). A flight that stays open for days, modelled as one run, would collide with L8 in a pinning engine. One run per turn, and one per job, avoids that in every engine.

### 6.4 Backing services beyond PostgreSQL (L6, L7, L9)

| Option | Extra services |
|---|---|
| Plain queue, Workflow SDK Postgres World, LangGraph library | None |
| AI SDK resumable streams | Redis |
| Mastra split workers or cross-process streams | Redis, Valkey or GCP Pub/Sub |
| Inngest self-hosted | Inngest server (with in-memory Redis by default) |
| LangSmith Agent Server | Redis, and a licence (see §5.4) |
| Trigger.dev self-hosted | Webapp, Redis, ClickHouse, supervisor. Tasks are a separate deploy |
| Temporal | Temporal cluster |

### 6.5 Model-call principles

- **The stamp, and one place for model and effort:** no framework stamps outputs with artifact versions. This is always our code. Every framework lets the model and effort be set per call, so one place is possible in all of them.
- **Zod is the authority:**
  - The Anthropic SDK `parse()` validates against our Zod schema.
  - The AI SDK `Output.object` validates and throws.
  - Mastra and `WorkflowAgent` sit on the AI SDK. That they validate the same way is inferred.
- **Transport retries are the SDK's and not counted:**
  - The Anthropic SDK and the AI SDK both retry 2 times by default.
  - Engine-level step retries (Workflow SDK 3, Inngest, pg-boss `retryLimit` 2) are a second layer. Our code must count each of those as a new event, or turn them off.
- **The full context is kept:**
  - With the plain SDK, our code holds the exact request.
  - With the AI SDK, it needs `include.requestBody`.
  - With Mastra memory and processors, the context is partly assembled by the framework (§5.5).

---

## 7. Closing

### 7.1 The common architecture for a production LLM chat application with background jobs

- A web service serves pages and a JSON or streaming API, with the session cookie from sign-in.
- The database holds the application's own tables: users, conversations, messages, and job state. The UI rebuilds each conversation from these tables on load.
- In the most common template, a chat turn is a POST that calls the model and streams tokens back as SSE in the same request. The answer is saved when the stream ends. Resuming a stream after a reload uses a pub/sub, usually Redis.
- Longer work goes to a job queue. A row in Postgres (pg-boss, graphile-worker) or Redis (BullMQ) points at the work, and a separate worker process claims it, runs it and writes the result. Delivery is at least once, so handlers must be safe to run twice.
- The screen learns that a job finished by polling or by a server push (SSE or WebSocket) fed by a pub/sub such as Postgres `NOTIFY`.
- Teams that need multi-step work to survive crashes add a durable-execution engine (Temporal, Inngest, Trigger.dev, Workflow SDK). The engine memoizes step results in its own store and decides how open runs meet new code.
- A sub-conversation is a second conversation row that points at its parent.

### 7.2 Frameworks against the brief

Key for the principles column: **keeps** / **strains** / **breaks** / **unknown**. "n/a" means the option does not touch that law.

| Framework | What it owns | What our code still owns | Anthropic directly | Model-call principles | L2 any process may die | L3 no long work in a request | L4 only our code writes the record; queue holds pointers | L7 same build laptop and cloud | L8 deploy never waits; open flight rolls forward |
|---|---|---|---|---|---|---|---|---|---|
| Anthropic TS SDK | HTTP calls, streaming, transport retries, Zod `parse()` | Everything else: record, keys, stamps, context, jobs, UI | Yes, it is the vendor SDK | **keeps** | n/a (no state) | n/a (depends where it is called) | keeps (writes nothing) | keeps | n/a |
| Vercel AI SDK (+ `resumable-stream`) | Provider layer, stream protocol, `useChat`, message format, structured output | Storage, server-side IDs, worker, record, stamps, full request capture | Yes, via `@ai-sdk/anthropic` | **strains**: request body off by default; translation layer; otherwise keeps | strains: the in-request turn and the stream producer die with the process | breaks in the common template; keeps if run in a worker | keeps (stores nothing) | keeps; resumable streams add Redis | strains in the template: a redeploy cuts the turn in flight |
| assistant-ui | Chat UI components and state adapters | All server work | n/a (no model calls) | n/a | n/a | n/a | keeps (renders our store) | keeps | n/a |
| LangGraph.js (library + Postgres saver) | Graph scheduling, checkpoints, interrupts | Worker and queue, restart after crash, record, keys, stamps | Yes, by calling the Anthropic SDK in a node. `@langchain/anthropic` not researched | keeps if nodes call our code; checkpoint is an extra copy | strains: node re-runs from start; the pre-first-checkpoint gap needs our outbox | n/a (where we invoke it) | strains: second store with UPDATE and DELETE | keeps | unknown: old checkpoints under new graph code |
| Mastra | Agents, memory, workflows, durable agents, workers | Record, keys, stamps, capture of the sent context | Yes, `anthropic/…` model strings | **strains**: memory and processors assemble or rewrite context | strains: in-process mode does not survive a crash; split mode needs Redis or GCP | keeps with split workers | strains: its own tables hold messages and snapshots | keeps; adds Redis for split mode | unknown |
| Workflow SDK (Postgres World) | Durable runs and steps, queue (graphile-worker), stored resumable streams, hooks | Record, keys (`stepId` helps), stamps, auth on flow route | Probably, via an AI SDK provider instance (inferred), or the Anthropic SDK in a step | keeps if steps call our code; step retries are a second layer | strains: recovery on start; orchestrator lease about 300 s, but a step job of a killed worker waits up to 4 h unless the stale-lock setting is set | strains: steps run in an HTTP request into the app unless workers are separated | strains: stores step inputs and outputs readably | keeps (Postgres only) | strains: pinned by default; replay rules if unpinned; one run per turn rolls forward |
| Inngest (self-hosted) | Durable functions, memoized steps, queue, realtime | Record, keys, stamps | Yes, the Anthropic SDK in `step.run` | keeps; step retries are a second layer | keeps | strains: the handler is an HTTP request into the app (v4 default checkpointing, or standard mode) | strains: stores step results | strains: an extra SSPL server to run | keeps: new code, steps matched by ID |
| Trigger.dev (self-hosted) | Task runs on its own workers, queue, realtime, streams | Record, keys, stamps | Yes, inside a task | keeps; task retries are a second layer | keeps (checkpoints are Cloud-only) | keeps | strains: stores run payloads (inferred) | strains: tasks deploy separately; plus Redis and ClickHouse | breaks for a long run (locked to version); one run per turn gets the latest |
| Temporal | Durable workflows, activities, retries, history | Record, keys, stamps | Yes, in an activity | keeps; activity retries are a second layer | keeps | keeps | strains: history holds activity results | strains: a cluster to run | strains: patching or pinning needed |
| pg-boss / graphile-worker | Job table, claiming, retries, expiry, heartbeat, cron | Everything else, including reuse of keyed outputs on a retry | n/a | keeps (holds nothing of the call) | keeps: at least once; pg-boss expiry 15 min default, heartbeat optional | keeps: separate worker process | keeps: job is a pointer, same transaction possible | keeps (Postgres only) | keeps: next job runs new code (inferred) |

### 7.3 Open questions

1. **Granularity.** Should a flight be one durable run, or should each pilot turn and each job (preparation, debrief, dispute decision, analysis) be its own short run or job? §6.3 shows this choice decides how every engine meets L8.
2. **Where the pilot's turn runs.** Should the pilot's turn run in the web request, as the common template does, or in the worker, with tokens reaching the screen from a store? The first is the ordinary pattern and meets L3 head-on. The second needs a stream path, such as Redis, Workflow SDK streams, or our record plus `NOTIFY`.
3. **Streamed text.** Do the pilot's turns need token streaming at all, or is a complete reply shown when its event is written acceptable? If not needed, the streaming and resume question mostly disappears.
4. **A second store.** Is a framework's own state store beside the record acceptable under L1 and L4, if nothing reads it as truth? Or should only options with no second copy be considered?
5. **Recovery time under R2.** What recovery time is acceptable after a crash? Defaults range from seconds (heartbeats) to 300 s (Workflow SDK lease) to 15 minutes (pg-boss expiry) to 4 hours (graphile-worker stale lock).
6. **Unverified items.** These need checking before any choice:
   - what `resumable-stream` does when the producer process dies;
   - whether Inngest and Trigger.dev streams replay after a reconnect;
   - Mastra's per-run behaviour on a deploy;
   - the licence needed for a standalone LangSmith Agent Server;
   - which errors the AI SDK's `maxRetries` covers;
   - graphile-worker's 4-hour stale lock, which I read only in the Workflow SDK docs;
   - whether `WorkflowAgent` works with `@ai-sdk/anthropic` directly;
   - Inngest's "connect" worker mode;
   - the four packages in §5.11.
7. **Workflow SDK's Postgres World** calls itself a reference implementation to clone and adapt. Does that rule it out under "ordinary and well-trodden"?
