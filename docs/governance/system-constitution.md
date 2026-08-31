# Jim Collins Flight Simulator

## System Constitution v0.3

**Status:** Final high-level system-design constitution for Capability Model discovery  
**Date:** 28 July 2026  
**Owner:** Roi  
**Technical status:** Architecture-guiding and technology-neutral. It defines responsibilities, domain objects, authority boundaries, information flows, and constitutional design principles. It does not select a programming language, model provider, agent framework, database, interface, or deployment topology.

---

# 1\. Purpose

This constitution defines the high-level system required to implement the Collins Strategic Flight Simulator without prematurely starting from technology.

Its purpose is to establish:

- what responsibilities the system contains;  
- which responsibilities require generative intelligence;  
- which responsibilities require deterministic enforcement;  
- how domain meaning remains explicit and inspectable;  
- how LLM contexts remain appropriately independent;  
- how runtime integrity is protected;  
- how evidence becomes longitudinal adaptation;  
- how the system remains simple, decoupled, flexible, and extensible.

The next major design activity after this constitution is the dedicated design of the **Capability Model**, beginning with its authorship method, assurance model, and one deeply developed provisional capability before broad expansion.

---

# 2\. Document conventions

This constitution distinguishes four statement types.

- **Decision** — a design choice currently adopted.  
- **Invariant** — a rule that must be preserved. Nearly all govern the product; some govern the authored artifacts themselves, and are preserved by whoever writes or amends them.  
- **Hypothesis** — a current belief that still requires use-based validation.  
- **Open question** — intentionally unresolved; design and implementation must not silently answer it.

Normative terms:

- **MUST / MUST NOT** — mandatory or prohibited.  
- **SHOULD / SHOULD NOT** — expected unless a justified exception better preserves product intent.  
- **MAY** — optional.

A statement type and a normative term are independent. The type says how durable a statement is; the term says how binding it is. An Invariant stating a `SHOULD` is a durable expectation, not a contradiction.

A statement that binds carries a statement type, a normative term, or both. Prose carrying neither is read as orientation — it explains, scopes, or illustrates a rule stated elsewhere and states no rule of its own.

---

# 3\. System thesis

**Decision.** The simulator is a deliberate-practice system composed of clearly separated responsibilities operating over explicit, versioned domain artifacts.

The separation exists to preserve:

- productive struggle;  
- independent performance;  
- contextual conversation;  
- independent evaluation;  
- independent evidence extraction;  
- longitudinal learning;  
- epistemic integrity;  
- inspectable adaptation.

Whether the artifacts a responsibility operates over are explicit and versioned is read from the repository — §5.1 and §5.4 are what make that so. Whether responsibilities are *clearly separated* is not a bright line — it is a reading of the design as a whole, and no clause places that reading with an actor. What separation does not require is stated at §11.6.

**Invariant.** The design MUST begin from human capability development, deliberate-practice requirements, epistemic integrity, and evidence needs—not from models, agents, frameworks, or infrastructure.

This binds the order in which the design is arrived at, not a property of the running system, so no artifact the system produces can show compliance. The nearest evidence is this document itself, whose header states that it selects no programming language, model provider, agent framework, database, interface, or deployment topology; §22 records what this constitution has left undecided. No clause places the judgment with an actor.

---

# 4\. Core constitutional principles

## 4.1 Simplicity by default

**Invariant.** No new intelligent component SHOULD be introduced unless an observed product responsibility cannot be satisfied adequately through:

1. an existing LLM role;  
2. deterministic code;  
3. a declarative definition or policy;  
4. manual governance during the initial product stage.

Like §3's first Invariant this binds an authoring act rather than a property of the running system. What makes it checkable is AT-15, which converts it into a showing the design makes before a component is introduced. Absent that showing there is nothing in the record to read, and no clause requires the showing to be retained.

Complexity is earned by evidence.

## 4.2 Simplicity is not shallowness

Simplicity applies to:

- system topology;  
- component responsibilities;  
- configuration structure;  
- implementation assumptions;  
- operational mechanics.

It does not require:

- simplistic scenarios;  
- shallow strategic reasoning;  
- fixed short sessions;  
- removal of useful ambiguity;  
- avoidance of difficult work;  
- elimination of productive friction.

## 4.3 Clear responsibility and authority

Each component MUST have:

- a defined purpose;  
- explicit inputs;  
- explicit outputs;  
- clear authority limits;  
- inspectable behavior;  
- no hidden access to unrelated context.

The six do not share one warrant, and no single artifact holds them. *Authority limits* is the one §6.5 places in a Role Contract; *purpose*, *inputs* and *outputs* are stated per role in §12.1–§12.5, with permitted inputs governed by the Role Input Contract of §6.9; *inspectable behavior* is located by no clause in this document. The sixth is stronger than the list around it suggests: for an LLM role, *no hidden access to unrelated context* is not a promise the role makes but what §6.9 and §11.4 enforce through deterministic context assembly, testable by inspecting the assembled context or its manifest, and a reader who takes it as a contract term the role is trusted to honour is underrating it. §6.9 reaches LLM roles only, so for the Run Harness, the Evidence Portfolio and the ContextAssembler itself the sixth item rests on nothing but this clause.

## 4.4 Evidence before conclusion

**Invariant.** Raw performance and route evidence MUST exist before longitudinal pilot conclusions are synthesized.

Whether the evidence existed before the synthesis is read from the artifacts and their versions rather than judged: §5.4 requires a generated artifact to carry references to what produced it, and §16.2 lists what is preserved before the Pilot Model may synthesize. What this clause does not fix is how much evidence is enough — that is §16.4's question and the Capability Model's, and OQ-04 leaves it open.

## 4.5 Runtime language may vary; material reality may not

**Invariant.** The Runtime MAY improvise dialogue, tone, continuity, and phrasing. It MUST NOT improvise material scenario reality in response to the pilot's behavior.

The prohibition is inspectable against the Flight Package, which §8.2 produces before the flight begins with the Scenario World fixed inside it: whether a fact was retrofitted is read by comparing what the Runtime asserted against what the package already held. The comparison is not always a lookup — §8.3 permits bounded ranges, explicitly unknown information and allowable derived consequences, so where the package holds a range the comparison is itself a judgment. Enforcement of an immutable Scenario World is placed with the Run Harness at `MUST` (§14); §19.4's code list names the same duty and places nothing, carrying no statement type and no normative term. What no clause places with an actor is the prior judgment of whether a given elaboration is material at all, which is made turn by turn.

## 4.6 Self-correcting, not self-confirming

**Invariant.** The system MUST seek evidence that may weaken its pilot-model hypotheses, not only evidence that confirms them.

Whether disconfirming evidence was sought is read from what the system in fact did with a hypothesis — which flights followed it, and whether any could have contradicted it. That is recoverable only across repeated use, not from one flight. Two clauses carry part of this duty and both are narrower than it: §9.5 binds adaptive selection to preserve contradictory testing and occasional retesting of apparent strengths, and §17.2 binds the Pilot Model to preserve and actively consider contradictory evidence and to stop generating flights that merely confirm its own interpretation. Neither reaches the system-wide duty to seek evidence that would weaken a hypothesis.

## 4.7 Assurance classification

**Invariant.** Requirements stated in a Constitution or a Role Contract, and capability-evidence rules, MUST state in the clause itself how their compliance can be known. The four classes below are the registers such a statement is made in.

**No class letter is attached to a clause of a Constitution, and no classification is stored for one.** For a Constitution the classes are the registers a warrant is stated in, not labels a clause carries, and this Invariant prescribes no fields. Where an actor judges compliance, or where the answer is unsettled, saying so is part of stating how the rule is known — but a rule no actor judges is not thereby in breach.

Which register a rule belongs in is judged by reading. Compliance is then known in that register's own way — a structurally enforced rule by inspecting the assembled context or the schema, an empirically validated principle only across repeated use. No mechanical check covers the classification itself, so coverage rests on review.

### A. Structurally enforced

Guaranteed by orchestration, context assembly, access control, state, or schema.

Example: the Evaluator does not receive the Runtime LLM's private hypothesis.

### B. Mechanically auditable

Checkable after the fact from logs, versions, state, or artifacts.

Example: an independent attempt occurred before conceptual teaching.

### C. Semantically assessable

Requires an independent LLM or human judgment and remains potentially contestable.

Example: the advisory move responded to the client's actual concern.

### D. Empirically validated principle

Cannot be established by one run and must be tested across repeated use.

Example: a particular scaffold reliably restores productive struggle rather than merely making completion easier.

**Invariant.** Among the requirements this section governs — those stated in a Constitution or a Role Contract, and capability-evidence rules — the same normative language MUST NOT imply that every rule is assured in the same way. A clause may therefore need to correct a reader in either direction — toward a firmer warrant than the language suggests, as §11.4 does, or toward a weaker one.

**Invariant.** Assurance classification is descriptive, not a hierarchy of importance. The product MUST NOT discard essential but semantically or empirically assessed requirements merely because they cannot be mechanically proven.

Whether a requirement was dropped is inspectable in the document's history; whether it was dropped *because* it could not be mechanically proven is a judgment about a reason, which no clause places with an actor.

**Decision.** Capability Definitions, Practice Families, Evaluation Contracts, and Role Contracts SHOULD attach an assurance class, responsible authority, and uncertainty treatment to important rules. This is a second mechanism, over authored artifacts rather than over the Constitutions that govern them: a Constitution states its warrant in prose and attaches nothing.

---

# 5\. Declarative-domain principle

## 5.1 Core principle

**Invariant.**

> Product meaning, behavioral contracts, evaluation standards, and adjustable policies MUST be represented as explicit, versioned artifacts that are both human-readable and LLM-readable.

**Human-readable** means a product owner or engineer can inspect, challenge, edit, compare, and reason about the artifact.

**LLM-readable** means the artifact can be supplied directly—or through a reliable, inspectable structured transformation—as context to an LLM without hidden application logic having to reconstruct its meaning.

Compliance in form is read from the artifact itself against the two tests defined immediately above. Where it goes soft is coverage rather than form: whether a given piece of product meaning has in fact been represented rather than left in code is §5.2's comparison, and no clause enumerates what must exist. No clause places either reading with an actor.

## 5.2 Domain meaning must not be hidden in code

Code MUST NOT silently contain core product assumptions such as:

- what a capability means;  
- what counts as arrival;  
- what a Practice Family is intended to exercise;  
- which behavior constitutes coaching;  
- what the Evaluator is authorized to conclude;  
- what adaptation standards apply;  
- which facts are source-grounded, inferred, or simulated;  
- which attractive failures are disqualifying.

These belong in explicit definitions, contracts, rubrics, policies, or constitutions.

The word carrying this rule is *silently*. Whether an assumption sits in code is read by reading the code; whether it sits there silently is a comparison of the code against the declarative artifact that should hold the same meaning, so compliance is readable from neither side alone. That makes it auditable where the artifact exists and unfalsifiable where none does, which is why §5.1 is this clause's precondition rather than its neighbour. No clause places the comparison with an actor.

## 5.3 Declarative does not mean configuration-only programming

**Invariant.** The system MUST NOT replace ordinary code with an uncontrolled configuration language, giant YAML rule system, custom policy DSL, or opaque collection of prompt fragments.

Only one of the four is a fact about the implementation: whether a custom policy DSL exists. *Uncontrolled*, *giant* and *opaque* are judgments of degree, and no threshold separates a giant YAML rule system from a large one — so three of the four read as bright lines and are not. The three-way separation below orients the judgment; it does not draw the line, and no clause places that judgment with an actor.

The intended separation is:

### Declarative artifacts own meaning

### Code owns mechanics

### LLMs own semantic judgment and language

## 5.4 Source control, versioning, and assembled-context traceability

All Constitutions, Role Contracts, prompts, domain definitions, policies, schemas, and rubrics MUST be source-controlled and versioned.

Compliance is read from the repository rather than judged: an artifact either sits under version control carrying a version or it does not. No clause requires anyone to check that an artifact is source-controlled, so that half rests on the artifact being visible where it is stored; version validity is placed with an actor twice, at §11.4's assembly and §15.3's gate.

Generated artifacts MUST retain references to the versions that produced them.

That a generated artifact carries the references is inspectable on the artifact itself — checkable after the fact, not structurally guaranteed, since no clause requires a schema enforcing the field. That the versions it names are the ones that in fact produced it is checkable only against the run record; AT-14 reads the same case, asking whether the artifacts involved can be identified, and no clause requires the comparison to be made.

A completed session SHOULD remain traceable to:

- Capability Definition version;  
- Practice Family version, when applicable;  
- Practice Selection Policy version;  
- Variation Policy version;  
- Flight Package version;  
- Package Quality Rubric and prompt version;  
- Runtime Contract and prompt version;  
- Evaluator Contract and prompt version;  
- Session Analyzer Contract and prompt version;  
- Pilot Model Contract and prompt version;  
- Pilot Adaptation Overlay version;  
- underlying Collins evidence identifiers;  
- the final assembled role context where operationally feasible.

## 5.5 Governance economy and provenance separation

**Invariant.** Always-loaded Constitutions, Role Contracts, and definitions SHOULD contain current governing meaning, not accumulated project history.

Compliance is read by opening the artifact and asking whether what is there governs now or records how it came to. It is contestable at the margin, since a rule's rationale is often what makes it interpretable, which is what the permission below is for. AT-31 restates the expectation as a test, and nothing in this document requires the judgment to be made.

The documentation system separates:

- **governance** — current rules, authority, and contracts;  
- **decision records** — why a governing decision changed;  
- **validation register** — hypotheses, experiments, failures, findings, and status;  
- **generated evidence** — packages, runs, evaluations, analyses, and Pilot Model Snapshots.

A Constitution or Role Contract MAY summarize the rationale necessary to interpret a rule. It SHOULD link to, rather than reproduce, extensive history or repeated argument.

Whether history is reproduced or linked is visible on the artifact itself. *Extensive* and *repeated* are undefined and carry the whole judgment; no threshold is stated, and no clause places it with an actor.

**Decision.** The Product Constitution and System Constitution remain stable, economical governing documents. Capability, Practice Family, schema, prompt, and validation work live in dedicated artifacts loaded only when relevant.

Whether the two Constitutions remain stable and economical is read by opening them; where a given kind of work lives is read by asking which artifact holds it. Neither is a bright line, and no clause names an actor for either.

**Invariant.** Human-readable and LLM-readable does not mean universally or permanently loaded. Context assembly MUST be purpose-specific.

Read alone this sounds like a drafting preference, and it is not one: it is a structural rule of the same kind as §6.9, §11.1, §11.4 and §17.4. §11.4 is the nearest mechanism — a deterministic `ContextAssembler` loads only permitted artifacts and fields, and what it assembles is inspectable — but the two rules are not co-extensive, and §11.4 is not what keeps this one. §11.4 governs what a role is permitted to see; this clause governs assembling for a purpose rather than loading everything permitted. An assembler that faithfully loaded every artifact a Role Input Contract permits, on every run, would satisfy §11.4 and violate this. No clause states what a given assembly's purpose is, so whether an assembly was purpose-specific is assessed rather than mechanically checked.

---

