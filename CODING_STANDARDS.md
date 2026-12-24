# Coding standards

The rules a reviewer applies to a diff of this repository's code. `/code-review` reads this file during review; the agent writing the code does not load it, and review holds its diff to these rules. A rule that a check we run enforces — lint, the typecheck, a test, a repository setting — is not here: MVP §11, *The guardrails*, lists those with their homes and says which of them are built. Each rule below is one a reviewer can judge from a diff and no check we run enforces, and it cites where it comes from. Decided jointly with Roi on 7 December 2026 ("The coding standards", [#76](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/76)).

## Comments

- **A comment holds only citations.** A comment is rare: it is written only where a reader could break a documented rule by changing the code without knowing it. It holds a rule ID (`PS-08`), a clause (`SC §5.2`, `MVP §11`), a bare MVP §11 law ID (`L3`), a DecisionRecord (`DR-0022`), an ADR, an issue (`#76`), the file name of an authored artifact or of our own code (`compose.yaml`, `fake-anthropic.ts`), or an outside specification (`RFC 8259`, pg-boss's documentation, Anthropic's API documentation) — and nothing else: no explanation, narration or excuse. One exception: a pinned action's commit SHA in a CI workflow keeps its `# vX.Y.Z` note, which names the version the SHA pins (decided jointly with Roi on 8 December 2026). A reason goes where its meaning lives: the authored Markdown, the MVP Definition or an ADR. This holds in `src/authored/` too. (#76)
- **A schema field that carries product meaning cites where that meaning is stated**, in that citation-only comment; identifiers and names cite nothing. A meaning stated only in a schema is a defect. (SC §5.2)

## Meaning and models

- **Code holds no product meaning of its own.** A value, list, threshold or rule that an authored artifact states is read from that artifact or imported from its TypeScript, never typed again as a literal. (SC §5.2)
- **No prompt text in code.** A model's instructions are Part 2 of its Role Contract and nothing else; code builds no prompt from strings, and no configuration language, YAML rule system or rule language replaces ordinary code. (SC §5.3; MVP §11, *The model*)
- **Every model input is built by the Context Assembler**, under its step's Role Input Contract. No role is made blind to something by telling the model to ignore it. (SC §6.9, §11.4)
- **A diff that adds an LLM component MVP §3 does not name, or a model call in a step MVP §3 gives to code, is a finding** until it shows why an existing role, deterministic code, a declarative definition or a manual process cannot carry the responsibility. (SC §4.1; MVP §3)
- **Product code never types a model ID, an effort value or a maximum output length.** `MODELS` reads them from the Role Contracts' headers, the one source of the values. (MVP §11, *The model*)

## The flight record and the pipeline

