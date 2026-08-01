# Repository instructions

Guidance for any coding agent working in this repository. `AGENTS.md` is a symlink to this file — one set of instructions, no sync to maintain.

## What this repository is

A design repository for the **Collins Strategic Flight Simulator** — a deliberate-practice system that develops Collins-informed strategic advisory capability through simulated flights. There is **no code, no build, no lint, no tests, no package manifest**. The artifacts are governing documents, and the work is designing the system, not implementing it yet.

Both governing documents are deliberately implementation-neutral: they do not select a language, model, framework, database, interface, or deployment topology, and a session must not silently decide one.

## Reading the documents

`docs/` holds Markdown, read directly. The Product Definition and the Constitution are ~80KB each and paginate across several `Read` calls — section headings are preserved, so `Read` with an offset against a heading line is the efficient way back into a known section.

Read the whole document. Search locates and falsifies; whether something is present, built, or anchored is a reading judgment, not a grep result (see Working method).

## Authority order

| Document | Status | Load when |
|---|---|---|
| **Product Definition** · `docs/product-definition.md` | Highest product authority. Product constitution. | Any question of product intent, invariants, capabilities, arrival, evaluation authority |
| **System Constitution** · `docs/system-constitution.md` | Derived from and subordinate to the Product Definition. Final high-level design for Capability Model discovery. | Any question of system responsibilities, domain objects, role authority, information flow |
| **Capability Model Design Foundation** · `docs/capability-model-design-foundation.md` | Subordinate to both. Authorizes the first capability probe; **not** a capability catalogue. | Capability Model work only |
| **External Lens** · `docs/external-lens.md` | One reader's analysis. **Not governance.** | Stress-testing a design decision |
| **Behavioural-Spec Testing** · `docs/behavioural-spec-testing.md` | Findings + method record. **Not governance.** | Designing how a behavioral constraint would be tested |

**A document is addressed by its role, never by its version** — see Working method. Each document states its current version in its own header block; no filename or reference here carries one, so a version bump changes the document and nothing that points at it.