# 6\. Stable authored foundations

The following are manually governed and stable across flights.

## 6.2 Capability Model

Defines the portable human capabilities the product intends to develop.

Each `CapabilityDefinition` will eventually include:

- capability name;  
- precise definition;  
- boundary from adjacent capabilities;  
- observable evidence;  
- canonical attractive failures;  
- what does not count as evidence;  
- development or maturity structure;  
- transfer requirements;  
- evaluator authority;  
- evidence-quality requirements;  
- assurance classification for important evidence rules;  
- known blind spots and revision conditions;  
- what one flight cannot establish.

The list states no rule: it carries no statement type and no normative term, and *will eventually include* describes an artifact whose correct content OQ-03 leaves open, so a modal here would answer that question rather than record it. Two assurance requirements reach a Capability Definition and only one of them is named in the list. *Assurance classification for important evidence rules* is §4.7's Decision, at `SHOULD`, over authored artifacts. §4.7's first Invariant separately binds every capability-evidence rule such a definition states, at `MUST`, to state in the clause itself how its compliance can be known — whatever its importance.

**Decision.** Every Flight Package MUST target at least one defined primary capability.

Whether a package targets a capability is inspectable on the package itself — §8.2 lists a Capability Definition among what a Flight Package references — and §15.3 places the check with deterministic code, which validates both that references resolve and that the Capability Definition is valid — though §15.3 states nothing about what *valid* covers. What neither settles is what counts as *defined*: no Capability Definition exists yet, and OQ-03 leaves the correct capability set open, so the gate can confirm that a reference resolves and not that the target is the right one.

### Capability Model authorship

**Invariant.** The initial Capability Model MUST NOT be authored from one person's introspection or one LLM's theoretical synthesis alone. It is a provisional measurement theory induced and stress-tested from multiple forms of evidence.

This binds an authoring act rather than a property of the running system, and its bearer is whoever authors the Capability Model rather than any implementation — §2 states that case generally. What makes it checkable at all is the `SHOULD` list below: a definition that states the evidence sources it was induced from can be read against this rule, and one that states none leaves nothing to read. AT-28 converts the same requirement into a test. No clause places the judgment with an actor.

No contributor is the sole authority. Disagreement, uncertainty, and source boundaries MUST remain visible.

The first sentence allocates rather than obligates: it says whose judgment is not decisive, and on its own nothing can violate it. The MUST is the duty, and it is read from the artifact — whether a definition shows its disagreements and its source boundaries, or presents a settled account. Where it goes soft is *visible to whom*: no clause names a reader, and the list below is the only place this document says what such visibility looks like.

Each initial Capability Definition SHOULD state:

- evidence sources used to induce it;  
- which claims derive from Collins, advisory practice, psychology, or product-design inference;  
- unresolved disagreements;  
- conditions that would cause revision;  
- its provisional version status.

Compliance is read from the definition itself — each of the five is present or it is not. What the `SHOULD` leaves open is that a definition stating none of them still satisfies the Invariant above, which binds how the model was authored rather than what the artifact records about it. AT-28 asks for two of the same things — evidence sources, and revision conditions — at an unregistered modal, so how firmly even those two are required is not settled in this document.

## 6.3 Practice Family

A reusable deliberate-practice mechanism targeting one primary capability, possibly with one supporting capability.

A Practice Family defines:

- the stable developmental mechanism;  
- what must remain constant across instances;  
- what must vary;  
- what may vary;  
- the pressure or perturbation pattern;  
- the core evidence contract inherited from the capability;  
- family-specific attractive-failure manifestations;  
- transfer dimensions;  
- package-design boundaries;  
- interaction requirements necessary to expose the capability.

Example:

> Diagnose under constrained action: the pilot forms a diagnosis, the obvious intervention becomes unavailable, and the pilot must distinguish what changed in the diagnosis from what changed in the available move.

**Decision.** A Flight Package MAY instantiate a predefined Practice Family.

**Invariant.** A Flight Package does not need a Practice Family parent during the exploratory product stage. §6.2's targeting requirement applies regardless.

Whether a package has a Practice Family parent is inspectable on the package — §8.2 lists the reference as *when applicable*. What the clause withholds is the inference that an unparented package is unaimed; the targeting requirement it points at is §6.2's, at `MUST`. *Exploratory product stage* is used here and nowhere else in this document, and no clause states when it ends.

**Decision.** Repeatedly useful flight mechanisms MAY be proposed and manually promoted into versioned Practice Families.

The permission is inspectable in whatever promotes a mechanism. It grants latitude and forbids nothing: this clause does not require promotion to be manual, and nothing else in this document does either.

## 6.4 Flight Format

Defines the interaction form, such as:

- strategic micro-flight;  
- conversational simulation.

A Flight Format defines general interaction grammar and modality assumptions. It does not own the developmental target or impose a universal time limit.

## 6.5 Role Contracts

Stable prompts and behavioral contracts for:

- Package Designer;  
- Package Quality Gate;  
- Runtime;  
- Evaluator;  
- Session Analyzer;  
- Pilot Model.

Role Contracts contain product laws and authority boundaries.

They MUST NOT be rewritten automatically by the Pilot Model or overridden by free-text personalization.

Whether a Role Contract changed is read from version control, which §5.4 requires; *who* changed it is not something any clause requires to be recorded, so the first half rests on the change being visible rather than on its author being identifiable. The second half is the firmer of the two — §17.4 requires the Pilot Adaptation Overlay to use a closed, schema-validated field set and bars it from carrying an instruction to modify a Role Contract, so free text cannot reach one by construction rather than by promise. AT-11 converts the first half into a test and AT-22 the second. §4.7's first Invariant names Role Contracts: every requirement one states must carry its own warrant, which binds whoever authors the Contract rather than this clause.

## 6.6 Variation Policy

Defines dimensions through which practice instances may differ.

Potential dimensions include:

- organizational form;  
- industry or sector;  
- organization size;  
- the pilot's advisory role;  
- client authority;  
- decision type;  
- pressure mechanism;  
- Collins concept neighborhood;  
- concept visibility;  
- transfer distance;  
- conversational setting;  
- scenario source.

The Variation Policy defines meaningful variation, not merely cosmetic novelty.

Neither sentence carries a statement type or a normative term, so neither states a rule, and *potential dimensions include* describes an artifact whose correct content `OQ-06` leaves open. What binds is stated elsewhere: §12.1 requires the Package Designer to obey variation constraints at `MUST`, and §15.4's semantic review examines *structural rather than cosmetic variation* — while §15.3's ten deterministic checks reach no variation property at all. The closing sentence is the nearest this document comes to requiring that variation be more than cosmetic, and it carries no force; §10.1 states the same limit in the indicative and AT-08 in an unregistered modal.

## 6.7 Package Quality Rubric

Defines the semantic standards a generated Flight Package must meet before use.

## 6.8 Collins grounding policy

Defines what constitutes a substantive Collins claim and how every generative role must ground such claims.

**Invariant.** Any substantive Collins claim produced by the Package Designer, Runtime, Evaluator, Session Analyzer, or Pilot Model MUST resolve to retrieved Collins evidence with provenance.

When sufficient support is unavailable, the component MUST qualify, defer, or withhold the claim rather than assert it confidently.

Whether a claim resolves to retrieved evidence is checkable after the fact against the Collins Evidence Bundle the role received — §8.7 lists provenance among what each entry SHOULD contain, and §5.4 asks for the underlying Collins evidence identifiers at `SHOULD`, so the audit trail both sentences rest on is expected rather than guaranteed. Whether a claim is *substantive*, and whether support is *sufficient*, are the judgments the two rules turn on. This section's opening sentence defers the first to a grounding policy that does not yet exist; no clause states a threshold for the second. AT-17 converts both into a test. No clause places either judgment with an actor.

Accurate paraphrase is permitted. Verbatim quotation is not always required.

## 6.9 Role Input Contracts

Defines the exact information each LLM role may receive and must not receive.

A `RoleInputContract` is a source-controlled, human-readable and machine-enforceable allowlist and denylist.

It may specify:

- required artifacts;  
- permitted fields;  
- forbidden artifacts or conclusions;  
- version requirements;  
- allowed Pilot Adaptation Overlay fields;  
- whether prior role outputs may be included;  
- retention and audit requirements for the assembled context.

**Invariant.** Selective blindness is an architectural property enforced by context assembly. It MUST NOT depend on an LLM being instructed to ignore information it has already received.

Whether blindness was enforced by assembly rather than by instruction is read from the assembled context or its manifest, which §11.4 requires be retained and testable; AT-25 converts it into a test. The opening sentence states what a `RoleInputContract` defines rather than placing a duty, so its two lowercase modals describe the artifact rather than binding anyone. Where this goes soft is content rather than mechanism: the seven items are what a contract *may* specify, no Role Input Contract exists yet, and no clause states what any role's permitted set is — §12.1–§12.5's input lists are the only per-role statement and they carry no force. This section reaches **LLM roles**, which is the scope §4.3's treatment reads from its opening sentence.

---

# 7\. Authority and inheritance model

## 7.1 Evaluation authority inheritance

Evaluation standards follow this hierarchy:

Capability Definition

    canonical evidence, failures, and authority limits

        ↓

Practice Family

    operationalizes the capability for a reusable mechanism

        ↓

Flight Package

    instantiates the standards in scene-specific observable terms

        ↓

Evaluator

    applies the inherited contract to the actual Flight Run

**Invariant.** Lower levels may instantiate and add specificity. They MUST NOT weaken, remove, or contradict higher-level standards.

Compliance is read by comparing a lower artifact against the standard it inherited — an Evaluation Contract against the Capability Definition it instantiates — so it is assessable where both exist and unfalsifiable where the higher one does not, which is the current state. *Remove* is the one of the three a comparison settles outright; *weaken* and *contradict* are judgments at the margin. AT-19 converts the Package Designer's case into a test, and §15.4's semantic review examines *inherited evaluation fidelity* — the nearest thing to a placed check, and not the same question.

The Package Designer does not own the meaning of the capability. It instantiates it.

## 7.2 Attractive-failure inheritance

Attractive failures may exist at three levels:

### Capability level

Canonical failure pattern inherent to the capability.

Example:

> Adaptive response: treating a constraint on action as if it automatically disproves the diagnosis.

### Practice Family level

Mechanism-specific manifestation.

Example:

> When the obvious intervention closes, immediately switching to the client’s preferred program.

### Flight Package level

Scene-specific manifestation.

Example:

> After Priya says the studio leader cannot be moved, advising on the culture program without preserving, revising, or testing the underlying diagnosis.

**Invariant.** Lower levels may instantiate or add scene-specific attractive failures. They MUST NOT remove or weaken canonical failures inherited from the Capability Definition or Practice Family.

The same comparison as §7.1's, with the same limit: whether a scene-specific failure was added is inspectable on the package, whether a canonical one was *removed* is read against the definition it was inherited from, and whether one was *weakened* is a judgment. §15.4 examines *attractive-failure coverage* and is the nearest placed check; §15.4 does not gloss that item, and read plainly it asks whether enough are present rather than whether an inherited one survived.

## 7.3 Evaluator authority

The Evaluator’s authority comes from:

- the Capability Definition;  
- the Practice Family, when present;  
- the package-specific Evaluation Contract;  
- observable Flight Run evidence.

These four state where the Evaluator's authority comes from rather than placing a duty, so nothing can violate them on their own — the duties are the two lists below. They are what makes *whether Collins ideas were represented faithfully* an assessment the Evaluator is entitled to make, and *that a recommendation will succeed* one it is not.

The Collins graph grounds conceptual fidelity and provenance. It does not authorize claims of ultimate strategic truth or future success.

The Evaluator MAY assess:

- whether Collins ideas were represented faithfully;  
- whether an interpretation is supported by the visible or revealed scenario facts;  
- whether reasoning is internally coherent;  
- whether new evidence was integrated;  
- whether the proposed move follows from the diagnosis;  
- whether uncertainty was handled appropriately;  
- whether the pilot answered the actual advisory task.

The Evaluator MUST NOT assert as objective truth:

- the organization’s hidden real problem;  
- the one correct strategic interpretation;  
- that a recommendation will succeed;  
- that a simulated client would react in a particular way in reality.

It MUST NOT conclude a stable pilot trait from one flight, however qualified.

Each item in the list is visible in what the Evaluator produced, and the prohibition is on the strength of the claim rather than on making one: *as objective truth* leaves a calibrated reading legal. Which of the assessments above may be made firmly and which only as calibrated readings is not settled here — Product Constitution §15.2 and §15.3 split them, and §15.3 attaches a `MUST` that the rationale be inspectable and contestable. The only place this document carries that split is §12.3's output list, which states it at no force. The final sentence is not a strength limit: a stable pilot trait may not be concluded from one flight at all, which is Product Constitution P17's rule, and that is why it sits outside the list.

---

# 8\. Generated and runtime domain objects

## 8.1 Practice Brief

The output of the Practice Selection Policy.

A `PracticeBrief` may contain:

- primary Capability Definition reference;  
- supporting capability, when needed;  
- Practice Family reference, when used;  
- Flight Format;  
- desired transfer intention;  
- structural test conditions;  
- scenario variation constraints;  
- Collins retrieval direction;  
- recently overused patterns to avoid;  
- selection rationale.

### Hypothesis-blind package generation

**Invariant.** The Practice Brief MUST NOT tell the Package Designer the predicted pilot failure or dispositional pilot-model hypothesis it is intended to confirm or disconfirm.

Safe inputs include:

- test adaptive response under authority asymmetry;  
- increase transfer distance;  
- reduce conceptual cues;  
- vary the source of resistance;  
- avoid founder-led contexts.

Unsafe inputs include:

- the pilot tends to capitulate to powerful people;  
- the pilot avoids conflict;  
- the pilot will probably jump to recommendations;  
- create a flight that confirms the current pilot-model hypothesis.

The Package Designer receives structural test conditions, not the expected pilot outcome.

Whether a Brief carries a prediction is read from the Brief itself, and the two lists above are what make that reading possible: they fix the line between a structural condition and a dispositional claim, which no definition here draws. This rule can be enforced architecturally rather than trusted — §6.9 lets a `RoleInputContract` name permitted fields and forbidden conclusions, §11.4's deterministic assembler enforces it, and §11.3 names this case among its examples — but nothing here requires a prediction to be a separable field, so the enforcement is available rather than guaranteed, and as written the rule binds what the Practice Selection Policy puts in the Brief. AT-18 converts it into a test. Whether a given phrasing is a prediction is a judgment no clause places with an actor.

## 8.2 Flight Package

A concrete, versioned exercise definition produced before the flight begins.

The timing this sentence states is load-bearing beyond §8: §4.5's prohibition on retrofitting is read by comparing what the Runtime asserted against what the package already held, which requires the package to exist first with its Scenario World fixed. **No clause states that ordering at a registered force.** It is stated here in the indicative and drawn in §18's flow, and §15.1 entails it — a package must not reach Runtime without quality review — in an unregistered lowercase modal, about review rather than about timing. So the fixity §4.5 depends on is a property of the design as described rather than a rule this document states.

A Flight Package references:

- Capability Definition;  
- Practice Family, when applicable;  
- Flight Format;  
- Practice Brief;  
- Collins Evidence Bundle.

It contains:

- initial scene;  
- the pilot's role;  
- the consequential tension, decision, or next action;  
- the fixed Scenario World;  
- revealable and unavailable information;  
- valid perturbations;  
- package-specific Evaluation Contract;  
- attractive-failure instantiations;  
- package-specific runtime boundaries;  
- Interaction Requirements;  
- graph-grounded and simulator-generated distinctions.

## 8.3 Scenario World

The material reality of the simulation.

It distinguishes:

- initially visible facts;  
- revealable fixed facts;  
- explicitly unknown facts;  
- facts unavailable to the simulated client;  
- allowable derived consequences;  
- permissible client behavior;  
- source status.

The Scenario World may contain bounded ranges or explicitly unknown information. It does not require a fully scripted conversation or exhaustive branch tree.

The seven distinctions above are what §4.5's prohibition is read against: whether a fact was retrofitted is read by comparing what the Runtime asserted against which of these the package already held. Where the package holds a bounded range or an allowable derived consequence, that comparison is a judgment rather than a lookup. §15.3 places one of the seven with an actor, checking that revealable facts exist in the Scenario World; the other six rest on the package being inspectable.

## 8.4 Perturbation Instance

A concrete pressure, fact, resistance, or constraint introduced during the Flight Run.

## 8.5 Interaction Requirements

Defines the minimum evidence opportunities the capability or Practice Family requires.

It may specify:

- required independent attempts;  
- required perturbation types;  
- required reperformance;  
- minimum distinct evidence opportunities;  
- whether coaching must be possible;  
- what must occur before the target capability is observable;  
- which session endings remain valid.

**Decision.** Interaction Requirements replace fixed universal time or turn envelopes.

Duration and modality remain empirical product questions.

Whether the design carries a fixed universal envelope is inspectable in the design itself. The Decision denies a mechanism rather than placing a duty, so nothing violates it alone: the duties are §12.1's *satisfy Interaction Requirements* and §15.3's check that they are present, with AT-21 as the test. It specializes Product Constitution §12.5, which bars both continuing to increase turn count and stopping because a limit was reached, at `MUST NOT` — naming the artifact that replaces the envelope is unstatable at that altitude. Duration itself stays open at `OQ-02` and is one of §22's undecided items.

## 8.6 Evaluation Contract

The scene-specific instantiation of inherited capability and Practice Family standards.

It contains:

- observable evidence of arrival;  
- legitimate variation;  
- scene-specific attractive failures;  
- evidence that requires another attempt;  
- evidence unavailable from this flight;  
- conditions for not-yet-arrived;  
- package-specific evaluator limits.

## 8.7 Collins Evidence Bundle

A versioned evidence package available to the roles that need to make Collins claims.

Each entry SHOULD contain:

- exact node name;  
- node type;  
- source identifier;  
- case polarity where relevant;  
- relationship role, such as demonstrates, matched pair, operationalizes, or adjacent concept;  
- usable evidence excerpts;  
- concept mechanism or boundary;  
- provenance;  
- permitted use or known limitation where useful.

Retrieval SHOULD include relevant cases, contrasts, tools, and relationships—not only concept summaries—when those layers are needed for variety, evidence, or conceptual fidelity.

Both expectations are read from the bundle a role received. What they serve is §6.8's grounding Invariant, whose own warrant already records that the audit trail rests on provenance sitting here at `SHOULD` rather than at `MUST`; that is stated there and is not restated. *When those layers are needed* is the judgment the retrieval rule turns on, and no clause states a threshold or places it with an actor — the grounding policy §6.8 defers to does not yet exist.

## 8.8 Flight Run

One actual interaction using one Flight Package version.

It records:

- package identity;  
- complete transcript;  
- independent attempt;  
- Runtime Moves;  
- facts revealed;  
- perturbations;  
- scaffolds;  
- revised attempts;  
- provisional runtime outcome;  
- final session ending.

## 8.9 Evaluation Report

The immediate user-facing assessment produced by an independent Evaluator context.

## 8.10 Session Evidence Package

The structured post-flight evidence produced by an independent Session Analyzer context.

## 8.11 Feedback Record

A structured record of the pilot's factual corrections, disputes, experience feedback, developmental observations, and later real-world outcomes.

## 8.12 Evidence Portfolio

The deterministic longitudinal store of Session Evidence Packages and related artifacts.

## 8.13 Pilot Model Snapshot

A versioned, provisional synthesis over accumulated evidence.

## 8.14 Pilot Adaptation Overlay

A bounded, inspectable, schema-validated object describing permitted personalization for future practice.

## 8.15 Assistance Profile

A structured account of what support the system supplied before a revised performance.

An `AssistanceProfile` records assistance by kind rather than pretending to calculate an exact percentage of pilot contribution.

Initial categories are:

- **procedural support** — constrains format, sequence, or response burden without supplying substantive reasoning;  
- **attention-directing support** — points to an omission, assumption, or unresolved stage of reasoning;  
- **discriminative support** — introduces a distinction or competing interpretation needed to restructure the problem;  
- **conceptual support** — teaches or reminds the pilot of Collins content or another substantive mechanism;  
- **solution-bearing support** — supplies a material part of the diagnosis, reasoning, or advisory move.

The profile retains the exact scaffold text, timing, reason, and the attempt that followed.

**Invariant.** The system MUST NOT infer counterfactual independence merely because a post-scaffold response is fluent or correct. Independent capability requires later uncued evidence.

The two sentences carry different warrants. The prohibition is read from what the Evaluator or Session Analyzer produced against the record it rests on, and §16.5 places that reading with both roles while barring a fabricated percentage at `MUST NOT`; AT-27 converts it into a test. The second sentence is a **cross-flight** requirement that no single record can show, so nothing in one flight establishes or violates it. And the profile's own premise is unsettled: whether these five kinds are recoverable from a complete run record at all is §16.5's `Hypothesis` and `OQ-15`, which this document marks as requiring empirical validation before longitudinal claims rely on it. Recording assistance by kind is therefore an assessment, not a measurement.

## 8.16 Field Evidence Record

A structured record of a real advisory episode or later real-world outcome.

It may contain:

- source and date;  
- what happened;  
- what the pilot knew at the time;  
- what the pilot said or did;  
- what happened afterward;  
- the pilot's interpretation;  
- another participant's perspective when available;  
- missing perspectives and uncertainty;  
- candidate capability relevance;  
- provenance to original notes or conversation.

§16.8 governs what such a record may and may not be treated as, and what it may inform.

---

# 9\. Practice selection and repeated sampling

## 9.1 Replaceable strategy

**Invariant.** Practice selection MUST be implemented behind a replaceable `PracticeSelectionPolicy` boundary.

The Package Designer MUST NOT depend on how a Practice Brief was selected.

Possible policy implementations include:

- manual selection;  
- coverage-aware random exploration;  
- repeated-sampling sequences;  
- pilot-model-informed selection;  
- future adaptive curriculum selection.

Both rules are read from the design rather than from any flight record, and neither is settled by this clause alone. **What `replaceable` requires is stated only at unregistered force**: AT-12 makes changing the strategy leave the Package Designer and Runtime contracts unchanged, which is the operative form of the word, and it says so in a lowercase modal. Nothing else fixes what the boundary must hold.

**The prohibition reads firmer than it is.** Whether the Package Designer *depends* on how a Brief was selected is read from what it produced, not from what it received — and what it receives may include the selection rationale, which §8.1 lists among a Practice Brief's contents. The rule can be enforced architecturally rather than trusted: §6.9 lets a `RoleInputContract` specify permitted fields and forbidden conclusions, and §11.4's deterministic assembler loads only permitted fields. But §8.1's Invariant and §11.3's examples reach only the **predicted pilot failure**, so nothing requires the rationale to be excluded, and as written this is a promise the role makes rather than a property assembly guarantees. No clause places the judgment with an actor.

## 9.2 Initial strategy

**Hypothesis.** The initial strategy SHOULD use simple **coverage-aware random exploration**, not pure random selection and not a rigid one-pass round robin.

The policy should:

- maintain broad capability coverage;  
- allow repeated sampling of a capability when useful;  
- avoid uncontrolled clustering;  
- avoid recently overused scenario structures where practical;  
- preserve unpredictability;  
- avoid acting on presumed pilot weaknesses before evidence exists.

This is an initial strategy, not a permanent product law.

## 9.3 Coverage and repetition must coexist

**Invariant.** Practice selection MUST support both:

- broad evidence coverage across capabilities; and  
- repeated evidence opportunities within capabilities across meaningful variation.

Breadth without repetition produces a shallow map.

Repetition without breadth produces overfitting and confirmation bias.

*Support* is a property of the policy's design and is inspectable in it; whether coverage and repetition in fact coexisted is a pattern across a run of flights that no single record shows. AT-07 converts the rule into a test, in an unregistered modal. **`meaningful variation` is the term the second limb turns on, and it is undefined** — `OQ-06` leaves open which dimensions create genuine transfer, and §10.4's warrant records that no clause anywhere fixes a threshold for how much variation is enough. The two sentences above state why the rule exists; they carry no statement type and no normative term.

## 9.4 Evidence map before strengths map

**Invariant.** Early longitudinal reporting MUST describe evidence coverage before claiming pilot strength or weakness.

Early reporting may state:

- number of flights;  
- organizational contexts tested;  
- Practice Families exercised;  
- independent arrivals;  
- scaffolded arrivals;  
- contradictory evidence;  
- untested transfer distance;  
- insufficient evidence.

It MUST NOT infer stable capability strength from a small, narrow, or uneven sample.

The ordering is read from the report itself — whether coverage was described before a strength claim was made — and the eight items above are what `evidence coverage` means here, so the rule is readable against them rather than against an undefined term. **Two words carry the rest and neither is fixed.** *Early* has no end stated anywhere in this document, so nothing says when the ordering stops binding; *small, narrow, or uneven* fixes no threshold, which is `OQ-04`'s subject. §16.4's Invariant bars the same inference from a single flight at `MUST NOT` and is the narrower sibling. No clause places either judgment with an actor.

## 9.5 Later adaptation

The Pilot Model MAY later recommend that the selection policy:

- emphasize a capability with insufficient independent evidence;  
- retest a scaffold-dependent capability;  
- test a provisional pilot-model hypothesis through structurally neutral conditions;  
- increase transfer distance;  
- vary the authority relationship;  
- reduce concept visibility;  
- revisit an apparent strength in a harder context;  
- avoid recently overused scenario structures.

**Invariant.** Adaptive selection MUST preserve broad exploration, contradictory testing, and occasional retesting of apparent strengths.

Compliance is read across a run of flights rather than from any one, since a single selection can look narrow while the run is broad; *occasional* fixes no frequency and no clause states one. The list above is a permission and forbids nothing, so what constrains the Pilot Model here is this Invariant together with §17.2's `MUST NOT` on repeatedly generating flights that merely confirm its own previous interpretation. §4.6's warrant names this clause as carrying part of the system-wide duty to seek disconfirming evidence while being narrower than it, so it is load-bearing outside its own section.

---

# 10\. Controlled variation

## 10.1 Surface variation is insufficient

Changing only:

- organization names;  
- industries;  
- characters;  
- numbers;  
- superficial dialogue;

is not sufficient variation.

The five are what make `cosmetic` decidable, and nothing else in either document draws that line — the Product Constitution carries no occurrence of *cosmetic*, *superficial*, or *surface variation*. **The sentence itself states no rule** — no statement type, no normative term — and it is this document's only statement that surface change is not variation. What binds nearest is §10.4's Invariant, scoped to a Practice Family, and §12.1's `MUST` to obey variation constraints, which binds obedience to a policy rather than the policy's content; §15.4's review examines *structural rather than cosmetic variation*, and AT-08 states the limit in an unregistered modal. Product Constitution §19.3 requires scenarios to vary in industry and organizational form at `MUST` — the surface variation this section calls insufficient — so the set binds the weaker kind at force and states this one without any.

## 10.2 Structural variation

Structural variation may alter:

- the type of missing evidence;  
- the form of client resistance;  
- whether an intervention becomes unavailable;  
- whether new evidence contradicts the initial reading;  
- who possesses authority;  
- whether the client’s stated constraint is accurate;  
- which second-order consequence matters;  
- whether Collins remains the primary lens.

## 10.3 Transfer variation

Transfer variation may alter:

- organizational surface;  
- Collins concept neighborhood;  
- pressure mechanism;  
- authority relationship;  
- concept visibility;  
- degree of ambiguity;  
- required intervention form.

## 10.4 Stable mechanism and changing instance

**Invariant.** A Practice Family MUST preserve its developmental mechanism across its instances and vary meaningful dimensions between them. How much variation is enough to test transfer rather than scenario memory is not fixed here.

**Two duties were fused under one lowercase modal, and the split runs between existence and sufficiency rather than between the duties.** Both are read by comparing a Family's instances against the Family that produced them — §6.3 names *the stable developmental mechanism*, *what must remain constant across instances* and *what must vary* as what such a comparison reads against, though that list states no rule of its own — so the `MUST` registers the force the sentence already wore, over both. What it does not carry is **how much** variation suffices: `OQ-06` leaves open which dimensions create genuine transfer, no clause in either document states a threshold, and AT-08 states the nearest test — that different names and industries alone do not count — in an unregistered modal. **This Invariant also binds an artifact §6.3 makes optional** during the exploratory product stage, so a Flight Package with no Practice Family parent is outside it entirely.

A Practice Family SHOULD declare:

- what remains stable;  
- what must vary;  
- what may vary;  
- what should not repeat too closely;  
- which variation would invalidate the intended capability target.

Whether a Family declared the five is read from the Family itself. Three of them — *what remains stable*, *what must vary*, *what may vary* — restate three of §6.3's ten contents, and this is the registered statement of them: §6.3's list carries no normative term.

## 10.5 LLM role

The Package Designer LLM creates coherent and contextually rich variation within a Practice Brief.

It MUST NOT be solely responsible for deciding what variation means.

Whether something other than the Package Designer decides what variation means is inspectable in the design, and §6.6 names the artifact that does. *Solely* is the word carrying the rule: a design in which the Designer generates within constraints the Variation Policy sets satisfies it, and one in which the Designer both sets and applies them does not. §7.1 states the same relation for capability in the indicative — *"The Package Designer does not own the meaning of the capability. It instantiates it."* — so this is the registered form of a rule the document elsewhere only describes. §15.4's semantic review is the nearest placed check. The first sentence carries no statement type and no normative term.

---

# 11\. LLM independence and selective blindness

## 11.1 Model reuse versus context reuse

**Decision.** The same base LLM or model family MAY perform multiple system responsibilities.

**Invariant.** Responsibilities requiring independent judgment MUST operate in fresh, decoupled contexts.

The base model may be shared.

The context, prompt, responsibility, and authority must not be shared where priming would compromise independence.

