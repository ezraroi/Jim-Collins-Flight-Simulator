# Research: how a release carries what the application reads, and keeps an open flight sound across a deploy

Research for "The stack and the deployment" (#57). Brief: `tC.md`.
Inputs: that brief and public primary sources only. No repository document was read.
All sources were read on 2026-12-06. Each claim cites a source as [Sn]. The list is at the end.

Scope notes:
- The brief names "the alternatives research A finds". I did not have research A. I cover Next.js, and a plain Node.js server run from a container, as the general alternative. Other frameworks are not covered.
- "Unverified" marks a claim I could not confirm from a primary source.

---

## 1. How a build carries data files

### 1.1 What Next.js file tracing does

- During `next build`, Next.js uses `@vercel/nft` to statically analyze `import`, `require` and `fs` usage, to find every file a page might load [S1].
- `output: 'standalone'` copies only the traced files into `.next/standalone`, including the needed parts of `node_modules` [S1].
- The standalone `server.js` does not copy `public` or `.next/static`. You copy them yourself, or a CDN serves them [S1].
- The official Docker example copies three things into its final image: `public`, `.next/standalone` and `.next/static` [S3].
- When tracing misses a file, `outputFileTracingIncludes` adds it. Its keys are route globs. Its values are file globs from the project root. A `'/*'` key targets all routes [S1].
- Includes and excludes apply only to server traces. Edge Runtime routes and fully static pages are not affected [S1].
- In a monorepo, files outside the project folder are left out unless `outputFileTracingRoot` points higher [S1].

### 1.2 What tracing keeps and what it drops

From the `@vercel/nft` source (`src/analyze.ts`) [S2]:
- It recognises `fs` calls such as `readFile`, `readFileSync`, `stat`, `existsSync`, and the directory reads `readdir` and `readdirSync`.
- It evaluates the first argument of such a call. A `path.join(__dirname, ...)` call that evaluates to an absolute path emits that file.
- `import.meta.url`, `import.meta.dirname` and `import.meta.filename` are treated as known starting points.
- `process.cwd()` returns the build's working directory. It does not emit a file by itself. It counts only inside a `path` call that does.
- When an argument cannot be evaluated, the analyzer returns `undefined` and emits nothing. **The file is dropped without a warning.** I found no warning in the code.
- When part of a path is unknown (a "wildcard", for example `__dirname + '/dir/' + name`), it globs the whole directory before the unknown part. I found no cap on the size or count of such globs.
- `readdirSync(__dirname)` is special-cased to emit the whole directory tree.
- The globs skip `node_modules`, `__dirname` itself, the working directory, and directories above `__dirname`.
- Whether `new URL('./x.json', import.meta.url)` resolves depends on a helper (`static-eval`) I did not read. **Unverified.**

The nft README confirms the switches: `emitGlobs` ("whether to glob any analysis like __dirname + '/dir/'"), `computeFileReferences` and `evaluatePureExpressions`. It says `process.cwd()`-based paths depend on the `processCwd` option [S2a].

### 1.3 What this means for the two kinds of data file

These are inferences from [S1], [S2] and [S2a]. They are not vendor statements.

**The Markdown prompts and rules, read at run time.**
- If code builds each path from a literal, tracing keeps the file.
- If code picks the file from a variable (a component name, a version), the path is partly unknown. Tracing then globs the folder, or drops the file if nothing in the path can be evaluated.
- So whether the Markdown ships depends on how the reading code is written. That is fragile: a refactor can drop a file with no error at build time. The error appears only when the deployed server reads the file.
- `outputFileTracingIncludes` with `'/*': ['authored/**/*']` (any folder name) removes that fragility. It names the folder in configuration instead of relying on analysis [S1].

**The 2.8 MB JSON corpus, read through paths relative to a source file.**
- A static `import` of a JSON file puts it in the module graph, which tracing follows [S1].
- A `readFile` relative to the source file depends on `__dirname` or `import.meta.url` at run time. In the bundled server output, the source file no longer sits where it sat in the repository.
- Vercel's own guide says: use `process.cwd()` to find the function's directory, not `__dirname` [S4]. It does not say why. That `__dirname` points somewhere else after bundling is my inference. **Unverified** from a Next.js page.
- Next.js docs page on reading files at run time: I did not find one on nextjs.org. **Unverified.**

### 1.4 The alternative: a container image that copies the files

- A Dockerfile `COPY` "copies new files or directories from `<src>` and adds them to the filesystem of the image" [S5].
- If the image copies the authored folder whole, nothing depends on tracing. The image holds exactly what `COPY` put in it.
- A plain Node.js server (no bundler) run in such an image reads files from the same relative paths as on the laptop. This is an inference from [S5]; I did not test it.
- Next.js standalone output in a container still traces. The image holds only what tracing kept, plus what the Dockerfile copies besides [S1], [S3]. Copying the authored folder explicitly in the Dockerfile works alongside tracing.

### 1.5 Environment files in the build (R6, L6)

- When `next build` loads `.env` or `.env.production`, standalone output includes a copy in `.next/standalone`. `server.js` uses them as defaults [S1].
- The docs advise keeping only non-secret defaults there. They advise giving secrets as environment variables at start. The Docker example leaves `.env` out with `.dockerignore` [S1].
- `NEXT_PUBLIC_` variables are inlined into the browser bundle at build time [S6]. Anything inlined there is fixed per build, not per release.
- Server code reads `process.env` at run time during dynamic rendering. So one image can be promoted through several environments [S6].

---

## 2. The same build on a laptop and in the cloud (L7)

- A multi-platform image holds "a manifest list, pointing to multiple manifests", one per platform. Docker picks the variant for the host's architecture when it pulls [S7].
- You choose targets with `--platform`, for example `linux/amd64,linux/arm64`. QEMU emulation works but "can be much slower than native builds" [S7].
- **The point for L7:** an Apple-silicon laptop is arm64. Many cloud hosts are amd64. One multi-platform image is one tag, but it holds two builds. "The same build" is exact only for the same digest on the same architecture. The default platform when `--platform` is omitted is not stated on that page. **Unverified.**
- Native packages are a second L7 risk. Next.js lists native packages such as `sharp` and `aws-crt` among tracing includes [S1]. sharp's package managers "automatically select prebuilt binaries for the current OS platform and CPU architecture" at install time [S48]. So a standalone folder built on an arm64 Mac may carry binaries that do not run on an amd64 Linux host. That last step is my inference. Building inside the target image avoids it.
- An image can be named by digest: `FROM <image>@<digest>` [S5]. A digest "uniquely identifies content by taking a collision-resistant hash of the bytes" [S8]. Running by digest is how one confirms the laptop and the cloud run the same bytes.
- Next.js: "The same build should be used and boot up multiple containers." If you rebuild per environment, set `generateBuildId` so the build ID matches [S6].
- Next.js generates a Server Functions encryption key per build. Multiple instances must share it, through `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, or a Server Function from one instance fails on another [S6].
- Next.js caches on the local disk of each instance by default. Several instances or ephemeral hosts need a shared cache handler [S6]. Under L1 that cache can be lost; this matters only for speed.
- Shutdown: Next.js finishes in-flight requests and pending `after()` callbacks on `SIGTERM`. The docs suggest a 10–30 second drain. "Callbacks that are still running when the drain period ends are lost" [S6].
- Cloud Run, as one example host, sends `SIGTERM` and gives 10 seconds before shutdown [S9].
- So any work inside a request or an `after()` callback dies within seconds of a deploy. This matches L3: long work must not live in a request.

---

## 3. Keeping an open flight sound across a deploy: the patterns

The tension (from the brief): a flight starts on prompt version N. Version N+1 is deployed. The flight is either **pinned** (keeps N) or **rolled forward** (moves to N+1, and the stamp shows the switch).

There are two separate questions. Vendors answer them in different places:
- **(a) Which code runs the flight's next step?** The old build or the new build.
- **(b) Which artifact version does that code read?** N or N+1.

Pinning can be done at (a), by keeping old builds alive, or at (b), by one build that can still read N.

### 3.1 Pinned, by keeping the old build running

How vendors do it:
- **Temporal Worker Versioning.** "A Pinned Workflow is guaranteed to complete on a single Worker Deployment Version." When a new version becomes current, pinned workflows stay. The old version moves to "Draining" while pinned workflows are open, and is "Drained" only when all close [S10].
- **Trigger.dev.** "When a task run starts it is locked to the latest version of the code". "Once locked it won't change versions, even if you deploy new versions." Retries stay on the original version. To use new code you replay, which starts a new run [S11].
- **Vercel Skew Protection.** It routes a browser's framework requests to the deployment that served the page. It does not pin full-page loads, which go to the newest deployment. With Next.js it pins only framework-managed requests; your own `fetch()` calls go to the newest deployment unless you set the `__vdpl` cookie [S12].
- Vercel's pin lasts only while the deployment is younger than "Maximum Age". The default is 12 hours on Pro and one day on Enterprise, counted from when the deployment was created. It cannot exceed the deployment retention policy [S12].
- Vercel's pin applies to browser requests. It does not move background work. That is my reading of [S12]; the page describes only requests.
- **Cloudflare Workers.** "Version affinity" sends requests with the same key to the same version, "while the deployment configuration stays the same". Only the last 100 uploaded versions can be in a gradual deployment. Only one version of each Durable Object runs at a time [S13].
- **Next.js self-hosted.** `deploymentId` detects skew. On a mismatch, Next.js does a full page reload to the new deployment [S6]. This is a roll forward of the screen, not a pin.

Costs under L5:
- Each build carries its own artifacts. Nothing extra is needed: version N lives in build N.

Costs under L8:
- Old builds must keep running until every flight on them ends. Flights have no end date. So an old build may run for days or weeks.
- With several builds live, something must route each flight's work to the right build. For a browser this is a cookie or header [S12]. For background work it is a per-version queue or worker pool, as in Temporal [S10]. Our design would have to supply that routing.
- A security fix in build N+1 does not reach flights on build N. Vercel names this risk and offers a threshold that cuts old deployments off [S12]. Cutting them off breaks the pin.
- Vendor time limits (Vercel's maximum age, Cloudflare's 100 versions) are shorter or narrower than a flight's possible life [S12], [S13].
- Under L2, an old build may need to restart after a crash, days after it was replaced. It must still be deployable then.

Where it has force: a flight sees one consistent set of code and artifacts. Its stamps never change mid-flight.
Where it goes flat: the flight has no turn cap and no time limit. "Keep the old build until the flight ends" has no bound. Every vendor mechanism I found has a bound.

### 3.2 Pinned, by one build that still holds old artifact versions

The flight's record says "N". The new build can still read N.

Two ways:
- **Every version kept in the build.** The artifact tree only grows. Build N+1 contains N and N+1. Code reads the version the flight is stamped with.
- **Content-addressed artifacts.** Each artifact version is stored under a hash of its bytes. Git works this way: objects are "named with the SHA-1 checksum of the content and its header" [S14]. OCI images do the same with digests [S8]. A flight's stamp would hold the hash; the build resolves it.

Costs under L5:
- All versions ship in every build. The build grows with each version. For Markdown prompts this is small. For the 2.8 MB corpus, every changed version adds up to 2.8 MB. I did not measure this.
- Nothing is read from outside the release. L5 holds plainly.

Costs under L8:
- One build runs. No routing by flight. Deploys do not wait.
- The new code must still be able to run with old artifacts. If N+1 changed a schema the code depends on, the code must handle both. This is the same burden Temporal places on Auto-Upgrade workflows, which "need to be kept replay-safe manually" [S10].

Where it has force: L8 with no old processes; the pin holds as long as the version is kept.
Where it goes flat: it pins artifacts, not code. A change to code that assembles the context still reaches open flights. So it is a partial pin.

Version number in a header versus a content hash (inference from [S8], [S14] and the brief):
- The brief says each Markdown artifact carries a version in its header. A person assigns that number. Two different texts can carry the same number unless something checks. A stamp of "N" then does not prove which text was used.
- A content hash is computed from the bytes. Two different texts cannot share one in practice [S8]. A stamp holding the hash names the exact text.
- Cost of the header number: it needs a check (for example in the build) that a changed file got a new number. Benefit: it is readable, and it orders versions.
- Cost of the hash: it is not readable and has no order. Benefit: it cannot drift from the content, so it serves L5 and the stamping principle without a separate check.
- The two can sit together: a readable number for people and a hash in the stamp.

### 3.3 Rolled forward

- **Temporal Auto-Upgrade.** Workflows "move to the latest Worker Deployment Version automatically", and must be kept replay-safe with patching [S10].
- **Inngest.** "When a run resumes, Inngest uses the current code and reuses results from completed steps whose IDs still match." A completed step returns its saved result; a step not yet run uses the new code [S15].
- Inngest's advice for changes that open runs cannot take: create a new function ID, and "keep the original function deployed until its runs finish" [S15]. So even the roll-forward vendor falls back to pinning for breaking changes.
- **Langfuse labels.** Fetching by label (for example `production`) gets whichever version holds the label now [S16]. Code that asks for a label at each step rolls forward.
- Anthropic model IDs: "Every Claude model ID is a pinned snapshot". Current models list a retirement date, for example "Not sooner than September 22, 2027" [S17]. So the model a flight started on can be retired before the flight ends. A flight cannot be pinned to a model forever. Something must roll forward at some point.

Costs under L5:
- Only the current versions ship. L5 holds plainly.

Costs under L8:
- Deploys never wait. One build runs.
- An open flight changes behaviour mid-flight. The stamps show it, but the flight is no longer one consistent sample.
- The new code must read records written by the old code. The Inngest pattern needs stable step keys for this [S15]. The brief's five-part key plays the same role; whether it is stable across versions depends on what the five parts are. **Not checked**: the brief does not list them.

Where it has force: L8 at no cost; no old process; no growing build.
Where it goes flat: what counts as one flight's evidence. A flight that changes prompt mid-way mixes two conditions.

### 3.4 A versioned store outside the build

- **Langfuse** gives each prompt version a version ID. Labels such as `production` and `latest` point at versions. Code can fetch a fixed version number or a label. Labels can be moved, which is how rollback works [S16].
- If no version holds the requested label, the request fails with 404; "Langfuse never silently falls back" [S16].
- The SDK caches prompts client-side, 60 seconds by default, and serves stale prompts while it refetches. A fallback prompt can cover an outage [S18].
- The page does not say whether a version, once created, can be edited. **Unverified.**

Costs under L5:
- L5 allows "a versioned store the release attaches". The store is then a backing service under L6, set by configuration.
- What a release reads now depends on the store's contents, not only on the build. Two releases with the same build can read different prompts if a label moved. Fetching by fixed version number avoids this.
- The store needs its own survival story under L9. If the store is lost, the record still names versions it can no longer resolve.
- The store's fallback prompt lives in the build. If used, the release runs on a version the store did not serve [S18].

Costs under L8:
- Pinning is cheap: fetch the version number in the flight's stamp. One build runs.
- Rolling forward is cheap: fetch the label.
- Either way, code must still handle the artifact shape it gets, as in 3.2 and 3.3.

Where it has force: it separates "deploy code" from "change a prompt". Pin and roll forward become a choice per call.
Where it goes flat: a third place holds state the record depends on. That pulls against L1 ("the flight record is the only state that matters") unless the full assembled context is kept in the record. The brief says it is kept. So the record alone can show what was sent, even if the store is lost. It cannot re-assemble the next turn without the store.

### 3.5 The record as the pin

This pattern follows from the brief's own principle, not from a vendor. I list it because the brief keeps "the full assembled context of every call".
- The record already holds the context sent on every earlier turn. A flight's system prompt and rules, as sent at turn 1, are in the record.
- Code could re-use the stored prompt text for later turns instead of reading the artifact again. That pins the flight to N with no old build and no old artifact in the new build.
- Cost: the code must know which parts of a stored context to re-use and which to rebuild. Any code change in assembly still reaches the flight.
- I found no vendor documentation for this pattern. It is my inference. **Unverified as an established pattern.**

---

## 4. Managed PostgreSQL: triggers (R3) and survival (L9)

### 4.1 What PostgreSQL itself allows

- To create a trigger, a role needs the `TRIGGER` privilege on the table and `EXECUTE` on the trigger function [S19].
- Triggers can fire on `TRUNCATE`, "though only `FOR EACH STATEMENT`" [S19]. A row-level trigger on `UPDATE` and `DELETE` does not stop `TRUNCATE`.
- A `BEFORE` row trigger can return null to skip the row. Any trigger can "abort the entire operation by raising an error" [S20].
- "You must own the table to use `ALTER TABLE`." `ALTER TABLE ... DISABLE TRIGGER` stops a trigger firing [S21]. So the table's owner can switch the guard off.
- Setting `session_replication_role` to `replica` stops ordinary triggers firing. Only superusers and roles with the right `SET` privilege can change it [S22].
- Only superusers can create event triggers (triggers on DDL such as `DROP TABLE`) [S23].
- The owner holds all privileges by default. The right to modify or destroy an object "is inherent in being the object's owner, and cannot be granted or revoked" [S24].
- Privileges are a second guard: `UPDATE`, `DELETE` and `TRUNCATE` are separate grants [S24]. A role without them cannot change rows, with or without a trigger.

What follows for R3 (inference from [S19]–[S24]):
- "The database refuses updates and deletes" holds only if the application connects as a role that does **not** own the record table. The owner can disable the trigger or drop the table.
- A full guard has three parts: a row-level trigger on `UPDATE` and `DELETE`, a statement-level trigger on `TRUNCATE`, and an application role that is not the owner.
- Revoking `UPDATE`, `DELETE` and `TRUNCATE` from the application role refuses the same writes through privileges alone. It needs no trigger.
- Neither guard stops the owner or a superuser. On a managed service, the provider's operators hold the real superuser.

### 4.2 Each service

**Amazon RDS for PostgreSQL**
- The first user is a member of `rds_superuser`. It is created `NOSUPERUSER`: "you can't connect using the PostgreSQL superuser account" [S25].
- Ordinary triggers: the AWS pages I read state no restriction. PostgreSQL's own rules apply: the table owner, or a role with the `TRIGGER` privilege, can create one [S19].
- Event triggers: AWS DMS docs say "An account with the `rds_superuser` role is needed only for initial database setup, to create the AWS DMS helper objects and event triggers", and show `CREATE EVENT TRIGGER` run by such an account [S26].
- Backups: retention 0 to 35 days; 0 turns automated backups off [S27]. You can restore to any point in the retention period. Transaction logs go to S3 every five minutes. A restore creates a new instance [S28].
- On delete: automated backups are deleted with the instance unless you choose "Retain automated backups". Final and manual snapshots survive deletion [S29].

**Google Cloud SQL for PostgreSQL**
- `cloudsqlsuperuser` has "limited superuser privileges". It can create event triggers. It does not have the `SUPERUSER` attribute [S30]. The page states no restriction on ordinary triggers; PostgreSQL's rules apply [S19].
- PITR log retention: Enterprise Plus 1 to 35 days, default 14. Enterprise 1 to 7 days, default 7. PITR is on by default for Enterprise Plus. For Enterprise it is on by default only when created in the console [S31].
- A PITR "always creates a new instance" [S32].
- On delete: retained backups "become independent of your instance and are stored at the project level". A final backup can be taken before deletion and is kept 30 days by default. Automated backups are deleted one per day after deletion [S33].

**Azure Database for PostgreSQL Flexible Server**
- Retention 7 (default) to 35 days. Restore to any point in that window. RPO up to five minutes. A restore always creates a new server [S34].
- On delete, the docs disagree. The backup page's FAQ says all backups "are also deleted and can't be recovered" [S34]. The same page, and a how-to page, say a deleted server's backup is kept five days and can be restored, though "it isn't always guaranteed" [S34], [S35].
- Backup immutability (Preview) keeps backups for the retention period even if the server is deleted [S34].
- Long-term retention to 10 years is offered through Azure Backup, in a separate vault [S34].
- Ordinary triggers: the limits page says Flexible Server "supports all the features of the PostgreSQL engine" [S47]. It does not name triggers. PostgreSQL's rules apply [S19].
- Event triggers: I found no official page. Community answers on Microsoft Q&A say they are not supported. **Unverified** from official docs.

**Neon**
- Neon gives `neon_superuser` in place of a real superuser. "You can't connect using the Postgres superuser account" [S36].
- `neon_superuser` can `CREATE EVENT TRIGGER` [S36]. Roles created with SQL do not get `neon_superuser` [S37].
- Ordinary triggers: the Neon pages I read state no restriction. PostgreSQL's rules apply [S19].
- Restore window (history): Free 6 hours (capped at 1 GB), Launch 1 to 7 days, Scale 1 to 30 days [S38].
- On delete: a deleted project can be recovered for 7 days, with its branches and snapshots. Then deletion is permanent [S39].
- Local: Neon Local "is a proxy service that creates a local interface to your Neon cloud database". It needs a Neon API key and project ID [S40]. It is not a local Postgres.
- Versions: Postgres 14 to 19 supported; 18 is the default [S41].

**Supabase**
- Users create ordinary triggers; the docs show `CREATE TRIGGER` examples [S42].
- Event triggers: the `postgres` user can create them through the Supautils extension [S43].
- Backups: Pro 7 days, Team 14 days, Enterprise up to 30 days of daily backups. Free projects get no automatic daily backups; Supabase advises Free users to export their data [S44].
- PITR is a paid add-on on Pro, Team and Enterprise. Options are 7, 14 or 28 days, about $100, $200 or $400 a month. Worst-case RPO is two minutes. With PITR on, daily backups stop [S44].
- On delete: "we permanently remove all associated data, including any backups stored in S3". It is irreversible [S44].
- Local: the Supabase CLI runs a local stack with "a local Postgres database, Auth, Storage, and other Supabase features". `supabase start` needs a Docker-compatible container manager [S45]. Whether the local Postgres version matches the hosted one: not stated. **Unverified.**

**Render Postgres**
- PITR only on paid plans: Hobby 3 days, Pro or higher 7 days. Free databases get no recovery [S46].
- Logical backups can be exported; Render keeps them seven days [S46].
- On delete: not stated. **Unverified.**
- Triggers: not checked. **Unverified.**

### 4.3 What L9 asks of every service

L9: "The record survives the loss of any host."
- Every service above keeps its backups inside the same provider account. On Supabase and on Azure (per its FAQ), deleting the database deletes them [S44], [S34]. On RDS, it depends on a setting at deletion time [S29]. Neon allows 7 days to undo [S39].
- So surviving "any host" includes surviving the provider account. That needs a copy outside it, such as a logical dump with `pg_dump`. Azure names `pg_dump` as the way to get backups out [S34]. Render offers exportable logical backups [S46].
- This is an inference about L9's scope. The laws do not say whether "host" includes the database provider.

### 4.4 Running locally the same (L7)

- RDS, Cloud SQL, Azure and Render have no local version in the docs I read. Locally one runs community PostgreSQL. Matching the major version is in the owner's hands. Extension differences: **not checked.**
- Neon's local tool proxies to the cloud [S40]. A laptop on Neon is not on the same architecture offline.
- Supabase has a local stack [S45].
- In every case, managed roles (`rds_superuser`, `cloudsqlsuperuser`, `neon_superuser`) do not exist on a local server. Local Postgres gives a real superuser. A trigger guard tested locally as superuser does not prove the cloud role setup. The owner-versus-application-role split must be set up the same way on both.

---

## 5. Tables

### Table 1. Ways a release carries data files × L5, L7

| Way | L5: everything read ships with the release | L7: same build on laptop and cloud |
|---|---|---|
| Next.js tracing only (no includes) | Holds only for files whose paths nft can evaluate. Others are dropped silently [S1], [S2]. | Holds if the same standalone output is copied. `public` and `.next/static` must be copied by hand [S1]. |
| Next.js tracing + `outputFileTracingIncludes` for the authored folder | Holds: the folder is named in configuration [S1]. | As above. |
| Static `import` of JSON | Holds: the file is in the module graph [S1]. The corpus becomes part of the server code. | Holds. |
| `readFile` relative to the source file (`__dirname`, `import.meta.url`) | At risk: Vercel advises `process.cwd()` instead [S4]. Whether the path holds after bundling is unverified. | At risk for the same reason. |
| Container image that `COPY`s the authored folder | Holds: the image holds what `COPY` put in [S5]. | Holds per architecture. Laptop arm64 and cloud amd64 need a multi-platform image; the same tag is then two builds [S7]. Same digest = same bytes [S8]. |
| Standalone folder built on the laptop, copied to a cloud host | Holds for traced files [S1]. | At risk: standalone copies `node_modules` [S1], and native packages install binaries for the build machine's OS and CPU (sharp: [S48]). Building inside the target image avoids this. |
| Versioned store outside the build (e.g. Langfuse) | Holds if the release attaches the store by configuration (L6). A moved label changes what the same build reads [S16]. | Holds if the laptop attaches the same store. Needs network. |

### Table 2. Version patterns × L1, L5, L8

| Pattern | L1: the record is the only state that matters | L5: what is read ships with the release | L8: deploys never wait or break flights |
|---|---|---|---|
| Pinned by keeping old builds running (Temporal Pinned [S10], Trigger.dev [S11], Vercel skew [S12]) | Adds state outside the record: which build serves which flight. Must be rebuildable from the record's stamps. | Holds: each build carries its own artifacts. | Does not wait. Breaks if the old build is cut off by a time limit (Vercel 12 h default [S12]) or a security fix. Old builds may run for weeks. |
| Pinned by keeping every version in one build (growing tree, or content-addressed [S8], [S14]) | Holds: the stamp in the record names the version. | Holds. Build grows with each version. | Does not wait. Pins artifacts, not code; code changes still reach open flights. |
| Rolled forward (Temporal Auto-Upgrade [S10], Inngest [S15]) | Holds, if step keys are stable across versions [S15]. | Holds: only current versions ship. | Does not wait. "Break" depends on whether a mid-flight switch counts as breaking. Inngest still pins for breaking changes [S15]. |
| Versioned store outside the build, fetched by version (pin) or label (roll forward) [S16], [S18] | Adds a third holder of state. The record keeps the full context, so past turns are safe; next turns need the store. | Holds only as "a versioned store the release attaches". | Does not wait. Store outage covered by SDK cache and a fallback prompt [S18]. |
| Record as the pin (re-use stored context) — my inference, no vendor source | The pin is held in the record itself. | Holds. | Does not wait. Pins text sent, not code. |
| Model ID (any pattern) | — | — | Model snapshots have retirement dates [S17]. A flight cannot stay on one model forever. |

### Table 3. Managed PostgreSQL × triggers / backups and PITR (L9) / runs locally the same (L7)

| Service | Ordinary triggers (R3) | Event triggers | Backups and PITR (L9) | Backups after deleting the database | Runs locally the same (L7) |
|---|---|---|---|---|---|
| Amazon RDS | No restriction found; PostgreSQL rules apply (owner or `TRIGGER` privilege) [S19]. | Yes, `rds_superuser`, per DMS docs [S26]. | 0–35 days; any point in window; logs to S3 every 5 min [S27], [S28]. | Deleted unless "Retain automated backups" chosen; snapshots survive [S29]. | No local RDS. Community Postgres; roles differ [S25]. |
| Google Cloud SQL | No restriction found; PostgreSQL rules apply [S19]. | Yes, `cloudsqlsuperuser` [S30]. | PITR 1–7 days (Enterprise), 1–35 (Enterprise Plus) [S31]. | Retained backups kept at project level; final backup 30 days [S33]. | No local Cloud SQL. Community Postgres. |
| Azure Flexible Server | "Supports all the features of the PostgreSQL engine" [S47]; triggers not named. PostgreSQL rules apply [S19]. | Community answers say no. **Unverified.** | 7–35 days; RPO up to 5 min [S34]. | Docs conflict: "deleted and can't be recovered" vs 5-day restore [S34], [S35]. Immutability (Preview) keeps them [S34]. | No local Azure. Community Postgres. |
| Neon | No restriction found; PostgreSQL rules apply [S19]. | Yes, `neon_superuser` [S36]. | History 6 h (Free), up to 7 days (Launch), up to 30 days (Scale) [S38]. | Project recoverable 7 days, then permanent [S39]. | No. Neon Local proxies to the cloud [S40]. |
| Supabase | Yes, documented [S42]. | Yes, `postgres` via Supautils [S43]. | Daily: 7/14/30 days by plan; none on Free. PITR add-on 7/14/28 days, paid [S44]. | Permanently removed, including backups [S44]. | Local stack via CLI [S45]. Version match unverified. |
| Render | **Unverified.** | **Unverified.** | PITR 3 days (Hobby), 7 days (Pro+); none on Free [S46]. | **Unverified.** | No local Render. Community Postgres. |

On every row: R3's guard holds only when the application's role does not own the record table [S21], [S24].

---

## 6. What I could not verify

- Why `__dirname`-relative reads fail after Next.js bundles server code. Vercel advises `process.cwd()` but gives no reason [S4].
- Whether nft resolves `new URL(..., import.meta.url)` [S2].
- A nextjs.org page on reading files at run time. I did not find one.
- Docker's default build platform when `--platform` is omitted [S7].
- Whether Langfuse prompt versions are immutable [S16].
- Ordinary triggers on RDS, Cloud SQL, Neon and Azure: no vendor page names them. I found no restriction, and PostgreSQL's rules apply. No service I checked was found to forbid them.
- Azure: event triggers; the conflict over backups after deletion.
- Render: triggers; backups after deletion.
- Supabase: whether the local Postgres version matches the hosted project.
- Extension parity between each managed service and community PostgreSQL.
- Frameworks other than Next.js ("the alternatives research A finds").
- Section 3.5 ("record as the pin") is my inference, with no vendor source.

---

## Sources (all read 2026-12-06)

- [S1] Next.js, `output` (file tracing, standalone, includes/excludes, env files). https://nextjs.org/docs/app/api-reference/config/next-config-js/output (page lastUpdated 2026-12-01)
- [S2] `@vercel/nft` source, `src/analyze.ts`. https://raw.githubusercontent.com/vercel/nft/main/src/analyze.ts
- [S2a] `@vercel/nft` README. https://github.com/vercel/nft
- [S3] Next.js `with-docker` example Dockerfile. https://raw.githubusercontent.com/vercel/next.js/canary/examples/with-docker/Dockerfile
- [S4] Vercel KB, "How can I use files in Vercel Functions?". https://vercel.com/kb/guide/how-can-i-use-files-in-serverless-functions
- [S5] Dockerfile reference (`COPY`, `FROM ...@<digest>`). https://docs.docker.com/reference/dockerfile/
- [S6] Next.js, "How to self-host your Next.js application". https://nextjs.org/docs/app/guides/self-hosting (page lastUpdated 2026-12-03)
- [S7] Docker, "Multi-platform builds". https://docs.docker.com/build/building/multi-platform/
- [S8] OCI Image Spec, Descriptors (digests). https://github.com/opencontainers/image-spec/blob/main/descriptor.md
- [S9] Cloud Run container runtime contract. https://docs.cloud.google.com/run/docs/container-contract
- [S10] Temporal, Worker Versioning. https://docs.temporal.io/worker-versioning
- [S11] Trigger.dev, Versioning. https://trigger.dev/docs/versioning
- [S12] Vercel, Skew Protection. https://vercel.com/docs/skew-protection (last_updated 2026-09-16)
- [S13] Cloudflare Workers, Gradual deployments. https://developers.cloudflare.com/workers/configuration/versions-and-deployments/gradual-deployments/
- [S14] Pro Git, "Git Internals – Git Objects". https://git-scm.com/book/en/v2/Git-Internals-Git-Objects
- [S15] Inngest, Versioning. https://www.inngest.com/docs/learn/versioning
- [S16] Langfuse, Prompt version control. https://langfuse.com/docs/prompt-management/features/prompt-version-control
- [S17] Anthropic, Models overview. https://platform.claude.com/docs/en/about-claude/models/overview
- [S18] Langfuse, Prompt caching. https://langfuse.com/docs/prompt-management/features/caching
- [S19] PostgreSQL 19, CREATE TRIGGER. https://www.postgresql.org/docs/current/sql-createtrigger.html
- [S20] PostgreSQL 19, PL/pgSQL trigger functions. https://www.postgresql.org/docs/current/plpgsql-trigger.html
- [S21] PostgreSQL 19, ALTER TABLE. https://www.postgresql.org/docs/current/sql-altertable.html
- [S22] PostgreSQL 19, Client connection defaults (`session_replication_role`). https://www.postgresql.org/docs/current/runtime-config-client.html
- [S23] PostgreSQL 19, CREATE EVENT TRIGGER. https://www.postgresql.org/docs/current/sql-createeventtrigger.html
- [S24] PostgreSQL 19, Privileges. https://www.postgresql.org/docs/current/ddl-priv.html
- [S25] AWS, Understanding the rds_superuser role. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Appendix.PostgreSQL.CommonDBATasks.Roles.rds_superuser.html
- [S26] AWS DMS, Using a PostgreSQL database as a source. https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Source.PostgreSQL.html
- [S27] AWS RDS, Backup retention period. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html
- [S28] AWS RDS, Restoring a DB instance to a specified time. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html
- [S29] AWS RDS, Introduction to backups. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html
- [S30] Google Cloud SQL, PostgreSQL users. https://docs.cloud.google.com/sql/docs/postgres/users
- [S31] Google Cloud SQL, Configure PITR. https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/configure-pitr
- [S32] Google Cloud SQL, PITR. https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/pitr
- [S33] Google Cloud SQL, Backups. https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/backups
- [S34] Microsoft, Backup and restore in Azure Database for PostgreSQL Flexible Server. https://learn.microsoft.com/en-us/azure/postgresql/flexible-server/concepts-backup-restore (ms.date 2026-11-16)
- [S35] Microsoft, Restore a deleted server. https://learn.microsoft.com/en-us/azure/postgresql/backup-restore/how-to-restore-dropped-server
- [S36] Neon, Manage roles. https://neon.com/docs/manage/roles
- [S37] Neon, Database access. https://neon.com/docs/manage/database-access
- [S38] Neon, Restore window. https://neon.com/docs/introduction/restore-window
- [S39] Neon, Manage projects. https://neon.com/docs/manage/projects
- [S40] Neon, Neon Local. https://neon.com/docs/local/neon-local
- [S41] Neon, Postgres compatibility. https://neon.com/docs/reference/compatibility
- [S42] Supabase, Postgres triggers. https://supabase.com/docs/guides/database/postgres/triggers
- [S43] Supabase, Event triggers. https://supabase.com/docs/guides/database/postgres/event-triggers
- [S44] Supabase, Database backups. https://supabase.com/docs/guides/platform/backups
- [S45] Supabase, Local development. https://supabase.com/docs/guides/local-development
- [S46] Render, Postgres recovery and backups. https://render.com/docs/postgresql-backups
- [S47] Microsoft, Limits in Azure Database for PostgreSQL flexible server. https://learn.microsoft.com/en-us/azure/postgresql/flexible-server/concepts-limits (ms.date 2026-07-08)
- [S48] sharp, Installation. https://sharp.pixelplumbing.com/install
