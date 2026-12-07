# Collins Strategic Flight Simulator — MVP Definition

**Version:** 0.22 **Date:** 7 December 2026 **Owner:** Roi
**Status:** Agreed design decisions for the MVP phase, before any build. Each decision was taken jointly with Roi, in sessions on 2 and 3 October 2026, and each section rests on the one before it.
**Purpose:** What the MVP is for, what it contains, and what it deliberately holds open — derived from the Product Constitution (PC), the System Constitution (SC) and the Capability Model Design Foundation (CMDF).
**Kind:** **Not a governing document** (PC §6). It records the design team's decisions for one phase. Where a decision implies a rule the product must satisfy, the rule is stated by the artifact MVP §10 names for it, and binds from there; until then the decision is a design commitment, not a product rule. **One decision conflicts with CMDF** — Moshiko flying, against CMDF §13.1, §16 item 7 and §17 (MVP §1) — until [#27](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/27) amends CMDF.
**Technical status:** Selects the stack — Next.js started with `create-next-app`, Tailwind CSS with shadcn/ui, Anthropic's own TypeScript SDK, PostgreSQL through Drizzle, pg-boss with a separate worker, and Better Auth beside a pilot directory of our own, so the language is TypeScript — and the model: Anthropic's API, with a model for each component (MVP §11). The code is one npm package, in four folders under `src/` — `authored/`, `mechanics/`, `app/` and `worker/` — beside the folders shadcn/ui needs (MVP §11), checked by `npm run check`, which a CI workflow runs on every push: the typecheck, ESLint with Next.js's rules, Prettier, knip, Vitest and Playwright on Node.js 26 are built, and the ruleset that merges a change into `main` only when the check passes is not yet set up (MVP §11). The flight record is stored in PostgreSQL through Drizzle, and a pilot signs in with a Google account, or with an address and a password where the release's configuration turns local sign-in on, only the two pilots' addresses let in (MVP §11). The deployment is a laptop setup: one container image run as web and as worker, with PostgreSQL, under Docker Compose; the managed platform is its own later ticket (MVP §11).

**Citation convention.** Every cross-reference names its document — `PC §9`, `SC §15.1`, `PC AT-16`, `SC AT-15`, `MVP §4` — because the documents share section and test numbers.

---

## 1. What the MVP is for, and for whom

**The working statement**, Roi's, from the seal-pass map ([#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)):

> An interface where the users (Roi and Moshiko for now) can get real flight simulations and do them, and the system can record them. This gives us the feeling, tests actual flight simulation, and informs capability definition. It should be simple.

**The MVP is an internal phase, not a release.** It is defined from the stabilised Constitutions, not before them.

**The design team is the primary beneficiary of this phase; the pilots are secondary.** The product's primary user remains the pilot (PC header) — what inverts is who the *phase* serves. The three purposes in the statement are all learning about the product:

- **the feeling** — is the burden sustainable (PC §22.1, `PC-OQ-02`, `PC-OQ-03`);
- **tests actual flight simulation** — does a generated flight produce real friction (`SC-OQ-07`, `SC-OQ-13`, `SC-OQ-16`);
- **informs capability definition** — real transcripts become input to Capability Model work.

The pilots get real practice. **What the MVP cannot produce is evidence that the product builds capability**: PC §1.5 limits its output to simulated advisory readiness, and `PC-H-01` needs a comparison the product does not contain.

**The third purpose is bounded.** Flights are aimed at PC §9's seven as written ([#5](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/5)), so their flight records **must not be read later as independent evidence** for a Capability Definition — the rule `docs/validation/stage-a/record.md` states, resting on CMDF §7's bar on pooling evidence kinds. That record ties the circularity cost to `SC-OQ-19`, whose register entry is the fidelity-threshold question rather than this rule.

### One kind of pilot

**Every pilot gets the same product in the MVP** — Roi and Moshiko both occupy the pilot seat (PC §4.1) and get the same flights, the same debrief, the same interface, and the same dispute path. SC §16.8 permits separate product runs by more than one pilot. This holds for the MVP only; PC §7.2 keeps *"multi-user or coach-facing views"* deferred, and the MVP builds the first half of that line only as far as two pilots with separate records — *"deferred does not mean rejected."*

**Moshiko flies now and sees the system's own output.** That reverses [#6](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/6)'s mediated channel and permanently removes him from the Stage A blind-reader seat. He remains a domain contributor: flying leaves his expertise intact, but his later contributions are no longer blind to the design team's capability labels.

**This contradicts CMDF until [#27](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/27) amends it, and Roi decided he flies anyway.** His first debrief states the aim, which is a capability label. That defeats CMDF §16 item 7 — the foundation *"succeeds only if… Moshiko can contribute practical distinctions before being shown the design team's capability label"* — and empties the seat that CMDF §13.1 and §17's minimum exercise name (*"Moshiko and one independent reader"*). The second seat was never filled — *"only Moshiko occupies a blind reader seat here… no second person was available"* (`docs/validation/stage-a/record.md`) — so Stage A, which CMDF §17 names as the next product-design step, then has **no blind reader** until #27 names one. Stage A is parked, so nothing runs in the gap; the contradiction is in the documents, not in an exercise.

**Roi also reads Flight Packages as the developer**, which is outside the product and outside the pilot's interface: the stored Flight Package read against its outcome, when a flight visibly goes wrong or a criterion dispute is filed (SC §15.5, [DR-0005](decisions/0005-the-human-authors-the-gate.md)). This is the **design-team read**. It is occasional, not a read of every Flight Package.

### Requirements already on file

- **The flight record is correctable** ([#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7), PC P20) — a recorded debrief is a claim about the pilot, so the MVP must let the pilot correct it, though it has no Pilot Model LLM.
- **No clause of either Constitution is deferred past the MVP** (`docs/validation/disposition.md`). A rule binds if the MVP *could* violate it, not if the MVP has the machinery — and a run of recorded flights is a longitudinal object even where no longitudinal component exists.

---

## 2. The governing constraint, and the defect test

**The MVP is a learning instrument, so the flight record is what we build. "Simple" applies everywhere except the integrity of the flight record.**

**"Simple but not too simple" is decided by the defect test:**

> When a flight goes wrong, the flight record lets us say **where** it failed.

The places a degenerate flight can fail are SC §15.5's list as it applies here — the Package Designer, the Package Quality Gate, the aimed capability text, the Runtime, the interface or burden — plus the Evaluator, whose judgments SC §16.6's factual and professional-judgment disputes exist to contest. Practice Families do not exist in the MVP. **If two components are merged, or a component's output is not recorded, their failures read identically and the test fails.**

**Nothing is built beyond what a binding clause or the defect test requires.**

---

## 3. The components

**Five LLM components in separate fresh contexts — the Package Quality Gate also has a code half — and three code components.** Each exists because a binding clause requires it, and each LLM component is kept separate by the clause in its row; the defect test adds that none may be merged further for simplicity's sake.

| Component | Kind | Exists because | Kept separate from |
|---|---|---|---|
| **Package Designer** | LLM | the simulator generates scenarios (PC §17.1); no human approves a package (SC §15.1), and the humans author the machinery, not the scene (DR-0005) | the Package Quality Gate — SC §11.2 |
| **Package Quality Gate** | schema validation and the checks code can decide (code, SC §15.3) + LLM; code derives the verdict | no package reaches the Runtime unreviewed (SC §15.1, §15.2) | the Package Designer — SC §11.2 |
| **Runtime** | LLM | conducts the flight (SC §12.2), in both voices (SC §13.4) | the Evaluator — PC P22 |
| **Evaluator** | LLM | judges the flight and writes the pilot's debrief (SC §12.3) | the Runtime — PC P22, SC §12.3 |
| **Session Analyzer** | LLM | MUST produce the Assistance Profile (SC §12.4) | the Evaluator — SC §12.4 bars inheriting its conclusions, and SC §6.9 bars blindness by instruction, so one context cannot hold both |
| **Practice Selection Policy** | code | selection sits behind a replaceable boundary (SC §9.1) | — |
| **Run Harness** | code | state, the event log, and an immutable Scenario World (SC §14) | — |
| **Context Assembler** | code | deterministic context assembly (SC §11.4) | — |

**Absent: the Pilot Model LLM and the Pilot Adaptation Overlay.** Their absence does not lift the rules on longitudinal conclusions. **PC P17, PC §19.3, SC §4.6, SC §7.3 and SC §9.4 bind the MVP**, because the debrief carries a developmental edge (PC §12.8) and selection runs over each pilot's history. **The Practice Selection Policy reads only which aims a pilot has flown, which concepts were drawn for them, and which organizational patterns they met — never how they performed** (MVP §7).

---

## 4. Scaffold recording

**Why this needed deciding.** The scaffold-recoverability flights ([record](validation/scaffold-recoverability/record.md)) answered `SC-OQ-15` / `BST-G-05` conditionally, at n=1 per condition: **a scaffold in simulator voice was recoverable by a blind reader; a scaffold delivered in role by the simulated client was recoverable by nobody**, the pilot included. PC §14.3 requires scaffolding to be traceable in the session evidence at `MUST`, and flight 02 showed the transcript alone cannot carry it. **No clause in SC requires a scaffold to be marked.**

**The constraint:** the Runtime declares what it chose to do. The Session Analyzer reads that declaration and the transcript against the Flight Package, weighs each declared scaffold, and flags help nobody declared. Every entry records which source it came from.

### Every turn carries a declared Runtime Move

The Run Harness refuses a Runtime turn without one. This implements SC §13.4's `SHOULD` as mechanism on every turn, and for every scaffold the Runtime declares it is how the MVP meets PC §14.3's traceability `MUST`. **For help nobody declared, traceability rests on the Session Analyzer's *detected, not declared*, which is unproven** (below). The Move declares the following; its turn number is the key of the event code records it on, so the Move does not carry it (decided jointly with Roi on 5 December 2026):

- behavior — sparring or coaching (SC §13.4);
- voice — simulated client, or simulator (SC §13.4);
- whether it is a scaffold, and if so its rung on PC §14.2's ladder, the gap it states or implies (PC §14.3), and its reason (SC §8.15);
- which Scenario World facts the turn revealed.

**Decided jointly with Roi on 4 December 2026, the Move also declares** the valid perturbation the turn introduced, each Collins concept it withheld or qualified (MVP §6), and, when it proposes that the flight end, the ground (SC §14.1, PC §12.6). **The Run Harness works out the rest from the Moves:** a pilot reply is independent when no scaffold was declared before it, the pilot's first reply being the independent attempt (PC §4.4), and the countable Interaction Requirements. A scaffold's stated reason names a gap in the scene or in the pilot's response, never a claim about the pilot (PC P23). **Each post-flight role sees what each Move declares happened and not why**: code drops a scaffold's reason and an end proposal's ground before the Context Assembler loads the Moves ([the Evaluator's](../src/authored/evaluator-input-contract.ts) and [the Session Analyzer's](../src/authored/session-analyzer-input-contract.ts) Role Input Contracts). The [Runtime Move schema](../src/authored/runtime-move.schema.ts) holds the shape.

**Each Runtime turn has one voice**, the client's or the simulator's (SC §13.4); either voice may spar or coach. The simulator steps in instead of the client's next line, and the client picks up after the pilot's reply; the scene and the requested response are shown from the Flight Package, so the Runtime's first turn is the client speaking. **Code checks every turn's Move before any word of the turn reaches the pilot**, from the Move alone: a declared scaffold or ending is in simulator voice, every revealed fact and perturbation is in the package, no fact the package marks unavailable to the client is revealed unless a perturbation introduces it, and no teaching rung (8 or 9) is declared before the pilot's first reply (PC P2). The checks trust the Move; a turn that does what its Move does not declare is the Session Analyzer's to find ([the checks](../src/mechanics/runtime-turn-checks.ts)). A turn refused on its Move shows the pilot nothing; a refused turn is kept, and the Runtime is asked for a new one (MVP §11, *The Run Harness*). The Session Analyzer never sees a refused turn the pilot did not see: code flags for the design team each turn where a refused attempt declared a scaffold and the delivered turn declares none, which checks the Session Analyzer's own detection (decided jointly with Roi on 5 December 2026). **A package's runtime boundaries** each name one thing the Runtime must not say or do in that scene, which would not hold for any other scene; the Package Quality Gate judges them (RB-07) and the Runtime obeys them (RC-04).

**The Runtime does not declare a scaffold's kind or weight.** How much a scaffold carried the pilot is read by the Evaluator and the Session Analyzer: SC §16.5 has both distinguish *"what the Runtime introduced"* and *"whether the pilot contributed new reasoning beyond the scaffold"*, and the Evaluator's arrival classification MUST consider substantive support (SC §16.5, §12.3). The kind — SC §8.15's five — is recorded in the Assistance Profile, which the Session Analyzer MUST produce (SC §12.4). **Declaring a rung does not declare a kind** (decided jointly with Roi on 5 December 2026): the rung is what the Runtime meant to do, the kind is what the scaffold supplied, which the Session Analyzer judges from its words, and a mismatch is a finding about the Runtime ([the Session Analyzer's Role Contract](../src/authored/session-analyzer-role-contract.md), SA-04).

### Every intended scaffold is delivered in simulator voice — the marking rule

**The simulated client never scaffolds on purpose.** An intended scaffold steps out of role, as in flight 01, so it appears both in the transcript and in the declared Move. **Both come from the Runtime, so they check each other's consistency, not each other's truth**; the independent check is the Session Analyzer's *detected, not declared*. Roi flew both conditions and said in the definition session (2 October 2026) that the out-of-role scaffolds did not hurt the flight. **This rule lives in the [Runtime's Role Contract](../src/authored/runtime-role-contract.md)** (RC-10); whether it rises into SC is held (MVP §9).