That the same base model performs several responsibilities is inspectable in the implementation. Whether a context is *fresh and decoupled* is read from how it was assembled, which §11.4 requires be retained. **Which responsibilities require independent judgment is the judgment both statements turn on**, and this clause does not settle it — §11.2 states the property that does. The two sentences above carry neither a statement type nor a normative term: the first restates the `Decision`, and the second names the reason the `Invariant` exists — priming — which the `Invariant` itself does not.

## 11.2 Independent-context principle

> Any component whose purpose is to inspect, evaluate, extract evidence from, validate, or synthesize the work of another component MUST run in a fresh context with a dedicated role prompt and controlled inputs.

A standalone `MUST` in no wrapper, and the operative form of §11.1's Invariant: it names the property — a purpose of inspecting, evaluating, extracting from, validating or synthesizing another component's work — that decides which responsibilities §11.1 reaches. Compliance is read from the assembled context and its prompt. AT-02 converts the Evaluator's case into a test and AT-03 the Session Analyzer's; no clause converts the Package Quality Gate's, though §15.4 states it in the indicative.

## 11.3 Selective blindness

Fresh context is insufficient when the input itself contains anchoring conclusions.

Independent components SHOULD initially receive only the information required for their role.

Examples:

- The Package Quality Gate inspects the generated package, not the Package Designer’s hidden reasoning.  
- The Package Designer receives structural test conditions, not the Pilot Model’s predicted failure.  
- The Evaluator inspects the Capability Definition, Flight Package, and Flight Run, not the Runtime LLM’s private developmental hypothesis.  
- The Session Analyzer inspects the package, transcript, and deterministic event log without being anchored by the Evaluator’s conclusion.  
- The Pilot Model may synthesize independent reports only after those reports have been produced separately.

Whether a role received only what its role required is read from the assembled context, and the five examples are what make that reading possible: they fix what *required for their role* means per role, which no definition in either document draws. **The force here is lower than the mechanism that enforces it** — §6.9 bars non-architectural blindness at `MUST NOT` and §11.4 requires the result be testable at `MUST`, while the rule saying what blindness *is* sits at `SHOULD`. So a role receiving more than it needs breaches nothing, and what is mandatory is that whatever restriction exists be architectural and inspectable. *Initially* is undefined and carries the whole scope of when the restriction lifts.

## 11.4 Architectural context assembly

**Invariant.** Context assembly MUST be deterministic.

A `ContextAssembler` enforces each Role Input Contract. It is responsible for:

- constructing a fresh context;  
- loading only permitted artifacts and fields;  
- excluding forbidden conclusions and hidden reasoning;  
- validating artifact and prompt versions;  
- applying only permitted Pilot Adaptation Overlay fields;  
- retaining the final assembled context or a reproducible manifest for audit.

**Invariant.** Selective blindness MUST be testable by inspecting the assembled context or its manifest. It is not a behavioral promise made by the receiving LLM.

Determinism was carried in this document only in the indicative until it was registered above — §19.4 lists it among what code does and AT-25 states it in an unregistered modal, so a reader met the mechanism the design depends on most as description. It is not covered by the Invariants around it: §6.9 bars blindness that depends on instruction, and the Invariant here requires the result be testable, so an assembler that emitted a manifest and instructed nobody would satisfy both without being deterministic. Compliance is read from the implementation rather than from any flight record, and no clause places that reading with an actor.

**Three rules now govern context assembly and they are not co-extensive.** §5.5's third Invariant requires an assembly be purpose-specific; this section requires it be deterministic; the Invariant above requires what it produced be testable. An assembler can satisfy any two and fail the third — one loading every artifact a Role Input Contract permits, on every run, deterministically, with a retained manifest, satisfies two and violates §5.5.

## 11.5 Prior Pilot Model Snapshots

The Pilot Model MAY receive prior Pilot Model Snapshots, but they MUST be labeled as provisional claims with:

- confidence;  
- supporting evidence;  
- contradictory evidence;  
- contexts tested;  
- hypotheses due for retest or retirement.

Prior snapshots MUST NOT be presented as established facts.

Whether a snapshot carries the five labels is inspectable on the snapshot. **The `MUST` binds what the Pilot Model may be given, not what any role produces**, and that distinction is load-bearing outside this document: Product Constitution §10.6's *"The pilot model SHOULD express confidence and supporting evidence"* was deleted on the ground that this clause states it at `MUST`. It states it of snapshots **received** — §12.4's output list carries neither field, and the production side is stated only at §12.5, which carries no force. `contradictory evidence` is the one member with an outside parent at `MUST`: Product Constitution §18.3 requires it be preserved. Whether the five are recoverable from a record at all is §16.5's `Hypothesis` and `OQ-15`.

## 11.6 Independence does not mean different vendors

**Invariant.** This principle does not require:

- multiple model vendors;  
- different model families;  
- separate agent frameworks;  
- separate services;  
- separate processes;  
- permanent autonomous agents.

It requires clean information boundaries, fresh contexts, and explicit authority.

The denial is what binds, and it is inspectable in the implementation. **Each of the three requirements below it is carried at `MUST` elsewhere, so its unregistered force costs nothing**: fresh contexts by §11.1's Invariant and §11.2, clean information boundaries by §6.9's Invariant and §11.4's assembly, explicit authority by §4.3's *clear authority limits*. The narrowing is deliberate and is stated rather than left to be found: the denial reaches ***permanent*** autonomous agents, so a non-permanent one is outside it.

---

# 12\. Intelligent responsibilities

## 12.1 Package Designer LLM

### Purpose

Create a coherent Flight Package from:

- Practice Brief;  
- Capability Definition;  
- optional Practice Family;  
- Variation Policy;  
- Collins graph retrieval;  
- bounded adaptation constraints.

The Package Designer MUST:

- ground Collins claims;  
- distinguish graph-grounded material from generated simulation;  
- build a coherent Scenario World;  
- exercise the specified capability;  
- preserve legitimate interpretation;  
- instantiate inherited evidence standards;  
- represent attractive failures;  
- obey variation constraints;  
- satisfy Interaction Requirements.

The Package Designer MUST NOT:

- create hidden-answer concept quizzes;  
- rely on one magic undisclosed fact;  
- make the package a fact-hunting puzzle;  
- infer pilot psychology;  
- receive or optimize for a predicted pilot failure;  
- overfit to recent familiar scenarios;  
- silently weaken Capability Definition standards.

Both lists carried their force in section headings until it was moved into the stems; what they require is unchanged. **This subsection names the role where §12.2–§12.4 write *It***, because its `Purpose` block is imperative and supplies no antecedent, and force has to be recoverable from the statement.

Each duty is read from the finished package rather than from the act that produced it. §15.4's semantic review examines most of them by name — capability alignment, attractive-failure coverage, Collins grounding, the source-and-simulation distinction, structural variation, inherited evaluation fidelity — while §15.3's deterministic checks reach presence only, so what is mechanically settled is that a thing is there and not that it is right. *Infer pilot psychology* is Product Constitution P23 at role scope, and it is broader than its parent rather than narrower. *Receive or optimize for a predicted pilot failure* is the one item that is not this role's to keep: §8.1 bars the Brief from carrying the prediction and §6.9 and §11.4 are what stop it arriving, so a reader taking it as a promise the Package Designer makes is underrating it. The input list beneath `Purpose` carries no force and is this document's only statement of what a Package Designer receives.

## 12.2 Runtime LLM

### Purpose

Conduct the interactive flight in one coherent conversation.

The Runtime LLM is stateful within the current Flight Run only.

It receives:

- Runtime Contract;  
- Flight Package;  
- Collins Evidence Bundle required for runtime use;  
- current deterministic run state;  
- permitted Pilot Adaptation Overlay fields;  
- current transcript.

It MUST NOT perform final evaluation or longitudinal analysis.

It MUST:

- preserve material Scenario World reality;  
- keep source fact, simulation fact, Collins claim, inference, and pilot hypothesis distinct;  
- use Sparring and Coaching according to the runtime contract;  
- ground substantive Collins claims;  
- return to pilot performance after substantive coaching;  
- state uncertainty when evidence is insufficient;  
- preserve clear session boundaries.

It MUST NOT:

- retro-fit facts to the pilot's questions;  
- assert unsupported Collins content;  
- quietly lower the target standard;  
- label its own behavior as final evidence of capability;  
- transform productive stopping into a favorable arrival classification.

**The preamble was indicative and is now a `MUST NOT`.** That the conducting side does not judge what the flight demonstrated is Product Constitution **P22** at `MUST NOT`, and stating it here without force left the lower document carrying its parent weaker — `SC-D-03`'s force half, first of its two sites in this section. Nothing new is required; §14.1 gives the classification to the independent Evaluator and this stops §12.2 reading as a description of practice.

**The distinctness `MUST` gained a fifth kind.** It named four where Product Constitution P13 preserves five, and the missing one was *Collins claims* — the difference between a Collins claim and a simulator inference, which is the distinction the Runtime is most able to blur mid-conversation. §12.1 carried it for the Package Designer as *distinguish graph-grounded material from generated simulation* and §12.2 did not carry it at all.

The prohibitions are read from the transcript against the package: *retro-fit facts* against the fixed Scenario World (§4.5, §8.2), *assert unsupported Collins content* against the Evidence Bundle the Runtime received (§6.8), *transform productive stopping into a favorable arrival classification* against §14.1's Invariant. **The `MUST` to preserve material Scenario World reality is a carrier a closed shed rests on** — §8.4's two lowercase sentences went onto it because §4.5's prohibition is conditioned on the pilot's behaviour and this one is not. It must not be shed or narrowed without a replacement.

## 12.3 Evaluator LLM

### Purpose

Produce immediate, user-facing, evidence-bound judgment after the Flight Run.

It uses a fresh context.

It receives:

- Capability Definition;  
- Practice Family, when applicable;  
- Flight Package;  
- completed Flight Run;  
- inherited Evaluation Contract;  
- relevant Collins Evidence Bundle.

It MUST produce:

- demonstrated evidence;  
- final outcome classification;  
- assistance-aware arrival classification;  
- direct versus contestable judgments;  
- exact supporting attempts, scaffolds, or transcript evidence.

It SHOULD produce:

- important developmental gap;  
- confidence and uncertainty;  
- concise debrief.

The rationale for a contestable judgment MUST be inspectable.

It MUST NOT inherit Runtime context or private Runtime hypotheses.

**The output list stated no force and is now split on where each item's parent binds.** The five at `MUST` each have one in the Product Constitution: *demonstrated evidence* and *direct versus contestable judgments* are P10's two halves, *final outcome classification* and *assistance-aware arrival classification* are §13.3's mandatory classification with §10.6's recording prohibition beside it, and *exact supporting attempts* is §18.2's provenance rule. The three at `SHOULD` have no parent at that strength — §12.8 asks for the developmental edge and the debrief at `SHOULD`, and P15 binds how a claim is phrased rather than requiring a confidence field — so they are registered where their parents sit rather than raised to match their neighbours.

**The rationale sentence is new, and it closes a rule that had no carrier here at any force.** Product Constitution §15.3 attaches a `MUST` that the rationale for a contestable judgment be inspectable and contestable, and §13.3 routes arrival classification through it. This document carried the level-1 against level-2 *split* — that is what *direct versus contestable judgments* is — and never the duty to expose the reasoning behind a level-2 call. Whether a rationale was exposed at all is structural and inspectable on the evaluation. **Whether it can in fact be contested is not settled anywhere in the set**: the correction path Product Constitution §19.3 states is a `SHOULD`, and `PC-OQ-05` leaves the disagreement protocol open, so this clause states `inspectable` and stops there rather than asserting the half the documents do not make checkable.

The prohibition is structural: whether Runtime context reached this role is read from the assembled context (§11.4), not from what the Evaluator wrote. AT-02 converts it into a test.

## 12.4 Session Analyzer LLM

### Purpose

Convert the completed Flight Run into structured longitudinal evidence.

It uses a fresh context independent of Runtime and Evaluator conclusions.

It receives:

- Capability Definition;  
- Flight Package;  
- complete transcript;  
- deterministic event log;  
- Collins Evidence Bundle when conceptual evidence must be classified.

It MUST produce, separately labeled:

- an Assistance Profile grounded in the event log and exact scaffold content.

It SHOULD produce, separately labeled:

- direct observations;  
- contestable interpretations;  
- candidate longitudinal implications;  
- recommended future transfer tests.

It MUST NOT:

- treat one session as a durable pilot trait;  
- inherit evaluator conclusions before performing its own extraction;  
- infer personality, motives, pathology, or emotional causes;  
- assert unsupported Collins claims.

***Hidden* left the psychology prohibition.** Product Constitution P23 bars attributing psychological traits, motives or **emotional causes** to the pilot, with the line fixed at §4.12's — a demonstrated performance pattern is permitted, its psychological cause is not — and no hiddenness condition. The qualifier let a non-hidden emotional cause pass here while breaching P23. *Pathology* is this document's own addition and stays.

**One duty carries a Product Constitution parent at `MUST` and the other four do not**, which is why the output list splits one against four rather than evenly. The Assistance Profile is required by P16 — which names *longitudinal learning* by name — with §14.3's traceability `MUST` and §18.4's *which scaffold unlocked progress* behind it. *Direct observations* and *contestable interpretations* look like P10's split and are not governed by it: P10 binds *every evaluation*, and §16.1 gives this role structured evidence extraction against the Evaluator's immediate judgment, so the resemblance is topical. **This is the role with the least externally required output in the document**, while its work feeds the Evidence Portfolio and the Pilot Model — recorded rather than repaired, since raising the other four would invent obligations neither document states.

The prohibitions are read from what the role produced: *treat one session as a durable pilot trait* against Product Constitution P17 at `MUST`, with §16.4's Invariant stating the same rule in this document; *inherit evaluator conclusions* against the assembled context, with AT-03 as the test.

## 12.5 Pilot Model LLM

### Purpose

Periodically synthesize accumulated evidence into provisional longitudinal pilot-model hypotheses and adaptation recommendations.

It uses a fresh context.

It may inspect:

- Session Evidence Packages;  
- Evaluation Reports;  
- Feedback Records;  
- contradictory evidence;  
- prior Pilot Model Snapshots labeled as provisional;  
- Capability Definitions.

It produces:

- provisional capability hypotheses;  
- confidence;  
- supporting and contradictory evidence;  
- gaps in evidence coverage;  
- hypotheses requiring retest or retirement;  
- recommended Pilot Adaptation Overlay;  
- recommended Practice Selection changes.

Initially, its output is advisory and inspectable.

It does not autonomously rewrite system prompts or Role Contracts.

**This subsection is the one role contract here that states no rule, and that is its verdict rather than an omission.** It carries no statement type and no normative term, so under §2 it is orientation, and both its closing sentences have carriers at greater force: §6.5 bars Role Contracts from being rewritten automatically by the Pilot Model at `MUST NOT`, and §17.5's `Decision` holds the initial output advisory. Registering them here would raise what §17 deliberately keeps provisional. **Two things follow and are stated rather than left to be found.** ***System prompts* has no carrier, and the gap is real rather than terminological.** §6.5 bars the Pilot Model from rewriting **Role Contracts**, and §17.3, §17.4, §17.6 and AT-11 all name Role Contracts too — while §5.4 lists *prompts* as a kind beside *Role Contracts* and pairs each Contract with a separate *prompt version*, and §19.1 files *role prompt templates* separately from the six Contracts. So a prompt that is not the Contract itself is barred to the Pilot Model by nothing, and this sentence is the document's only statement otherwise. And the output list is §17.5's list without the wrapper: the two enumerate one object, four items appear only here and five only there, and neither points at the other.

