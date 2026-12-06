# Starters for the application: what exists, and how each stands against the chosen stack and the laws

Research for "The stack and the deployment" (#57), part of #31.
All sources read on 2026-12-06. Each fact cites the URL it came from.
Star counts and dates come from the GitHub REST API (`https://api.github.com/repos/<owner>/<repo>`, `/releases`, `/commits`).
Versions and dates come from the npm registry (`https://registry.npmjs.org/<pkg>`).
Weekly downloads come from `https://api.npmjs.org/downloads/point/last-week/<pkg>`, for the week 2026-11-29 to 2026-12-05.
No final choice is recommended here.

## The reference point: current versions

- Next.js `latest` on npm is **16.5.0**, published 2026-12-02. Canary is 16.6.0-canary.5. ([npm: next](https://registry.npmjs.org/next))
- `drizzle-orm` `latest` is **0.45.4** (2026-10-08). A 1.0 line is at `1.0.0-rc.6` under the `rc` tag. ([npm: drizzle-orm](https://registry.npmjs.org/drizzle-orm))
- `pg-boss` `latest` is **12.41.0** (2026-12-04), 5,815,498 downloads in the week. ([npm: pg-boss](https://registry.npmjs.org/pg-boss))
- `@t3-oss/env-nextjs` `latest` is **0.13.11** (2026-03-22). ([npm](https://registry.npmjs.org/@t3-oss/env-nextjs))
- `@anthropic-ai/sdk` `latest` is **1.17.0**. ([npm](https://registry.npmjs.org/@anthropic-ai/sdk))

## 1. `create-next-app` (the baseline)

**What it generates.** A Next.js app from a default template or from any example. ([docs, lastUpdated 2026-12-04](https://nextjs.org/docs/app/api-reference/cli/create-next-app))
- "Recommended defaults": TypeScript, ESLint, no React Compiler, Tailwind CSS, no `src/`, Cache Components, `AGENTS.md`, and "Agent feedback".
- Options include `--biome`, `--no-linter`, `--api` (route handlers only), `--empty`, `--src-dir`, `--rspack`, `--react-compiler`.
- `--agent-feedback` is on by default. It "prepare[s] anonymized Next.js feedback for your review". `--no-agent-feedback` turns it off.
- It does not generate a database, sign-in, env validation, a worker, or a Dockerfile.

**Use and upkeep.** Same version as Next.js: 16.5.0, 2026-12-02. 492,296 downloads in the week. ([npm: create-next-app](https://registry.npmjs.org/create-next-app)) The `vercel/next.js` repo has 143,975 stars; last commit 2026-12-05. MIT. ([GitHub API](https://api.github.com/repos/vercel/next.js))

**Official examples that fill gaps** (each is pulled with `create-next-app --example <name>`):
- `with-docker`: a three-stage Dockerfile on Node `24.13.0-slim`, `output: "standalone"` in `next.config.ts`, and a `compose.yml` with the web service only. The runner stage copies only `public`, `.next/standalone` and `.next/static`, and runs `node server.js`. Last commit 2026-10-02. ([examples/with-docker](https://github.com/vercel/next.js/tree/canary/examples/with-docker))
- `with-docker-compose`: dev and prod compose files. The dev file says "Add more containers below (nginx, postgres, etc.)". It holds no Postgres service. Last commit 2026-11-13. ([examples/with-docker-compose](https://github.com/vercel/next.js/tree/canary/examples/with-docker-compose))
- `auth`: NextAuth.js (`next-auth ^5.0.0-beta.4`) with GitHub as the sample provider. Last commit 2025-09-02. ([examples/auth](https://github.com/vercel/next.js/tree/canary/examples/auth))
- `with-postgres` now only points to `vercel/postgres-next-starter` (58 stars, last push 2025-12-06). ([examples/with-postgres](https://github.com/vercel/next.js/tree/canary/examples/with-postgres); [GitHub API](https://api.github.com/repos/vercel/postgres-next-starter))
- No official example wires Drizzle. The examples folder holds `prisma-postgres` and `with-supabase`, not Drizzle. ([examples listing](https://api.github.com/repos/vercel/next.js/contents/examples))

**Where it has force.** Current Next.js on day one. Nothing to remove. Every piece we add is one we chose.

**Where it goes flat.** Every chosen piece is added by hand: Drizzle, the Postgres service in Compose, sign-in, env validation, pg-boss and the worker. The Docker example's runner image holds only the standalone server. A separate worker entry point and its dependencies are not in that image as written; the Dockerfile would need a change for "one image, two start commands".

## 2. Vercel template: `postgres-drizzle`

**What it generates.** A minimal page that reads a Postgres table through Drizzle. ([vercel/examples/storage/postgres-drizzle](https://github.com/vercel/examples/tree/main/storage/postgres-drizzle))
- `next ^16.0.10`, `drizzle-orm ^0.28.6`, `postgres ^3.4.5`. ([package.json](https://github.com/vercel/examples/blob/main/storage/postgres-drizzle/package.json))
- Last commit on that folder: 2025-12-12. The `vercel/examples` repo: 5,174 stars, MIT. ([GitHub API](https://api.github.com/repos/vercel/examples))

**Force.** Small. Shows Drizzle with the `postgres` driver.
**Flat.** The pinned Drizzle is far behind `latest` (0.28.6 vs 0.45.4). No sign-in, no env validation, no Docker, no worker. The deploy button wires a Vercel Postgres integration.

## 3. `nextjs/saas-starter`

**What it generates.** A SaaS starter: Stripe Checkout and Customer Portal, email and password sign-in with JWTs in cookies, teams with Owner and Member roles, an activity log. ([README](https://github.com/nextjs/saas-starter))
- `next 15.6.0-canary.59`, `drizzle-orm ^0.43.1`, `postgres ^3.4.5`, `stripe`, `bcryptjs`, `jose`, `zod ^3`. ([package.json](https://github.com/nextjs/saas-starter/blob/main/package.json))
- `lib/db/setup.ts` asks for local Postgres in Docker or a remote one, and writes a `docker-compose.yml` for Postgres. ([setup.ts](https://github.com/nextjs/saas-starter/blob/main/lib/db/setup.ts))
- 16,288 stars. No GitHub releases. Last commit 2025-12-11. MIT, "Copyright (c) 2025 Vercel". ([GitHub API](https://api.github.com/repos/nextjs/saas-starter))

**Force.** Drizzle with Postgres already wired, with migrations and a seed. A Docker Postgres for the laptop. Hand-rolled sign-in is short and readable.
**Flat.** Next.js 15 canary, not 16. No Google sign-in; no sign-in library. Stripe, teams and RBAC would come out. No env validation, no app Dockerfile, no worker. No commit for about a year.

## 4. `vercel/chatbot` (formerly `ai-chatbot`)

**What it generates.** A full chat app. ([repo](https://github.com/vercel/chatbot))
- `version 3.1.0`. `next 16.2.10`, `next-auth 5.0.0-beta.25`, `drizzle-orm ^0.45.2`, `postgres`, `ai 7.0.15` and `@ai-sdk/*`, `redis`, `resumable-stream`, `@vercel/blob`, `@vercel/otel`, `@vercel/functions`, `botid`, `zod ^4`. ([package.json](https://github.com/vercel/chatbot/blob/main/package.json))
- `.env.example` asks for `AUTH_SECRET`, `AI_GATEWAY_API_KEY`, `BLOB_READ_WRITE_TOKEN`, `POSTGRES_URL`, `REDIS_URL`. ([.env.example](https://github.com/vercel/chatbot/blob/main/.env.example))
- Sign-in uses Auth.js `Credentials` providers: email and password, plus a "guest" user type. No Google. ([app/(auth)/auth.ts](https://github.com/vercel/chatbot/blob/main/app/(auth)/auth.ts))
- `build` script: `tsx lib/db/migrate && next build`. ([package.json](https://github.com/vercel/chatbot/blob/main/package.json))
- 21,097 stars. No GitHub releases. Last commit 2026-11-03. GitHub reports the licence as `NOASSERTION`; the LICENSE file text is Apache License 2.0, "Copyright 2024 Vercel, Inc.". ([GitHub API](https://api.github.com/repos/vercel/chatbot); [LICENSE](https://github.com/vercel/chatbot/blob/main/LICENSE))

**Force.** The closest in shape to our product: a streaming chat over Postgres through Drizzle, with history.
**Flat.** Its model layer is the Vercel AI SDK through the AI Gateway, which the brief excludes. Redis (resumable streams) and Vercel Blob are services the brief does not have. The build runs migrations, so the build needs a live database (against L5 and L7). No env validation library, no Dockerfile, no worker. Uses a `next-auth` beta.

## 5. `vercel/next-forge`

**What it generates.** A Turborepo monorepo. Apps: `api`, `app`, `docs`, `email`, `storybook`, `studio`, `web`. Packages: `ai`, `analytics`, `auth`, `cms`, `collaboration`, `database`, `design-system`, `email`, `feature-flags`, `internationalization`, `next-config`, `notifications`, `observability`, `payments`, `rate-limit`, `security`, `seo`, `storage`, `typescript-config`, `webhooks`. ([repo contents](https://github.com/vercel/next-forge))
- `@repo/auth` is Clerk (`@clerk/nextjs ^7.0.1`). `@repo/database` is Prisma 7.4.2 on Neon serverless. Both use `@t3-oss/env-nextjs`. ([packages/auth](https://github.com/vercel/next-forge/blob/main/packages/auth/package.json), [packages/database](https://github.com/vercel/next-forge/blob/main/packages/database/package.json))
- `apps/app` pins `next 16.1.6`. ([apps/app/package.json](https://github.com/vercel/next-forge/blob/main/apps/app/package.json))
- The docs carry migration guides to Drizzle, Auth.js and Better Auth, and a Docker self-hosting guide that has you add `output: "standalone"` and write a Dockerfile on `oven/bun:1`. ([docs/migrations](https://github.com/vercel/next-forge/tree/main/docs/content/docs/migrations), [docs/deployment/docker.mdx](https://github.com/vercel/next-forge/blob/main/docs/content/docs/deployment/docker.mdx))
- 7,808 stars. GitHub release v6.0.2 on 2026-03-20; npm `next-forge` 6.0.3 on 2026-05-28; last commit 2026-05-28. 682 CLI downloads in the week. Repo licence MIT ("Copyright (c) 2025 Vercel"); the npm entry shows no licence. ([GitHub API](https://api.github.com/repos/vercel/next-forge), [npm](https://registry.npmjs.org/next-forge), [license.md](https://github.com/vercel/next-forge/blob/main/license.md))

**Force.** Env validation already split per package. Documented paths to swap in Drizzle and Better Auth or Auth.js.
**Flat.** Both chosen pieces (Drizzle, Google allow-list) are swaps, not defaults: Prisma and Clerk come out. Many hosted-service packages would come out. Monorepo weight for one app. No worker, no queue. No commit for six months.

## 6. `ixartz/Next-js-Boilerplate`

**What it generates.** A single-app boilerplate. ([README](https://github.com/ixartz/Next-js-Boilerplate))
- `next 16.5.0`, `drizzle-orm 0.45.2`, `pg 8.23.0`, `@clerk/nextjs`, `@t3-oss/env-nextjs 0.13.11`, `zod 4.4.3`, `@sentry/nextjs`, `@arcjet/next`, `next-intl`, `@logtape/logtape`, `react-hook-form`. Dev tools include Storybook, Vitest, Playwright, lefthook, commitlint, semantic-release, knip. ([package.json](https://github.com/ixartz/Next-js-Boilerplate/blob/main/package.json))
- Local database is PGlite, started by `pglite-server`, "without Docker or any additional setup". Production suggests Neon (an affiliate link, per the README). ([README](https://github.com/ixartz/Next-js-Boilerplate))
- `build` script: `run-s db:migrate build:next`. The README says migrations run during the build and `DATABASE_URL` must be set. ([package.json](https://github.com/ixartz/Next-js-Boilerplate/blob/main/package.json), [README](https://github.com/ixartz/Next-js-Boilerplate))
- `next.config.ts` imports `./src/libs/Env` first, so T3 Env validates at build time. ([next.config.ts](https://github.com/ixartz/Next-js-Boilerplate/blob/main/next.config.ts))
- Sign-in is Clerk. The README offers a paid "Next.js Boilerplate Plus" for "Self-hosted auth stack (Better Auth)". ([README](https://github.com/ixartz/Next-js-Boilerplate))
- 13,106 stars. Release v6.4.4 on 2026-12-03. MIT. ([GitHub API](https://api.github.com/repos/ixartz/Next-js-Boilerplate))

**Force.** On the newest Next.js. Very active. Drizzle with Postgres and T3 Env are wired.
**Flat.** Clerk (a hosted service) is the sign-in, and the self-hosted Better Auth version is paid. Sentry, Arcjet, Crowdin, i18n, Storybook and much tooling would come out. Migrations in the build tie the build to one database (against L5 and L7). PGlite on the laptop, not PostgreSQL in Docker (L9 asks for PostgreSQL as a service locally). No Dockerfile, no worker.

## 7. `create-better-t-stack` (Better-T-Stack)

**What it generates.** A CLI that composes a monorepo from chosen parts. Frontends include Next.js. Backends include "Self (fullstack web app)". ORMs: Drizzle, Prisma, Mongoose. Auth: Better Auth or Clerk. DB setup includes Docker. Addons include Turborepo, Biome and others. ([README](https://github.com/AmanVarshney01/create-better-t-stack))
- Its dependency map pins `better-auth 1.7.29` and `drizzle-orm 1.0.0-rc.6`. ([add-deps.ts](https://github.com/AmanVarshney01/create-better-t-stack/blob/main/packages/template-generator/src/utils/add-deps.ts)) That Drizzle is a release candidate; npm `latest` is 0.45.4.
- The Next.js template pins `next ^16.4.6`. ([package.json.hbs](https://github.com/AmanVarshney01/create-better-t-stack/blob/main/packages/template-generator/templates/frontend/react/next/package.json.hbs))
- The Better Auth server template enables `emailAndPassword` only; no Google provider. ([auth template](https://github.com/AmanVarshney01/create-better-t-stack/blob/main/packages/template-generator/templates/auth/better-auth/server/base/src/index.ts.hbs))
- Env validation uses `varlock` with an `.env.schema`. ([env.server.ts.hbs](https://github.com/AmanVarshney01/create-better-t-stack/blob/main/packages/template-generator/templates/env/env.server.ts.hbs), [varlock.ts](https://github.com/AmanVarshney01/create-better-t-stack/blob/main/packages/template-generator/src/processors/varlock.ts))
- `--db-setup docker` writes a Postgres `docker-compose.yml`. `--web-deploy docker` writes per-app Dockerfiles and a root compose file "with health checks and startup ordering". ([docker guide, dated Jul 2, 2026](https://github.com/AmanVarshney01/create-better-t-stack/blob/main/apps/web/content/docs/guides/docker.mdx))
- The Next.js Dockerfile mounts `.env.local` files as build secrets during `next build`, then copies standalone output plus the whole `node_modules` into the runner. ([Dockerfile.hbs](https://github.com/AmanVarshney01/create-better-t-stack/blob/main/packages/template-generator/templates/deploy/docker/web/react/next/Dockerfile.hbs))
- 5,875 stars. Release v3.49.3 on 2026-11-30. 4,404 CLI downloads in the week. MIT. ([GitHub API](https://api.github.com/repos/AmanVarshney01/create-better-t-stack), [npm](https://registry.npmjs.org/create-better-t-stack))

**Force.** You pick only the parts you want. Drizzle, Postgres, Better Auth, Docker Postgres and an app Dockerfile can all come from one command. Very active.
**Flat.** Drizzle on a release candidate. Google sign-in and the allow-list are not generated. Env validation is `varlock`, not Zod. The Dockerfile reads env files at build time (L5, L6, L7 need checking). A monorepo even for one app. No worker, no queue. Generated output not inspected end to end here; see "Not verified".

## 8. `mickasmt/next-saas-stripe-starter` (community)

**What it generates.** A SaaS starter on Better Auth, Drizzle and Stripe. ([repo](https://github.com/mickasmt/next-saas-stripe-starter))
- `next 16.3.4`, `better-auth ^1.7.5`, `@better-auth/stripe`, `drizzle-orm ^0.45.2`, `@neondatabase/serverless`, `stripe`, `zod ^4`. ([package.json](https://github.com/mickasmt/next-saas-stripe-starter/blob/main/package.json))
- Better Auth uses the Drizzle adapter (`provider: "pg"`) and a Google provider. ([lib/auth/server.ts](https://github.com/mickasmt/next-saas-stripe-starter/blob/main/lib/auth/server.ts))
- The database client uses Neon's serverless driver. A comment says `DATABASE_URL` is "Not validated here". ([lib/db/index.ts](https://github.com/mickasmt/next-saas-stripe-starter/blob/main/lib/db/index.ts))
- No Dockerfile or compose file in the tree. No `@t3-oss/env-*` dependency. ([repo tree](https://api.github.com/repos/mickasmt/next-saas-stripe-starter/git/trees/main?recursive=1))
- 3,019 stars. Release v2.0.0 on 2026-09-26. Last push 2026-09-28. MIT. ([GitHub API](https://api.github.com/repos/mickasmt/next-saas-stripe-starter))

**Force.** The only one found that wires Better Auth + Google + Drizzle on Postgres together.
**Flat.** Stripe, roles and a Neon-specific driver would come out. No env validation library, no Docker, no worker.

## 9. `create-t3-app` (already ruled out; for comparison only)

- `create-t3-app@7.40.0`, 2025-11-05. 1,564 downloads in the week. ([npm](https://registry.npmjs.org/create-t3-app))
- Base template pins `next ^15.5.9`, `@t3-oss/env-nextjs ^0.12.0`, `zod ^3.24.2`. ([base package.json](https://github.com/t3-oss/create-t3-app/blob/main/cli/template/base/package.json)) Version map: `next-auth 5.0.0-beta.25`, `better-auth ^1.3`, `drizzle-orm ^0.41.0`. ([dependencyVersionMap.ts](https://github.com/t3-oss/create-t3-app/blob/main/cli/src/installers/dependencyVersionMap.ts))
- Ships a `start-database/postgres.sh` script that runs Postgres in Docker or Podman. ([postgres.sh](https://github.com/t3-oss/create-t3-app/blob/main/cli/template/extras/start-database/postgres.sh))
- 29,254 stars. Last commit 2025-12-13. MIT. ([GitHub API](https://api.github.com/repos/t3-oss/create-t3-app))

Also seen and set aside: `vercel/nextjs-postgres-auth-starter` (1,053 stars, last push 2024-06-23, no licence field on GitHub, no LICENSE file in its root). ([GitHub API](https://api.github.com/repos/vercel/nextjs-postgres-auth-starter))

## What no starter does

- **No well-used starter wires pg-boss or a separate worker process.** A GitHub repository search for `pg-boss nextjs` returned nothing above 4 stars (2026-12-06, `gh search repos`). pg-boss's README says it can "Create jobs in an existing db transaction, including adapters for popular ORMs such as Drizzle". ([pg-boss README](https://github.com/timgit/pg-boss)) That bears on L4: a log write and its job pointer could commit together.
- **Next.js's own guide points elsewhere for background work.** The "Background Jobs" guide (lastUpdated 2026-12-01) offers two options: `after()` and the Workflow SDK. It says `after` work is lost on crash or deploy. For a Node server or Docker it names the Workflow SDK "Postgres World", whose "worker needs a long-running process, which you start from `instrumentation.ts`", that is, inside the web process. ([background-jobs guide](https://nextjs.org/docs/app/guides/background-jobs)) The brief excludes a durable-execution engine and asks for a separate worker, so the official path does not match it.
- **No starter separates database roles.** Every starter read uses one database URL for migrations and for the running app. None has a restricted runtime role without update, delete or truncate rights on a table. (Observed per starter in the files cited above.)
- **Drain on deploy.** The self-hosting guide says the server "will finish in-flight requests" on `SIGINT` or `SIGTERM`, and recommends a 10 to 30 second drain period. ([self-hosting guide, lastUpdated 2026-12-03](https://nextjs.org/docs/app/guides/self-hosting)) It also says server-only env vars read during dynamic rendering are read at runtime, which "allows you to use a singular Docker image that can be promoted through multiple environments". `NEXT_PUBLIC_` values are inlined at build. (Same page.) No starter adds anything here beyond what Next.js does.

## Summary table

| Starter | Next.js version | Maintained (last release) | Popularity | Drizzle + Postgres | Sign-in (library) | Env validation | Job queue + worker | Docker | What we would remove | Licence |
|---|---|---|---|---|---|---|---|---|---|---|
| `create-next-app` (+ examples) | 16.5.0 | 2026-12-02 | 492k downloads/week; next.js 144k stars | No | No (`auth` example: next-auth 5 beta, GitHub) | No | No | `with-docker`: web only, standalone | Nothing (agent-feedback default could be turned off) | MIT |
| Vercel `postgres-drizzle` | ^16.0.10 | No releases; last commit 2025-12-12 | vercel/examples 5.2k stars | Yes (drizzle 0.28.6) | No | No | No | No | Vercel Postgres deploy wiring | MIT |
| `nextjs/saas-starter` | 15.6.0-canary.59 | No releases; last commit 2025-12-11 | 16.3k stars | Yes (drizzle ^0.43.1) | Own email/password + JWT cookie | No | No | Postgres only, via setup script | Stripe, teams, RBAC, password auth | MIT |
| `vercel/chatbot` | 16.2.10 | No releases; last commit 2026-11-03 | 21.1k stars | Yes (drizzle ^0.45.2) | Auth.js 5.0.0-beta.25, credentials + guest | No | No | No | AI SDK + AI Gateway, Redis, Blob, Vercel OTel/BotID, migrate-in-build | Apache-2.0 (GitHub says NOASSERTION) |
| `vercel/next-forge` | 16.1.6 | v6.0.3 (npm), 2026-05-28 | 7.8k stars; 682 downloads/week | No (Prisma + Neon; Drizzle guide) | Clerk (guides for Auth.js, Better Auth) | Yes, `@t3-oss/env-nextjs` | No | Guide only (bun image) | Clerk, Prisma, Neon, many service packages, monorepo | MIT |
| `ixartz/Next-js-Boilerplate` | 16.5.0 | v6.4.4, 2026-12-03 | 13.1k stars | Yes (drizzle 0.45.2; PGlite locally) | Clerk | Yes, `@t3-oss/env-nextjs` | No | No | Clerk, Sentry, Arcjet, i18n, Storybook, tooling, migrate-in-build, PGlite | MIT |
| `create-better-t-stack` | ^16.4.6 | v3.49.3, 2026-11-30 | 5.9k stars; 4.4k downloads/week | Yes, if chosen (drizzle 1.0.0-rc.6) | Better Auth 1.7.29, email/password | Yes, `varlock` | No | Yes: Postgres compose + app Dockerfile | Monorepo layout, unused parts, env-at-build Dockerfile | MIT |
| `mickasmt/next-saas-stripe-starter` | 16.3.4 | v2.0.0, 2026-09-26 | 3.0k stars | Yes (drizzle ^0.45.2, Neon driver) | Better Auth, Google | No | No | No | Stripe, roles, Neon driver | MIT |
| `create-t3-app` (ruled out) | ^15.5.9 | 7.40.0, 2025-11-05 | 29.3k stars; 1.6k downloads/week | Optional (drizzle ^0.41.0) | Auth.js 5 beta or Better Auth ^1.3 | Yes, `@t3-oss/env-nextjs` | No | Postgres script only | tRPC, Next 15 | MIT |

## The sign-in library question

Two libraries are the ordinary choice. **Auth.js** (`next-auth`): `latest` is 4.24.15 and `beta` is 5.0.0-beta.32, both published 2026-07-20; 9,173,844 downloads in the week. ([npm: next-auth](https://registry.npmjs.org/next-auth)) Version 5 has had 33 beta releases since 5.0.0-beta.0 on 2023-10-24 and has no stable release (same source). Both v4 and the v5 beta accept Next.js 16 as a peer (same source). On 2025-09-22 Better Auth announced that Auth.js joined it. It said existing users can continue "without disruption", that it will "keep addressing security patches and urgent issues", and that it "strongly recommend[s] new projects to start with Better Auth". It named stateless sessions without a database as the main gap. ([Better Auth blog](https://www.better-auth.com/blog/authjs-joins-better-auth); [authjs.dev](https://authjs.dev/)) **Better Auth** (`better-auth`): `latest` 1.7.29 on 2026-11-28, `beta` 1.8.0-beta.12; 21,166,673 downloads in the week; peer range accepts Next.js 16 and `drizzle-orm ^0.45.2 || >=1.0.0-rc.1`. ([npm: better-auth](https://registry.npmjs.org/better-auth)) Its current docs now say "Better Auth supports stateless session management without any database". ([session docs](https://www.better-auth.com/docs/concepts/session-management)) The blog's 2025 gap and the current docs differ; this note does not reconcile them. With a database, Better Auth needs four tables: `user`, `session`, `account`, `verification`, and its CLI can generate a Drizzle schema. ([database docs](https://www.better-auth.com/docs/concepts/database)) Those tables are state outside the event log, which bears on L1. **The two-address allow-list** is done differently. In Auth.js, the `signIn` callback "Controls whether a user is allowed to sign in"; returning `false` stops sign-in, and the docs' own example restricts by email. It runs on every sign-in, and without an adapter sessions are JWTs. ([Auth.js reference](https://authjs.dev/reference/nextjs#signin)) In Better Auth, `databaseHooks.user.create.before` can throw an `APIError` to stop sign-up, but that runs only when a user is created ([database docs](https://www.better-auth.com/docs/concepts/database)); the OAuth page describes `disableSignUp`, `disableImplicitSignUp`, and a `user.validateUserInfo` callback ([OAuth docs](https://www.better-auth.com/docs/concepts/oauth)). The source types say that callback runs with action `create-user`, `link-account`, or `sign-in`, where `sign-in` is "an existing OAuth or SSO user is signing in again" and receives "the fresh provider email and profile"; for other returning sign-ins it points to "a `databaseHooks.session.create.before` hook". ([init-options.ts](https://github.com/better-auth/better-auth/blob/main/packages/core/src/types/init-options.ts)) The 1.7 release post lists `user.validateUserInfo` as new "Identity admission". ([1-7.mdx](https://github.com/better-auth/better-auth/blob/main/docs/content/blogs/1-7.mdx)) The Google page offers `hd` for a Workspace domain, not single addresses. ([Google docs](https://www.better-auth.com/docs/authentication/google))

## Not verified

- npm weekly downloads for `create-*` CLIs count `npx` fetches, not projects made. They are a rough signal only.
- Better-T-Stack's generated output for "Next.js + Self backend + Postgres + Drizzle + Better Auth + Docker" was read from templates, not generated and run.
- Better Auth `user.validateUserInfo` was read in its source type comments, not run. `session.create.before` is named in that source comment but not shown in the database-hooks docs page; its behaviour was not run.
- Whether each starter's build works without a database (apart from the two that run migrations in `build`) was not tested.
- Vercel's template gallery at vercel.com/templates was not read directly; only templates whose source is in `vercel/examples` or Vercel's GitHub orgs were covered.