**External Lens read an earlier Constitution (v0.2).** The Constitution's §26 lists what changed since. Check every Lens concern against §26 before treating it as open — architectural selective blindness, Roi barred from the controller seat, evaluator-relationship logging, governance/provenance separation, and Field Evidence Records were all actioned. Re-litigating them is a bug. **One exception: assurance classification (§26 item 3) overclaimed** — the four-class taxonomy was defined and never applied, and no clause in either governing document carries a class. That gap is live work, settled in [#4](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/4), [#9](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/9) and [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10); do not shut those tickets down as re-litigation. **The mechanism is in-situ prose, never a class letter** (#9) — §26.3's replacement must not claim requirements are *classified*. **Coverage is every normative clause in both documents** (#10) — the *"important"* limiter in §4.7's Decision, §6.2 and §26.3 governs downstream artifacts only; §4.7 Invariant 1 and AT-24 carry none.

**Behavioural-Spec Part II is gated.** Its §22 readiness gates (a Capability Definition, a Flight Package with a fixed Scenario World, a written role constitution, real flight transcripts) do not exist. Do not build a test harness against documents.

## Where the work stands

The next step, per Capability Model Design Foundation §17, is **Stage A: ontology-blind distinction elicitation** — three generated decision-point sets, Moshiko plus one independent reader, independent responses recorded before any discussion, scenario-author intent sealed in advance. Then a decision gate before any full probe.

Explicitly, from §17: the next step is *"not another abstract Capability Model document and not a YAML schema."* That is the temptation a fresh session walks into.

Open hypotheses, questions, and readiness gates are tracked in `docs/validation-register.md` (48 items, seeded from the four documents). Cite items by prefixed ID — `SC-OQ-15`, `PD-OQ-10` — because the source documents collide on bare `OQ-nn`.

Two independent reads converge on the first empirical question worth answering — **is scaffold weight (not scaffold count) recoverable from a flight record?** (`BST-G-05` / `SC-OQ-15`, upstream of much of the register.) External Lens "What this reader would want to know first"; Behavioural-Spec §22 Gate 5, which also gives the instrument: run flights by hand, author writes a sealed self-report before any grading, a fresh-context reader judges the transcript alone, compare. No code required.

## System spine

```
Practice Selection Policy → Practice Brief → Package Designer → Flight Package
  → schema validation → Package Quality Gate → manual approval (current policy, Const §15.2)
  → Context Assembler → Run Harness ↔ Runtime
  → Flight Run → Evaluator ∥ Session Analyzer → Feedback Record → Evidence Portfolio
  → Learner Model → Learner Adaptation Overlay → back into selection
```

Domain objects are enumerated in Constitution §6 (stable, manually governed) and §8 (generated/runtime). Acceptance tests: Constitution §20 (AT-01..31), PD §23 (AT-01..16). Open questions: Constitution §21, PD §29. Anti-product states: PD §22.

## Invariants that change what a session does

- **Meaning is declarative, mechanics are code, judgment is LLM** (Const §5.3). Capability meaning, evaluation standards, and role contracts live in versioned artifacts — never buried in code or prompts. But this is not configuration-only programming: no giant YAML rule system, no policy DSL.
- **Selective blindness is architecture, never instruction** (Const §6.9, §11.4, AT-25). A deterministic Context Assembler enforces each Role Input Contract. Never implement blindness as "you have received X, ignore it."
- **Moshiko's channel is authored artifacts only** ([#6](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/6)). He is a product co-lead **and** a Stage A blind reader who never operates the system and never works in this repo — his whole interface is questions, feedback forms, and composed tasks. CMDF §13.1 forbids **Stage A elicitation material** from naming a capability, PD §8's seven, the admission criteria, or the intended distinction; #6 extends that outward to **every channel** — nothing reaching him on any channel may carry those, sealed scenario intent, or design rationale. The clause governs the material; the outward scope is a decision, not a citation. He flies as a learner (Const §14, §16.8), and **Roi composes his flight feedback** rather than the system emitting it — an Evaluation Report inherits from the Capability Definition (§7.1) and would name the forbidden list. His authority is **content, never structure or governance** (Const §6.2): route *"is this sound?"* to him, never *"is this allowed?"*. Unlike §6.9's, this blindness is procedural and unenforceable (`CM-D-01`) — cheap to protect, unrecoverable once lost.
- **Hypothesis-blind package generation** (Const §8.1). The Practice Brief carries structural test conditions, never the predicted learner failure.
- **Only the package is coupled to the capability** (Const §6.2, §6.3). Flights are **aimed** — aim with **PD §8 as-is**, and never manufacture a CMDF §11.1 definition to make a flight legal. Everything downstream — stopping authority, Runtime, Session Analyzer — is loose *by design, not by omission*: **do not tighten it.** The lowered fidelity is scaffolding, and directional — it rises, never falls. Derivation and the standing objection to it are in the Validation Register under `SC-OQ-19` ([#5](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/5)).
- **Runtime improvises language, never material reality** (Const §4.5, §8.3, AT-05).
- **Complexity must be earned by evidence** (Const §4.1, AT-15). Before proposing any new intelligent component, show why an existing role, deterministic code, a declarative definition, or a manual process cannot carry the responsibility.
- **Cross-role Collins grounding** (Const §6.8, AT-17). Any substantive Collins claim by any generative role must resolve to retrieved Collins evidence with provenance; where support is insufficient, qualify, defer, or withhold rather than assert. Source fact, Collins claim, simulator inference, scenario fact, and learner hypothesis stay distinct (PD §5.3 P13).
- **The Atlas is a pointer, not the corpus** (PD §2.1, §7.1, App. B). The Jim Collins Graph Atlas is a navigation map into the AnyType graph; rich node bodies and live relations live in the graph itself (`mcp__anytype__*` tools reach it). A keyword match is not proof a concept applies, and the Atlas must not be assumed to hold complete case or tool content. The concrete index in this repo today (`docs/agents/jim-collins-atlas.md`, see Agent skills) is a design-time aid for grounding Collins claims during design work — not yet a product component; if the Atlas becomes a runtime dependency, that's a product decision to make explicitly, not to back into.
- **Evidence before conclusion** (Const §4.4, §9.4). One flight is one performance sample, never a capability claim.
- **Version-stamp everything** (Const §5.4). Generated artifacts retain references to the versions that produced them.
- **Assurance class is stated, not assumed** (Const §4.7). Structurally enforced / mechanically auditable / semantically assessable / empirically validated. Do not present an empirically validated principle as mechanically guaranteed.

## Two senses of "agent"

Distinguish them or the two get confused:

- **Product roles** — Package Designer, Runtime, Evaluator, Session Analyzer, Learner Model. These are responsibilities with fresh contexts and input contracts. They are *not* a requirement for separate software agents (PD §15), Sparring and Coaching are behavioral patterns of one Runtime LLM (Const §13.1, AT-04), and the Evidence Portfolio is not an LLM at all (Const §16.3).
- **Design-time subagents** — agents we define in the harness to do the design work itself (cold reads, elicitation, independent critique). These exist to enforce blindness during design, not to mirror the product architecture.

## Live tensions — do not resolve silently

- PD §8's seven primary capabilities remain operative until formally amended (CMDF §14.2). Combining, splitting, or removing one requires evidence, an explicit decision, a PD amendment, and a Decision Record.
- Capability Definitions are person-independent (CMDF §2.2), but the Product Definition is still Roi-specific in product language. The broader learner requires a later PD amendment — not a silent adoption.
- Transfer and Adaptive Response appear as both capabilities and evidence qualifications. CMDF §14.2: a reason to test them, not to delete them by assertion.

## Working method

This section is operative for routine work — do not load anything further to act on it. `docs/working-with-roi.md` holds the full text with the WHY behind each rule; load it only when the method itself is the subject (onboarding a collaborator or subagent, adjudicating a process disagreement, amending these rules). It is authoritative where the two differ.

Roi is the Architect-Director: he sets architecture, constraints, and vocabulary and holds judgment. He does not read implementation detail. Judgment is joint — say "we decided," and treat any unaided lean of yours as a hypothesis for the joint instrument to test.

- **Lay the floor before forks.** Before options or drafts: what the target requires → what we have → the governing constraint. Get agreement on that first. The foundation very often resolves the forks by itself.
- **Onboard → Plan → Execute.** Read the named documents, explain your understanding back *before* proposing. Written plan, reviewed, then phase-by-phase execution. When asked to plan, strategize, or think — do not launch agents or start building.
- **Decide the foundation first, on the merits.** "Leanest intervention that could work" is a tell that a locked decision is being shielded rather than tested.
- **Adjudicate jointly.** Per finding: restate → verdict and reasoning → named fix and layer → stop and decide together → only then apply. Never adjudicate and apply in one pass. Map every numbered memo item to where it landed, including items deliberately not actioned.
- **Blindness is enforced by infrastructure.** A cold read, an independent critique, an elicitation that must not see the answer key — separate session or subagent, never an instruction to yourself. Disclose any contributor and its permitted inputs *in advance*.
- **Read; don't grep.** Search locates and falsifies. Whether something is present, built, or anchored is a reading judgment.
- **Pre-register the pass condition** before running a check, then log fresh findings rather than chasing them.
- **Governance economy.** Always-loaded documents carry current governing meaning, not accumulated history. Amend by clean replacement; push the why into a Decision Record (`docs/adr/`) or the Validation Register (`docs/validation-register.md`) — Const §5.5, §19.7.
- **A document is named for its role; the version lives inside it.** Filenames are role slugs (`docs/system-constitution.md`), never versioned. A document states its own version in its header block, and git holds the history. Applies to every new document and every reference to one: cite the role, never the version. Const §5.4 is satisfied by the version *field*, not the filename — a version stamp is a fact about a document, not its identity. Keep a version in prose only when it is a substantive claim (*"External Lens read v0.2"*, a provenance stamp), never as a way of naming the current document.
- **Vocabulary is architecture.** Use the documents' terms exactly — Flight, Flight Package, Scenario World, Practice Family, Practice Brief, arrival, productive stopping, scaffold, Assistance Profile. When a term changes, sweep it everywhere in one pass.

Roi wants honest advisory, not agreement. State the risk plainly and let him decide. Report structural failure rather than defend a repair; "this is the weakest of the batch" is acceptable, a defence is not.

## Agent skills

### Issue tracker

GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles, unchanged. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context. Vocabulary lives in the governing documents, not `CONTEXT.md`; `docs/adr/` holds the Constitution's DecisionRecords. See `docs/agents/domain.md`.

### Jim Collins Atlas

Load only when a task needs to ground a claim against the AnyType **JIM COLLINS** space (`mcp__anytype__*` tools) — never part of the always-loaded set. Auto-generated from the AnyType export; do not hand-edit, re-export and regenerate instead. Design-time navigational aid today, not a product component (see the Atlas invariant above). See `docs/agents/jim-collins-atlas.md`.