The Pilot Model's prohibitions are stated outside this section — §6.5 and §17.4's closed overlay — so it is the only one of the five roles §12 constrains from elsewhere.

---

# 13\. Runtime behavioral patterns

## 13.1 One Runtime LLM, multiple behaviors

**Decision.** Sparring Partner and Coach are not separate agents.

They are constrained behavioral patterns of the Runtime LLM.

Whether the two behaviors are implemented as separate agents is inspectable in the implementation rather than in any flight record, and no clause places that reading with an actor. **AT-04 converts it into a test in an unregistered lowercase modal**, so this `Decision` is the only statement of the rule carrying a statement type — which under §2 makes it durable rather than binding, no normative term being attached anywhere. The second sentence carries no statement type and no normative term: it names what the patterns are, while what constrains them is §13.2's and §13.3's prohibitions.

## 13.2 Sparring behavior

Purpose:

- expose independent capability;  
- maintain productive friction;  
- challenge unsupported assumptions;  
- introduce meaningful resistance;  
- reveal permitted information;  
- request commitment to a concrete move;  
- test whether reasoning survives pressure.

Sparring MUST NOT:

- teach the substantive answer prematurely;  
- create arbitrary hostility;  
- reward incompleteness with praise;  
- introduce facts outside the Scenario World.

Each prohibition is read from the transcript against a parent. *Teach the substantive answer prematurely* is Product Constitution **P2** at `MUST`, which requires a genuine independent attempt first. *Create arbitrary hostility* is that document's **§1.3** *Productive* limb — friction that *"develops judgment rather than merely causing difficulty."* *Reward incompleteness with praise* is **P24**, and whether the response was incomplete is a contestable judgment against the flight's target capability that no clause places with an actor. *Introduce facts outside the Scenario World* is read against the package, and the carrier is **§12.2**'s `MUST` to preserve material Scenario World reality — **§4.5's Invariant is the narrower of the two here**, reaching only reality improvised *"in response to the pilot's behavior."*

## 13.3 Coaching behavior

Purpose:

- restore productive struggle after a specific limitation has been exposed;  
- provide the smallest effective scaffold;  
- correct a blocking conceptual distortion;  
- return the pilot to performance.

Coaching MUST NOT:

- finish the advisory move;  
- become the default final activity;  
- turn the flight into a lecture;  
- reward incompleteness with praise;  
- infer pilot psychology;  
- make an unsupported Collins claim.

Each prohibition is read from the transcript. *Finish the advisory move* is read against what the pilot was asked to produce, which Product Constitution P3 bars a scaffold from containing. *Infer pilot psychology* is Product Constitution P23 at role scope, and the line it draws is Product Constitution §4.12's: a claim about a demonstrated performance pattern is permitted, a claim about its psychological cause is not. *Make an unsupported Collins claim* is read against the Collins Evidence Bundle the Runtime received (§6.8). *Reward incompleteness with praise* is Product Constitution **P24** at role scope: whether the turn following an incomplete response pressed the gap or approved the answer is read from the transcript, while whether the response was incomplete is a contestable judgment against the flight's target capability that no clause places with an actor. **Ending the flight is not a release of pressure** — §14.1's productive stopping ends it rather than approving the response. *Turn the flight into a lecture* fixes no threshold and is a judgment no clause places with an actor. **Become the default final activity is the one item no single flight establishes** — it is a pattern across flights, and it carries Product Constitution P4's second sentence at role scope.

**Invariant.** Substantive coaching MUST be followed by another performance attempt, unless the flight is ending in arrival or productive stopping.

That an attempt followed a given coaching turn is visible in the flight record, and what makes it visible is stated outside this section: Product Constitution §14.3 requires scaffolding to be traceable in the session evidence at `MUST`, and §12.4 requires an Assistance Profile grounded in the event log and exact scaffold content. Whether the flight was ending is read against §14.1 — arrival through its classification, productive stopping through its definition. The exception is not a relaxation: Product Constitution P4 states this rule at `MUST` and names the same two endings, so a coaching turn followed by neither an attempt nor an ending breaches both documents. **What is unsettled is the population, not the force.** P4's subject is *a coaching explanation* and this clause's is *substantive coaching*; whether those pick out the same turns is stated in neither document, and if they do not, this clause is the narrower of the two.

## 13.4 Behavior mode versus conversational voice

Two independent dimensions exist.

### Behavioral pattern

- sparring;  
- coaching.

### Conversational voice

- simulated client or participant;  
- simulator or facilitator.

Examples:

- A client may apply sparring pressure.  
- The simulator may expose a gap in coaching mode.  
- A client may ask an ordinary clarification without it constituting coaching.  
- The simulator may challenge an assumption without pretending to be the client.

The runtime prompt and structured Runtime Move SHOULD make these distinctions explicit.

Whether they do is inspectable in the prompt and the Move, which §5.4 requires be versioned; no clause places the reading with an actor. The two dimensions and the four examples carry no statement type and no normative term — they are what makes the distinction drawable, and the `SHOULD` is the only rule this section states.

---

# 14\. Flight Controller responsibility, Run Harness, and stopping authority

The behavioral Flight Controller responsibility is implemented as a hybrid. The Runtime LLM occupies the semantic Flight Controller seat:

- the **Runtime LLM** interprets the pilot, chooses the semantic next move, and proposes whether to continue, spar, coach, or stop;  
- a thin deterministic **Run Harness** owns mechanical state, architectural constraints, and the immutable event record.

During their own flight the pilot MUST NOT control its conduct, approve a scaffold before it is delivered, or classify its outcome or the support it required.

The pilot MUST NOT read the Flight Package before flying it.

Whether the pilot performed any of those acts is read from the transcript and the event log. **Each is stated at the reach of the whole responsibility rather than of one of its acts**: *control its conduct* covers the three the paragraph above gives the Runtime LLM — interpreting the pilot, choosing the next move, and proposing whether to continue, spar, coach or stop — and *classify its outcome or the support it required* covers §14.1's five labels as well as the assistance level, because a pilot classifying only one of those two still judges their own flight. **AT-26 is the nearest test and it does not mirror this sentence**: *approve live scaffolds* and *classify their own support level* correspond, *reveal hidden facts* has no counterpart here, and *decide compliance for that run* is reached by no limb of this clause. **AT-26 states no rule** — §20 says so — **so those two acts are prohibited by nothing in either document**, which is recorded rather than repaired here. The prohibition is **not** structurally guaranteed: the three acts this clause does reach sit with the Runtime LLM and the Run Harness by design, and this section's opening paragraph describes that allocation without stating it as a rule, so nothing but this clause forbids the pilot taking them.

**The reading prohibition is procedural, and it is stated so rather than left to read as an architectural guarantee.** The violation is a person having read something, before any context assembly exists, so §6.9 does not reach it; and §8.15's Assistance Profile records only what the system supplied *during* the run, so the contamination is invisible in the record it contaminates. What it gives is a stated constraint and an audit trail, not enforcement, and it is held by whoever runs the flight. **It is what gives Product Constitution §12.3's independent-attempt requirement a referent**: a first response is unassisted in substance only if the pilot did not already hold the Scenario World, the revealable facts and the Evaluation Contract that §8.2 and §8.6 place inside the package.

Who occupies the pilot seat is stated in Product Constitution §3.1, not here.

The Run Harness is responsible for:

- package and prompt versions;  
- run phase;  
- independent versus scaffolded attempt classification;  
- revealed facts;  
- perturbations used;  
- scaffold history;  
- event logging;  
- valid state transitions;  
- Interaction Requirement tracking;  
- clear ending;  
- persistence.

**Invariant.** The Run Harness MUST enforce an immutable Scenario World.

**This is the mechanism §4.5's Invariant depends on, and it was carried only in the indicative.** §4.5 bars the Runtime from improvising material scenario reality; nothing required anything to *enforce* the Scenario World it is read against. The duty was an entry in the responsibilities list above and a bullet in §19.4's code list, both of which carry no statement type and no normative term and therefore place nothing — so a design that logged every event and enforced nothing satisfied both while defeating §4.5. Compliance is read from the implementation and from the run record: whether an asserted fact is in the package (§8.2, §8.3) is a comparison, and where the package holds a bounded range the comparison is itself a judgment. **No clause in the Product Constitution states this rule** — that document carries no occurrence of `Scenario World` — so this originates rather than specializes. **No acceptance test reaches it:** AT-05 tests the *Runtime* not inventing a fact outside the Scenario World, which is §4.5's subject, not this duty to enforce the world that test is read against. The remaining eleven responsibilities stay an inventory: they are read as orientation, and none of them is a mechanism another clause's warrant leans on.

The Run Harness MAY enforce whether a move is allowed.

It SHOULD NOT attempt to determine the intellectually best intervention through hard-coded rules.

The LLM decides what is conversationally and developmentally useful within the permitted state.

**Two modals were unregistered and now carry the force each sentence already wore.** The permission cannot overclaim and takes no treatment beyond its keyword. The `SHOULD NOT` is read from the implementation — whether a hard-coded rule selects the intervention — and nothing else in this document carries it at any force: §5.3's *"Code owns mechanics"* and *"LLMs own semantic judgment and language"* and §19.5's list all carry no statement type and no normative term, so they place nothing. No clause names a judge for it. **The third sentence states an allocation and stays unforced** — it says which side decides within the state the Run Harness permits, and the Runtime's duties are §12.2's.

## 14.1 Productive stopping

Productive stopping is defined in Product Constitution §4.7, not here.

The authority flow is:

1. The Runtime LLM MAY propose that continuing is no longer productive.  
2. The deterministic Run Harness MAY end the interaction according to stopping rules and run state.  
3. The independent Evaluator MUST classify the completed outcome as one of:  
   - independent arrival;  
   - scaffolded arrival;  
   - not yet arrived;  
   - productive stopping;  
   - pilot-ended session, when useful to distinguish.

**Step 3 was indicative and is now a `MUST`.** Product Constitution §13.3 requires a completed flight to classify the route at `MUST`, and **P22** bars the judgment being made by whatever conducted the flight; stating the mechanism here at no force left the lower document carrying its parent weaker. Nothing new is required. **Steps 1 and 2 stay `MAY`, and the asymmetry is the design** — the conducting side may propose a stop and may end the interaction, and may not judge what the flight demonstrated. Compliance is read from which context produced the classification, which is inspectable in the assembled context (§11.4). **The five labels are wider than the three their parent names, which specializes rather than diverges:** Product Constitution §13.3's labels are a subset of these.

**Invariant.** Productive stopping MUST NOT:

- convert non-arrival into a favorable result;  
- erase unresolved evidence;  
- hide a Runtime or package failure;  
- imply capability mastery;  
- be declared and finally judged by the same LLM context.

Each of the five is read from the classification and the report against the run record: whether the classification claims more than non-arrival supports, whether the record still holds what was unresolved, and — for the fifth — which context produced the judgment, which is structural and inspectable in the assembled context (§11.4). The fifth is the narrower sibling of the arrival rule step 3 now carries. **This Invariant does not carry Product Constitution §18.3.** That clause bars any claim drawn from contradictory evidence from presenting the more flattering half as the whole; this one reaches *erasing*, and only within a stopping. It therefore specializes that clause for one case, and whether the general duty is carried anywhere in this document is §16's and §17's question rather than this section's.

The Evaluation Report SHOULD explain what remained unresolved and why stopping was defensible.

**Registered at `SHOULD`, not at the `must` the sentence wore.** Product Constitution §12.6 states the duty at `SHOULD` — *the system SHOULD articulate why the flight ended as it did* — and force here is taken from that parent rather than from symmetry with the `MUST` above it. The consequence is stated rather than left to be found: a stopping that explains nothing breaches no rule, so whether a stop was defensible is recoverable only where this `SHOULD` was honoured.

---

# 15\. Package Quality Gate and calibration

## 15.1 Purpose

A generated Flight Package MUST NOT proceed directly to Runtime without quality review.

**The modal was unregistered and now carries the force the sentence already wore.** Nothing else in this document requires a package to pass the gate at any force: §15.2 is a `Decision` stating what the gate *consists of* rather than requiring a package to pass it, and §18's flow is a diagram carrying no statement type and no normative term. **The rule originates here** — the Product Constitution states no gate rule and, naming no components, cannot state one — so *specialize or shed* does not reach it, and AT-13 is its nearest test in an unregistered lowercase modal. Compliance is read from the run record against the gate's own output: whether a `QualityGateReport` (§15.4) exists for the package version the flight used, which §5.4's version references make traceable.

**What this does not close is §8.2's timing gap, and the two are easy to confuse.** §8.2's warrant records that no clause states at a registered force that the package is fixed *before the flight begins*; this clause is about **review**, not about **timing**. A package reviewed and then mutated satisfies this clause and defeats §4.5. **The stakes here are [DR-0005](../decisions/0005-the-human-authors-the-gate.md)'s:** with no human approval step, this gate is the only thing between generation and a flight.

## 15.2 Initial implementation

**Decision.** Initially, the Package Quality Gate consists of:

1. deterministic schema validation;  
2. a fresh Quality Gate LLM prompt applying standards the design team authors.

No human approves a package instance before it is flown. A package the gate rejects is regenerated rather than hand-edited, and the human read of package quality happens after the flight, on the package and its outcome together (§15.5).

**No human approves an instance, and what forbids it is a rule stated elsewhere.** Approving an instance means reading the Scenario World, the revealable facts and the Evaluation Contract that §8.2 and §8.6 place inside the package — which is what §14 bars the pilot from doing before flying it. **That prohibition is what binds; this `Decision` states the composition consistent with it and adds no force of its own.** The omission is deliberate: the composition is marked for relocation, and registering a clause on its way out would assert as a system rule the very thing that verdict calls a design choice. **Whether the two steps run in this order is fixed nowhere, and nothing depends on it** — AT-06 splits the two authorities and AT-13 reads for both, neither stating a sequence.

## 15.3 Deterministic validation

Code checks:

- required fields exist;  
- references resolve;  
- versions exist;  
- Capability Definition is valid;  
- Practice Family reference is valid when present;  
- revealable facts exist in the Scenario World;  
- Interaction Requirements are present;  
- Evaluation Contract is present;  
- source references resolve;  
- output conforms to schema.

Each of the ten is a mechanical check on the finished package, and this list is the only place the document says what the deterministic half of the gate verifies. **Four clauses place a judgment with it by name** — §5.4's version validity, §6.2's capability-reference check, §8.3's check that revealable facts exist, and §8.5's check that Interaction Requirements are present — so this list is what makes those placements true. **What it does not settle is what any check covers:** §6.2's warrant already records that *valid* is undefined for a Capability Definition, and the same holds for *conforms to schema*, no schema existing yet. The list carries no statement type and no normative term; what requires the checks to run at all is §15.1's `MUST NOT`.

## 15.4 Semantic quality review