- **No process memory holds record data between steps.** No module-level cache, mutable singleton or in-memory copy of the Scenario World or of a conversation outlives one step; each step reads what it needs from the flight record. (MVP §11, pipeline rule 1; L1)
- **Every step and job is safe to run twice.** Before it calls a model or writes an event, it looks for its key and uses what is stored. (MVP §11, *The Run Harness*; L2)
- **Of the model steps, a web request runs only a conversation turn** — a Runtime turn or a turn of a dispute's talk. Every other model step is queued as a job for the worker. (MVP §11, L3)
- **Every read of pilot data is scoped by `pilotId`.** One pilot's records never reach a context built for another. A job's read by `flightId` counts as scoped by `pilotId`, because a flight belongs to one pilot and the record refuses a second pilot in one flight; decided jointly with Roi on 7 December 2026. The back office's reading module reads every flight, and nothing it reads reaches a pilot's context or a model; decided jointly with Roi on 21 December 2026. (MVP §5; SC §16.8; flight-record.schema.ts, `FlightRecord`; ADR 0002; #177)
- **Only the pilot ends a flight.** No timeout, cap or retry limit ends a flight; that only the pilot's act writes the *End flight* event is a test's (MVP §11, *The guardrails*). (MVP §8; MVP §11, *The Run Harness*)
- **Our Zod schemas are the only authority on outputs and event contents.** A JSON Schema sent to the model API is derived from a Zod schema, never written by hand; Drizzle declares the tables' columns, never the contents of an event. (MVP §11, *The model*, rule 2; *The flight record*)
- **A change still reads what an older release wrote.** A schema or code change still parses every event already in the flight record and every job already queued. A change that older events would fail — a check written in code that becomes stricter included — comes with a new flight-record schema version and one upgrade in `flight-record-upgrades.ts`, and no other code handles an older event's shape; a published upgrade is never edited, and neither is a value it reads; it reads no present schema. A field is removed only in a release after the one that stops using it. (MVP §5; MVP §11, L8, *The flight record*; ADR 0001)
- **A diff that changes what an authored artifact says or does changes its version** — the `**Version:**` line of a Markdown artifact, the exported `*_VERSION` constant of a TypeScript one, the manifest of the Collins copy — a typo fix in its text included. A diff that leaves both as they were — formatting, an `export` keyword, an import — keeps the version. (SC §5.4)
- **A migration only goes forward.** An applied migration is never edited, renamed or deleted, and nothing relies on undoing one. (#76)

## Errors and retries

- **Errors and retries go through the shared mechanism.** A failed model call, or an output that fails its schema or its checks, is retried only through the retry function; an outcome a caller must handle is the shared result type; an unexpected failure is caught only by the route-handler and job-handler wrappers. No other retry loop, and no `try`/`catch` outside `generate()` and the two wrappers. (MVP §11, *Errors, retries and logs*)
- **Only a failure of an outside service, or a broken invariant, is thrown.** An outcome is never called a *refusal* unless it is the Run Harness's. (MVP §11, *Errors, retries and logs*; *The Run Harness*)

## Outside services, settings and logs

- **Code in `src/mechanics/` receives its outside services as parameters** — the model API, the database, the queue, sign-in, and the clock-and-ID module — and never builds them. The model API is reached only through `generate()`, which builds the Anthropic client itself, since only `src/mechanics/generate.ts` imports the SDK, and takes a fake in tests; `claude-subscription.ts`, which alone in `src/` imports the Claude Agent SDK, hands it the calls the Claude subscription pays for; only the worker's start file, one module of the web service and one module of the back office build the other real services. Sign-in also has a fake beside its real adapter, for tests; PostgreSQL is tested for real. (#76; MVP §11, *The model*)
- **`.env.example` lists every setting the config module reads, with no values**; a diff that adds a setting adds it there. (MVP §11, L6)
- **A diff adds no email address.** The pilots' addresses live in the release's configuration, never in the repository. (MVP §11, *How a pilot identifies themself*)
- **A log line never holds a secret, a pilot's email address or the content of the flight record**; it names a flight by its keys. (MVP §11, *Errors, retries and logs*)

## Screens

- **The screen keeps no copy of the conversation.** It renders what the server sends; the copied shadcn/ui components own no messages, transport or state. (MVP §11, the stack)
- **Closing the page never cancels a turn.** The request's abort signal never reaches a model call or the record write; only *End flight* stops a stream. (MVP §11, *How the application runs*; IF-29)
- **Colour, radius, shadow and font come from theme tokens**, never a hard-coded value. (#76)

## Folders, packages and names

- **A file goes in a folder by what it is, not by its language**: an authored artifact, or a script that builds one, in `src/authored/`; code that runs or checks the product in `src/mechanics/`; the pilots' routes and screens in `src/app/`; the back office's in `src/back-office/`; job handlers in `src/worker/`. (MVP §11, *Where the application lives*; ADR 0002)
- **A diff that adds a dependency says why, in its commit message or its pull request.** A framework, a service, a storage engine or a deployment piece MVP §11 does not name waits for a joint decision with Roi (`CLAUDE.md`; MVP §11). For general-purpose code, a maintained package is preferred to writing our own (#76).
- **Names in code use `GLOSSARY.md`'s terms exactly.** `learner` never appears; for an output, *refuse* is the Run Harness's word for one it will not use, and *reject* is only the Package Quality Gate's verdict; *artifact* never names the deployable, which is a *build*. A library's own word — Better Auth's `user` — stays inside its adapter. (`CLAUDE.md`; MVP §11)
- **A diff that changes `GLOSSARY.md` passes only when each change is one of three:** a changed quote that matches a change to its source — a governing document or the MVP Definition — in the same diff; a change to what one of the glossary's own terms means, where a governing document, the MVP Definition or an authored artifact uses the term, that comes with a DecisionRecord; or a term added, or one of the glossary's own reworded without changing its meaning. (`docs/adr/README.md`; DR-0022, with the MVP Definition added by #76)