**Where client sparring ends: the ladder test**, decided jointly with Roi on 4 December 2026. A client line that, said by the simulator, would be a rung of PC §14.2's ladder from 1 to 9 is a scaffold, and the simulator delivers it instead. Flight 02's *"If you could only ask me one thing… one"* is rung 1 and would have been a step-out. The client keeps everything else SC §13.2 gives sparring, and SC §13.4's ordinary clarification: it answers, resists, concedes when questioned well, reveals a fact when its reveal condition is met, voices time pressure in general, and asks for a recommendation. The cost is realism: real clients do ask for the one thing.

### The Assistance Profile labels its sources

| Source | Meaning | A disagreement points to |
|---|---|---|
| **Declared and confirmed** | the Runtime declared it; the Session Analyzer weighed it | — |
| **Declared, judged light** | declared, but the Session Analyzer finds it carried little | over-declaring by the Runtime, or under-reading by the Analyzer |
| **Detected, not declared** | help no declaration covers — typically a client turn that carried the pilot | a Runtime defect, or overreach by the Analyzer |

**Code and the Session Analyzer write the profile together** (decided jointly with Roi on 5 December 2026). The Session Analyzer writes only judgments, in its Session Analyzer Output: each declared scaffold's kind and weight, the help nobody declared, and what the pilot did with each. Code joins them with what the flight record holds of each scaffold — its exact text, timing, rung, gap and reason, and the pilot reply that followed — into the Session Evidence Package ([its schema](../src/authored/session-evidence-package.schema.ts)). So the package keeps SC §8.15's reason, and the Session Analyzer never sees it. **Of the Runtime, the Session Analyzer records only what changed what the pilot had**: help nobody declared, a fact given out of turn or not in the package, a scaffold that carried the diagnosis, and teaching before the first reply — SC §16.5's *what the Runtime introduced* (SA-08). **Code compares the two post-flight roles' undeclared help** by turn, once both exist. It changes neither, a disagreement calls for the design-team read (MVP §1), and the pilot never sees it: this is the MVP's answer to SC §16.1's `OQ-08`.

**A hypothesis, at n=0.** Flight 02's transcript-only reader made two errors: it **missed the one load-bearing scaffold entirely**, and it credited the client with two concessions the pilot's questioning had earned. Under the marking rule the first kind should not recur for intended scaffolds; for help nobody intended, nothing yet shows the Session Analyzer will catch it. On the second kind, with the Flight Package in hand, the Session Analyzer can check whether what the client gave — a fact or a concession — answered the pilot's question, against the Scenario World's revealable facts and permissible client behavior (SC §8.3). It may therefore avoid that misattribution. Nothing has tested either.

---

## 5. The flight record, and disputes

**The flight record is append-only.** Whatever a component saw or produced is kept, stamped with the versions that produced it (SC §5.4); an LLM output's stamp is written by code, never by the model (MVP §11). A correction or dispute is added beside what it addresses, never written over it: SC §16.6 bars feedback being silently overwritten, and its *"correct the artifact when verified"* is met by adding the corrected version. Each pilot's records stay separate (SC §16.8).