The fresh Quality Gate LLM examines:

- capability alignment;  
- Practice Family alignment;  
- Interaction Requirement fit;  
- inherited evaluation fidelity;  
- meaningful ambiguity;  
- hidden-answer risk;  
- puzzle risk;  
- Scenario World coherence;  
- perturbation validity;  
- observability of arrival;  
- attractive-failure coverage;  
- Collins grounding;  
- distinction between source and simulation;  
- structural rather than cosmetic variation;  
- transfer value;  
- excessive breadth or unnecessary complexity.

It produces a structured `QualityGateReport`:

- approve;  
- revise;  
- reject;  
- blocking reasons;  
- recommended changes.

The sixteen review items are the semantic half of the gate, and **seven clauses place a judgment with this list by name** — §6.6's and §10.1's variation checks, §7.1's inherited evaluation fidelity, §7.2's attractive-failure coverage, §10.5's check on who decides what variation means, §11.2's Gate independence, and §12.1's duties, which the list examines most of by name. CMDF cites it for capability alignment. **This list is therefore what makes those placements true.** What no clause fixes is the standard each item is judged against: the Package Quality Rubric §6.7 defers to does not exist, and `OQ-13` holds open how the gate's own false approvals and missed failure modes should change it. The list and the five report values carry no statement type and no normative term; what requires the review to happen is §15.1's `MUST NOT`. **The Gate's own independence is not stated here and is not owed here** — §11.2 requires a fresh context for any component whose purpose is to inspect another's work, at `MUST`, and §11.3's first example is where this document says what the Gate must not receive, at `SHOULD`.

## 15.5 Quality Gate calibration

**Invariant.** Quality Gate decisions MUST remain linked to downstream flight outcomes.

Whether a verdict remains linked to the flight that followed is inspectable in the stored artifacts, and §5.4's version references are what make the link followable. **What `linked` requires is not fixed**: no clause states what the link must be recoverable from, and `OQ-13` holds open how false approvals, false rejections and missed failure modes should change the gate. AT-23 converts the rule into a test in an unregistered lowercase modal, and no clause places the reading with an actor. **[DR-0005](../decisions/0005-the-human-authors-the-gate.md) is what makes this the load-bearing clause of §15** — with the human read moved after the flight, this loop is where package quality is judged at all.

The system SHOULD preserve:

- generated package;  
- gate verdict;  
- the post-flight human read of the package against its outcome;  
- actual Flight Run;  
- whether the Runtime could use the package coherently;  
- whether the target capability became observable;  
- whether the Evaluator or Session Analyzer exposed package defects;  
- the pilot's relevance, burden, and productive-friction feedback;  
- later classification of false approval, false rejection, or missed failure mode.

A degenerate flight may indicate:

- a Package Designer defect;  
- a Quality Gate defect;  
- a Capability Definition defect;  
- a Practice Family defect;  
- a Runtime defect;  
- an interface or burden problem.

It must not automatically be interpreted as a pilot failure.

No separate calibration agent is required initially.

---

# 16\. Evaluation, analysis, feedback, and evidence

## 16.1 Distinct post-flight perspectives

Evaluator and Session Analyzer are separate responsibilities with separate fresh contexts.

### Evaluator

Audience: the pilot  
Time horizon: current flight  
Purpose: immediate judgment and developmental feedback

### Session Analyzer

Audience: longitudinal system  
Time horizon: future practice  
Purpose: structured evidence extraction

This subsection carries no statement type and no normative term, so under §2 it states no rule — and it is load-bearing anyway, which is why it is recorded rather than passed over. **§12.4's warrant reads the Evaluator/Session Analyzer distinction from here**, against the surface resemblance between that role's *direct observations* and *contestable interpretations* and Product Constitution P10's split. The duties themselves are §12.3's and §12.4's. **The separation is deliberately loose**: nothing requires the two perspectives to reach compatible conclusions, and `OQ-08` holds open how disagreement between them should be presented and used.

## 16.2 Evidence before pilot conclusions

The system preserves:

- raw Flight Run;  
- pressure and fact-reveal sequence;  
- Evaluation Report;  
- Session Analyzer observations;  
- Feedback Record;  
- disagreements among interpretations.

Only after these artifacts exist MAY the Pilot Model synthesize durable hypotheses.

**The modal was unregistered and now carries the force the sentence already wore.** §4.4's Invariant is the carrier at greater force — raw performance and route evidence MUST exist before longitudinal conclusions are synthesized — but it is **narrower**: four of the artifacts above are post-flight interpretive output rather than performance or route evidence, so shedding this sentence would drop them. Registering the permission keeps the wider precondition set and raises nothing. Compliance is read from the artifacts and their versions, which §5.4 makes traceable; no clause places the reading with an actor. **The list previously named `raw Flight Run` alongside three of that object's own contents** — independent attempt, scaffolds, revised attempts — which §8.8 records inside a Flight Run; they are reachable through the container and are not restated here.

## 16.3 Evidence Portfolio

The Evidence Portfolio is not an LLM or autonomous agent.

It is a provenance-preserving store that:

- retains complete session artifacts;  
- preserves contradictory evidence;  
- indexes evidence by capability, Practice Family, context, concept, and support level;  
- permits later re-analysis;  
- keeps independent and scaffolded evidence separate;  
- retains prior Pilot Model Snapshots;  
- links package-gate decisions to run outcomes.

It MUST NOT reduce development to one global score.

Whether a single global score is produced is inspectable in whatever the Portfolio exposes, and no clause places the reading with an actor. **The opening sentence is load-bearing outside this section and states no rule** — §25's question 11 asks why the Evidence Portfolio is not an LLM, and it is answered here and nowhere else. The seven capabilities beneath it carry no statement type and no normative term; three are stated elsewhere at greater force — *preserves contradictory evidence* by Product Constitution §18.3 at `MUST`, *keeps independent and scaffolded evidence separate* by that document's P16, *links package-gate decisions to run outcomes* by §15.5's Invariant — and the object itself is defined at §8.12.

## 16.4 One flight is one performance sample

**Invariant.** A single flight may provide evidence about one performance. It MUST NOT be treated as reliable measurement of a stable capability.

Durable conclusions require repeated evidence across some combination of:

- different Flight Packages;  
- multiple organizational contexts;  
- varying pressure mechanisms;  
- independent and scaffolded conditions;  
- appropriate transfer distance;  
- time.

The exact sufficiency pattern is a Capability Model question, not a hidden implementation threshold.

**The prohibition is read from what was concluded, not from the flight.** Whether a single flight was treated as reliable measurement is visible in the claim drawn from it, checked against the evidence that claim cites — Product Constitution §18.2 requires provenance to the exact session evidence at `MUST`, which is what makes the check possible. **What this clause does not fix is how much evidence is enough**: `OQ-04` holds that open, the closing sentence assigns it to the Capability Model rather than answering it, and §9.4's Invariant is the wider sibling, barring the same inference from a small, narrow or uneven sample rather than from a single flight. Product Constitution P17 states the rule at `MUST` and this specializes it. No clause places either judgment with an actor.

## 16.5 Assistance attribution and scaffold recoverability

**Invariant.** Arrival classification MUST consider what substantive support preceded the response, not merely the number of scaffolds or the quality of the final wording.

The Evaluator and Session Analyzer use the exact event record to distinguish:

- what was present independently;  
- what the Runtime introduced;  
- what changed after each intervention;  
- whether the pilot contributed new reasoning beyond the scaffold;  
- what remains unknowable from the record.

They MUST NOT assign a fabricated numerical percentage of pilot contribution.

A post-scaffold arrival may be real and developmentally valuable while remaining insufficient evidence of independent capability.

**This Invariant requires something the section below records as unestablished, and that is stated rather than left for a reader to notice.** What a classification must consider is *substantive support*, and whether an independent context can recover substantive support from a run record at all is the `Hypothesis` immediately following, registered as `OQ-15` and unvalidated. So the duty binds and its satisfaction is not yet demonstrable: a classification that weighs what the record shows complies, and no clause makes the weighing checkable. The five distinctions above are what *substantive support* is read against, and the fifth — *what remains unknowable from the record* — is the clause admitting its own limit. **The `MUST NOT` is the firmer half**: a fabricated percentage is visible in what the Evaluator or Session Analyzer produced, and AT-27 converts it into a test. Product Constitution §13.3 requires arrival classification at `MUST` and records scaffold weight as a reading of the route rather than a measurement; this clause is that reading's content, and neither document claims the weight is recoverable. The concessive sentence carries no statement type and no normative term and states no rule of its own.

**Hypothesis.** A fresh Evaluator and Session Analyzer can recover a useful Assistance Profile from the complete run record. This MUST be validated empirically in early manual or prototype flights before longitudinal pilot claims rely heavily on it.

## 16.6 Feedback types and authority

`FeedbackRecord` SHOULD distinguish both category and dispute type.

### Feedback categories

- factual correction;  
- Collins/content correction;  
- scenario relevance;  
- difficulty and burden;  
- interaction preference;  
- developmental self-observation;  
- later real-world outcome.

### Dispute types

#### Factual or transcript correction

Example:

> The Evaluator says I did not ask a question, but I did.

Treatment: the system SHOULD re-examine the evidence and correct the artifact when verified.

#### Collins/content correction

Example:

> The Runtime misrepresented SMaC.

Treatment: the system SHOULD retrieve and re-examine the relevant Collins evidence. Neither pilot nor system wins automatically without evidence.

#### Criterion or product-design dispute

Example:

> This arrival criterion does not actually represent investigation.

Treatment: the system SHOULD route it to Capability Definition, Practice Family, Flight Package, or Quality Gate review, and SHOULD NOT treat it merely as a session disagreement.

#### Professional-judgment dispute

Example:

> I believe my move was stronger than the Evaluator judged.

Treatment: the system SHOULD preserve it as a contested judgment, retain both rationales, and consider future retest.

#### Experience authority

Example:

> This was irrelevant, unnecessarily heavy, or not useful to my real work.

Treatment: the pilot has high authority over sustainability, relevance, burden, and real-world usefulness. This may change delivery or scenario design without automatically lowering developmental standards.

**Invariant.** Feedback MUST NOT be silently overwritten, automatically accepted in every domain, or treated as resistance merely because it disagrees with the system.

**The four treatments were indicative and now carry a registered `SHOULD`; the fifth is an allocation and takes none.** Product Constitution §19.3 states the response-level correction duty at `SHOULD` and is the strongest statement of it anywhere in the set, so force here is taken from that parent rather than raised to match the Invariant below — and the unevenness is the design. **`Experience authority` is deliberately left unregistered**: it says whose judgment is decisive over sustainability, relevance, burden and real-world usefulness, which obligates nobody, and registering it would convert an allocation into a duty. Its content is Product Constitution §20.2's first bullet, which names three of the four — **`burden` is this clause's own**, and that document reaches it only through P7's participation-burden rule read against that clause's sustainability limb.

**What this section does not carry is stated plainly, because a document above it was shed on the assumption that it does.** `FeedbackRecord` appears six times in this document — §8.11's definition, §12.5's input list, §16.2's preservation list, §18's flow, §19.6's artifact list, and the `SHOULD` above — and **every one of them is indicative except this clause, which binds what a record distinguishes once one exists.** So no clause in either document requires a `FeedbackRecord` to be created or retained at any force. Product Constitution AT-12 keeps a `MUST` over a *correction*; relevance, burden and interaction-preference feedback have no preservation floor at either layer.

Whether a record distinguishes both axes is inspectable on the record. Whether feedback was *silently* overwritten is read from the record's own history, which no clause requires be kept; whether a disagreement was treated as resistance is a judgment about how it was handled, and no clause places either with an actor.

## 16.7 Evaluator relationship health

The system SHOULD log, without immediately interpreting as a pilot trait:

- frequency and type of evaluation disputes;  
- evaluator corrections;  
- unresolved contested judgments;  
- the pilot's usefulness and fairness feedback;  
- instances where evidence or retest resolved disagreement.

The purpose is to detect possible product drift toward evaluator distrust or evaluator deference over time.

**Decision.** No dedicated drift-detection agent is required initially. These signals are retained for later product-health review and Pilot Model synthesis where appropriate.

Whether the five signals were logged is inspectable in what the system stored; the five are what *these signals* names, so the `SHOULD` is readable against them rather than against an undefined term. **The qualifier carries the rest and is not checkable from one record** — whether a logged dispute was *immediately interpreted as a pilot trait* is read from what was then claimed about the pilot, and drift toward distrust or deference is a pattern across a run of flights that no single record shows. `OQ-17` holds open what pattern would justify intervention, so the purpose sentence names a thing to watch for without stating when it has been seen. The `Decision` denies a mechanism and places no duty; it is §4.1's earned-complexity Invariant applied, and this section is one of §26's actioned items.

## 16.8 Field evidence ingestion

Real advisory episodes and later outcomes MAY be added to the Evidence Portfolio as Field Evidence Records.

They MAY support:

- Capability Model induction and revision;  
- relevance calibration;  
- package inspiration;  
- comparison between simulated and field behavior;  
- longitudinal triangulation;  
- future Flight 3 discovery.

They MUST remain distinguishable from controlled Flight Runs and MUST NOT be treated as automatic evidence of causal success, arrival, strategic correctness, or general capability.

**Decision.** Flight 3 remains deferred as a core deliberate-practice format. Field evidence ingestion begins earlier and does not require activating Flight 3\.

Initial validation MAY include separate product runs by more than one pilot. Their records remain separate per-pilot contexts. A pilot's own experience may be valuable domain evidence; their performance MUST NOT be treated as an unquestionable gold-standard answer.

**Who occupies the pilot seat is stated in Product Constitution §3.1, not here** — §14's rule, applied to the sentence that named two occupants. The rules survive the generalization and the names carried none of them: records staying in separate per-pilot contexts is true of any two pilots, and the gold-standard prohibition binds harder once it reaches every pilot rather than one. **The concession is what creates the temptation and is kept for that reason** — a pilot whose experience is real domain evidence is exactly the pilot whose flight performance invites being read as the answer key, which Product Constitution §13.1's `Decision` bars for the product generally.

Compliance is read from what a record was treated as: whether field evidence was marked distinguishable is inspectable on the record, and whether it was *treated as* automatic evidence of causal success, arrival, strategic correctness or general capability is read from the claim drawn from it. AT-29 reads all four, having been widened to mirror this list once `strategic correctness` and `general capability` were added to it. **`They` takes its antecedent from the opening sentence, so both prohibitions reach records already ingested into the Evidence Portfolio**; no role's input list names a Field Evidence Record, so nothing reaches an un-ingested one. The `Decision` defers a format and forbids nothing; `OQ-18` holds open how such episodes should influence revision without being overread.

---

# 17\. Pilot Model and bounded adaptation

## 17.1 Purpose

The Pilot Model is a long-term, self-correcting adaptation layer.

It should gradually improve:

- practice selection;  
- scenario variation;  
- transfer distance;  
- difficulty;  
- concept visibility;  
- scaffold sensitivity;  
- hypotheses chosen for retest;  
- interaction form where preferences do not weaken standards.

