# Research: an architecture for long, multi-step LLM work that waits on a person and survives a restart

Read on 6 December 2026. The only inputs were the brief and public primary sources: each project's own documentation, source code and npm registry entries. No project document was read. No candidate is recommended.

## 1. What was read, and at which version

| Candidate | Version read (npm `latest`, 2026-12-06) | Licence (GitHub) |
|---|---|---|
| Next.js | `next` 16.5.0 | MIT |
| create-t3-app | 7.40.0, published 2025-11-05; last commit 2025-12-13 | MIT |
| LangGraph.js | `@langchain/langgraph` 1.7.7; `@langchain/langgraph-checkpoint-postgres` 1.2.0 | MIT |
| LangGraph Agent Server (self-hosted) | `@langchain/langgraph-api` 1.9.0 (dev server only) | Needs a licence key |
| Workflow SDK (Vercel) | `workflow` 5.9.0; `@workflow/world-postgres` 5.5.3 | Apache-2.0 |
| Temporal | `@temporalio/client` 1.27.0 | MIT |
| DBOS Transact | `@dbos-inc/dbos-sdk` 5.7.0 | MIT |
| Inngest | `inngest` SDK 4.27.0 | Server: SSPL with an Apache 2.0 future licence |
| Trigger.dev | `@trigger.dev/sdk` 4.9.3 | Apache-2.0 |
| Restate | `@restatedev/restate-sdk` 1.19.0 | Server: Business Source License 1.1 |
| pg-boss | 12.41.0 | MIT |
| graphile-worker | 0.18.1 | MIT |
| Better Auth / Auth.js | `better-auth` 1.7.29; `next-auth` 4.24.15 (v5 is `5.0.0-beta.32`) | MIT |