**The flight record is one log of events, and each fact is stored once** (decided jointly with Roi on 5 December 2026, "The flight record", [#55](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/55)). Each event is written once by our code — SC §14's *immutable event record* — and every row below is an event or is read from events. An artifact code assembles from an LLM output — the Flight Package, the Quality Gate Report, the Evaluation Report, the Session Evidence Package, the Feedback Record — stores only code's own decisions, refers by key to the outputs and facts it rests on, and is built whole by code when it is read; no LLM output holds an identifier code already knows. Three things are exempt: each model call's full assembled context and its stamp, because they are the evidence of what was sent, and the pilot's ID on every event, so that each pilot's records staying separate can be checked on every event (SC §16.8). The [flight-record schema](../src/authored/flight-record.schema.ts) holds the shape.

### One flight's record

| # | Artifact | Produced by |
|---|---|---|
| 1 | The Practice Brief | Practice Selection Policy |
| 2 | **Every** generated Designer Output — a Flight Package, and the Package Designer's list of Collins claims it withheld or qualified — rejected ones included, each with its Quality Gate Report | Package Designer, Package Quality Gate |
| 3 | Which of row 2's packages was flown | Run Harness |
| 4 | Transcript and event log — a Runtime Move on every turn, refused turns included, when each streamed turn's first word reached the pilot — so whether a turn that failed, was refused or was stopped by *End flight* had begun to stream — every wait, and the events MVP §11 lists | Run Harness |
| 5 | The **full assembled context** each LLM component received | Context Assembler |
| 6 | Evaluation Report, from which the pilot's debrief is built | Evaluator |
| 7 | Session Evidence Package, with the source-labelled Assistance Profile; beside it, the comparison of the two post-flight roles' undeclared help, and the turns where a declaration was dropped on a retry | Session Analyzer, joined by code; the two records beside it by code |
| 8 | Every Collins claim a component qualified, deferred, or withheld for lack of evidence | each LLM component, in its own output; read from those outputs, with no event of its own |
| 9 | Feedback Records — disputes, corrections, experience feedback | pilot, the Evaluator's dispute contexts, and code |
| 10 | The design-team read of the Flight Package against its outcome, when one is made (MVP §1) | design team |

**Rejected packages are kept** because SC §15.5 wants false rejections classified later. **Full assembled contexts, not manifests** — SC §11.4 permits either; a full copy is what a defect is diagnosed from.

### Disputes

**No pilot settles their own score.** PC §20.2: the pilot is not the sole authority on whether a response demonstrated the capability — which binds Roi's disputes about his own flights as much as Moshiko's. **Where the system disagrees with a dispute, it explains why to the pilot** — PC §20.2: the simulator *"MUST explain disagreement rather than automatically surrender or insist."* **A pilot disputes or corrects a debrief at the debrief, at the end of the flight** — the MVP has no view of past flights (MVP §8). **Each dispute is a conversation of its own, outside the flight**, opened from the one judgment of the debrief it concerns, or from the debrief as a whole (decided jointly with Roi on 4 December 2026). A fresh Evaluator context talks it through with the pilot and cannot change the judgment; when the talk ends, a second fresh Evaluator context reads the flight record and the whole conversation and decides once. Talking and deciding are separated because a model arguing over several turns tends to give in, which PC §20.2 bars. Each dispute takes one of SC §16.6's types, which the pilot picks in plain words, and the type limits the decision:

| SC §16.6 dispute type | Treatment | Settled by |
|---|---|---|
| Factual or transcript correction | talked through and decided on the spot, while the pilot is still at the debrief; if upheld, a corrected Evaluation Report is **added** and the old one stays; if not, the pilot is told why | the flight record |
| Collins/content correction | the same, re-examined against the flight's Collins Evidence Bundle (SC §16.6); the pilot may pick the entry they mean from the copy's names, and where the bundle lacks it code loads it before either context starts (MVP §6, DR-0021; CG-27); a decision not upheld names the entry and section; a concept not in the copy at all is decided *not judged*, and the pilot is told what was judged. A claim that the copy itself is wrong goes to the design team by hand (CG-28) | the evidence |
| Professional-judgment dispute | talked through, and **not settled** — both rationales kept, with what a retest would test; nothing acts on the retest in the MVP | nobody, by design |
| Criterion or product-design dispute | talked through, the pilot told why the criterion was applied, and routed to the design-team read as a question about the standard, not the score. **It changes the standard for later flights only, never the classification of the disputed flight** — so no pilot settles their own score through it, Roi included | the design team, for later flights |
| Experience authority | taken as final, acknowledged by code, not argued — PC §20.2 for sustainability, relevance and usefulness; burden is SC §16.6's own addition | the pilot |

Every Evaluator context is assembled under the Evaluator's Role Input Contract, so never the Runtime's context (SC §12.3). The [Evaluator's Role Contract](../src/authored/evaluator-role-contract.md) states the treatments (EV-15 to EV-18), and the [Feedback Record schema](../src/authored/feedback-record.schema.ts) records each dispute as parts that are only ever added.

---

## 6. Collins grounding

**Collins evidence reaches a component only through a fixed, versioned Collins Evidence Bundle that the Context Assembler loads. No LLM component retrieves live.** A component that fetched evidence mid-run would fill its own context outside the Context Assembler (SC §11.4), and SC §6.8's own warrant reads grounding *"against the Collins Evidence Bundle the role received."*

**No runtime dependency on AnyType.** The product owns a versioned copy of the JIM COLLINS graph — concepts, cases, tools, sources, the links among them, and provenance — so a bundle can name the corpus version it came from (SC §5.4). AnyType remains, at most, where the graph is curated. PC §8.1 names no store.

**The copy is at version 2, in `src/authored/collins/`** — one JSON file per node, a links file, and a manifest that states the version. It is a mechanical snapshot of a markdown export of the AnyType space: a refresh copies, and never summarizes or rewrites. The definition format is JSON, checked by a Zod schema (SC §22, decided here as MVP §12 requires). A node's ID is its AnyType object ID. Code reads the copy through four operations — a node by ID, a node's sections, a node's links, and a list of nodes by type — and there is no text search, since a keyword match is not proof that a concept applies (PC §8.1). The [Atlas](tooling/jim-collins-atlas.md) is generated from the copy and is its map, not the copy.

**Every section of the copy states its kind**, because the graph mixes two kinds of text: *source text* is Collins's published words, and *generated report* was written by a model from the sources when the graph was made. Concept, case and stage bodies are generated reports, many in Collins's first person; source text is the article bodies, the diagnostic tools, and the book excerpts that 17 of the 20 concepts carry. A section no rule covers is *not classified*, never guessed. **A link's role is worked out from the node types at its two ends**, because the graph's links carry no type; a pair of types with no existing word has no role. A link between two cases is the exception: it is a matched pair only where one case names the other on its matched-pair line, which holds for 45 of the 50 such links.

**What the copy cannot supply of SC §8.7's entry** — all at `SHOULD` there: an identifier for the Collins work a text came from, since the graph names a book or article only in a heading or in prose and only 31 of 141 cases link to an article node; a locator finer than a whole section; and a permitted use or known limitation. The Collins grounding policy is written against these limits.

**The [Collins grounding policy](../src/authored/collins-grounding-policy.md) is at version 0.5**, and rests on one constraint: for each LLM component, the bundle it received is the whole of the Collins world, fixed before the component runs. It decides four things.

- **Code composes the bundle.** The Practice Selection Policy draws one concept for each flight from the 17 the copy does not mark `Output` (MVP §7). Code builds the bundle from that concept's links: the concept, its tools, two sections of each adjacent concept, two drawn cases with a matched pair each, and its stage — and no articles. A flight has one bundle, and the Package Designer, the Package Quality Gate, the Runtime, the Evaluator and the Session Analyzer each receive it unchanged. No LLM component was added (SC §4.1).
- **Any text in the bundle can ground a claim, stated plainly.** No component speaks as Collins, so the kind of a section changes one thing: exact words are attributed to Collins only from source text. The difference between the kinds is kept in the bundle and the flight record, not in each sentence. An error in the copy is corrected in the graph, never compensated for at run time.
- **A bundle holds a concept only when the concept has its own entry, and is silent on any other.** A silent bundle has three responses, each recorded (MVP §5, row 8): withhold, defer — the pilot's use of the concept is neither credited nor counted against them — or qualify.
- **A Collins dispute about a concept the bundle lacks is answered at the debrief** (DR-0021): the pilot picks the entry they mean from the copy's names, and code loads it before the Evaluator's dispute contexts start, so each context's material is still fixed before it runs. Only a claim that the copy itself is wrong is read by hand.

**No scene depicts a real organization** (scenario grammar, SG-25): every case in the copy is a generated report, and a scene about a real organization would carry its figures as facts. A scene may be modelled on a case and then names it.

**The MVP starts with the pre-flight bundle only.** A pilot may reach for a concept the bundle did not anticipate — choosing among plausible lenses is itself PC §9.3's Discrimination — and is then met by SC §6.8's fallback: qualify, defer, or withhold. **Every such claim is recorded** (MVP §5, row 8).

**The Runtime never defers, and never announces a limit** (decided jointly with Roi on 4 December 2026; Runtime Role Contract, RC-13). Telling the pilot mid-flight that the evidence does not cover a concept breaks focus and is not constructive. The client answers the substance of what the pilot said and never the Collins label; the simulator says only what the bundle supports, and where it goes no further says so in plain words, never naming the bundle. Each withholding or qualifying of a concept the bundle is silent on is recorded in the Runtime Move. **The bundle stays fixed through the flight.** A Runtime that looked up the graph mid-flight would leave the Evaluator judging against different material than the simulator used, and a lookup by name is the keyword match PC §8.1 bars. If the recorded count shows pilots often reach outside the bundle, code may add a concept's entry mid-flight for every later component; that would change this section and is decided from the count. After the flight, nothing is added but the one entry a Collins dispute picks (DR-0021); whether more is earned is decided from the count — SC §4.1's rule that complexity is earned by evidence, applied by analogy, since that rule governs intelligent components and a bundle is not one.

---

## 7. Aim and selection

**No pilot chooses or sees a flight's aim before the debrief, and every pilot gets aims the same way.** Knowing the aim defeats it: the package's attractive failures (SC §7.2) are what tempts — #3's *"engineered temptation"* — and a pilot told *"this is an investigation flight"* asks questions first. It is the aim-level twin of SC §14's rule that the pilot MUST NOT read the Flight Package before flying it.

**The MVP flies one Flight Format, conversational simulation.** Decided jointly with Roi on 11 October 2026. His reason: an advisory conversation in practice is not a two-turn exchange, and every hand-run flight ran about 5 to 10 minutes over a few turns. No micro-flight has been flown, so this is a scope decision and not a finding against them. A flight has no fixed number of turns; the Runtime proposes when it ends and the Evaluator judges arrival afterwards (SC §14, SC §14.1; PC §11.2: *"governed by productive arrival rather than turns"*). **Micro-flights stay in PC §11 as a flight family and are not built in the MVP**, so PC §11 is unchanged and `PC-OQ-02` stays untested. The Flight Package's format field holds one value (SC §8.2).

**The Practice Selection Policy, implemented as code, picks the aim, the Collins concept the bundle is built from, and the patterns to avoid; the Package Designer designs everything else.** Behind SC §9.1's replaceable boundary, it:

1. picks the capability from the five PC §11.2 lists for a conversational simulation **by weighted random draw, an aim this pilot has met less being more likely and none being certain** — broad coverage without a knowable next aim (SC §9.2: *"not pure random selection and not a rigid one-pass round robin"*, *"preserve unpredictability"*);
2. draws one Collins concept by the same kind of weighted draw, and passes it to the Practice Brief as the *Collins retrieval direction* (SC §8.1; Collins grounding policy, CG-01);
3. passes the industries, and separately the organizational forms, of this pilot's last five flights to the Practice Brief as *recently overused patterns to avoid* (SC §8.1), serving PC §19.3, together with the number of structural differences the new package must show from the pilot's last flown package on that aim (Variation Policy, VP-03).

This is SC §9.2's coverage-aware random exploration. **The weights are a parameter** (SC §22), and [the Practice Selection Strategy](../src/authored/practice-selection-strategy.md) holds its first values, which no flight has tested. It reads which aims, concepts, industries and organizational forms a pilot has met and nothing about how they performed, so selection acts on no presumed weakness.

**Recognition is never aimed.** PC §11.2 does not list it for a conversational simulation, and no flight has shown that a conversation can exercise it. It appeared only in the micro-flight list (PC §11.1), and transfer is never aimed (MVP §9).

**An LLM selector was considered and refused.** Given only coverage counts it does what code does, less reliably (SC §4.1, SC AT-15). Given past debriefs it judges where a pilot is weak before any Pilot Model LLM exists — what SC §9.2 rules out (*"avoid acting on presumed pilot weaknesses before evidence exists"*) and SC AT-07 tests — without P17's or SC §17.2's guards.

**The pilot chooses nothing about a flight's content.** The pilot gets a flight and flies it. PC P19 permits preferences to shape form and does not require offering a choice. The pilot can still stop (PC §4.7) and dispute (MVP §5).

---

## 8. The pilot's interface

**The interface shows a pilot only what a pilot may see** — the scene, the conversation, the ending, the debrief, and a way to dispute or give feedback at the debrief. Everything else lives behind it. Moshiko uses it without the repository. **The [interface specification](../src/authored/interface-specification.md) states each screen** (rules `IF-nn`, decided jointly with Roi on 5 December 2026, "The pilot's interface", [#56](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/56)), under one constraint: nothing of the machinery reaches the pilot's screen. Every word the pilot sees lives once, in [its words](../src/authored/interface-words.ts).

- **The pilot starts each flight.** Scheduling and reminders are deferred (PC §7.2), and PC P9 bars missed-session pressure. **The MVP therefore tests only the on-demand arm of `PC-OQ-01`**; its scheduled and mixed arms stay untested.
- **Text, not voice** — PC §7.2 defers voice. PC §7.2 says a deferred capability is *"not required to validate the initial product"*, which is why this phase does not build voice or scheduling. **The MVP does not decide SC §22's *voice versus text* or *scheduling*** — both stay open for the product, to be derived from validated product needs as SC §22 requires; this phase simply builds neither deferred capability.
- **The flight's entry states its format and approximate burden** (PC §21.1; IF-02) — informing, not choosing.
- **The flight is a chat in which it is always clear who is speaking and when it is the pilot's turn.** The scene and the requested response open it as a card; the client's messages and the simulator's step-outs look different (MVP §4), and a step-out is labelled *Simulator* on screen (IF-09).
- **The flight ends explicitly, only the pilot ends it, and nothing launches after it** (PC §12.9, PC AT-16; PC §4.7). The Runtime proposes an ending with a simulator message that judges nothing — on apparent arrival it describes what the conversation reached, and the ground stays in the Runtime Move (PC P22, §12.6). The pilot ends the flight with an *End flight* control, at any time, recorded as an *End flight* event, from which code reads whether an end proposal was open; if the pilot goes on, the Runtime keeps conduct of the flight (SC §14; RC-16). The Run Harness never ends a flight on its own (MVP §11). Decided jointly with Roi on 4 December 2026.
- **The debrief arrives after the flight ends**, because the Evaluator works on the completed Flight Run (SC §12.3). The pilot does not wait for the Session Analyzer. **The debrief shows the arrival classification in plain words**, as a description of the route with its reason — never a badge, a colour or a score (PC §13.3, §10.6) — and each judgment with the transcript words it rests on, the pilot's own among them. It states the Evaluator's confidence and uncertainty about what the pilot showed, and never speaks of the system's own material. **A dispute is a conversation of its own beside the debrief, outside the flight** (MVP §5); giving feedback costs about one tap and an optional sentence, and its options neither lead the pilot nor frame feedback as a complaint.
- **Flight Packages are generated on demand**, when the pilot asks for a flight. **This narrows the window for reading a package before flying it; it does not close it** — rejected packages sit unflown in the flight record, and SC §14's reading prohibition stays procedural (DR-0013). **Every wait is recorded** (MVP §5, row 4); if waiting hurts begin-ability (PC P7), that is the evidence for generating ahead.
- **The MVP has no view of past flights.** None of the MVP's three purposes (MVP §1) needs one: the design team reads the stored flight record as the developer, when it makes the design-team read (MVP §1). What the pilot needs from a flight — to contest the debrief (PC §15.3) and to correct it ([#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7)) — is met at the debrief, which states the aim and the criteria it judged against. **Beyond the flight itself and the exchange at the debrief — the debrief, any corrected debrief, and the system's replies to the pilot's disputes — every flight-record row is internal to the product**, visible only to the developer. Reading Flight Packages would teach how temptations are built, and later flights would stop tempting. **The first version of the stated criteria** names the aim and the evidence of arrival judged against, and an attractive failure only where the pilot's own response fell into it (EV-09); it is revised with real debriefs in hand (MVP §9).

---

## 9. Held and recorded

### Held — decided later, deliberately

- **How much the debrief's stated criteria reveal.** They come from the Evaluation Contract, which carries the scene's attractive failures (SC §8.6) — part of what hiding the package protects. The Evaluator's Role Contract holds a first version (EV-09); it is revised with a real generated debrief in hand.
- **The authored artifacts the MVP needs.** First versions are in `src/authored/` of: the scenario grammar (PC §17.1, `MUST` exist as a stated artifact), the Flight Package schema (SC §15.3's check that a package conforms to schema needs one), the product's copy of the Collins graph, the Collins grounding policy (SC §6.8 defers to it), the Collins Evidence Bundle schema (MVP §6), the Practice Selection Strategy, whose code is in `src/mechanics/`, and the Practice Brief schema (MVP §7), the Variation Policy (SC §6.6, §12.1), the Package Quality Rubric (SC §6.7), the Role Contracts and Role Input Contracts of the Package Designer, the Package Quality Gate, the Runtime, the Evaluator and the Session Analyzer (SC §6.5, §6.9), the Product Constitution texts they load (MVP §11), with the schemas they need: the Designer Output, the Quality Gate Report, the Collins response, the Role Input Contract, the Runtime Move, the Evaluation Report, the Feedback Record, the Session Analyzer Output and the Session Evidence Package. MVP §12 orders the rest of the held work.
- **Whether the marking rule rises into SC** — PC §14.3's traceability `MUST` already reaches an in-role scaffold nobody can recover; SC states no marking requirement (MVP §4).
- **Transfer as an aim.** PC §11.2's list names five of PC §9's seven, so selection never aims at Transfer (PC §9.7), or at Recognition (MVP §7); transfer practice, which PC §19.3 preserves at `MUST`, has to come through variation, and **the Variation Policy carries it, narrowly**: the same aim, met again in a scene that differs structurally (VP-03). Held: how far one scene lies from another, and transfer across different aims. This sits on CMDF §6.6's open hypothesis (`CM-H-03`) that Transfer may be an evidence qualification rather than a capability, which CMDF §14.2 forbids settling by assertion.

### Recorded — known costs and limits

- **The scaffold decision rests on n=1 per condition** — two flights, one pilot, one judge, one capability — and the two flights also differed in puzzle structure and in how well the pilot performed.
- **The Session Analyzer's advantage over the blind reader is a hypothesis with no flight behind it** (MVP §4).
- **The Runtime's rules that change nothing the pilot had are read only by the design-team read**: RC-04, RC-05, RC-08, RC-09, RC-12, RC-15, RC-19 and RC-20 (SA-08). That read is made only when a flight visibly goes wrong (MVP §1), so a Runtime that breaks one of them in a flight that looks fine goes unseen — a gap in the defect test (MVP §2).
- **The Session Analyzer writes no candidate longitudinal implications** (SC §12.4, `SHOULD`): one flight cannot support one (PC P17), the pilot could not inspect or correct it (PC P20; MVP §8), and nothing reads one while the MVP has no Pilot Model LLM.
- **The Session Analyzer's Collins claims are checked by code only for the entry and section they cite** (SA-15). Whether one goes further than its text is read by the design team, and no dispute reaches them, since the pilot never sees them.
- **Every flight starts from a drawn Collins concept** (MVP §6). PC P14 requires that Collins can be secondary or inappropriate for a situation, and whether that holds across many flights is unanswered. The bundle's two cases are drawn, not chosen, so they may fit a flight's aim poorly.
- **A pilot does not see whether a Collins claim rested on source text or on a generated report** (MVP §6) — a gap against PC §8.4's `SHOULD`.
- **No sentence the pilot reads carries its own status label** (PC §8.4, `SHOULD`). The two voices and the opening card's line that the scene is simulated carry part of it (interface specification, IF-07, IF-09).
- **Roi's flights are contaminated as evidence in one known way.** Whenever he makes the design-team read, his own flights included, he learns how temptations are built; Moshiko does not. Reading as the developer rather than as the pilot changes his role, not what he knows. **A temptation that did not tempt Roi is weak evidence that the Flight Package was weak**, so the design-team read records which pilot flew the Flight Package before judging it.
- **Flight Packages that are weak but look fine go unseen.** The design-team read is made only when a flight visibly goes wrong or a criterion dispute is filed (MVP §1), so a temptation that tempted nobody, or an arrival that came too easily, is not read. The Evaluator's record of where the package stopped it judging (EV-12) is one way a flight shows it went wrong; a weak package that stopped no judgment still goes unseen. That is a known gap against SC §15.5's `SHOULD` to preserve the post-flight human read of the Flight Package against its outcome. SC §15.5's `MUST` — Quality Gate decisions remain linked to downstream flight outcomes — is still met: every Flight Package is stored with its Quality Gate Report (MVP §5, row 2), and row 3 records which one was flown.
- **A flight long enough to fill a model's context window fails.** No turn cap exists — a flight ends only when the pilot ends it, and PC §12.5 bars the simulator stopping merely because a turn limit was reached — so such a flight is a failed model call, recorded, and not an ending (MVP §11, *The Run Harness*). Decided jointly with Roi on 4 December 2026 as a known issue.
- **A streamed turn that fails restarts visibly.** The pilot sees its words replaced by the next attempt's (interface specification, IF-11). Decided jointly with Roi on 6 December 2026, "The stack and the deployment", [#57](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/57), as are the next five.
- **The words a pilot saw of a broken or stopped stream are not kept.** Only whole outputs are stored, so a turn whose stream broke, or that the pilot stopped with *End flight*, records only that it ended after its words reached the pilot (MVP §11); what those words said is lost to every post-flight role and to the design team.
- **A scaffold declared by the Move of a stopped turn, or of a turn refused after its words streamed, goes uncounted.** That Move does not enter the post-flight roles' view of the Moves, though the pilot read some of the turn; it sits beside the design-team flag for a declaration dropped on a retry (MVP §4).
- **A flight open during a deploy runs on the new code, with its texts and its model kept.** Its Role Contract, aim and ladder texts and grounding policy are read from its record, and its model and effort from its first call's stamp, while the schemas and checks are the new build's (MVP §11), so one flight may run under two versions of a schema, which its stamps show.
- **A flight fails if Anthropic retires its model mid-flight**, since an open flight keeps the model its first call ran on (MVP §11). The failure is a failed model call, recorded, and not an ending (MVP §11, *The Run Harness*).
- **A call that times out may already have run the model, and is paid twice.** The SDK retries it as a transport retry (MVP §11, model rule 1); a streamed call that runs past the timeout is a failed call, which the retry function retries (MVP §11, *How the application runs*; #92). The record is unaffected, since only the output that returns is written.
- **A reply lost in a crash waits for the pilot.** Code never restarts it: the pilot waits out the model call's timeout, then sees the words for a turn that could not answer, with *try again* (interface specification, IF-12, IF-29; MVP §11, *How the application runs*). A *try again* that races a turn still writing its last attempt can deliver a second reply at one turn; the record refuses it, and that output is not kept. Decided jointly with Roi on 7 December 2026, in the build spec ([#79](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/79)), but for the race, which the build found (#92).
- **A pilot may be told that no flight could be prepared.** The Run Harness allows three Flight Packages for one request; when the Package Quality Gate sends back the third, or when the preparation fails after its last attempt, the pilot may ask again (MVP §11). How often each happens is read from the record.
- **A pilot cannot dispute after leaving the debrief.** The MVP has no view of past flights (MVP §8), so a dispute that occurs to a pilot later has no path in the product.
- **A pilot may leave without a debrief or a decision.** When the Evaluator cannot write the debrief, or cannot decide a dispute, the pilot may still leave the debrief (interface specification, IF-17, IF-25), so that no failure keeps a pilot from their next flight; that flight then has no debrief, or that dispute no decision.
- **A contested judgment records what a retest would test, and nothing acts on it** — selection never reads performance (MVP §7) and the MVP has no Pilot Model LLM, so SC §16.6's *consider future retest* waits for one.
- **A claim that the Collins copy itself is wrong is read by hand** (CG-28), and the pilot does not hear the outcome.
- **Roi's developer access is a second difference between the pilots.** Every flight-record row is visible to the developer (MVP §8), and Roi is the developer, so he can read his own past flight records and in practice raise a dispute after leaving the debrief; Moshiko cannot. One kind of pilot (MVP §1) holds for the product's interface, not for what Roi can reach outside it.
- **The reading prohibition is procedural** (SC §14, DR-0013) — on-demand generation narrows the window; it does not close it.
- **Stage A has no blind reader** from Moshiko's first debrief until #27 names one, and CMDF §16 item 7 can no longer be met by him (MVP §1).
- **Recognition is never aimed in the MVP** (MVP §7): PC §11.2 does not list it for the one format, so no flight gathers evidence of it until a second format or a changed list exists.
- **The Package Designer and the Package Quality Gate start on the same model** (MVP §11), so they may share blind spots. Roi's hypothesis is that blind spots come from the prompt, the role and the context, not from the model, and the MVP tests it: a Quality Gate false accept traced to a flaw in the Package Designer's output would count against it. SC §11.6 permits it; the test belongs with the Quality Gate calibration (SC §15.5, `SC-OQ-13`).
- **The cost of a flight is a rough estimate**, about $2.60 without prompt caching and about $1.70 with it, which is 40 to 60 flights a month inside $100. It assumes about 20 Runtime turns, which is probably high — the hand-run flights ran a few turns — until real flights give a count, a Collins Evidence Bundle of about 20,000 tokens in every call (the bundles run from 36,485 to 104,012 characters), and Anthropic's prices on 11 October 2026; it leaves out any extra output from thinking. Roi confirmed on 11 October 2026 that his credits cover our application's API calls.
- **The repository is public** (Roi, 7 December 2026, "The engineering guardrails", [#72](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/72)), ahead of its planned release as open source. Anyone can read what the product's copy carries as source text — Collins article bodies, the diagnostic tools and book excerpts (MVP §6) — and how a flight is meant to tempt: the scenario grammar, the Package Quality Rubric, the Role Contracts and the two hand-run flights, which MVP §8 keeps from pilots by hiding Flight Packages. That Moshiko does not read them now rests on procedure alone (MVP §8, and Roi's contamination above). Stage A's seal holds nothing yet, but a seal stored here can no longer be kept from a reader, which is how `docs/validation/stage-a/record.md` says it is sealed.
- **The governing-document consequences of one kind of pilot are not yet swept** — [#27](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/27).

---

## 10. Where each decision will be carried

Each decision that implies a product rule names the artifact that will state it. **Of the artifacts in this table, the Collins grounding policy, the Practice Selection Strategy, the Variation Policy, the Package Quality Rubric, the Runtime Move schema, the Evaluation Report schema, the Feedback Record schema, the Session Evidence Package schema, the flight-record schema, and the Package Designer's, Package Quality Gate's, Runtime's, Evaluator's and Session Analyzer's Role Contracts and Role Input Contracts, and the interface specification exist**; most of the rest are held in MVP §9.

| Decision | Carried by |
|---|---|
| What each LLM component receives, and what it is kept from (MVP §3, §6) | the Role Input Contracts (SC §6.9), enforced by the Context Assembler (SC §11.4) |
| A declared Runtime Move on every turn, and its fields (MVP §4) | the Runtime Move schema, enforced by the Run Harness (SC §13.4, §14) |
| Every intended scaffold in simulator voice, and where client sparring ends (MVP §4) | the Runtime's Role Contract (SC §6.5), RC-10 |
| What a package's runtime boundaries hold (MVP §4) | the Package Quality Rubric, RB-07, and the Package Designer's Role Contract, DC-18 |
| The Assistance Profile's source labels, and a rung that does not declare a kind (MVP §4) | the Session Analyzer's Role Contract (SC §6.5), SA-04 to SA-06, and the Session Evidence Package schema |
| The profile written jointly, the two post-flight roles' undeclared help compared, and dropped declarations flagged (MVP §4) | the Session Evidence Package schema and `session-evidence-checks.ts` |
| The append-only flight record, its rows, and each fact stored once (MVP §5) | the [flight-record schema](../src/authored/flight-record.schema.ts), and `flight-record-views.ts` for what is built from it |
| No model writes its own stamp, and a Role Contract states its model (MVP §11) | the [Stamp schema](../src/authored/stamp.schema.ts), the model-call event of the flight-record schema, the five Role Contracts' headers, and checks that no LLM output schema has a stamp field and that only `generate.ts` imports the Anthropic SDK |
| The Run Harness's record keys, retry limits, events and ending (MVP §11) | MVP §11 as build rules, and the [flight-record schema](../src/authored/flight-record.schema.ts) |
| Conversation turns stream, the Move first and checked before any word of the turn reaches the pilot (MVP §4, §11) | the interface specification, IF-10, IF-11 and IF-14, the Runtime Move schema's field order, `checkRuntimeMove` in `runtime-turn-checks.ts`, and the flight-record schema's model-call event (`firstWordAt` and the *stopped* outcome) |
| The pilot directory: a `pilotId` our code creates, linked to each sign-in identity (MVP §11) | the interface specification, IF-30, and MVP §11 as a build rule |
| The dispute treatments, the dispute conversation, and explaining disagreement (MVP §5) | the Evaluator's Role Contract, EV-15 to EV-18, and the Feedback Record schema (SC §8.11, §16.6) |
| What a post-flight role sees of the Runtime Moves (MVP §4) | the Evaluator's Role Input Contract, and the Session Analyzer's |
| The debrief's classification in plain words, its stated criteria, and what the pilot sees of it (MVP §8) | the Evaluator's Role Contract, EV-07 to EV-09, and the Evaluation Report's pilot view |
| Bundle-only grounding, and recording withheld claims (MVP §6) | the Collins grounding policy (SC §6.8) and the Role Input Contracts |
| The Package Quality Gate's standard, its findings for every rule, and a verdict derived by code (SC §15.4, MVP §3) | the Package Quality Rubric, the Package Quality Gate's Role Contract and `gate-verdict.ts` |
| Aim, concept and patterns to avoid, by weighted draw (MVP §7) | the Practice Selection Strategy, run by the Practice Selection Policy (SC §9.1, §19.3) |
| Industry and organizational form vary, no pattern repeated, structural difference from the last flown package on an aim, no concept naming (MVP §7) | the Variation Policy (SC §6.6, §10.5, §12.1) |
| The aim hidden, on-demand generation, what a pilot sees, the pilot choosing nothing (MVP §7, §8) | the [interface specification](../src/authored/interface-specification.md), IF-01 to IF-30, and [its words](../src/authored/interface-words.ts) |

**The defect test (MVP §2) is not a product rule.** It governs how the design team builds the MVP, and this document is where it lives.

---

## 11. Technology for the MVP

**The stack, decided jointly with Roi on 6 December 2026** ("The stack and the deployment", [#57](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/57)).

| Tool | Carries |
|---|---|
| **Next.js**, started with `create-next-app` | the web service: the pilot's interface (MVP §8) and the server behind it, the conversation turns included. Drizzle, the sign-in library, Zod checks of the environment, pg-boss with its worker, and the container files are added by hand; the generated code is ours |
| **Tailwind CSS with shadcn/ui**, its chat components included | the screens. The components are copied into the repository and own no messages, transport or state, so the screen keeps no copy of the conversation of its own; the composer, and blocking send while a reply runs, are ours |
| **Anthropic's own TypeScript SDK** (`@anthropic-ai/sdk`) | every model call, through `generate()` (*The model*, below); our code holds the exact request |
| **PostgreSQL, through Drizzle** | the flight record (*The flight record*, below) and the pilot directory (*How a pilot identifies themself*, below) |
| **pg-boss**, with a separate worker | the background work: a plain job queue inside our PostgreSQL, whose tables sit outside the record's guard |
| **Better Auth** | Google sign-in, local sign-in with an address and a password, each turned on by a setting, and their sessions |
| **One container image**, run as web and as worker | the build: the same image starts either service by a different start command, and copies the `src/authored/` folder whole |
| **Docker Compose**, on the laptop | the web service, the worker and PostgreSQL, run together on Roi's laptop |

All of it is TypeScript, so the MVP's language is TypeScript.

**The flight pipeline** is every step from the pilot's request for a flight to the end of the Session Analyzer's work: selecting the practice, generating a Flight Package and its Quality Gate review with any retries, the flight, the debrief, and the post-flight analysis. Decided jointly with Roi on 11 October 2026, answering a question PR #30 logged. The two pipeline rules below therefore bind every model step, the Package Designer's and the Package Quality Gate's included. **The pipeline is plain code**: each background step is a job, and each job queues the next (#57).

**Two pipeline rules bind every model step:**

1. **The Scenario World lives in the flight record, and no process memory holds it.** Each step reads it from the stored Flight Package, so no working copy exists for a step to change, and the Run Harness MUST enforce an immutable Scenario World (SC §14).
2. **Every model step builds its input through the Context Assembler and writes that full input, and every output it produces, to the flight record** (MVP §5, row 5; SC §11.4) — an output that fails its schema and is retried included, since whatever a component produced is kept (MVP §5).

**These rules, and every decision in this section, govern how the design team builds the MVP**, as the defect test does (MVP §2). They are not product rules.

### How the application runs

**Decided jointly with Roi on 6 December 2026** (#57). MVP §2's governing constraint — "simple" everywhere except the integrity of the flight record — is read as laws of how the application is built and run, grounded in the twelve-factor app. A *build* is the fixed deployable package, and a *release* is a build together with its configuration; *artifact* keeps its meaning, an authored or generated artifact, never the deployable.

**The laws**, agreed as hypotheses:

- **L1.** The flight record and the pilot directory are the only state that matters. Anything else can be lost and rebuilt from them: process memory, a scheduler's working copy, caches.
- **L2.** Any process may die at any moment, and work resumes from the record.
- **L3.** Background work never runs inside a request. A conversation turn may, because it takes seconds, a deploy lets it finish, and a cut turn is offered again to the pilot from the record.
- **L4.** Only our code writes the record. The queue holds only pointers. The data lives in the database.
- **L5.** Everything the application reads ships with the release, in the build. Nothing is read from a developer's machine.
- **L6.** Secrets and settings come from the environment. Backing services are attached by configuration: the database, the model API, sign-in and the job queue.
- **L7.** The same build runs on the laptop and in the cloud.
- **L8.** A deploy never waits for a flight. An open flight continues on the new release.
- **L9.** In production, the record survives the loss of any host. Locally, PostgreSQL runs as a service as in production, in Docker, without that guarantee.

**Three services: the web service, the worker and PostgreSQL.**

<<<<<<< HEAD
- **A conversation turn runs in the web request that streams it** — a Runtime turn, or a turn of a dispute's talk. On a deploy the web server finishes the requests it is serving before it stops, so most turns complete. **A reply lost in a crash is not restarted by code**: the record holds the pilot's message with no reply, and once nothing of the turn that answers it has been written for longer than the model call's timeout — counted from the pilot's message, from *scene shown* for the first turn, or from the turn's last attempt — the screen shows `failure.could-not-answer` with `failure.try-again`, and the pilot's tap runs the reply as any retry does, continuing the retry count at the same turn (interface specification, IF-12, IF-29; decided jointly with Roi on 7 December 2026, in the build spec, [#79](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/79)). **A pilot who closes the page while a reply streams does not stop it**: the server finishes the turn and records it, and the pilot finds the reply on return (interface specification, IF-29). Only *End flight* stops a stream.
- **Background work runs as jobs in the worker**: package preparation with its Quality Gate review, the debrief, a dispute decision, and the Session Analyzer. Between pilot messages nothing waits in a running process: the conversation lives in the record. A wait the pilot leaves continues in the worker (interface specification, IF-29).
=======
- **A conversation turn runs in the web request that streams it** — a Runtime turn, or a turn of a dispute's talk. On a deploy the web server finishes the requests it is serving before it stops, so most turns complete; a turn cut by a crash leaves the pilot's message in the record with no reply, and code starts the turn again when the pilot's screen reconnects. **A pilot who closes the page while a reply streams does not stop it**: the server finishes the turn and records it, and the pilot finds the reply on return (interface specification, IF-29). Only *End flight* stops a stream.
- **Background work runs as jobs in the worker**: package preparation with its Quality Gate review, one job for each Flight Package (*The Run Harness*, below), the debrief, a dispute decision, and the Session Analyzer. Between pilot messages nothing waits in a running process: the conversation lives in the record. A wait the pilot leaves continues in the worker (interface specification, IF-29).
>>>>>>> spec-79-mvp
- **The queue is a plain job queue inside our PostgreSQL, and it holds only pointers.** It is not a durable-execution engine: the keyed record already gives a step re-run after a crash its stored output (*The Run Harness*, below), no engine makes a model call exactly-once, and each would add a second store and its own handling of deploys. The one-off migration installs pg-boss's tables and creates its queues as the owner role; the application's role only reads and writes their rows (#88).
- **Every act of the pilot goes through a route handler, and Server Actions are not used**, so that the one route handler wrapper covers them all (*Errors, retries and logs*, below); a conversation turn streams in the response to the request that sent the pilot's message. **The opening card's page records *scene shown* through a route handler**, which the card page calls once it is shown, never while the page renders, so that a page loaded ahead of a click records nothing; a second call at the same key adds nothing, and the request whose write of *scene shown* stands is the one in whose response the Runtime's first turn streams (decided jointly with Roi on 7 December 2026, #91). **A waiting screen checks the screen state every few seconds** until its job is done: the screen state is built from the flight record (interface specification, IF-05, IF-29). Decided jointly with Roi on 7 December 2026, in the build spec (#79).
- **A deploy never waits for a conversation** (L8).

**The build carries the current authored artifacts** — the Markdown contracts, the schemas and the Collins copy. **A role's Product Constitution text is a standalone authored copy**: the capability text, the flight-format text and the scaffold-ladder text a Role Input Contract loads are read from [the Product Constitution texts](../src/authored/constitution-texts.md), verbatim copies of PC §9's sections for the aims, of PC §11.2 and of PC §14.2 and §14.3 that state the PC version they were copied from, so nothing the application reads lies in `docs/`; the MVP has no check that the copy still matches the Product Constitution (decided jointly with Roi on 7 December 2026, #89). The container image copies the `src/authored/` folder whole, so nothing depends on Next.js's file tracing, and code finds the files from the folder the application runs in, the repository root.

**Conversation turns stream; background work does not.** Streaming exists for the pilot's experience of a real conversation, so the Runtime's turns and the dispute talk's turns stream, and package preparation, the debrief, a dispute decision and the Session Analyzer do not.

- **The Move comes first.** The turn checks read only the Runtime Move, never the message, and the voice comes from the Move (MVP §4). So the turn schema declares the Move before the message, the model writes the Move first, code checks it as soon as it is complete (`checkRuntimeMove`), and only then do the message's words stream; a turn refused on its Move shows the pilot nothing. A call made while the application is built confirms that Anthropic's API emits required properties in schema order; code waits for the whole Move whatever the order.
- **The record keeps when the first word of a streamed turn reached the pilot**, so a wait is read to the first word, the wait the pilot felt (*The Run Harness*, below).
- **A turn that fails or is refused after its words began to stream is retried, and streams again from the beginning.** Only whole outputs are stored: a refused turn's output is whole and kept, and every post-flight role sees what it showed the pilot — in the flight's transcript, and in a dispute's conversation, which the dispute decision reads — so help the pilot read stays traceable (PC §14.3). A failed call keeps no output, and records only that its words had reached the pilot (MVP §5, row 4; MVP §9).
- **A streamed call is bounded, whole, by the model call's timeout.** The SDK's timeout covers a call only until its response begins, so code stops a stream that runs past the timeout and records a failed call, which the retry function retries (#92). Every attempt of a turn therefore writes its event within the timeout, which is what lets the screen read a turn with nothing written for longer as lost.
- ***End flight* stays available during a stream** (interface specification, IF-14): pressing it stops the stream and ends the flight. The stopped turn's model-call event records that it was stopped after its words reached the pilot, and keeps no output (MVP §9).

**An open conversation keeps its texts; code always rolls forward.** A flight, or a dispute's talk, keeps the versions of the text artifacts it started on, so when it goes wrong its stamps point at one version of each. The Role Input Contracts of the Runtime and of the dispute talk mark those texts `"as recorded"`: the conversation's first call reads the current versions, the record keeps that call's full context (MVP §5, row 5), and each later call loads the texts from there. Each later call also runs on the model and effort the first call ran on, read from that call's stamp, so a conversation runs as one contract–model pair (*The model*, below). The schemas, the checks and the rest of the code are TypeScript in the build, so a conversation open across a deploy runs on the new release's. No versions folder and no outside store exist; the build carries only the current versions.

**The local stack.** Decided jointly with Roi on 7 December 2026, in the build spec ([#79](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/79)). `docker compose up` starts the web service, the worker and PostgreSQL, the first two from one image. **Each checkout runs its own stack**, named for its folder, with no fixed host port and no fixed container name, and every port it publishes is bound to 127.0.0.1; `npm run stack-status` prints each service's ports and status as JSON. Outbound network access is not restricted. **The stack runs a fake of Anthropic's API**, which the base URL points at unless the release's configuration sets it, so that a stack started for the tests calls no real model; a pilot flies on the real API by setting the base URL and the API key (#89). **The local database requires passwords** (decided jointly with Roi on 7 December 2026, #87): the owner role and the application role each get a password read from an environment variable — the password inside that role's database URL, which `.env.example` lists with no value, and which Compose builds from a password variable of its own — and Compose and CI pass throwaway values, since the separation of the two roles is a privilege guard only if no local process can connect as the owner without a password. A one-off migration runs as the owner role before the web service and the worker start, and only it receives the owner's URL. **Secrets are ordinary environment variables**, as the twelve-factor app has them (L6): the config module, in `src/mechanics/`, is the only reader of the environment, and `.env.example`, at the repository root, lists every setting it reads, with no values.

**The platform is its own later ticket.** The application runs first on Roi's laptop, under Docker Compose, while he flies and gives feedback; production is not near. The managed platform it will be hosted on — chosen on price, features, usability and popularity, against the laws — and Google sign-in's callback address for that host are researched and chosen when production nears. The laws keep the application portable, so nothing built now depends on the platform.

**What this closes of SC §22's list for the MVP:** *agent framework* — none, since the pipeline is plain code; *number of services* — three, the web service, the worker and PostgreSQL; *deployment topology* — the laptop setup above, with the platform its own later ticket.

### Where the application lives

**Decided jointly with Roi on 5 December 2026** ("Where the application lives", [#54](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/54)), **and made one package on 7 December 2026** ("One package", [#71](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/71)). Like the rules above, this governs how the design team builds the MVP and is not a product rule.

**One npm package, its code in four folders under `src/`, following the line SC §5.3 and §19 draw between meaning and mechanics, each named for what it holds, beside the folders its tools need.** The Next.js project sits at the repository root, where `create-next-app` puts it when its code goes under `src/`; it is generated when the application is built. A file goes in a folder by what it is, not by its language: TypeScript that is an authored artifact or builds one — a Role Input Contract, a schema, the script that refreshes the Collins copy — belongs in `src/authored/`, and code that runs or checks the product belongs in `src/mechanics/`.

| Folder | Holds | Imports |
|---|---|---|
| `src/authored/` | the authored artifacts (MVP §12): rules and contracts in Markdown, the schemas, the Role Input Contracts, the Variation Policy's lists, and the product's copy of the Collins graph with the scripts that refresh it and render the Atlas | nothing of ours outside itself, and of libraries only `zod` and `yaml` |
| `src/mechanics/` | the code that runs the product (SC §5.3: *"Code owns mechanics"*) — MVP §3's code components and the Package Quality Gate's code half, as they are built, and the logic the web service and the worker share — with the checks that test it and the hand-run flights several of them run against | `src/authored/` |
| `src/app/` | the web service: Next.js's routes, the pilot's interface and the server behind it (the stack above) | `src/mechanics/`, `src/authored/`, `src/components/` and `src/lib/` |
| `src/worker/` | the worker: a second entry point of the same package, started with its own command, which runs the background jobs (*How the application runs*, above): only the job handlers | `src/mechanics/` and `src/authored/` |
| `src/components/` | the components copied from shadcn/ui (the stack above), which own no messages, transport or state | `src/lib/` |
| `src/lib/` | shadcn/ui's helper for class names | nothing of ours outside itself |

**"The application" names the whole** — the routes, the worker, the mechanics and the authored artifacts together — never one folder. **The web service and the worker hold only their entry points** — routes and screens, and job handlers — **and the logic they share lives in `src/mechanics/`**, where the one path to a model is (*The model*, below). Dependencies run one way, so an authored artifact never rests on the code that runs the product, and neither `src/app/` nor `src/worker/` imports the other. **The import directions are rules, not packages:** a test, `layout.test.ts`, resolves every import to the folder it lands in and fails if one breaks the table, which holds inside one package as it would across several; separate packages would buy separate dependency lists and versioning, and the MVP needs neither. **The table lists every folder under `src/`**: `layout.test.ts` fails a file in any other, and a folder a tool needs joins the table with its import rule before any file lands in it: shadcn/ui's two have joined. The Drizzle schema and its migrations lie in `src/mechanics/database/`, and the sign-in adapter, its fake and the Better Auth configuration in `src/mechanics/sign-in/`, under `src/mechanics/`'s import rule, since they are code that runs the product; the one module of the web service that builds the real services, `src/app/services.ts`, passes them the database (#87). Code imports another folder through the `@/` alias, set in `tsconfig.json` as Next.js sets it for `src/`. Every script runs from the repository root. The files the application reads at run time — the Markdown contracts and the Collins copy — reach it in the build, which copies the `src/authored/` folder whole (*How the application runs*, above).

**The Practice Selection Policy is the component** behind SC §9.1's replaceable boundary (MVP §3). The strategy it runs — SC §9.1's *replaceable strategy*, §9.2's *initial strategy* — is stated by the [Practice Selection Strategy](../src/authored/practice-selection-strategy.md) and run by its code in `src/mechanics/`.

### The guardrails

**Decided jointly with Roi on 7 December 2026** ("The engineering guardrails", [#72](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/72)). Like the rules above, this governs how the design team builds the MVP and is not a product rule.

**Built in part.** The CI workflow, `.github/workflows/check.yml`, with each action pinned to a commit SHA; `npm run check`, with the typecheck, ESLint, Prettier's check, knip and Vitest; Node.js 26 pinned; the `validate-*` scripts moved into Vitest as tests; and every rule of the first table below but two exist in the repository. Since the walking skeleton ([#86](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/86)), Next.js's rules are in ESLint, Playwright runs in `npm run check` against the running stack, which the workflow starts first, and five rules of the second table below are built: the config module's, `react/jsx-no-literals`, accessibility, `eslint-plugin-playwright`'s and the container's. Since signing in ([#87](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/87)), two more are: one module writes each table, and the database tests under Testcontainers. Since asking for a flight ([#88](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/88)), one more is: one Zod schema for each job's data. Since the Package Designer ([#89](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/89)), one more is: context assembly is deterministic. Not yet built: the ruleset on `main`, and GitHub's secret scanning with push protection, which Roi approves with it; and the other rules of the second table, each with the code it checks.

**CI is the guardrail, and it blocks a merge.** A GitHub Actions workflow runs on every push and every pull request: it installs from the lockfile with `npm ci`, installs Playwright's browser and starts the local stack the end-to-end tests run against, as a developer does (*How the application runs*, above), and runs `npm run check`, and nothing else, so CI and a developer run the same command. No git hook runs the checks. **A ruleset on `main` makes the CI check binding**: every change arrives through a pull request, which needs no approval; the CI check must pass, on a branch up to date with `main`; nobody may force-push to `main` or delete it; and nobody bypasses the ruleset, Roi included. The ruleset names the CI check, so it is created once the workflow exists.

**A check fails or does not exist.** No check only warns. A check joins `npm run check` once the code passes it, or in the change that makes the code pass it.

**`npm run check` runs every check**: the typecheck, ESLint, Prettier's check, knip and the tests.

| Tool | Carries |
|---|---|
| **Vitest** | the unit and integration tests, run by `npm test`. The `validate-*` scripts move into it: each numbered check becomes a test named by its ID, each planted case a test that the check fails on it, and each script's PASS conditions, where it states them, the titles of its test file's `describe` blocks, never a comment (`CODING_STANDARDS.md`: a comment holds only citations). A test file sits beside the code it tests, as `*.test.ts` in that code's folder |
| **Playwright** | the end-to-end tests, the `async` Server Components Vitest cannot test among them, in an `e2e/` folder at the repository root; it joins `npm run check` with the first screen |
| **ESLint** | linting, with typescript-eslint's type-checked rules and Next.js's own rules |
| **Prettier** | the formatting of the code; ESLint leaves formatting to it, and the check fails on any code file Prettier would change. It leaves the Markdown files and the product's copy of the Collins graph as they are: a Role Contract's Part 2 is the model's prompt, so a rewrite would change what the contract does without a new version, and the copy is a snapshot (MVP §6) |
| **Node.js 26** | the runtime, pinned in `.nvmrc` and in `package.json`'s `engines`; CI reads `.nvmrc` |

**The rules the checks enforce**, decided jointly with Roi on 7 December 2026 ("The coding standards", [#76](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/76)). A rule that a check we run enforces — a lint rule, a TypeScript setting, a test or a repository setting — lives there and nowhere else; a rule no check we run enforces goes in `CODING_STANDARDS.md`, at the repository root, which `/code-review` reads during review and the agent writing the code does not load. ESLint runs with `--max-warnings 0`, so a warning fails like an error.

**Built by the build spec's first ticket:**

| Rule | Home |
|---|---|
| typescript-eslint's `strict-type-checked` preset and Next.js's rules | ESLint |
| no type assertion but `as const`, beside the preset's bans on `any` and the non-null `!`; a value the code knows is there is checked with `assert` | ESLint: `consistent-type-assertions`, `assertionStyle: "never"` |
| every `switch` over a union handles every member | ESLint: `switch-exhaustiveness-check` |
| no comment switches a check off: no inline ESLint configuration, and no `@ts-ignore`, `@ts-nocheck` or `@ts-expect-error`, except `@ts-expect-error` in a type-test file, where it is the test | ESLint: `linterOptions.noInlineConfig`, `ban-ts-comment` |
| no `Date.now()`, `new Date()`, `Math.random()` or `crypto.randomUUID()` in `src/mechanics/` outside one clock-and-ID module, so that a re-run builds the same keys and a draw repeats (PS-08) | ESLint: restricted syntax |
| a test mocks no module of ours: `vi.mock`, `vi.doMock` and `vi.spyOn` reach only outside services | ESLint: restricted syntax |
| an indexed read may be `undefined`; no `switch` case falls through; an override says `override` | TypeScript: `noUncheckedIndexedAccess`, `noFallthroughCasesInSwitch`, `noImplicitOverride`; the typecheck covers every TypeScript file, the tests and `e2e/` included |
| no unused dependency, export or file | knip |
| tests run in random order | Vitest: `sequence.shuffle` |
| no secret is pushed | GitHub's secret scanning with push protection, a repository setting Roi approves with the ruleset |
| CI runs the actions its workflow names, never a moved tag | each action pinned to a commit SHA |
| the code already written meets `CODING_STANDARDS.md` too: comments cut to citations, an outcome a caller must handle returned rather than thrown, the glossary's terms in names | the build spec's first ticket, beside the move of the `validate-*` scripts into Vitest |
| no `.env` file and no local Claude Code file is committed | `.gitignore`: `.env*` except `.env.example`, `.claude/settings.local.json`, `.claude/worktrees/` |

**Built by the ticket that writes the code each one checks**, since a check joins in the change that makes the code pass it (above):

| Rule | Home | Joins with |
|---|---|---|
| only the config module reads `process.env`, checking it with Zod, and it never hands out the environment's name (L6, L7) | ESLint: restricted properties | the config module |
| each database table has one module that writes it | ESLint: restricted imports | the Drizzle schema and the pilot directory |
| every word the pilot sees comes from `interface-words.ts`, by ID | ESLint: `react/jsx-no-literals` in `src/app/` | the first screen |
| accessibility | ESLint: `eslint-plugin-jsx-a11y`'s recommended rules; an axe scan in the Playwright tests | the first screen |
| an end-to-end test finds an element by role, label or text | ESLint: `eslint-plugin-playwright`, with `no-raw-locators` | the first end-to-end test |
| a database test runs against a throwaway, migrated PostgreSQL, and fails without Docker rather than skipping | Testcontainers, under Vitest | the first database code |
| a job carries only pointers into the record (L4) | one Zod schema for each job's data, of key fields only | the job queue |
| context assembly is deterministic (SC §11.4) | a test that assembles twice from the same inputs and compares | the Context Assembler |
| the container runs as a non-root user, and the build leaves out `.git`, `node_modules`, `.env*` and Claude Code's local files | the Dockerfile and `.dockerignore` | the container image |

**Held:** mutation testing waits for product development after the MVP. Health endpoints for the web service belong to the platform's ticket ([#69](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/69)).

**The build spec's first ticket builds the guardrails**, before the Next.js project is generated, so the generated code arrives under checks that already run. `create-next-app` refuses a folder that is not empty and writes its own ESLint configuration: the project is generated in an empty folder and moved in (*Where the application lives*, above), its ESLint configuration is dropped, and Next.js's rules join ours.

**A session running `/implement` commits to its ticket's branch, never to `main`**, and pushes only when Roi asks; `CLAUDE.md` holds the rule.

### The model

**Chosen jointly with Roi on 11 October 2026**, closing SC §22's *model vendor*, *model family* and *whether all LLM roles use the same model*. Roi has $100 a month of Anthropic credits and expects the MVP to use them; he wants the best model for each component, and a change of model to be a small change in code. SC §11.1 permits one base model across roles and does not require it, and SC §11.6 requires neither several vendors nor several families — independence comes from fresh contexts and the Context Assembler (SC §11.4), not from different models.

**The vendor is Anthropic, called through its API, and each LLM component has its own model.** The starting assignment is a hypothesis, revised from flights (MVP §12). **Each Role Contract states the model and effort it is written for**, in the *Model* and *Effort* lines of its header, with the reason in its Part 3 (decided jointly with Roi on 5 December 2026, "The flight record", #55). A contract and its model are one pair under one version: the contract's text is tuned for its model, so a change of model is a new version of the contract, and the version a flight records names the pair that ran. An open conversation keeps the pair its first call ran on (*How the application runs*, above). The headers are the one source of the values, which this document does not repeat. Each LLM receives Part 2 of its Role Contract only, its stable prompt; the header and Parts 1 and 3 are for people and for code (each Role Input Contract).

Each effort starts at the model's own default (Anthropic's models page), **set explicitly in the call** so the stamp below is true. A component's effort rises only when its first real run shows a need.

**Three rules bind how the model is used.** Like the pipeline rules above, they govern how the design team builds the MVP and are not product rules.

1. **No model writes its own stamp, and one place in the code holds each component's model and effort.** Every LLM output is recorded with a stamp beside it — the component, its model ID and effort setting, and the versions of the artifacts its context was built from (`producedWith`) — that code writes: the model and effort the call ran on — from `MODELS`, which code builds from the Role Contracts' headers, or, for a later call of an open conversation, from its first call's stamp — and the versions from the Context Assembler (SC §11.4). An LLM output's own schema has no field for a stamp; the [Stamp schema](../src/authored/stamp.schema.ts) holds its shape, and a check fails any LLM output schema that has one. **SC §5.4's references are kept by the stored event**, the output together with its stamp. SC §5.4 does not name the model, so recording it is the design team's addition, made for the defect test (MVP §2). The model is recorded as configured; Anthropic states that *"every Claude model ID is a pinned snapshot, including the dateless IDs"*, so the ID names one model, and the configuration is trusted rather than checked against the API's reply. A failed flight then points at that component's model, effort and artifact versions. Decided jointly with Roi on 4 December 2026. The application builds this as `generate()`, the only path to a model, and `Generated<T>` (decided jointly with Roi on 5 December 2026, "The flight record", #55). **One call of `generate()` is one attempt:** it builds the event's key and, if the flight record already holds it, returns what is stored there — a re-run after a crash — with its outcome, so that a stored refusal or failure sends the caller on to the next retry as it would have; otherwise it calls the model through Anthropic's SDK with that model and effort, the effort sent explicitly on every call and server-side fallback off; keeps the output exactly as the model returned it, whole, and never a parsed copy: the model-call event holds that raw output, and the parse reads it from there, so a parse that throws loses nothing and is recorded as a refusal; parses the output against its schema, runs any check the output must pass before it is used (for the Runtime, the Move check as soon as the Move is complete, and the turn checks when the turn ends), writes one model-call event, and returns `Generated<T>`: the output, its stamp and its key, branded so that code outside `generate()` cannot build one by accident. The SDK's own retries of a network error or an overload are transport retries: they are the SDK's, and our code does not count them. **The model call's timeout and the SDK's transport retry count are settings** (#79), beside the API key and the base URL: the config module reads all four, and `generate()` passes them to the client it builds, so the SDK reads none of them from the environment; tests point the base URL at a fake. Our code keys and counts each output a model returns, and the caller retries through the one retry function (*Errors, retries and logs*, below), since a Runtime retry changes the context. `layout.test.ts` fails if any file but `src/mechanics/generate.ts` imports the Anthropic SDK.
2. **Our Zod schemas stay the authority on every output.** Anthropic's constrained output, if used, takes a reduced copy of a schema: the API answers an unsupported constraint with a 400 error, and the Flight Package schema uses string and number limits and `refine` checks that JSON Schema cannot hold. No layer for several providers is built before a second provider exists (SC §4.1). A change of model is a new pinned version, and the authored artifacts tuned for the old one are tuned again as new versions (MVP §12), the Role Contract that states the model among them.
3. **The first real run of each component is the test of its model.** No comparison of models is made before it. What would change the choice — for a start, the share of outputs that fail their schema (the second pipeline rule, above, records each one) and an Evaluator that classifies arrival on a well-organized answer with no usable move (SC AT-16) — is written down before the run. Evals for models, prompts and effort come as the system matures.

### The Run Harness

**Decided jointly with Roi on 4 December 2026** ("The Run Harness", [#46](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/46)), and its scheduler on 6 December 2026 (#57). Like the rules above, these govern how the design team builds the MVP and are not product rules.

**Our code, with the queue as its scheduler.** The Run Harness is a duty SC §14 states: state, the event log, an immutable Scenario World, a clear ending, persistence. Our code carries that duty. The job queue schedules the background steps: each job holds pointers into the record and queues the next, and the queue knows nothing of pilots, Moves or Collins and remembers no work (L4). Waiting for the pilot is the record's: between pilot messages nothing runs. Our retry function (*Errors, retries and logs*, below) retries an output that fails its schema or the turn checks. **The Run Harness's remit is the whole flight pipeline**, from the pilot's request to the end of the Session Analyzer's work.

**Only our code writes the flight record, from what our code observed.** Neither the queue nor any model writes into it. **Each event has a key that says what it is** — the flight, the step, the attempt, the turn index and the retry number — so the record tells a retry from a re-run after a crash. *Attempt* names which Flight Package (1 to 3) for the Package Designer's and the Package Quality Gate's steps, which dispute for a dispute's steps, and which design-team read; a part a step does not use is stored as `""` or `0`, never empty, so that the unique key in storage catches a repeat (`KEY_PARTS` in the [flight-record schema](../src/authored/flight-record.schema.ts)). Without *attempt* the key could not tell the second package from the first package's first retry, nor one dispute's first turn from another's (decided jointly with Roi on 5 December 2026). A step re-run after a crash builds the same key: before calling a model, it looks for its key and uses the stored output instead of calling again. A retry builds a new key and is kept (the second pipeline rule, above). A pilot message is keyed by its turn index, so a double submit is written once. **One window stays open:** a crash after a model replies and before its output is written loses that output, and the step calls the model again; writing each output as it arrives narrows the window and does not close it. The record does not show that a crash happened; where keys work, a crash is not a failure of the flight.

**A limit bounds what the machine does alone, never how long the pilot flies.** There is no turn cap (PC §12.5). The first limits, guesses with no flight behind them:

- **A model call that fails after the SDK's transport retries, or whose output fails its schema,** is retried twice. A request the API refuses outright, such as one too long for the model's context window, is not retried, since it cannot succeed (MVP §9).
- **A Runtime turn that fails its schema or the turn checks is refused**: it is kept, and the Runtime is asked again at most twice, given the refused turn and the reasons (RC-01). These are the same two retries as above, not two more. *Refuse* is the Run Harness's word for an output it will not use, a turn included; *reject* is only the Package Quality Gate's verdict. If every attempt fails, the flight does not end: the pilot is told the simulator could not answer, and may try again or end the flight. Trying again continues the retry count at the same turn index (3, 4, 5), each request allowed the same two retries; and the record refuses a second accepted or delivered output at one turn (decided jointly with Roi on 5 December 2026).
- **The Package Designer and Package Quality Gate loop** produces three Flight Packages at most. When the Gate sends back the third, the loop has run out: a Run Harness event, not a Gate verdict, so `reject` stays unproduced. The pilot is told no flight could be prepared and may ask again, which starts a new Practice Brief. The wait is recorded (MVP §5, row 4) and bears on PC P7. **Each package attempt is a job of its own** (decided jointly with Roi on 7 December 2026): the job that prepares the flight writes the Practice Brief and the bundle and queues package 1; a package's job runs the Package Designer's call and the Package Quality Gate's call, each with its retries, reads from the record what the Gate sent back of the package before it, and queues the next package when the Gate sends this one back. Re-running any of these jobs adds nothing, since each write goes to a taken key, and a package's job that finds the request ended does nothing. **A job never expires while one of its calls can still succeed**, so a package's job may run, for each of its two model steps and each of the retry function's three attempts, the model call's timeout once for each transport try — the SDK's transport retries plus one — and the SDK's longest wait before each transport retry, 60 seconds, plus a margin of 60 seconds; code works this out from the config module's settings when it queues the job. These jobs run in the background, and the time they take is accepted.
- **A preparation that fails after its last attempt** — a Package Designer or Package Quality Gate call with no usable output after its two retries, or a failure the job queue's own retries do not clear — ends the request as the package loop running out does: the Run Harness records *preparation failed*, once, and the pilot is told no flight could be prepared and may ask again (interface specification, IF-04, IF-06), so that a failure never locks the pilot out (#79). It is written only when the last attempt truly fails: when a call's retries run out, or when the job queue passes a job it retries no more to its dead-letter queue (decided jointly with Roi on 7 December 2026).
- **One ending for one request** (decided jointly with Roi on 7 December 2026). *Package flown*, *package loop exhausted* and *preparation failed* each end a request; the flight-record schema's checks over the whole flight refuse a second, so the first stands.

**Only the pilot ends a flight** (MVP §8). The Run Harness never ends one on its own: SC §14.1 says it *MAY* end the interaction, which permits and does not require it, so never using that permission breaks no rule. It records an *End flight* event, and code reads from the Moves before it whether an end proposal was open — one is open from the Runtime turn that makes it until the pilot's next message.

**The events the Run Harness writes**, each with its key:

- **before the flight:** the pilot's request; the Practice Brief; the bundle; each model call, with its full assembled context, its output as returned, whether it was used, refused or failed, and its stamp; each package's code checks; each Quality Gate verdict; the package loop running out; the preparation failing; the package flown;
- **in the flight:** the scene shown; each pilot message, with how long the pilot waited; each Runtime turn — delivered, refused, failed, or stopped by *End flight* as it streamed — with when its first word reached the pilot, and the whole output of each but a failed or stopped one; the *End flight* event;
- **after the flight:** the debrief shown, and each corrected one; each dispute's opening, the pilot's turns in it, the pilot ending its talk, and each acknowledgment; the pilot leaving the debrief (*debrief closed*, interface specification, IF-19) — the Evaluator's turns and decisions are model calls, and a talk turn keeps when its first word reached the pilot; the Session Analyzer's join accepted; the comparison of undeclared help; the dropped declarations;
- **at any time:** a model call that failed, a context-window overflow included (MVP §9); a design-team read.

**Worked out, not written:** how long the pilot waited, from the events' times, to the first word of a streamed turn; whether a flight is still open — flown and not ended; the pilot's current flight, from the request to *debrief closed*, or to the package loop running out or the preparation failing (interface specification, IF-04); each end proposal, and whether one was open at *End flight*, from the Runtime Moves; and MVP §5's row 8, from the outputs that carry it (decided jointly with Roi on 5 December 2026).

**"Versions exist"** (SC §15.3) is met in two places: the Context Assembler refuses to load an artifact that states no version (SC §11.4), and the record writer refuses an event whose stamp is incomplete: a stamp is complete when its `producedWith` names the version of every versioned artifact the Role Input Contract loaded. The Package Quality Gate's code half adds no check, since the Flight Package carries no stamp of its own; SC §15.3's list carries no normative term, so this is a reading, not a departure from a rule.

### Errors, retries and logs

**Decided jointly with Roi on 7 December 2026** ("The coding standards", [#76](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/76)). Like the rules above, this governs how the design team builds the MVP and is not a product rule. **Built in part:** the one result type is in `src/mechanics/result.ts`, the route handlers' wrapper in `src/app/route-handler.ts`, the job handlers' wrapper in `src/worker/job-handler.ts`, the logs in `src/mechanics/log.ts`, `generate()` in `src/mechanics/generate.ts` and the one retry function in `src/mechanics/retry.ts` (#89).

**Errors and retries are to be one mechanism that every part of the application uses**, not a practice repeated where each call is made:

- **One retry function**, the Run Harness's, through which every model step retries a model call that fails, or an output that fails its schema or its checks (*The Run Harness*, above). It holds the limits (*The Run Harness*, above) in one place, and each step supplies only how its next attempt's context changes: the Runtime's carries the refused turn and the reasons (RC-01). The SDK's transport retries stay the SDK's, and no other retry loop exists.
- **One result type** for an outcome a caller must handle, such as a failed check or a malformed output, used throughout `src/mechanics/`. Only a failure of an outside service, or a broken invariant, is thrown; `generate()` turns a parse that throws into a recorded refusal and a failed call into a recorded failure (*The model*, rule 1). `generate()` builds the Anthropic client itself, since it alone imports the SDK, and takes a fake in tests.
- **One wrapper for the web service's route handlers and one for the worker's job handlers.** Each catches an unexpected failure and logs it; a route handler's wrapper answers the pilot with the interface specification's words for a failure where it gives them (IF-12, IF-13, IF-17, IF-25), and with `failure.unexpected` for an unexpected one (IF-31). A failed model call is already in the flight record, written by `generate()` (*The Run Harness*, above). No handler catches on its own, and no `try`/`catch` exists outside `generate()` and the two wrappers.

**Logs are a stream of events**, as in the twelve-factor app the laws above build on: each process writes structured JSON lines to standard output, and the host collects them. The flight record holds a flight's events; the logs hold the rest, such as a crash or a failed start. A log line never holds a secret, a pilot's email address or the content of the record, and names a flight by its keys.

`CODING_STANDARDS.md` holds what follows for review: no other retry loop, and no other `try`/`catch`.

### The flight record

**Decided jointly with Roi on 5 December 2026** ("The flight record", [#55](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/55)), closing SC §22's *storage technology* for the MVP. Like the rules above, this governs how the design team builds the MVP and is not a product rule.

**The flight record is stored in PostgreSQL, through Drizzle** (#88). One table holds the events, with a unique key on the five key parts and a sequence column that keeps the order code wrote them; one module, `src/mechanics/flight-record-store.ts`, writes it. **The database refuses any change to it through privileges** (#57): the application's role does not own the event table and has no update, delete or truncate rights on it, so the record's add-only rule (MVP §5) is enforced below our code, and no trigger is needed. The queue's tables sit outside that guard. A write at a taken key is refused whatever it holds: the first write stands. Our Zod schemas stay the authority on every event's contents; Drizzle carries one thin table.

**Why.** The storage needed a unique key, for the re-run and double-submit rules above; refusal of any change; JSON contents estimated at 2 to 4 MB a flight, before any flight has run, most of it the full assembled contexts, which are stored whole (MVP §5); and queries by pilot and by step, for selection's history (PS-03) and the last flown package on an aim. PostgreSQL holds all four, and runs as a service on the laptop and in the cloud alike (L7, L9); SQLite would need a host with a persistent disk, and plain files can enforce neither a unique key nor a refused write. Drizzle declares the table in TypeScript and takes raw SQL migrations, where Prisma would add a second schema language beside Zod.

### How a pilot identifies themself

**Decided jointly with Roi on 5 December 2026** ("The pilot's interface", [#56](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/56); interface specification, IF-30), and the sign-in library and the pilot directory on 6 December 2026 (#57), and local sign-in, its allow-list hooks and the directory holding each pilot's address on 7 December 2026, in the build spec ([#79](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/79)). Like the rules above, this governs how the design team builds the MVP and is not a product rule.

**A pilot signs in with a Google account, or with an address and a password, and only the two pilots' addresses are let in.** Each method is turned on by a setting: tests and the laptop use local sign-in, and Google sign-in is tested by hand on localhost (#79). The addresses are held in the release's configuration, never in the repository (L6). **Better Auth** is the sign-in library, behind an adapter of ours that keeps its words, with a fake for the integration tests. **Our hooks check the two-address allow-list**: before Better Auth creates a user, an address not on it is turned away (`user.validateUserInfo`), so no account exists for anyone else; and on every sign-in, a returning one by either method included, before a session is made (`databaseHooks.session.create.before`). The test that only the two addresses get in runs at build time. The sign-in's callback address must match the deployed host, so it is chosen with the platform (*How the application runs*, above). **A sign-up race when hosted:** the allow-list hook cannot prove that the person typing an allowed address owns it, so whoever first signs up with it gets that account; the laptop stack, bound to 127.0.0.1, closes this, and before hosting the platform's ticket creates both accounts first (#79).

**A pilot's `pilotId` is our own opaque ID, held in the pilot directory our code writes** — never a name, since the pilot is a seat (PC §4.1), and never an email address. Every flight-record event carries it (MVP §5). The directory has two tables: *pilots*, each holding a `pilotId`, a UUID our code creates the first time an allowed person signs in, and the pilot's allowed address, private to the database and never in the repository or a log; and *sign-in identities*, each holding a provider and the provider's account ID, linked to one `pilotId`, added and never rewritten — the application's database role may only read and add to both tables. On every sign-in, by either method, our code finds the `pilotId` from the address and then adds the identity (#79). Better Auth's own tables hold its users — each with an address — their accounts with the local passwords, and the sessions with each one's IP address and browser, and can be lost (L1): losing them loses the local passwords, which are set again, and signs every pilot out. So a pilot's history survives a second sign-in method, a change of provider, or a change of Google account.

**Warrant.** SC §22 says these decisions *"MUST be derived later from validated product needs."* These choices are derived from the needs the MVP states (MVP §3–§8) — the model choice also from the credits Roi has, and the stack from the laws in *How the application runs*, which are agreed hypotheses — and none of those needs has yet been validated by use — the MVP is what will test them. Whether needs stated but not yet validated meet that `MUST` is a judgment, not a check; the design team made the choice on that reading, and records it here so it can be revisited.

---

## 12. How the held work proceeds

**Decided jointly with Roi on 3 October 2026.** The order is tracked on [#31](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/31), one ticket per step.

**An authored artifact is one the design team writes or curates and the MVP runs on: a component reads it, enforces it, or is built to it.** The artifacts in MVP §9's bullet *The authored artifacts the MVP needs*, the schemas and the interface specification MVP §10 names, and the product's copy of the JIM COLLINS graph (MVP §6) are all authored. What the system writes — a Flight Package or an Evaluation Report, for example — is generated (SC §19.6).

### First versions, revised from flights

**Each authored artifact starts as a first version and is revised as the pilots fly.** The MVP is a working application, and learning how to define and use its LLM components is itself what the MVP iterates on.

- **A first version satisfies every binding clause the MVP could violate** — MVP §1's test, applied to every clause. That includes the clauses only a run of flights can violate (MVP §3), not only those the first flight could. A first version that is present but empty does not meet it.
- **Every revision is a new version, and each flight records the versions it ran on** (MVP §5, SC §5.4), so the defect test (MVP §2) points at the version that failed.

Two facts favour this over settling each artifact before any flight. MVP §9 holds how much the debrief's stated criteria reveal *"with a real generated debrief in hand"*, so the Evaluator's Role Contract cannot be complete first; and SC §21's open questions *"are learned through actual flights"* — `SC-OQ-06` revises the Variation Policy and `SC-OQ-13` the Package Quality Rubric.

**No item on SC §22's list closes by default.** Each — the definition format included — closes as a named decision where it is first needed, derived from a need the MVP states, on the reading MVP §11's warrant records. The format may differ by kind of artifact: SC §19.1 calls Contracts *"text or structured-text"* artifacts.

### The order

The held work runs in eight steps. Each decides first versions of authored artifacts, or technology choices, that later steps rely on. ("Step" here is a step of the held work, not a step of the flight pipeline in MVP §11.)

| Step | Decides | Waits for |
|---|---|---|
| 1. What a flight is | the scenario grammar and the Flight Package schema | — |
| 2. The Collins data | the format of the product's copy of the JIM COLLINS graph, and the code that reads it | — |
| 3. Collins in a flight | who composes each pre-flight Collins Evidence Bundle, the Collins grounding policy, and what happens to a Collins dispute about a concept the bundle lacks (MVP §6) | steps 1 and 2 |
| 4. The model | the model vendor and family, and whether all LLM components use the same model (SC §22) | — |
| 5. Producing a package | the Practice Selection Strategy and its first weights (MVP §7), the Practice Brief's fields, the Variation Policy, the Package Quality Rubric, and the Package Designer's and Package Quality Gate's Role Contracts and Role Input Contracts | steps 3 and 4 |
| 6. Flying | the Runtime Move schema, and the Runtime's Role Contract and Role Input Contract | step 5 |
| 7. After the flight | the Evaluator's Role Contract and Role Input Contract, the Evaluation Report schema and the Feedback Record schema | step 6 |
| 8. The application around the flights | the flight-record schema and the storage, the interface specification and how a pilot identifies themself, and the deployment | step 7 |

**The Run Harness's mechanics had their own ticket**, [#46](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/46), split from step 6 and decided on 4 December 2026 (MVP §11, *The Run Harness*). **The Session Analyzer had its own ticket too**, [#48](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/48), split from step 7 on 4 December 2026 and decided on 5 December 2026 (MVP §4). Step 8 waited for it and for the research on the pilot's interface ([#50](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/50)); the research on debriefing and feedback ([#49](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/49)) feeds the Evaluator's next version and blocks nothing.

**Steps are taken up in table order, and a step with nothing to wait for may run alongside others.** Step 1 comes before step 2 because the scenario grammar decides what the Collins data must serve; the dependency between them is weak, so step 2 waits for nothing. Step 4 comes before step 5 so that the first prompts are written for the model they run on.

**One of MVP §9's held questions waits for flights rather than for a step:** whether the marking rule rises into SC. Whether a post-flight Collins Evidence Bundle is earned was answered on 4 December 2026 for disputes only (DR-0021).