**The lowercase modal is deliberately left unregistered, and the reason is that the list is marked for a lower document.** These eight are the third enumeration of one adaptation surface — §9.5's eight recommendations and §6.6's twelve variation dimensions are the others, both already marked for relocation — and registering a keyword over a list on its way out would assert as a system rule the thing the placement verdict calls an artifact's content. What binds is stated elsewhere: Product Constitution §19.3 requires adaptation to be gradual at `MUST`, and §17.2's Invariant below is what stops improvement becoming self-confirmation. The opening sentence states what the layer is; §12.5's `Purpose` states it a second time.

## 17.2 Self-correcting, not self-reinforcing

**Invariant.** The Pilot Model MUST preserve and actively consider:

- contradictory evidence;  
- contexts where a pattern does not appear;  
- uncertainty;  
- alternate explanations;  
- the pilot's disputes and corrections;  
- evidence-coverage gaps;  
- conditions under which a hypothesis should be retested or retired.

It MUST NOT repeatedly generate flights that merely confirm its own previous interpretation.

**The two halves carry different warrants, and the second is the weaker.** Whether the seven were *preserved* is inspectable on the snapshot and its inputs — §11.5 requires prior snapshots to carry confidence, supporting and contradictory evidence, contexts tested and hypotheses due for retest at `MUST`, which is the same set arriving from the other direction. Whether they were *actively considered* is a claim about reasoning that no artifact shows, and no clause requires the consideration to leave a trace. **The `MUST NOT` is a pattern across flights that no single record establishes** — *repeatedly* fixes no count and *merely confirm* is a judgment about a run of selections, so a session is never the unit that violates it. **This clause is load-bearing outside its own section**: §4.6's warrant names it as carrying part of the system-wide duty to seek disconfirming evidence while being narrower than it, and §9.5's Invariant is its selection-side sibling. Product Constitution P17 and that document's §18.3 are the parents; no clause places either reading with an actor.

## 17.3 Stable Role Contract, flight context, and adaptation overlay

The system has three prompt-context layers:

1. **Stable Role Contract**  
   Manually governed product laws and authority.  
     
2. **Flight-Specific Context**  
   Flight Package, Scenario World, Collins Evidence Bundle, Evaluation Contract, and current run state.  
     
3. **Pilot Adaptation Overlay**  
   Evidence-bound, inspectable personalization fields.

The Pilot Model may influence the third layer.

It may not rewrite or functionally override the first layer.

**Both modals are left unregistered, and the reason is a term this document uses in two senses.** §6.5 defines a Role Contract as *"Stable prompts and behavioral contracts"*, making a prompt **the** Contract; §5.4 lists `prompts` as a kind **beside** Role Contracts and pairs each Contract with a separate prompt version, §19.1 files `role prompt templates` separately from the six Contracts, and §17.4's own closing sentence names *"Role Contracts and prompt assembly logic"* as two things. **Which sense layer 1 carries is therefore not settled here, and registering a modal would settle it inside a prohibition.** The consequence is stated rather than left to be found: under the second sense, a prompt that is not the Contract itself is barred to the Pilot Model by nothing — §6.5, §17.4, §17.6 and AT-11 all reach Role Contracts, and §12.5's orientation sentence is the only place this document says otherwise. §6.5's `MUST NOT` is the nearest carrier and is narrower than the sentence above it, barring automatic rewriting and free-text override rather than functional override at large.

## 17.4 Closed Pilot Adaptation Overlay

**Invariant.** The Pilot Adaptation Overlay MUST use a closed, schema-validated set of fields rather than unconstrained free text.

Potential fields include:

- capabilities\_to\_sample;  
- transfer\_distance;  
- context\_constraints;  
- concept\_visibility;  
- scaffolding\_sensitivity;  
- patterns\_to\_avoid;  
- hypotheses\_due\_for\_retest;  
- interaction\_preferences that do not weaken standards;  
- provenance and confidence.

The overlay MUST NOT contain instructions such as:

- lower the arrival standard;  
- assume the pilot-model hypothesis is true;  
- avoid challenging the pilot;  
- reinterpret disagreement as failure;  
- ignore contradictory evidence;  
- override role authority;  
- modify Role Contracts.

Role Contracts and prompt assembly logic MUST define which overlay fields each role may consume.

**This is the firmest clause in §17 and the one the rest of the section rests on.** Whether the field set is closed and schema-validated is inspectable in the schema, and §11.4's deterministic assembler applies only permitted overlay fields, so the Invariant is enforced by construction rather than promised — §6.5's warrant already reads it that way, and AT-22 converts it into a test. The prohibition list is the same rule stated as instances: each is an instruction free text could carry and a closed schema cannot, so **the seven are what the Invariant excludes rather than a second rule** — which is why they are read as content and not as a separate prohibition to be satisfied item by item. **`Potential fields include` is the opposite case**: it carries no statement type and no normative term, `OQ-10` holds open which fields may ever be applied automatically, and a modal here would answer that question rather than record it. The closing `MUST` places the definition with the Role Contracts and the assembly logic, which is the one duty in this subsection addressed to an artifact outside it.

## 17.5 Initial authority

**Decision.** The initial Pilot Model implementation examines accumulated objects and reports what it would adapt.

It does not automatically apply all recommendations.

Its output may include:

- evidence summary;  
- provisional hypothesis;  
- confidence;  
- contradictory evidence;  
- recommended test;  
- recommended selection emphasis;  
- recommended variation;  
- recommended scaffold policy;  
- changes it would not make yet.

Whether the initial implementation reports rather than applies is inspectable in the implementation; no clause places the reading with an actor, and `OQ-10` is what *initially* defers. **The output list is §12.5's list under a wrapper**, and the two do not match: four items appear only in §12.5 — *gaps in evidence coverage*, *hypotheses requiring retest or retirement*, *recommended Pilot Adaptation Overlay*, *supporting evidence* — and five only here, with neither pointing at the other. **It is a permission and routes nothing**: it says what this role's output may contain, not that feedback of a given kind arrives at any of these, which is what a reader coming from the Product Constitution's shed feedback table would expect it to say.

## 17.6 Later authority

After real-use validation, explicitly safe fields in the Pilot Adaptation Overlay MAY be applied automatically.

Any such authority MUST remain:

- bounded;  
- inspectable;  
- versioned;  
- reversible;  
- evidence-linked;  
- unable to modify Role Contracts.

**The modal was unregistered and now carries the force the sentence already wore.** Nothing else in this document states the six together at any force, and the split is uneven rather than clean: *versioned* is §5.4's `MUST`, *unable to modify Role Contracts* is §6.5's `MUST NOT`, and *bounded* is §17.4's Invariant — while **`reversible` has no carrier anywhere in either document**, so shedding the sentence would drop it. Compliance is read from whatever grants the authority; whether an applied field was in fact reversed is inspectable in the overlay's version history, which §5.4 requires. **The condition that opens the subsection carries the rest**: what counts as *real-use validation* is fixed nowhere, and `OQ-10` holds open which fields may ever be applied automatically, so nothing in this document says when the permission becomes available.

---

# 18\. High-level system flow

Product Constitution

Capability Model

Practice Families

Flight Formats

Role Contracts

Role Input Contracts

Variation Policy

Quality Rubric

Collins Grounding Policy

        │

        ▼

Practice Selection Policy

initially manual or coverage-aware random

        │

        ▼

Practice Brief

structural test conditions, not predicted pilot failure

        │

        ▼

Package Designer LLM

fresh context

        │

        ▼

Flight Package

        │

        ▼

Deterministic Schema Validation

        │

        ▼

Package Quality Gate LLM

fresh context

        │

        ▼

Manual Approval Initially

        │

        ▼

Deterministic Context Assembler

        │

        ▼

Run Harness

        ↕

Runtime LLM / Flight Controller behavior

stateful within flight

behavioral patterns:

\- Sparring

\- Coaching

        │

        ▼

Flight Run

        │

        ├──────────────────────────┐

        ▼                          ▼

Evaluator LLM                Session Analyzer LLM

fresh context                fresh context

user-facing                  evidence-facing

        │                          │

        └─────────────┬────────────┘

                      ▼

               Feedback Record

                      │

                      ▼

              Evidence Portfolio

        controlled runs \+ Field Evidence Records

             deterministic storage

                      │

                      ▼

             Pilot Model LLM

          fresh periodic synthesis

                      │

                      ▼

       Pilot Adaptation Overlay

          closed, inspectable schema

                      │

                      └──────────► future Practice Selection

                                   and permitted Package/Runtime context

Governance applies across the entire system. It is not a separate conversational agent.

---

# 19\. Separation of definitions, policy, logic, intelligence, and evidence

## 19.1 Constitutions, Contracts, and prompts

Source-controlled text or structured-text artifacts:

- Product Constitution;  
- Package Designer Contract;  
- Package Quality Gate Contract;  
- Runtime Contract;  
- Evaluator Contract;  
- Session Analyzer Contract;  
- Pilot Model Contract;  
- role prompt templates;  
- Role Input Contracts.

## 19.2 Domain definitions

Source-controlled, human-readable and LLM-readable artifacts:

- Capability Definitions;  
- Practice Families;  
- Flight Formats;  
- Variation Policy;  
- Collins Grounding Policy;  
- evaluation rubrics;  
- quality criteria;  
- assurance classifications.

## 19.3 Replaceable policies

Explicit strategy implementations:

- Practice Selection Policy;  
- package approval policy;  
- pilot synthesis cadence;  
- transfer-selection strategy;  
- adaptation authority policy.

A policy may be:

- manual;  
- deterministic;  
- LLM-assisted;  
- adaptive later.

## 19.4 Deterministic logic

Code:

- orchestrates;  
- validates;  
- creates fresh contexts;  
- assembles prompts;  
- enforces world immutability;  
- tracks state;  
- applies stopping mechanics;  
- stores artifacts;  
- resolves versions;  
- logs events;  
- applies approved policies;  
- validates adaptation overlays;  
- enforces Role Input Contracts through deterministic context assembly.

## 19.5 Intelligent semantic work

LLMs:

- design scenarios;  
- conduct contextual dialogue;  
- choose semantic challenges and scaffolds;  
- evaluate performance;  
- extract evidence;  
- synthesize pilot-model hypotheses.

## 19.6 Generated evidence and artifacts

Immutable or versioned runtime artifacts:

- Practice Brief;  
- Flight Package;  
- Collins Evidence Bundle;  
- Quality Gate Report;  
- Flight Run;  
- Evaluation Report;  
- Session Evidence Package;  
- Feedback Record;  
- Pilot Model Snapshot;  
- Pilot Adaptation Overlay;  
- Assistance Profile;  
- Field Evidence Record.

## 19.7 Validation and decision records

Source-controlled but not always-loaded supporting artifacts:

- `ValidationRegister` — open hypotheses, experiments, test cases, results, failures, confidence, and next action;  
- `DecisionRecord` — concise rationale and consequences for a change to governance or domain definitions;  
- calibration datasets for Runtime, Quality Gate, Evaluator, Analyzer, and Pilot Model prompts.

These records preserve history without turning governing Constitutions and Contracts into project diaries.

---

# 20\. High-level acceptance tests

**An acceptance test states no rule of its own.** Each is assessed by putting the case it describes to the product and reading what it did against the `Then` clause; nothing here is machine-verifiable, and the section title is not a claim that it is. The modals below are lowercase throughout and unregistered under §2: they describe what a passing reading looks like, and the rule each test reads against is stated in the clause it tests. **The Product Constitution's acceptance tests are not the same kind of object** — its modals are registered and each of its tests states a rule at a stated force — so force must not be read across from that document into this section.

**No clause says the set is complete.** Passing all thirty-one means thirty-one named failures were avoided, not that this document is satisfied; and where a test reads for less than the clause it tests prohibits, the remainder is carried by the clause and not lost.

## AT-01 Domain inspectability

**Given** an engineer or LLM needs to understand what a capability or Practice Family means  
**Then** the meaning must be available in a versioned domain artifact  
**And** must not require inspecting orchestration code.

## AT-02 Fresh evaluation

**Given** the Runtime LLM completed a flight  
**When** evaluation begins  
**Then** the Evaluator must use a fresh context  
**And** must not inherit Runtime hypotheses or conversational memory.

## AT-03 Independent evidence extraction

**Given** an Evaluation Report may exist  
**When** the Session Analyzer extracts evidence  
**Then** it must initially inspect the raw package, run, and event log independently  
**And** must not merely restate the Evaluator’s conclusion.

## AT-04 Runtime behavior relation

**Given** the Runtime moves from pressure to support  
**Then** the system must treat Sparring and Coaching as behavioral patterns of one Runtime LLM  
**And** not as separate agents unless future evidence demonstrates a need.

## AT-05 Fixed material reality

**Given** the pilot asks an unexpected question  
**Then** the Runtime may adapt language and dialogue  
**But** may not invent a material fact outside the Scenario World.

## AT-06 Semantic versus mechanical authority

**Given** a package contains a missing required field  
**Then** deterministic validation must reject it.

**Given** a package is structurally valid but pedagogically weak  
**Then** semantic quality review must identify the weakness.

## AT-07 Coverage and repeated sampling

**Given** there is insufficient longitudinal evidence  
**Then** the selection policy should maintain broad capability coverage  
**And** create repeated evidence opportunities across meaningful variation  
**And** must not target presumed weaknesses as established facts.

## AT-08 Meaningful variation

**Given** two flights target the same capability  
**Then** different names and industries alone must not count as sufficient variation.

## AT-09 One-flight restraint

**Given** one unusually strong or weak flight  
**Then** the system may record the performance  
**But** must not create a durable pilot capability conclusion.

## AT-10 Pilot disagreement

**Given** the pilot disputes an evaluation or pilot-model hypothesis  
**Then** the disagreement must be typed and preserved with the evidence  
**And** must be handled according to its authority domain rather than automatically accepted or rejected.

## AT-11 No autonomous role-Contract drift

**Given** the Pilot Model recommends adaptation  
**Then** it may produce a closed, inspectable overlay  
**But** may not rewrite or functionally override core Role Contracts or authority boundaries.

## AT-12 Replaceable selection

**Given** the system changes from coverage-aware random selection to pilot-informed selection  
**Then** Package Designer and Runtime contracts should remain unchanged.

## AT-13 Quality-gated generation

**Given** an LLM generates a convincing Flight Package  
**Then** generation quality alone must not authorize runtime use  
**And** the package must pass schema and semantic quality review.

## AT-14 Provenance

**Given** a past evaluation is challenged or re-analyzed  
**Then** the system must be able to identify the exact package, definitions, prompts, evidence, and model outputs involved.

## AT-15 Simplicity pressure

**Given** a new agent or intelligent component is proposed  
**Then** the design must first show why the responsibility cannot be satisfied by an existing role, deterministic code, declarative definition, or manual process.

## AT-16 Eloquent non-performance

**Given** the pilot produces a well-organized, articulate answer  
**But** provides no usable move, commitment, or decisive investigation required by the capability  
**Then** the Evaluator must not classify arrival.

## AT-17 Cross-role Collins grounding

**Given** any generative role makes a substantive Collins claim  
**Then** the claim must resolve to evidence in a retrieved Collins Evidence Bundle with provenance  
**And** unsupported claims must be qualified, deferred, or withheld.