The versions come from `npm view <pkg> version` on 2026-12-06. The licences come from the GitHub API (`repos/<owner>/<repo>`) and each repository's LICENSE file. Inngest's LICENSE.md opens "Server Side Public License, Version 1.0 … Apache 2.0 Future License" (https://github.com/inngest/inngest/blob/main/LICENSE.md). Restate's opens "Business Source License 1.1" (https://github.com/restatedev/restate/blob/main/LICENSE).

**How services are counted.** Each long-running process or store we must run counts as one service: web, worker, engine server, PostgreSQL, Redis, and other stores. Anthropic's API and Google sign-in are external for every candidate and are not counted. HTTPS on the laptop (R4) needs a tunnel or a local TLS proxy for every candidate. It is not counted and was not researched.

## 2. Four findings that cut across every candidate

### 2.1 Can the framework's own state be thrown away? (L1, L4)

The test: drop the framework's tables in the middle of a flight. Can our code rebuild from the record and go on?

- **Job queues (pg-boss, graphile-worker): yes.** A job is a row that names work. If its payload holds only record keys, our code can scan the record for unfinished work and enqueue it again.
- **LangGraph checkpointer: only if our code can rebuild graph state from the record.** A checkpoint is a `StateSnapshot` with `values`, `next`, `config`, `metadata` and `tasks` (https://docs.langchain.com/oss/javascript/langgraph/checkpointers.md). It holds a second copy of state. Nothing in LangGraph rebuilds it from another store.
- **Durable-execution engines (Workflow SDK, Temporal, DBOS, Inngest, Trigger.dev, Restate): no, as designed.** Each one stores step results and replays from them:
  - Workflow SDK: "resume from suspension by replaying their code using cached step results from the event log" (https://workflow-sdk.dev/docs/how-it-works/understanding-directives).
  - DBOS: "Each workflow input and step output is checkpointed in the system database" (https://docs.dbos.dev/architecture).
  - Inngest: it "stores run state outside your function" (https://www.inngest.com/docs/learn/how-functions-are-executed).
  - Restate: the server "stores all state and execution history" (https://docs.restate.dev/concepts/durable_execution).

  If a step returns a model output, the engine holds a second copy of it. L4 says frameworks "do not remember" work. In their native use, these engines remember it.

**One mitigation applies to every engine.** A step can write the model output to the record itself, under its five-part key, and return only that key. The engine then remembers pointers, not outputs. Before calling the model, the step checks the record for its key, which the brief's design already does. With that discipline, losing the engine loses only the position of a run. Our code can find that position again from the record. **So L1 holds in every candidate only by our own discipline, never by the engine.** For the durable engines, that discipline also makes their main feature, memoised step results, redundant with the record.

### 2.2 Who decides between "pinned" and "rolled forward"? (L5, L8)

Engines that replay code can make this open question for us. Replay needs code that behaves the same way.

- **DBOS pins if we take its default.** "By default, application version is automatically computed from a hash of workflow source code." Also: "When DBOS tries to recover workflows, it only recovers workflows whose version matches the current application version." Under the default, any edit to workflow code leaves open flights with no process that can recover them, unless processes on the old version keep running until those flights end. The same page allows a fixed version instead (`applicationVersion: '1.0.0'`). With patching, that fixed version can be kept across deployments, and `DBOS.patch()` keeps old runs on the old code path. That is roll-forward, the same shape as Temporal patching. Moving unfinished workflows to the latest version automatically ("auto-upgrade") is in the Enterprise Extensions (https://docs.dbos.dev/typescript/tutorials/upgrading-workflows).
- **Temporal makes the code safe for old runs, or keeps old workers.** Changing a definition can make a run "fail and return a nondeterminism error". Worker Versioning ("Workers tied to specific code revisions") is the recommended remedy. Patching is the other (https://docs.temporal.io/workflow-definition, updated 2026-11-24).
- **Workflow SDK lets us choose.** With `WORKFLOW_POSTGRES_DEPLOYMENT_ID` set, "Each deployment claims only its own runs". Without it, "every process that shares the job prefix claims every run", and new code must replay old runs the same way (https://workflow-sdk.dev/worlds/postgres, updated 2026-12-04).
- **LangGraph rolls forward.** A thread resumes from its checkpoint on whatever code is running. No version mechanism was found. Unverified: what happens when node names or the state shape change between versions.
- **Job queues decide nothing.** Pinning is wholly our code's choice.

**Engines pin code, not artifacts.** If the authored artifacts ship inside the build (L5's open question), a run pinned to a build also pins its prompts. A flight can stay open for days, and R8 says deploys never wait for it. Pinning then means **old builds keep running for as long as any flight is open**. That is a cost in running services, not a wait. If the artifacts sit in a versioned store instead, code pinning and artifact pinning come apart.

### 2.3 Placement: what L3 forbids

L3's second sentence reads: "Restarting a service therefore interrupts no work." Two readings separate the candidates.

- **A worker inside the web process.** Examples: a worker started from Next.js `instrumentation.ts` `register()`, embedded graphile-worker or pg-boss, `DBOS.launch()` in the Next.js server, or the Postgres World started in-process. Every web deploy restarts the worker. The work resumes (L2), but the restart interrupts it, so L3's second sentence fails. Next.js's own guide puts the Postgres World worker in this place: "Its worker needs a long-running process, which you start from `instrumentation.ts`" (https://nextjs.org/docs/app/guides/background-jobs, updated 2026-12-01).
- **A separate worker process.** L3 holds. It adds one service. The Postgres World supports this through `WORKFLOW_POSTGRES_SKIP_WORKERS` (https://workflow-sdk.dev/worlds/postgres). Graphile-worker lists "Standalone and embedded modes" (https://worker.graphile.org/docs). Temporal workers are always separate, persistent processes (https://docs.temporal.io/develop/typescript/workers/run-worker-process).

**Engines that push work over HTTP put the step back inside a request.**
- The Postgres World worker "delivers jobs over HTTP to `/.well-known/workflow/v1/flow`" (https://workflow-sdk.dev/worlds/postgres).
- Inngest "calls your handler over HTTP" for each step (https://www.inngest.com/docs/learn/how-functions-are-executed).
- Restate "sits in front of your services, similar to a reverse proxy" (https://docs.restate.dev/concepts/durable_execution).

In each case a step runs inside a request that one of our services is serving. L3's first sentence forbids exactly that. The engine retries the step after a restart, so L2 holds. L3 as written strains. With a separate worker instance, the Postgres World keeps steps out of the web service, but each step still runs inside a loopback request in the worker instance (3.4). Inngest's `connect` worker mode ("for persistent, worker-style deployments") may avoid the HTTP push. That is unverified.

### 2.4 How a flight is modelled

There are two shapes. The choice changes how L8 scores, and whether "waits on a person" is needed from a framework at all.

- **One long run per flight.** The run waits on the pilot for hours or days (a LangGraph `interrupt()`, a Workflow SDK hook, DBOS `recv`, a Temporal signal). Each deploy must then deal with open runs (2.2).
- **One short job per event.** Preparation, each pilot turn, the debrief, a dispute decision and the analysis are each a short job. The waiting between pilot turns lives only in the record. A deploy affects at most the turn now running, and that turn is retried from its key.

This is an open question for the owner, not a recommendation.

## 3. Candidates

Each entry covers what the candidate would own and what our code still owns (L4), how it resumes (L2), whether long work leaves the request path (L3), whether laptop and cloud match (L7), how many services it implies, and where it has force and where it goes flat.

### 3.1 Next.js 16.5 (the web tier)

**What it would own.** The pages, sign-in routes, server functions and streaming responses.

**Durable work.** Next.js offers two tools of its own:
- `after()` "is best-effort: the callback runs in the same process as the request, isn't retried, and stops if the request reaches its `maxDuration` or the server stops" (https://nextjs.org/docs/app/api-reference/functions/after, updated 2026-12-01).
- `register()` in `instrumentation.ts` "will be called **once** when a new Next.js server instance is initiated" (https://nextjs.org/docs/app/guides/instrumentation, updated 2026-08-06).

For work that must finish, Next.js's own guide sends readers to Workflow SDK: "if losing the work would be a bug, use a workflow" (https://nextjs.org/docs/app/guides/background-jobs).

**Where it has force.**
- On a stop signal, "the Next.js server will finish in-flight requests and execute any pending `after()` callbacks before exiting" (https://nextjs.org/docs/app/guides/self-hosting, updated 2026-12-03). That suits short requests under R8.
- `deploymentId` gives version-skew protection. A client on an old build gets "a hard navigation (full page reload)" (same page). The screen is rebuilt from the record, so a reload loses nothing that matters (L1).
- Server-side environment variables are read at runtime, "so a singular Docker image … can be promoted through multiple environments" (same page). That supports L6 and L7.
- `output: 'standalone'` makes a self-contained server folder (https://nextjs.org/docs/app/api-reference/config/next-config-js/output, updated 2026-12-01).

**Where it goes flat.**
- On its own, Next.js meets neither R1 nor R2 for durable work. `after()` loses work on a crash, a timeout or a deploy (https://nextjs.org/docs/app/guides/background-jobs).
- A worker started from `register()` lives in the web process, which breaks L3's second sentence (2.3).
- **L5/R7 hazard.** File tracing finds files by statically analysing "`import`, `require`, and `fs` usage". The docs warn that "Next.js might fail to include required files". Markdown prompts and the 2.8 MB JSON corpus, if read with `fs` from computed paths, may need `outputFileTracingIncludes` (https://nextjs.org/docs/app/api-reference/config/next-config-js/output). A worker outside Next.js is not traced at all. It needs its own bundle, and the release must carry the artifacts for it too.
- **L6/R6 hazard.** "When `next build` loads a `.env` or `.env.production` file, standalone output includes a copy of it." Those copies serve as runtime defaults (same page). `NEXT_PUBLIC_` values "will be inlined into the JavaScript bundle during `next build`" (https://nextjs.org/docs/app/guides/self-hosting). Settings that differ between laptop and cloud must not use either path.
- Several instances need a shared cache handler, a shared `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, and tag coordination (same page). With two pilots, one instance is likely enough. That is our inference.

**Services.** Web + PostgreSQL = 2, with no durable work. Add the cost of whichever work engine is chosen.

### 3.2 create-t3-app 7.40.0 (a one-time scaffold)

**What it would own at runtime: nothing.** It writes a project once, from templates.

**Facts.**
- The last npm release, 7.40.0, came out on 2025-11-05 (npm registry). The last commit was 2025-12-13 (https://github.com/t3-oss/create-t3-app/commits/main).
- The template pins `"next": "^15.5.9"` (https://github.com/t3-oss/create-t3-app/blob/main/cli/template/base/package.json). Next.js is now 16.5.0.
- It pins `"next-auth": "5.0.0-beta.25"`, `"better-auth": "^1.3"` and `"drizzle-orm": "^0.41.0"` (https://github.com/t3-oss/create-t3-app/blob/main/cli/src/installers/dependencyVersionMap.ts). Drizzle is now 0.45.4.

**Where it has force.** It gives a typed starting point with Drizzle, tRPC, Tailwind and an env-validation file (`@t3-oss/env-nextjs`). It offers Better Auth with a database. One sign of this is an env-validation template for that option, `with-better-auth-db.js` (https://github.com/t3-oss/create-t3-app/tree/main/cli/template/extras/src/env).

**Where it goes flat.** It says nothing about work outside the request path, workers or durability. It starts one major version of Next.js behind. Every law is decided by what is added after scaffolding. Under L1–L9 it is neutral. Its age is a maintenance fact, not a law failure.

**Services.** None of its own.

### 3.3 LangGraph.js 1.7.7 with PostgresSaver (a library inside our harness)

**What it would own.** The step graph, the order of steps, retries (`retryPolicy`), and pausing for a person (`interrupt()`). Checkpoints go to its own tables: `checkpoint_migrations`, `checkpoints`, `checkpoint_blobs` and `checkpoint_writes` (https://github.com/langchain-ai/langgraphjs/blob/main/libs/checkpoint-postgres/src/migrations.ts).

**What our code still owns.** The record, keys and stamps. Also deciding *when* to run or resume a thread, because LangGraph has no worker of its own (see below).

**Resume (L2).**
- "A retry re-runs the entire node function from the start." Checkpoints "are written at super-step boundaries, not mid-function" (https://docs.langchain.com/oss/javascript/langgraph/fault-tolerance.md). This matches the brief's crash test.
- On `interrupt()`, "the runtime restarts the entire node from the beginning" on resume (https://docs.langchain.com/oss/javascript/langgraph/interrupts).
- Resuming after a crash is a call our code makes: `invoke(null, config)` "using the same `thread_id`" (fault-tolerance page). **Nothing in the library notices a dead run and resumes it.** Our code, or a queue, must find unfinished threads.
- The default durability mode in JS is `"async"` (source: https://github.com/langchain-ai/langgraphjs/blob/main/libs/langgraph-core/src/pregel/index.ts, commit a35bd0a, 2026-12-01). Under `"async"`, writes happen while the next step runs, with a "small risk of losing checkpoints if the process crashes". Even `"sync"` "can still lose recent checkpoints" (checkpointers page). Under L1 this is harmless only if the record, not the checkpoint, is what a re-run trusts.
- `@langchain/langgraph>=1.4.0` adds `RunControl.requestDrain()` for graceful shutdown. It "operates between supersteps, never preempting work that is already running" (fault-tolerance page). This helps R8.

**R3 conflict.** The checkpointer runs `ON CONFLICT … DO UPDATE` and `DELETE FROM … WHERE thread_id` (https://github.com/langchain-ai/langgraphjs/blob/main/libs/checkpoint-postgres/src/sql.ts). Its tables cannot sit under the record's no-update trigger. They must live in a separate schema.

**Where it has force.**
- It is a library with no services of its own. It runs the same on a laptop and in the cloud (L7).
- The record's key-first re-run fits its at-least-once nodes. The docs ask for exactly this: "use a stable idempotency key derived from durable state" (fault-tolerance page).
- `interrupt()` plus a checkpointer models "wait for the pilot" directly.

**Where it goes flat.**
- On its own it meets neither R1 nor R2. It needs a host process and something that resumes work. That is a job queue, our own poller, or the Agent Server.
- Its checkpoint is a second copy of state. Under L1 and L4 it must be treated as a cache our code can rebuild. Rebuilding graph state from the record is our code to write. LangGraph has no hook for it (2.1).
- It rolls forward on new code with no version mechanism (2.2).
- When run inside the web process, it breaks L3 like any in-process worker.

**The LangGraph Agent Server (self-hosted standalone).** It adds a run queue and background runs. It needs:
- Postgres ("to manage the state of the background task queue with 'exactly once' semantics");
- Redis ("as a pub-sub broker to enable streaming real time output from background runs");
- `LANGGRAPH_CLOUD_LICENSE_KEY`, checked at startup against `https://beacon.langchain.com` (https://docs.langchain.com/langsmith/deploy-standalone-server.md).

Production advice is Kubernetes with a Helm chart. Non-Kubernetes deployments "require you to build queue autoscaling and graceful run draining yourself" (same page). Unverified: whether that page's standalone server runs JS graphs, and whether the licence is free for self-hosting.

**Services.**
- Library: web + worker + PostgreSQL = 3, plus a queue library, which adds no service.
- Agent Server: web + Agent Server API + queue + PostgreSQL + Redis = 5, plus a licence.

### 3.4 Workflow SDK 5.9.0 with the Postgres World 5.5.3

**What it would own.** Orchestration ("use workflow"), steps ("use step") with retries, saved step results, hooks for waiting on outside events, and durable sleep. It stores "runs, events, steps, and hooks" in its own `workflow.*` tables. It queues through graphile-worker 0.16.6 (https://workflow-sdk.dev/worlds/postgres; https://github.com/vercel/workflow/blob/main/packages/world-postgres/package.json).

**What our code still owns.** The record and the key-first steps. Making steps safe to re-run: "A step can run more than once … Write steps so that running them again is safe" (https://nextjs.org/docs/app/guides/background-jobs).

**Resume (L2).** "When the process stops, the job resumes from the last completed step instead of starting over" (same page). Workflow functions must be deterministic. They run in a sandbox with a seeded `Math.random()` and `Date` (https://workflow-sdk.dev/docs/how-it-works/understanding-directives).

**Where it has force.**
- It is the path Next.js itself documents (https://nextjs.org/docs/app/guides/background-jobs).
- It needs only PostgreSQL.
- Hooks (`createHook` / `resumeHook`) model "wait for the pilot", and `start()` returns at once (R1).
- Deployment pinning is optional (2.2).
- A separate worker is supported through `WORKFLOW_POSTGRES_SKIP_WORKERS`.

**Where it goes flat.**
- The Postgres World calls itself a "reference implementation". It is "not optimized for scale, speed, or security", and the docs "recommend cloning and adapting it for production".
- Its flow route "ships with **no authentication**" and must be restricted at the proxy (https://workflow-sdk.dev/worlds/postgres).
- Steps run inside HTTP requests to `/.well-known/workflow/v1/flow` (2.3).
- **L7 hazard.** "Outside Vercel, Workflow SDK uses the local World unless you set one. The local World keeps runs on the server's filesystem" (https://nextjs.org/docs/app/guides/background-jobs). If `WORKFLOW_POSTGRES_URL` and `DATABASE_URL` are both unset, the URL falls back to `postgres://world:world@localhost:5432/world` (https://workflow-sdk.dev/worlds/postgres). Both are silent defaults. On Vercel, a different World runs (Vercel Workflow), so laptop and Vercel are not the same architecture.
- Step results duplicate the record unless steps return keys (2.1).

**Where a step actually runs.** The worker sends each job to the flow route on its own machine. In the source, the delivery address is `WORKFLOW_LOCAL_BASE_URL` if set, otherwise `http://localhost:<port>` of the process's own port (`getExecutionBaseUrl()` in https://github.com/vercel/workflow/blob/main/packages/world-postgres/src/queue.ts, commit 3b86e28, 2026-11-20). So a "separate worker" is a second instance of the app server. Workers are on in it and it serves the flow route over loopback. The web instance runs with `WORKFLOW_POSTGRES_SKIP_WORKERS`. A web deploy then does not interrupt steps. Each step still runs inside a loopback HTTP request served by the worker instance. That is why L3 rates "strains", not "holds". This reading comes from the source. No doc states it.

**Services.**
- Worker in-process: web + PostgreSQL = 2. This breaks L3's second sentence.
- Separate worker (a second app-server instance): web + worker + PostgreSQL = 3.

### 3.5 Temporal (TypeScript SDK 1.27.0)

**What it would own.** Workflow history, timers, signals (waiting on the pilot), activity retries and versioning.

**What our code still owns.** The record. Activities that write to it under their key.

**Resume (L2).** Workflow code is replayed from history. "A Workflow Definition must be deterministic to support replay." Activities "execute outside the replay path and are automatically retried" (https://docs.temporal.io/workflow-definition).

**Where it has force.**
- It has the most mature handling of code changes for open runs: Worker Versioning and patching.
- Workers are always separate, persistent processes. A worker "runs until it encounters an unexpected error or the process receives a shutdown signal", and lets in-flight tasks finish within `shutdownGraceTime` (https://docs.temporal.io/develop/typescript/workers/run-worker-process). So L3 holds by construction.
- It can persist to PostgreSQL. PostgreSQL 12+ is supported as a Visibility store. "You can use any combination of the supported databases" (https://docs.temporal.io/self-hosted-guide/visibility).

**Where it goes flat.**
- It adds a server. The Docker Compose container "runs all four Temporal Server services in one process". The service "should be secured similarly to a database" (https://docs.temporal.io/self-hosted-guide/deployment, updated 2026-12-02).
- **L7 strain.** The laptop dev server "is not intended for production use", and without `--db-filename`, "Workflow Executions are lost when the server process dies" (https://docs.temporal.io/cli/server). Laptop and cloud then differ in topology unless the laptop runs the production server too.
- Every edit to workflow code needs a versioning decision (2.2).
- History duplicates the record unless activities return keys (2.1).
- Unverified: limits on event-history size for a flight open for days with many turns. This only matters for the one-long-run shape (2.4).

**Services.** Web + worker + Temporal server + PostgreSQL = 4. The Temporal UI is optional. Temporal Cloud removes the server from our list but adds an outside host. Not researched.

### 3.6 DBOS Transact (5.7.0)

**What it would own.** Workflow and step checkpoints, queues, durable sleep and `recv` in a Postgres "system database". "There's no separate orchestration server and no infrastructure required besides Postgres" (https://docs.dbos.dev/architecture).

**What our code still owns.** The record, keys and stamps. Choosing where `DBOS.launch()` runs.

**Resume (L2).** "On recovery, DBOS re-runs the interrupted workflow with its checkpointed inputs." A checkpointed step "is never re-executed". A step that failed partway is retried, so steps must be idempotent (https://docs.dbos.dev/architecture). "An assigned workflow ID acts as an idempotency key". With the same ID, a workflow "executes only once" (https://docs.dbos.dev/typescript/tutorials/workflow-tutorial). That maps onto the five-part key.

**Where it has force.**
- PostgreSQL is its only dependency, the same on laptop and cloud (L7).
- `DBOS.recv` with `{ suspend: true }` waits for an outside message without holding a queue slot (workflow tutorial).

**Where it goes flat.**
- **The default pins** (2.2). Recovery matches a hash of the workflow source. Under R8 there are three ways through (https://docs.dbos.dev/typescript/tutorials/upgrading-workflows):
  - keep processes on old versions running until their flights end;
  - set a fixed `applicationVersion` and guard each workflow-code change with `DBOS.patch()`, which rolls forward;
  - buy the Enterprise auto-upgrade, which moves unfinished workflows to the latest version.
- The integration page says `DBOS.launch()` "should be called after your app is created, but before it begins processing requests". It gives no guidance for Next.js (https://docs.dbos.dev/typescript/integrating-dbos). Running it inside Next.js breaks L3 (2.3).
- Step outputs duplicate the record unless steps return keys (2.1).
- Unverified: the names of its system-database tables, and whether they can share the record's database in their own schema.

**Services.** In-process: web + PostgreSQL = 2 (breaks L3). Separate worker: 3. Conductor is optional and "not on the workflow execution path".

### 3.7 Inngest (self-hosted server)

**What it would own.** Events, step memoisation, retries and scheduling.

**What our code still owns.** The record. Serving the function endpoint.

**Resume (L2).** "Inngest calls your handler again with the `event` payload and the saved state of earlier steps as JSON." Only the failed step runs again (https://www.inngest.com/docs/learn/how-functions-are-executed).

**Where it has force.**
- `inngest start` is "a single binary that includes all Inngest services".
- It can attach external Postgres (`postgres-uri`) and Redis (`redis-uri`) (https://www.inngest.com/docs/self-hosting).

**Where it goes flat.**
- Steps run inside HTTP requests to our serve endpoint (2.3).
- The server licence is SSPL (section 1).
- "Inngest's support team does not guarantee direct support for self-hosted instances" (self-hosting page).
- The default store is SQLite, which "does not support scaling beyond a single node". By default it runs an in-memory Redis for the queue and state. Whether external Redis is required alongside Postgres for durability is unverified.
- Step results duplicate the record (2.1).
- Deploy versioning was not found. Unverified.

**Services.** Web/serve endpoint + Inngest server + PostgreSQL (+ Redis) = 3–4.

### 3.8 Trigger.dev 4.9.3 (self-hosted)

**What it would own.** Task runs, retries and waits, in its own containers.

**Where it has force.** "There's no execution timeout." Retries resume with "cached results for completed subtasks" (https://trigger.dev/docs/how-it-works, updated 2026-11-30). Tasks run outside our web process, so L3 holds.

**Where it goes flat.**
- Self-hosting has a webapp, which "includes the dashboard and other services like Redis and Postgres". It has a worker with "the supervisor and the runners". ClickHouse holds logs and traces (https://trigger.dev/docs/self-hosting/overview, updated 2026-11-23).
- **Checkpoints are Cloud-only.** The self-hosted feature list excludes "Checkpoints ('Non-blocking waits, less resource usage')". A run that waits days for a pilot then holds compute the whole time. This only matters for the one-long-run shape (2.4).
- Unverified: how deploys treat runs already in progress.

**Services.** Web + Trigger.dev webapp + supervisor/runners + PostgreSQL + Redis + ClickHouse = 6 or more. Unverified: whether a registry and object storage are also needed.

### 3.9 Restate (SDK 1.19.0)

Coverage is thin. One concepts page was read.

**What it would own.** A journal of every step, replay, and state, in the server's "embedded **key-value store**". The server is "a single binary written in Rust" that "sits in front of your services, similar to a reverse proxy or message broker" (https://docs.restate.dev/concepts/durable_execution).

**Where it goes flat.**
- Its journal is a second durable store outside PostgreSQL. L1 and L9 then hinge on our discipline that the record alone is trusted (2.1).
- Handlers run inside requests the server sends to our service (2.3).
- The server licence is BSL 1.1. The full Additional Use Grant was not read and is unverified.
- Deploy versioning was not found. Unverified.

**Services.** Web/service endpoint + Restate server + PostgreSQL (for the record) = 3.

### 3.10 pg-boss 12.41.0 (Postgres job queue)

**What it would own.** Job rows, claiming with `SKIP LOCKED`, retries with backoff, expiry, heartbeats, singleton keys and dead-letter queues (https://pgboss.io/, https://pgboss.io/api/queues).

**What our code still owns.** Everything that makes the work durable beyond a single job: the record, keys, which job runs next, and resume after a crash by key-first re-runs. Also waiting for the pilot, which lives in the record.

**Resume (L2).** An active job past `expireInSeconds` ("Default: 15 minutes") is "retried or failed". `heartbeatSeconds` sets "how long before a missing heartbeat is considered a failure" (https://pgboss.io/api/workers). Unverified: the exact path for jobs held by a process that died without a heartbeat, beyond expiry.

**Where it has force.**
- It is a library, needs only PostgreSQL, and is the same on laptop and cloud.
- It stores nothing of the work's content if payloads hold only keys. L1 and L4 hold naturally (2.1).
- It leaves pinning to us (2.2).

**Where it goes flat.**
- It does nothing for orchestration. Multi-step order is our code: each step's job enqueues the next, or one job runs the whole short pipeline with key-first steps.
- LISTEN/NOTIFY does not work "through PgBouncer in transaction or statement pooling mode". Polling remains as a fallback (https://pgboss.io/api/workers). That matters for some managed Postgres hosts.
- Its tables are updated and deleted as normal. They must sit outside the record's trigger.
- `expireInSeconds` defaults to 15 minutes, and a handler that runs past it "has its batch failed". Preparation can take minutes per package, for up to three packages. So either that timeout must be raised, or preparation must be split into one job per step.

**Services.** In-process: web + PostgreSQL = 2 (breaks L3). Separate worker: 3.

### 3.11 graphile-worker 0.18.1 (Postgres job queue)

**What it would own.** Job rows, "at least once" execution, `job_key` de-duplication, and LISTEN/NOTIFY with "typically under 3ms from task schedule to execution" (https://worker.graphile.org/docs).

**Where it goes flat for L2.** If a worker is killed (`SIGKILL`, power loss), "the jobs that that worker was executing remain locked for at least 4 hours". A sweep frees them afterwards. Heartbeat-based faster recovery is a paid "Worker Pro" feature (https://github.com/graphile/worker/blob/main/website/docs/error-handling.md; https://github.com/graphile/worker/blob/main/website/docs/pro/recovery.md). A pilot waiting on a debrief after a crash could wait hours, unless our code clears `locked_at` itself. The Workflow SDK's Postgres World uses graphile-worker but adds its own stale-lock setting, `WORKFLOW_POSTGRES_JOB_LOCK_STALE_SECONDS` (https://workflow-sdk.dev/worlds/postgres). How that setting interacts with the 4-hour default is unverified.

**Otherwise** it is the same as pg-boss on L1, L4, L7 and services.

## 4. Supporting facts for R5 and R9

**R5, sign-in.**
- "The Auth.js project is now part of Better Auth" (https://authjs.dev/). `next-auth` v5 is still in beta (`5.0.0-beta.32`, npm).
- Better Auth's Google callback is `/api/auth/callback/google`. "You must configure the `baseURL` to avoid `redirect_uri_mismatch` errors", with `BETTER_AUTH_URL` as the recommended setting (https://www.better-auth.com/docs/authentication/google). That fits L6 and L7.
- A two-address allow-list can use a `before` database hook: "If the hook returns `false`, the operation will be aborted" (https://www.better-auth.com/docs/concepts/database).
- This is the same for every candidate.

**R9, the Batch API.**
- It costs 50 percent less.
- "Batches expire if processing does not complete within 24 hours." Results are "available for 29 days".
- Each request needs a `custom_id` matching `^[a-zA-Z0-9_-]{1,64}$` (https://platform.claude.com/docs/en/build-with-claude/batch-processing).
- **The five-part key must fit in 64 characters of that alphabet, or code must map it.**
- The page's metadata marks the Batch API as not ZDR-eligible ("29-day retention; async storage required").
- A batch is a wait of up to 24 hours. A job that polls, or a durable sleep, can carry it in every candidate.

## 5. Tables

Ratings: **holds**, **strains**, **fails**, **unknown**. "in-proc" means the worker runs inside the web process. "sep" means a separate worker process.

### 5.1 Against the laws

| Candidate | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 |
|---|---|---|---|---|---|---|---|---|---|
| Next.js 16.5 alone | holds: the screen is rebuilt from the record | fails: `after()` is lost on a crash | fails if work runs in `after()` or requests | holds: it stores nothing | strains: `fs` tracing may miss artifacts | strains: `.env` copied into standalone, `NEXT_PUBLIC_` inlined | holds: one image | holds for requests (drain + `deploymentId`) | neutral: depends on the Postgres host |
| create-t3-app | n/a: scaffold | n/a | n/a | n/a | n/a | holds: env-validation file | n/a | n/a | n/a |
| LangGraph.js lib + PostgresSaver | strains: the checkpoint is a second copy; rebuilding it is ours | strains: nodes re-run; nothing resumes without our code | holds (sep) / fails (in-proc) | strains: the checkpointer remembers state | holds: neutral | holds | holds | strains: rolls forward with no version mechanism; drain helps | neutral: depends on the Postgres host |
| LangGraph Agent Server | strains: as above, plus its own run store and Redis | holds: queue with background runs | holds: separate queue service | strains | holds | strains: licence key + beacon | strains: Helm/K8s advised | unknown | neutral: depends on the Postgres host |
| Workflow SDK + Postgres World | strains: step log duplicates outputs unless steps return keys | holds | strains (sep): steps run in loopback HTTP requests; fails in-proc | strains | holds | strains: silent local-World and localhost fallbacks | strains: different World on Vercel; holds on Postgres World | strains: pinned (deployment ID) means old builds run until flights end; unpinned means replay must match | neutral: depends on the Postgres host |
| Temporal | strains: history duplicates outputs | holds | holds: workers always separate | strains | holds | holds | strains: dev server ≠ production server | strains: Worker Versioning keeps old workers running; patching guards each change | neutral: depends on the Postgres host |
| DBOS Transact | strains: system DB duplicates outputs | holds for matching versions | holds (sep) / fails (in-proc) | strains | holds | holds | holds: Postgres only | strains: default hash pins, so old builds run until flights end; fixed version + `patch()` rolls forward | neutral: depends on the Postgres host |
| Inngest self-hosted | strains: also Redis/SQLite state | holds | strains: steps run inside HTTP requests | strains | holds | holds | unknown: dev vs `start` topology not read | unknown | neutral: depends on the Postgres host |
| Trigger.dev self-hosted | strains: several stores | holds | holds: separate runners | strains | holds | holds | strains: many containers | unknown | neutral: depends on the Postgres host |
| Restate | strains: separate journal store outside Postgres | holds | strains: handlers run inside requests | strains | holds | holds | unknown | unknown | neutral: depends on the Postgres host |
| pg-boss | holds: jobs hold keys | holds, by our key-first re-runs | holds (sep) / fails (in-proc) | holds | holds | holds | holds | holds: pinning is our choice | neutral: depends on the Postgres host |
| graphile-worker | holds | strains: a killed worker's jobs stay locked ≥4 h | holds (sep) / fails (in-proc) | holds | holds | holds | holds | holds: pinning is our choice | neutral: depends on the Postgres host |

**L9 does not depend on the candidate.** The record is in PostgreSQL for every candidate, so L9 depends on where PostgreSQL runs and how it is backed up. Other stores (Redis, Restate's journal, engine tables) are L1 questions. One inference, not from a source: in the laptop phase of R4, if PostgreSQL also runs on the laptop, L9 fails for every candidate until the record is replicated or moved off the laptop.

### 5.2 Against the requirements

| Candidate | R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8 | R9 |
|---|---|---|---|---|---|---|---|---|---|
| Next.js 16.5 alone | fails | fails | holds: neutral | holds: standalone or Docker | holds with Better Auth | strains: `.env` copy | strains: tracing includes needed | holds for requests | holds |
| create-t3-app | n/a | n/a | n/a | n/a | holds: Better Auth template | holds | n/a | n/a | n/a |
| LangGraph.js lib | strains: needs a host and a resumer | strains: our code resumes | holds: its tables go in their own schema | holds | n/a | holds | holds | strains | holds |
| LangGraph Agent Server | holds | holds | holds: separate schema | strains | n/a | strains | holds | unknown | holds |
| Workflow SDK + Postgres World | holds | holds | holds: own `workflow.*` schema | strains: unauthenticated flow route | n/a | strains | holds | strains: pinned means old builds keep running; unpinned means replay risk | holds: sleep or poll |
| Temporal | holds | holds | holds: own DB | strains: an extra server to secure | n/a | holds | holds | strains | holds |
| DBOS Transact | holds | holds for matching versions | holds: system DB | holds | n/a | holds | holds | strains: same cost as Workflow SDK if pinned; patching if not | holds |
| Inngest self-hosted | holds | holds | holds | strains | n/a | holds | holds | unknown | holds |
| Trigger.dev self-hosted | holds | holds | holds | strains | n/a | holds | holds | unknown | holds |
| Restate | holds | holds | holds: the record stays in Postgres | strains | n/a | holds | holds | unknown | holds |
| pg-boss | holds (sep) | holds, by our key-first re-runs | holds: own schema | holds | n/a | holds | holds | holds | holds |
| graphile-worker | holds (sep) | strains: 4-hour lock after a kill | holds | holds | n/a | holds | holds | holds | holds |

### 5.3 Services each implies

| Candidate | In-proc worker (breaks L3) | Separate worker |
|---|---|---|
| Next.js alone (no durable work) | 2: web, PG | — |
| LangGraph.js lib + a queue library | 2 | 3: web, worker, PG |
| LangGraph Agent Server | — | 5: web, API, queue, PG, Redis (+ licence) |
| Workflow SDK + Postgres World | 2 | 3 |
| Temporal | — | 4: web, worker, Temporal server, PG |
| DBOS Transact | 2 | 3 |
| Inngest self-hosted | — | 3–4: web/endpoint, Inngest, PG, (Redis) |
| Trigger.dev self-hosted | — | 6+: web, webapp, supervisor/runners, PG, Redis, ClickHouse |
| Restate | — | 3: web/endpoint, Restate, PG |
| pg-boss or graphile-worker | 2 | 3 |

## 6. Open questions

1. **The flight's shape.** Is a flight one long run that waits on the pilot, or a chain of short jobs, with the waiting kept in the record (2.4)? This decides whether a framework's "wait for a person" feature is needed at all, and how hard L8 is.
2. **L3's reading.** Does "inside a request" include a step an engine pushes over HTTP to our own endpoint? This decides Workflow SDK, Inngest and Restate (2.3).
3. **Pinned or rolled forward, and where artifacts live (L5).** If artifacts ship in the build and the engine pins by code version (DBOS's default, Workflow SDK's deployment ID, Temporal's Worker Versioning), flights are pinned in fact. Old builds must then run until each flight ends (2.2). Every engine also offers a roll-forward path (patching or unpinned replay), at the cost of keeping workflow code compatible with old runs.
4. **Engine memory versus L1/L4.** With any durable engine, steps must return record keys, not outputs. That leaves the engine's step memory redundant. Is a second durable log acceptable if it holds only pointers (2.1)?
5. **The Batch API key.** How the five-part key maps to a 64-character `custom_id` (section 4).
6. **What resumes LangGraph threads.** If LangGraph stays, what finds and resumes unfinished threads after a crash: a queue, our own scan of the record, or the Agent Server?

## 7. Not verified

- Whether the LangGraph Agent Server licence is free for self-hosting, and whether the standalone server runs JS graphs.
- How LangGraph checkpoints behave when node names or the state shape change between versions.
- How deploys treat runs in progress for Trigger.dev, Inngest and Restate.
- The full Additional Use Grant of Restate's BSL 1.1.
- Temporal's event-history size limits for a long flight.
- The names of DBOS's system tables, and whether they share a database with the record.
- Whether Inngest needs external Redis alongside Postgres for durability. Its `connect` transport.
- pg-boss's recovery path for jobs held by a process that died, beyond `expireInSeconds` and heartbeats.
- How `WORKFLOW_POSTGRES_JOB_LOCK_STALE_SECONDS` interacts with graphile-worker's 4-hour lock. (The source has `DEFAULT_RUN_LEASE_LOCK_STALE_SECONDS = 300` in `packages/world-postgres/src/job-lease.ts`. Its exact effect was not traced.)
- That a Workflow SDK worker instance serves the flow route over loopback. This comes from reading `queue.ts`, not from a document.
- Whether Trigger.dev self-hosting also needs a container registry and object storage.
- HTTPS on the laptop (R4) for any candidate.
- Only one full-stack framework, Next.js, was researched. Others (for example a plain Node server with a separate front end) were not.
