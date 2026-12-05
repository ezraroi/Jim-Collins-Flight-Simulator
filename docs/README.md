# Documents

What each document in this repository is for, when to load it, and what governs what.

This file and `CLAUDE.md` are the **only always-loaded documents** — by convention, enforced by a pointer in `CLAUDE.md` rather than by the harness. **Everything listed below loads on request or after discussion**, never on an agent's own judgment of relevance.

**How this index works.** Each entry is one sentence that both describes the document and says when to open it — those are the same fact. A document's own version, date, status and purpose live in its header block; its kind is the folder it sits in.

**What this file owns:** everything true of the document *set* rather than of one document — authority rank, when to load, how to read across them, how to cite across them. What it must not hold is anything a single document already states about itself.

**A document is named for its role; the version lives inside it.** Filenames are role slugs — `governance/system-constitution.md`, never `… System Constitution v0.3.md` — and no reference to a document carries a version number either. The document states its own version in its header block and git holds the history, so a version bump changes the document and nothing that points at it. A version appears in prose only where it is a substantive claim (*"External Lens read v0.2"*, a provenance stamp), never as a way of naming the current document.

**The folders layer by rate of change.** `governance/` changes rarely and by amendment; `method/` the same, on the collaboration rather than the product; `validation/` changes as evidence arrives; `decisions/` only ever grows; `tooling/` tracks whatever tools we happen to use and carries no product meaning. The layering is what tells you at a glance which decisions are settled and which are still open.

---

## `governance/` — binds

The product's governing documents, in authority order. **The rule the order runs on is [Product Constitution §6](governance/product-constitution.md)** — a lower document may specialize what sits above it, never weaken or contradict it — which is also where `governing document` is defined and where the Product Constitution states that nothing governs it. **Which documents fill the order is derived**, not quoted: the System Constitution validates against the Product Constitution (§23), and the Capability Model Design Foundation defers to the Product Constitution (§2.1, §14.2) and to the System Constitution (§7.1, §14.3).

**Two of the three are `Constitution`s** — §6's property: a governing document that decisions are tested against, rather than one read and applied inside one area. The Capability Model Design Foundation is governing and is not one. Nothing below this folder carries the word: the six per-role artifacts are `Contract`s (System Constitution §6.5).

System Constitution §7.1 is the same shape over **runtime artifacts** — Capability Definition → Practice Family → Flight Package → Evaluator — and neither it nor §6 derives from the other. For documents, cite §6.

1. **[Product Constitution](governance/product-constitution.md)** — highest product authority: any question of product intent, invariants, capabilities, arrival, or evaluation authority.
2. **[System Constitution](governance/system-constitution.md)** — derived from and subordinate to the Product Constitution: any question of system responsibilities, domain objects, role authority, or information flow.
3. **[Capability Model Design Foundation](governance/capability-model-design-foundation.md)** — subordinate to both, and not a capability catalogue: Capability Model work only.

The first two are ~80KB each and paginate across several `Read` calls. Section headings are preserved, so `Read` with an offset against a heading line is the efficient way back into a known section.

## `authored/` — what the MVP runs on

At the repository root rather than under `docs/`, because the application reads these files at run time. An **authored artifact** (MVP Definition §12) is one the design team writes and a component reads, enforces, or is built to. Each is a first version, revised from real flights, and states its own version.