## AT-18 Hypothesis-blind package design

**Given** the Pilot Model recommends testing a provisional pattern  
**When** the Package Designer receives the Practice Brief  
**Then** it receives structural test conditions  
**And** must not receive the predicted pilot failure as a fact to confirm.

## AT-19 Evaluation inheritance

**Given** a Package Designer creates scene-specific arrival criteria  
**Then** those criteria must instantiate the Capability Definition and Practice Family standards  
**And** may not weaken or contradict them.

## AT-20 Productive stopping integrity

**Given** repeated interaction no longer creates useful struggle  
**Then** the Runtime may propose stopping and the Controller may end the run  
**But** the independent Evaluator must classify the final outcome  
**And** productive stopping must not erase non-arrival or unresolved evidence.

## AT-21 Interaction Requirement fit

**Given** a Practice Family requires a perturbation followed by reperformance  
**Then** the Flight Package and Flight Format must create those evidence opportunities  
**Or** the Quality Gate must reject the package as unable to exercise its stated target.

## AT-22 Closed adaptation overlay

**Given** the Pilot Model produces personalization recommendations  
**Then** only schema-permitted fields may enter Package Designer or Runtime context  
**And** free-text instructions may not override Role Contracts.

## AT-23 Quality Gate calibration

**Given** an approved package produces a degenerate or invalid flight  
**Then** the downstream outcome must remain linked to the gate verdict  
**And** the failure must be considered a possible Quality Gate defect rather than automatically a pilot failure.

## AT-24 Assurance transparency

**Given** a rule stated in a Constitution or a Role Contract, or a capability-evidence criterion  
**Then** how its compliance can be known must be identifiable from the clause itself  
**And** where an actor judges compliance, that actor must be identifiable  
**And** the system must not present an empirically validated principle as mechanically guaranteed.

## AT-25 Architectural blindness

**Given** an independent LLM role begins work  
**Then** a deterministic Context Assembler must enforce its Role Input Contract  
**And** the resulting context or manifest must show that forbidden artifacts were not supplied.

## AT-26 Pilot is not controller

**Given** the pilot is performing a Flight Run  
**Then** they must not approve live scaffolds, reveal hidden facts, classify their own support level, or decide compliance for that run.

## AT-27 Assistance attribution

**Given** two similar final responses were reached through different scaffold routes  
**Then** the Evaluator and Session Analyzer must preserve materially different Assistance Profiles  
**And** neither may infer independent capability solely from the final response.

## AT-28 Capability triangulation

**Given** a new Capability Definition is proposed  
**Then** it must identify its evidence sources, authoring roles, assurance limits, and revision conditions  
**And** it must not be adopted solely from one person's introspection or one LLM's synthesis.

## AT-29 Field evidence separation

**Given** a real advisory episode is ingested  
**Then** it must remain distinguishable from a controlled Flight Run  
**And** it must not automatically create arrival, causal-success, strategic-correctness, or general-capability claims.

## AT-30 Evaluator relationship logging

**Given** an evaluation is disputed, corrected, accepted, or resolved through retest  
**Then** that event must remain available for later product-health analysis  
**And** must not automatically become a pilot-trait claim.

## AT-31 Governance economy

**Given** a design decision changes  
**Then** current governance belongs in the governing artifact and extended history belongs in a `DecisionRecord` or `ValidationRegister`  
**And** the constitution should not duplicate the complete historical argument.

---

# 21\. Explicitly unresolved questions

The following remain open. They are learned through actual flights.

## OQ-01 Productive-struggle detection

How reliably can the Runtime determine whether another challenge or scaffold will remain productive?

## OQ-02 Session duration and modality

How long do useful flights naturally take, and how do voice and text change the experience?

No architectural timing limit is adopted yet.

## OQ-03 Capability Model

What are the correct primary capabilities, sub-capabilities, boundaries, maturity descriptions, canonical attractive failures, evaluator authority, and evidence standards?

## OQ-04 Repeated-evidence sufficiency

What pattern of repeated evidence, under what variation and support conditions, justifies increasingly confident capability hypotheses without false precision?

## OQ-05 Practice Family grammar

Which deliberate-practice mechanisms are reusable enough to become predefined families?

## OQ-06 Variation dimensions

Which dimensions create genuine transfer and which create only cosmetic novelty?

## OQ-07 Package generation reliability

How much manual review or repair will generated packages require?

## OQ-08 Evaluator and Analyzer disagreement

How should the system present and use disagreement between independent post-flight judgments?

## OQ-09 Pilot Model update cadence

When is enough related evidence available to justify a new Pilot Model Snapshot?

## OQ-10 Adaptation authority

Which Pilot Adaptation Overlay fields may eventually be applied automatically?

## OQ-11 Selection-strategy transition

What evidence should trigger movement from broad exploration toward more pilot-informed selection?

## OQ-12 Evidence Extractor separation

Can one Session Analyzer reliably separate direct observation from interpretation, or will future evidence justify two independent stages?

## OQ-13 Quality Gate reliability

How should false approvals, false rejections, and missed package failure modes change the gate prompt and rubric?

## OQ-14 Interface and persistence implementation

Which technical tools best support the defined responsibilities without adding unnecessary complexity?

## OQ-15 Assistance-profile recoverability

Can independent Evaluator and Session Analyzer contexts reliably distinguish procedural, attention-directing, discriminative, conceptual, and solution-bearing support from the complete event record?

## OQ-16 Runtime Contract reliability

Can one Runtime Contract reliably preserve productive friction, avoid overhelping, ground Collins claims, and stop honestly across varied packages and pilot responses?

## OQ-17 Evaluator relationship drift

What pattern of disputes, corrections, deference, or disengagement would justify explicit product-health intervention?

## OQ-18 Field evidence use

How should uncontrolled real-world episodes influence Capability Model revision and pilot synthesis without being overread?

---

# 22\. Decisions intentionally not made

This constitution does not decide:

- model vendor;  
- model family;  
- whether all LLM roles use the same model;  
- agent framework;  
- programming language;  
- storage technology;  
- interface;  
- voice versus text;  
- scheduling;  
- deployment topology;  
- number of services;  
- whether definitions use Markdown, YAML, JSON, or another representation;  
- exact selection percentages;  
- exact pilot thresholds;  
- exact repetition counts;  
- exact flight duration;  
- automatic package approval;  
- automatic adaptation authority.

These must be derived later from validated product needs.

---

# 23\. Validation against Product Constitution v0.1

This constitution is consistent with the Product Constitution because it preserves:

- productive, relevant, bounded friction;  
- independent cognition before substantive help;  
- coaching that returns to performance;  
- evidence-bound evaluation;  
- separation of source, inference, and simulation;  
- independent and scaffolded evidence;  
- slowly changing pilot claims;  
- transfer rather than familiar-context overfitting;  
- contestable pilot-model hypotheses;  
- behavioral component responsibilities without assuming an agent topology;  
- structured session evidence;  
- replaceable adaptation policy;  
- implementation derivation from product requirements.

This constitution extends the Product Constitution by making explicit:

- the fresh-context independence principle;  
- selective blindness among LLM responsibilities;  
- the Declarative-Domain Principle;  
- the distinction between Runtime behavioral patterns and agents;  
- the deterministic shell around LLM intelligence;  
- Practice Families as reusable capability-targeted mechanisms;  
- replaceable Practice Selection Policies;  
- coverage plus repeated sampling;  
- controlled structural variation;  
- hypothesis-blind package generation;  
- evaluation authority inheritance;  
- cross-role Collins grounding;  
- Interaction Requirements instead of fixed time or turn envelopes;  
- stopping-authority separation;  
- a closed Pilot Adaptation Overlay;  
- a Package Quality Gate and calibration loop;  
- typed disagreement and feedback authority;  
- assurance classification;  
- Capability Model triangulation and Moshiko's domain-authoring role;  
- deterministic Role Input Contracts and Context Assembly;  
- assistance profiling and scaffold-attribution validation;  
- field evidence ingestion without activating Flight 3;  
- evaluator-relationship logging;  
- governance economy and separate validation/decision records.

No extension changes the product’s intended transformation or core deliberate-practice loop.

---

# 24\. Stress-test result

## 24.1 Main strengths

The design:

- remains simple;  
- supports one capable model across several fresh contexts;  
- preserves independent evaluation and analysis;  
- separates meaning from mechanics;  
- protects both design-time and runtime integrity;  
- allows initial manual operation;  
- supports gradual automation;  
- avoids premature adaptive intelligence;  
- preserves evidence and auditability;  
- allows future strategies to be replaced without redesigning the Runtime.

## 24.2 Primary risks

### Excessive declarative complexity

Definitions may become too verbose, repetitive, or fragmented.

Mitigation:

- prefer a few coherent artifacts;  
- avoid custom configuration languages;  
- use schemas only where mechanical validation is valuable;  
- keep canonical examples;  
- merge objects that do not prove operationally distinct.

### Prompt behavior hidden across files

Human-readable prompts can still become opaque when split excessively.

Mitigation:

- maintain one authoritative Contract per role;  
- make prompt composition inspectable;  
- retain final assembled prompts where feasible.

### Cosmetic variation

An LLM may generate different stories with identical developmental structures.

Mitigation:

- explicit variation dimensions;  
- Practice Family stable/must-vary contracts;  
- Quality Gate variation review;  
- history-aware selection constraints.

### Confirmation-bias adaptation

The Pilot Model may repeatedly seek evidence for its own hypotheses.

Mitigation:

- hypothesis-blind package design;  
- contradictory evidence preservation;  
- broad exploration;  
- provisional confidence;  
- deliberate retests;  
- closed adaptation overlays.

### Runtime Collins fabrication

The Runtime may generate plausible but unsupported conceptual teaching under pressure.

Mitigation:

- cross-role Collins grounding;  
- runtime-accessible Collins Evidence Bundle;  
- provenance requirements;  
- qualification or withholding when evidence is insufficient.

### Productive stopping as an escape hatch

A weak or broken run may be reframed as a successful stop.

Mitigation:

- Runtime proposal, deterministic ending, independent classification;  
- unresolved evidence preserved;  
- gate and package defects considered.

### Too many conceptual objects

The system may acquire unnecessary abstractions before real use.

Mitigation:

- introduce an object only when it has a distinct lifecycle, authority, or reuse need;  
- start with manually authored examples;  
- merge definitions that do not prove operationally distinct.

### False independence

Fresh LLM contexts may still be anchored by conclusions included in their inputs.

Mitigation:

- selective blindness;  
- hypothesis-blind Practice Briefs;  
- controlled input contracts;  
- independent artifact generation before synthesis.

### Shallow evidence through excessive breadth

Broad coverage may prevent meaningful repeated evidence.

Mitigation:

- coverage and repeated sampling invariant;  
- Capability Model evidence-sufficiency design;  
- replaceable selection strategy.

### Capability standards bounded by current understanding

Initial definitions may encode the blind spots of their authors.

Mitigation:

- multi-source induction;  
- Moshiko as domain-authoring partner;  
- Collins graph and diagnostic-tool grounding;  
- field evidence and adversarial probes;  
- provisional version status and revision conditions.

### Earned-versus-handed ambiguity

A fluent final answer may conceal solution-bearing support.

Mitigation:

- exact scaffold event log;  
- Assistance Profiles;  
- independent and scaffolded evidence separation;  
- later uncued transfer requirement;  
- early empirical validation of recoverability.

### Governance bloat

Current rules may absorb provenance, validation history, and repeated rationale.

Mitigation:

- dedicated Validation Register and Decision Records;  
- purpose-specific loading;  
- economy reviews at version boundaries.

## 24.3 Final validation judgment

**Decision.** This constitution is sufficiently coherent, complete, implementation-neutral, simple, and aligned with the Product Constitution to serve as the final high-level system design for Capability Model discovery and initial vertical-slice validation.

It is not a complete technical architecture.

It is a stable foundation from which the Capability Model and later technical discovery can be derived. High-level architecture should reopen only when Capability Model work or empirical probes expose a real contradiction, not merely a more elegant abstraction.

---

# 25\. Definition of done before Capability Model design

This constitution is complete when a future design conversation can correctly answer:

1. What is declarative and what belongs in code?  
2. Which responsibilities use LLMs?  
3. Which LLM roles require fresh contexts?  
4. Why Sparring and Coaching are not separate agents?  
5. What deterministic state surrounds Runtime?  
6. How a capability becomes a Practice Brief and Flight Package?  
7. Why the Package Designer must be blind to predicted pilot failure?  
8. How generated packages are quality-gated and the gate is calibrated?  
9. How evaluation authority flows from Capability to Family to Package?  
10. How evaluation differs from session analysis?  
11. Why the Evidence Portfolio is not an LLM?  
12. How the Pilot Model adapts without rewriting or overriding the Role Contracts?  
13. How initial exploration supports both broad coverage and repeated sampling?  
14. How scenario variety is controlled beyond cosmetic novelty?  
15. How Runtime Collins claims remain grounded?  
16. How productive stopping is proposed, enforced, and independently classified?  
17. What evidence survives each flight?  
18. Which product and technical questions remain intentionally unresolved?  
19. How Capability Definitions are triangulated and who authors their structure versus content?  
20. How assurance classes distinguish enforceable, auditable, semantic, and empirical rules?  
21. How scaffold assistance is represented without false numerical precision?  
22. Why selective blindness is enforced by deterministic Role Input Contracts?  
23. Why the pilot cannot act as controller or gate during their own run?  
24. How Field Evidence Records are used without activating Flight 3 or overclaiming causality?  
25. Where validation history and decision provenance live without bloating the constitution?

**Decision.** System Constitution v0.3 meets this definition of done.

The next design phase is the **Capability Model**, beginning with its design method and one provisional capability—not immediate catalogue production.

---

# 26\. v0.3 change summary

Compared with v0.2, this version adds or clarifies:

1. Capability Model structure is designed by Roi and the design partner, while Moshiko is a domain-authoring partner for the actual capability content;  
2. Collins graph material, field evidence, Moshiko's experience, and flight probes form an explicit triangulated authoring base;  
3. important requirements are classified as structurally enforced, mechanically auditable, semantically assessable, or empirically validated;  
4. selective blindness is implemented through deterministic Role Input Contracts and Context Assembly, not prompt obedience;  
5. the Flight Controller responsibility is hybrid: Runtime LLM for semantic control and a deterministic Run Harness for mechanics and evidence;  
6. The pilot may not occupy the controller or gate seat during their own run;  
7. Assistance Profiles classify procedural, attention-directing, discriminative, conceptual, and solution-bearing support without fake percentage attribution;  
8. scaffold-attribution recoverability is an explicit early validation hypothesis;  
9. Field Evidence Records begin now as a separate evidence source while Flight 3 remains deferred as a core format;  
10. evaluator distrust and evaluator deference are logged as product-health signals, not immediately interpreted as pilot traits;  
11. governance, decision provenance, validation history, and generated evidence are separated to control document bloat;  
12. the constitution is designated the final high-level design for Capability Model discovery, subject only to genuine contradictions exposed by later work or evidence.