- **[Scenario grammar](../authored/scenario-grammar.md)** — the rules for what counts as a valid scenario, each with an ID (`SG-nn`): open it when writing or judging a scenario, or when another authored artifact cites a rule.
- **[Flight Package schema](../authored/flight-package.schema.ts)** — the shape of one Flight Package, as a Zod schema holding shape only; every field cites where its meaning is stated. `npm install`, then `npm run typecheck` and `npm run validate-fixtures` in `authored/` check it against the two hand-run flights in `authored/fixtures/`.
- **[Package Quality Rubric](../authored/package-quality-rubric.md)** — how the Package Quality Gate judges each rule of the scenario grammar, the Variation Policy and the Collins grounding policy, and which failures block, plus seven rules of its own (`RB-nn`): open it when judging why the Gate approved or sent back a package, or when a flight shows the Gate missed something.
- **[Package Designer Role Contract](../authored/package-designer-role-contract.md)** and **[Package Quality Gate Role Contract](../authored/package-quality-gate-role-contract.md)** — each LLM's stable prompt and authority limits, rules `DC-nn` and `GC-nn`; open one when writing or judging what that component may do. Each has a Role Input Contract ([Package Designer](../authored/package-designer-input-contract.ts), [Package Quality Gate](../authored/package-quality-gate-input-contract.ts)) that the Context Assembler enforces, built on [the Role Input Contract schema](../authored/role-input-contract.schema.ts). [The Designer Output](../authored/designer-output.schema.ts) and [the Quality Gate Report](../authored/quality-gate-report.schema.ts) are the shapes they produce; [the verdict code](../authored/gate-verdict.ts) derives the Gate's verdict, and [the code checks against the Brief](../authored/check-package-against-brief.ts) and [against the bundle](../authored/check-package-against-bundle.ts) are its code half. `npm run validate-contracts` in `authored/` checks the contracts against what they cite.
- **[Runtime Role Contract](../authored/runtime-role-contract.md)** — the Runtime LLM's stable prompt and authority limits, rules `RC-nn`, with its [Role Input Contract](../authored/runtime-input-contract.ts): open it when writing or judging what the Runtime may do in a flight. [The Runtime Move schema](../authored/runtime-move.schema.ts) is the shape of each Runtime turn, and [the turn checks](../authored/runtime-turn-checks.ts) are what the Run Harness checks before the pilot sees one; `npm run validate-contracts` checks both against flight 01 written as Runtime turns.
- **[Evaluator Role Contract](../authored/evaluator-role-contract.md)** — the Evaluator LLM's stable prompt and authority limits in its three modes — the debrief, the dispute talk and the dispute decision — rules `EV-nn`, with its [Role Input Contracts](../authored/evaluator-input-contract.ts), one for each mode: open it when writing or judging a debrief, or a reply to a pilot's dispute. [The Evaluation Report schema](../authored/evaluation-report.schema.ts) is the shape of a debrief's record, and [its checks](../authored/evaluation-report-checks.ts) are what code checks before the pilot sees it and what the pilot sees of it; [the post-flight views](../authored/post-flight-views.ts) are what a post-flight role sees of the Runtime Moves. [The Feedback Record schema](../authored/feedback-record.schema.ts) records disputes and feedback as entries that are only ever added, and [its checks](../authored/feedback-record-checks.ts) hold each dispute to the outcomes its type allows. `npm run validate-contracts` checks them against flights 01 and 02.
- **[Session Analyzer Role Contract](../authored/session-analyzer-role-contract.md)** — the Session Analyzer LLM's stable prompt and authority limits, rules `SA-nn`, with its [Role Input Contract](../authored/session-analyzer-input-contract.ts): open it when writing or judging the post-flight evidence about a pilot, or when a flight's help nobody declared is in question. [The Session Analyzer Output schema](../authored/session-analyzer-output.schema.ts) is the shape of what it writes. [The Session Evidence Package schema](../authored/session-evidence-package.schema.ts) is the shape of the whole that code joins from it and the flight record, with the Assistance Profile inside it. [Its checks](../authored/session-evidence-checks.ts) check the output, join it, compare its undeclared help with the Evaluator's, and flag a declaration dropped on a retry. `npm run validate-contracts` checks them against flights 01 and 02.
- **[Stamp schema](../authored/stamp.schema.ts)** — what produced one LLM output: the component, its model and effort, and the versions its context was built from, written by code beside the output and never by the model (MVP Definition §11): open it when recording an LLM output or reading where one came from. `npm run validate-contracts` checks that no LLM output schema has a field for a stamp.
- **[Collins grounding policy](../authored/collins-grounding-policy.md)** — what a substantive Collins claim is, how one flight's Collins Evidence Bundle is composed, how each LLM component grounds a claim in it, and what a component does when the bundle is silent, each rule with an ID (`CG-nn`): open it when writing a Role Contract, or when judging a Collins claim a component made. [The bundle's schema](../authored/collins-evidence-bundle.schema.ts) holds its shape and [the composing code](../authored/compose-bundle.ts) builds one; `npm run validate-bundles` checks a bundle for every drawable concept.
- **[Practice Selection Policy](../authored/practice-selection-policy.md)** — what the code that draws a flight's aim and Collins concept reads of a pilot and how it weights the draw, each rule with an ID (`PS-nn`) and its parameters in one table: open it when judging why a flight was aimed as it was. [The Practice Brief schema](../authored/practice-brief.schema.ts) holds the shape of what it writes and [the selection code](../authored/select-practice.ts) implements it; `npm run validate-selection` in `authored/` checks the code against the rules.
- **[Variation Policy](../authored/variation-policy.md)** — how one flight must differ from the pilot's earlier flights, each rule with an ID (`VP-nn`): open it when writing a Role Contract for the Package Designer or the Package Quality Gate, or when judging whether a package varied enough. [Its data](../authored/variation-policy.ts) holds the two closed lists of industries and organizational forms; the Flight Package schema enforces VP-01, and [the code half of the Gate's check](../authored/check-package-against-brief.ts) enforces VP-02.
- **[The product's copy of the Collins graph](../authored/collins/)** — a mechanical snapshot of the AnyType **JIM COLLINS** space, one JSON file per node with a links file and a manifest that states the copy's version: open a node file when a Collins claim must rest on the text itself. Each section states its kind — *source text* or *generated report* — and [its schema](../authored/collins.schema.ts) says what the copy does not hold. [The reader code](../authored/collins.ts) is the only way product code reads it. `npm run refresh-collins -- <export folder> <version>` rebuilds the copy and the Atlas from a fresh markdown export; `npm run validate-collins` checks it.

## `validation/` — binds nothing; authoritative for status only

What the governing documents deliberately left open. The source documents remain authoritative for each question as authored; these track what has happened to it.

- **[Validation Register](validation/validation-register.md)** — anything the governing documents left unsettled: what to test next, what a finding changed, what blocks what. Cite items by prefixed ID (`SC-OQ-15`, `PC-OQ-10`), because the source documents collide on bare `OQ-nn`.
- **[Behavioural-Spec Testing](validation/behavioural-spec-testing.md)** — designing how a behavioral constraint would be tested, or judging whether it can be tested yet.
- **[Scaffold-weight recoverability](validation/scaffold-recoverability/record.md)** — the hand-run flights answering `BST-G-05` / `SC-OQ-15`: whether scaffold weight, not merely scaffold count, is recoverable from a flight record. Open it before relying on an Assistance Profile, or before designing how the Runtime records what it supplied.
- **[Stage A elicitation](validation/stage-a/record.md)** — **scaffolded and parked** — the ontology-blind distinction elicitation authorized by Capability Model Design Foundation §17: its sealed author intent, the material, the reader's verbatim responses, the exercise record, and the decision gate. Open it when running or reading that exercise; `record.md` is the entry point and the audit trail.
- **[Disposition](validation/disposition.md)** — the seal pass's worklist: every normative clause of the Product Constitution and the System Constitution, with its warrant treatment, whether it binds the MVP, and whether it earns its place. It holds the warrant pattern every cluster session applies — in its header for the Product Constitution, and in *"System Constitution — how this pass runs"* for the System Constitution, whose pattern is wider and differs on what it corrects. A worklist, not governance — the amended documents bind, and this becomes the audit trail behind the DecisionRecords.

## `method/` — binds, on the collaboration rather than the product

- **[Working With Roi](method/working-with-roi.md)** — why a method rule exists, and the rules that engage only when a particular activity is in play: handling a numbered memo, retiring a structure that has failed twice, declaring a multi-part artifact done, creating material that must be withheld, deciding whether a change earns a DecisionRecord. The rules binding routine work live in `CLAUDE.md`.

## `tooling/` — binds an agent's use of a tool, never the product

- **[Issue tracker](tooling/issue-tracker.md)** — how this repository's tracker is addressed: `gh` CLI conventions and wayfinding operations.
- **[Triage labels](tooling/triage-labels.md)** — the label strings this tracker actually uses.
- **[Domain docs](tooling/domain.md)** — how engineering skills consume this repository's documentation, and where its vocabulary lives.
- **[Jim Collins Atlas](tooling/jim-collins-atlas.md)** — the map of the product's copy of the Collins graph, for a session grounding a Collins claim: every node's name and ID, and each concept's Essence. It maps the copy, and the copy is a snapshot of the graph, never the Collins corpus: most concept and case text in it is a generated report (PC §8.1). Generated from the copy by the refresh script; do not hand-edit.

## `decisions/` — binds

**DecisionRecords** (System Constitution §19.7): the concise rationale and consequences for a change to governance or domain definitions. System Constitution §5.5 and Capability Model Design Foundation §14.2 both route change *through* one, so a DecisionRecord is part of how a change is authorized, not documentation of it afterward.

Files are numbered and slugged — `0001-the-pilot-seat.md` — so the sequence is the order decisions were taken.

- **[DR-0001 — The person who flies is the pilot](decisions/0001-the-pilot-seat.md)** — why `learner` was retired, what the seat is, and the two senses of *hypothesis* it separated.
- **[DR-0002 — Warrant in the Product Constitution](decisions/0002-warrant-in-the-product-constitution.md)** — why PC gained P15 and §6, and why PC says `warrant` while the System Constitution keeps `assurance`.
- **[DR-0003 — Medison leaves the product](decisions/0003-medison-leaves-the-product.md)** — why Medison-shaped simulation was removed as a scenario source, what was generalized instead of dropped, and what stayed because it is a fact about a person.
- **[DR-0004 — The governing-document set](decisions/0004-the-governing-document-set.md)** — what makes a document a governing document, why the boundary is a property rather than a list, and why `Constitution` is reserved to two of them.
- **[DR-0005 — The human authors the gate](decisions/0005-the-human-authors-the-gate.md)** — why nobody approves a package instance, and where the human read moved instead.
- **[DR-0006 — The rename sweep](decisions/0006-the-rename-sweep.md)** — how `Constitution` was reserved to two documents, why twelve normative clauses had to be edited to keep their reach, and where `PC`/`SC` came from.
- **[DR-0007 — `Constitution` is a property](decisions/0007-constitution-is-a-property.md)** — why the set's own naming rule had no governing home until §6 held it, and why the System Constitution could not be the one to state it.
- **[DR-0008 — Ending a flight and judging it are separate](decisions/0008-ending-and-judging-are-separate.md)** — why the Product Constitution names nobody as the judge of arrival, which two acts it had fused, and the recoverability wording that was refused.
- **[DR-0009 — The Product Constitution names no components](decisions/0009-pc-names-no-components.md)** — why §16's eleven component contracts were deleted, the outcome-not-means rule that decided it and now governs the remaining clusters, and the two Invariants the shed forced.
- **[DR-0010 — Arrival classification is mandatory](decisions/0010-classification-is-mandatory.md)** — why §13.3 was raised from `MAY` to `MUST` after four refused raises, why the raise forced the classification through §15's authority levels, and the fourth label that was recommended and withdrawn.
- **[DR-0011 — The bucket opens](decisions/0011-the-bucket-opens.md)** — why the System Constitution's traceability enumeration belongs one layer down, why the verdict stops at `candidate to relocate` rather than removing anything, and what makes the document set need a layer it does not have.
- **[DR-0012 — Context assembly is deterministic](decisions/0012-context-assembly-is-deterministic.md)** — why the word carrying the architecture carried no force, why §6.9's and §11.4's Invariants do not entail it, and what separates this raise from the two that took no record.
- **[DR-0013 — The gate binds, and the package is unread](decisions/0013-the-package-is-unread.md)** — how DR-0005's consequences finish, why removing the approval seat left a rule with no carrier, and why the reading prohibition is procedural rather than architectural.
- **[DR-0014 — A clause states what governs now](decisions/0014-a-clause-states-what-governs-now.md)** — why warrant prose stays while change-history-shaped warrant prose goes, why the verdict is redundancy rather than violation, and the redundancy test that decides whether a sentence is cut or rewritten.
- **[DR-0015 — Numbers are not reused](decisions/0015-numbers-are-not-reused.md)** — why nothing is renumbered and the gaps stay open permanently, why out-of-order items are the rule working rather than untidiness, and the repeatable citation check that settled it on evidence.
- **[DR-0016 — The Product Constitution names the first pilot](decisions/0016-the-product-constitution-names-the-first-pilot.md)** — why §3.1 records who first occupied the seat and fixes no number of pilots, and why this was never a §6 contradiction.
- **[DR-0017 — A committed rule is repaired, not raised](decisions/0017-a-committed-rule-is-repaired-not-raised.md)** — the test that separates a compliance repair from an origination, why three gaps of one shape get one ruling, and which of the three ships unrepaired on purpose.

- **[DR-0018 — The map closes on the record](decisions/0018-the-map-closes-on-the-record.md)** — the triage separating a repair from a logged finding, why both Constitutions stamp v1.0 with sixteen structural findings open, and the isolation failure the close-out reads exposed.

- **[DR-0019 — A Flight Package states its strategic structure](decisions/0019-a-flight-package-states-its-strategic-structure.md)** — why a package states what its facts add up to together with a rival reading, why each revealable fact carries a reveal condition, and how the scenario grammar got a home in the System Constitution.

- **[DR-0020 — The bundle is the whole of the Collins world](decisions/0020-the-bundle-is-the-whole-of-the-collins-world.md)** — why code draws the concept and composes the bundle, why a generated report grounds a plainly stated claim, what kind still changes, and why no scene depicts a real organization.

- **[DR-0021 — A Collins dispute is answered at the debrief](decisions/0021-a-collins-dispute-is-answered-at-the-debrief.md)** — why the pilot picks the disputed Collins entry and the Evaluator answers on the spot, what stays read by hand, and how DR-0020's constraint survives it.

**Records written before DR-0006 name the Product Constitution under its former name in git history and in closed issues; the working tree carries the current name throughout.**

## Un-kinded

Each entry states its own force, since no folder carries it.

- **[MVP Definition](mvp.md)** — the design team's decisions for the MVP phase, not a governing document: any question of what the MVP is for, what it contains, or what it holds open. Each rule it implies binds once the artifact its §10 names states it.
- **[External Lens](external-lens.md)** — binds nothing: stress-testing a design decision against an outside reading.

**Not yet a kind.** Each file here is the only one of its shape, and naming a category from a single member invents it to hold its example. A shape gets a folder when a second document of it exists.
