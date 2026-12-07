# Collins Strategic Flight Simulator

## Capability Model Design Foundation v0.4

**Status:** Design foundation — authorizes the first capability probe; not a capability catalogue  
**Date:** 7 December 2026  
**Product owner:** Roi  
**Supersedes:** Capability Model Design Foundation v0.3  
**Purpose:** Establish the minimum coherent theory, authority boundaries, authoring method, and probe process required to develop the first provisional Capability Definition.

---

# 1\. Document conventions

This document distinguishes three statement types.

- **Decision** — a design choice currently adopted.  
- **Hypothesis** — a current belief that still requires use-based validation.  
- **Open question** — intentionally unresolved; design and implementation must not silently answer it.

This document states no `Invariant`s. Where a rule above it is mandatory, that document states so with a `MUST`.

Normative terms:

- **MUST / MUST NOT** — mandatory or prohibited.  
- **SHOULD / SHOULD NOT** — expected unless a justified exception preserves the product purpose.  
- **MAY** — optional.

Where a rule's warrant is not recoverable from the rule itself, this document states it in the text of the rule. Where compliance is a judgment rather than a check, the rule says so.

**This document states only rules it owns.** Where a rule it would otherwise repeat is already stated by a document above it, this one cites rather than restates, because a second statement of one rule drifts from the first.

**A citation names the clause that carries the force, not the one nearest in topic.** Where a rule exists above at more than one strength, the citation says which — and if the binding form is a SHOULD, this document does not present it as more.

Section and subsection numbers are stable identifiers. Gaps in a sequence are deliberate — a removed item's number is not reused, so a citation always resolves to the same rule. **This is not a rule restated from above**, in the sense *this document states only rules it owns* forbids: the Product Constitution's identical convention governs that document's numbers, and a reader of this one needs it here.

---

# 2\. Product and pilot frame

## 2.1 Current governing scope

The Product Constitution defines the product around **the pilot's** Collins-informed strategic advisory readiness. Pilot is a seat (PC §4.1); PC §3.1 names Roi as the first pilot, and holds what is true of that person rather than what is required of whoever flies. It fixes no number of pilots.

That remains governing until formally amended.

## 2.2 Capability-design intention

**Decision.** Capability Definitions MUST be person-independent.

They describe portable capacities relevant to the developmental use case, not any individual pilot's personality, current weaknesses, clients, or professional history.

Compliance is read from the Capability Definition itself: whether any part of it names or is scoped to a particular person. The design team judges it, and the judgment is contestable at its edge — a definition can be person-shaped without naming a person, by abstracting a capacity from the first pilot's own profile. That failure is not detectable by inspection. What guards it is System Constitution §6.2's authorship Invariant, which forbids authoring the initial Capability Model from one person's introspection or one LLM's synthesis alone, and §13 below, which places elicitation before construct naming.

The pilot this product eventually serves is:

> A person who wants to internalize Jim Collins's ideas and develop the ability to apply them as disciplined strategic judgment in realistic organizational situations.

This broader product intention requires an eventual Product Constitution amendment. It is not silently adopted here as current product scope.

## 2.3 Role portability

**Hypothesis.** A shared core Capability Model may later serve pilots acting as advisors, consultants, founders, CEOs, or managers because the underlying strategic capacity may remain stable while its legitimate expression changes with role and authority.

This has not yet been demonstrated.

Therefore:

- the first probe will not require separate role catalogues;  
- the first Capability Definition need not enumerate manifestations for every profession;  
- role context may be used as a variation dimension in later testing;  
- role-specific extensions will be introduced only if the common model repeatedly fails.

Person-independence is a decision. Cross-role validity remains an empirical hypothesis.

## 2.4 Desired transformation

**Decision.** The product develops doing, not merely knowing. The simulator aims to move the pilot from external or inconsistent Collins knowledge toward Collins-informed strategic practice.

This is the premise the whole model rests on rather than a rule anything checks: it is met or missed in what a Capability Definition admits as evidence, which §9 governs directly.

> Collins changes how the pilot perceives, investigates, distinguishes, judges, and responds—not merely what vocabulary the pilot can retrieve.

Mature practice also includes recognizing when Collins is secondary, insufficient, or inappropriate.

---

# 3\. The job of the Capability Model

The governing design question is:

> **What must a person learn to do—not merely know—to use Jim Collins deeply and responsibly in practice?**

The answer is structural rather than catalogical:

> The Capability Model is a governed, declarative, provisional measurement theory of the portable human capacities through which Jim Collins changes how a pilot perceives, investigates, distinguishes, judges, and responds in realistic organizational situations.

It is not a catalogue of Collins concepts, a complete theory of consulting, leadership, or management excellence, a list of one pilot's weaknesses, a curriculum sequence, a personality model, a scoring rubric hidden inside prompts, or a claim that simulation performance proves field competence.

The model performs five connected jobs.

## 3.1 Developmental target

It defines the portable human capacities the simulator intends to strengthen.

## 3.2 Deliberate-practice authority

It constrains what Practice Families and Flight Packages require the pilot to do. A flight MUST expose the target capability rather than merely mention a Collins topic.

Compliance is assessed by reading the Flight Package against the Capability Definition it targets: whether the scene forces the capacity to be exercised, or only makes the topic available to talk about. This is a semantic judgment and it is where a package most plausibly fails while looking correct. System Constitution §15.4 gives capability alignment to the Package Quality Gate, and §15.1 is what requires the review to happen before Runtime.

## 3.3 Evaluation authority

It defines:

- what may count as evidence;  
- what does not count;  
- attractive false positives;  
- important ambiguity;  
- what an Evaluator may conclude from one run;  
- what remains unavailable.

## 3.4 Longitudinal inference authority

It states a provisional hypothesis about what repeated pattern across contexts, variation, and assistance conditions could strengthen or weaken confidence in the capability.

It MUST NOT use a universal repetition count or precise capability score without later evidence.

Part of this is checkable by inspection — a Capability Definition either states a numeric capability score or it does not. The other part is not: whether a stated repetition count is *universal* rather than scoped, and whether later evidence has arrived to license it, are both judgments made against the evidence at the time.

## 3.5 Governance source

Its meaning is inherited by:

> Capability Definition → Practice Family → Flight Package → Evaluation Contract → Session Evidence Package → Pilot Model LLM

What a downstream artifact may and may not do to an inherited standard is System Constitution §7.1's Invariant, not this document's, and §7.2's for inherited attractive failures. **Both reach only as far as the Evaluation Contract.** Nothing above states what a Session Evidence Package or a Pilot Model LLM may do to an inherited standard — the last two links of the chain above inherit meaning with no rule governing the inheritance, which is a gap in the set rather than a rule this document withholds.

---

# 4\. Declarative-domain decision

## 4.1 Governed capability content

That a Capability Definition is an explicit, versioned, declarative artifact — human-readable and LLM-readable, source-controlled, traceable into what it generates, and owned by the declarative layer rather than by prompts, application code, or an LLM's dynamic inference — is System Constitution §5.1, §5.2, §5.3 and §5.4. The Runtime is not listed among the components that receive one (System Constitution §12.2), though that list is stated as description rather than as a prohibition. This section states only what those do not reach.

**Decision.** Capability meaning MUST NOT be written as free-form prose, the way Product Constitution and System Constitution principles are, nor scattered across ungoverned examples.

Compliance is read from the artifact: whether capability meaning sits in named, addressable parts, or has to be reconstructed by a reader out of paragraphs and worked examples. The boundary between a structured artifact whose fields hold prose and free-form prose under headings is a judgment made by the design team, and it is where this rule is most plausibly lost while looking satisfied.

## 4.2 Representation

Structure is decided; format is not. §4.1's ban on free-form prose already commits a Capability Definition to being a structured artifact — what stays open is which structure. YAML is the leading implementation candidate, but the representation format remains deferred.

The architectural decision is declarative governance, not YAML.

---

# 5\. Working definition and admission logic

## 5.1 Provisional definition

> A capability is a portable human capacity to produce a class of strategically relevant perceptions, inquiries, distinctions, judgments, choices, or actions under meaningful variation.

A capability is inferred from performance. It is not directly observed as an internal possession.

**Hypothesis.** A capability is best treated as a portable capacity rather than a prescribed behavior. This shapes the definition above and is not yet established; the first probe is what tests it. Registered as `CM-H-01`.

The simulator may observe what the pilot:

- notices;  
- asks;  
- distinguishes;  
- investigates;  
- interprets;  
- chooses;  
- withholds;  
- revises after contradiction or resistance;  
- produces independently or after assistance.

The Pilot Model LLM MAY later maintain a contextual, provisional capability hypothesis. It MUST NOT convert the capability into a precise internal score. Whether a stored value exists is checkable by inspection; whether it is *precise* in the sense this forbids — as against a coarse, contestable band — is a judgment about the value's claimed resolution.

## 5.2 Provisional admission criteria

These are design hypotheses, not a completed admission test. They will be challenged by the first probe.

A candidate primary capability should plausibly satisfy:

### Portability

It remains meaningful across changes in organization, industry, vocabulary, surface story, and sufficiently varied contexts.

### Performance expression

It can become visible through pilot behavior in a controlled flight.

### Multiple legitimate manifestations

It is not reducible to one prescribed phrase, answer, or conversational style.

### Strategic consequence

Its presence or absence materially changes the quality of Collins-informed strategic practice.

### Trainability

The simulator can create repeated, bounded opportunities that exercise it without doing the substantive work for the pilot.

### Evidence distinguishability

**Hypothesis.** This is the most load-bearing of the admission criteria — unestablished, and registered as `CM-H-02`.

The definition can distinguish evidence for the capability from:

- adjacent capability performance;  
- attractive false positives;  
- behavior largely supplied by assistance;  
- correct outcomes reached through weak reasoning;  
- insufficient or unavailable evidence.

### Operational separation

Treating the construct as an independent capability changes at least one of:

- practice mechanism;  
- evidence opportunity;  
- failure model;  
- assistance interpretation;  
- evaluation authority;  
- transfer test;  
- pilot adaptation.

If a proposed distinction creates no operational difference, it has not earned separate primary-capability status.

## 5.3 Use during blind elicitation

The design team MAY retain these criteria while preparing the first elicitation. They MUST NOT be shown to Moshiko or the independent reader during the ontology-blind pass. This is the same procedural blindness §13.2 describes — held by the design team, not architecturally enforced.

The purpose of blindness is not to pretend the design team has no prior theory. It is to prevent contributors from merely mapping generated material onto the design team's named constructs.

---

# 6\. What a capability is not

## 6.1 Collins concept

A Collins concept is intellectual source material. A capability concerns what the pilot can do with Collins-informed judgment.

Knowing the definition of the Hedgehog Concept is not itself a primary capability.

## 6.2 Observable behavior

A behavior is one possible manifestation.

"Ask a question before recommending" is not automatically a capability. The same behavior may express disciplined investigation, delay, politeness, uncertainty, or avoidance.

## 6.3 Practice mechanism

A Practice Family or Flight Format creates an opportunity to exercise a capability. It is not the capability.

## 6.4 Outcome

A correct answer, successful conversation, or positive result is not automatically evidence of capability.

## 6.5 Personality characteristic

Dispositional language such as courage, humility, curiosity, or wisdom is not automatically forbidden. It does not belong in the primary Capability Model merely because it sounds developmentally valuable.

A dispositional construct would need to earn inclusion through trainability, observable performance expression, evidence distinguishability, and operational separation.

That the Evaluator may not conclude a stable pilot trait from one flight is System Constitution §7.3's, at `MUST` and with no calibration exception — a hedged version is barred too. It is not restated here.

## 6.6 Evidence or maturity condition

Independence, assistance level, variation distance, and transfer qualify the evidential value of performance. They SHOULD NOT automatically become peer capabilities.

**Hypothesis.** That these are evidence qualifications rather than peer capabilities is unestablished, and Product Constitution §9 currently treats Transfer and Adaptive Response as both. Nothing settles it short of the first probe, so the rule above is stated at SHOULD and §14.2 governs any change to §9's seven. Registered as `CM-H-03`.

---

# 7\. Evidence domains

**Decision.** Capability-authoring evidence and simulator-performance evidence remain separate kinds and MUST NOT be pooled into one basis for a claim.

Compliance is read from what a claim cites: an authoring claim about what a capability *is* rests on the sources in §7.1, a performance claim about what a pilot *did* rests on §7.2's run material, and neither substitutes for the other. Mixing them is how a construct comes to look validated by the flights it was authored to produce.

## 7.1 Capability-authoring evidence

This evidence is used offline by the design team to create, challenge, and revise Capability Definitions.

Sources may include:

- Collins concepts, mechanisms, diagnostic tools, cases, matched pairs, decline cases, contrasts, and provenance;  
- Moshiko's practical and psychological expertise;  
- de-identified or structurally abstracted practice-grounded episodes;  
- deliberate-practice and product-design reasoning;  
- generated probes and counterexamples;  
- independent critical review;  
- later simulator findings.

That no contributor is the sole authority, and that disagreement, uncertainty and source boundaries MUST remain visible, is System Constitution §6.2.

### Practice-grounding decision

**Decision.** Authoring a strategic-practice capability MUST NOT rely only on generated material and theoretical synthesis. Before a provisional capability is promoted into a governed primary capability, its source basis MUST include appropriate non-synthetic grounding:

- for concept-centered claims, Collins-authored or Collins-grounded tools, cases, and contrasts MAY provide the primary anchor;  
- for advisory or strategic-craft claims, at least one de-identified or structurally abstracted practice-grounded episode MUST be examined;  
- the episode MAY come from Moshiko's experience, another legitimate source, or later field material;  
- identity, sector, and confidential details SHOULD be removed when they are not required for the distinction.

Compliance is auditable at promotion rather than continuously: the definition's source basis (§11.1, item 9) either cites a non-synthetic anchor of the required kind or it does not. What remains a judgment is *appropriate* — whether the episode examined actually bears on the distinction being claimed — and that judgment belongs to the design team and is recorded in the source basis rather than checked against a standard.

**That the simulator requires no access to pilot-owned records is a separate statement**, and it is §7.3's. It is a fact about product scope, not an obligation on anyone: fusing the two under one Decision would leave a firm authoring obligation and a soft scope fact sharing a single warrant.

A capability probe MAY begin before this grounding is complete, but it remains **exploratory** and cannot supersede Product Constitution §9 or govern production flights.

This interprets System Constitution §6.2 without turning private pilot data into a runtime dependency.

## 7.2 Simulator performance evidence

This evidence is produced inside controlled flights:

- Flight Package and fixed Scenario World;  
- independent pilot attempt;  
- Runtime moves and revealed facts;  
- Assistance Profile;  
- perturbations and resistance;  
- revised attempts;  
- Evaluation;  
- Session Evidence Package.

It answers:

> What did the pilot demonstrate in this controlled situation, by what route, and under what support conditions?

## 7.3 Field evidence from outside the simulator

**Decision.** Evidence from the pilot's actual work outside the simulator is outside the active v0.1 runtime and pilot-evaluation scope. The simulator requires no calendars, emails, meeting recordings, client transcripts, organizational systems, or other privately owned pilot data.

This is a scope statement rather than an obligation: it is met by the system's inputs, and violating it would mean adding a dependency, which is visible in what the product asks for. Optional field evidence MAY later support transfer validation; it is not required to run the first product.

---

# 8\. Person independence and runtime boundaries

## 8.1 Person-independent standards

**Decision.** The same Capability Definition and evidence standard apply to whoever occupies the pilot seat, now or later, pursuing the same developmental use case.

Personalization may affect:

- difficulty;  
- scenario selection;  
- variation;  
- pacing;  
- assistance timing;  
- tone;  
- repeated-practice selection.

Personalization MUST NOT redefine competence.

Compliance is read from the Capability Definition and the Evaluation Contract rather than from outcomes: whether the standard a response is judged against varies with who is flying. With one pilot there is nothing to compare against, so for now this rule is protected by the artifacts being person-independent (§2.2) rather than by any check on results — which is why it is stated here as well as there.

## 8.2 Controlled Runtime context

The Runtime interacts with the pilot through the current Flight Package, applicable Role Contract, permitted pilot overlay, and current run state.

It does not require unrelated private pilot information.

That the Evaluator MUST NOT inherit Runtime context or private Runtime hypotheses is System Constitution §12.3. That independent components receive only what their role requires is System Constitution §11.3, and it is stated there at **SHOULD** — the two are not equally binding, and this document does not present them as though they were. System Constitution §6.9 governs how such blindness is enforced rather than what is blinded, and System Constitution §11.4 makes it testable from the assembled context.

---

# 9\. Collins fluency and strategic practice

Conceptual Collins fluency and practical strategic judgment MUST relate without collapsing into each other.

Whether they have collapsed is read from the Capability Definition's evidence rules: whether a definition admits accurate Collins vocabulary as evidence of judgment, or judgment as evidence of fidelity. The distinction is the design team's to hold when authoring, and the five failure shapes below are what it is checked against — no run of flights can settle it, because a definition that conflates the two produces flights that confirm it.

A pilot may:

- explain Collins accurately but respond poorly;  
- make a strong general strategic move while distorting Collins;  
- embody an appropriate Collins mechanism without naming it;  
- name the correct concept prematurely;  
- use Collins where it is not the decisive lens.

Therefore:

- conceptual fidelity matters;  
- terminology retrieval is insufficient;  
- practical effectiveness does not automatically establish Collins fidelity;  
- some probes may isolate conceptual discrimination;  
- some may isolate inquiry, judgment, or response;  
- some must eventually require composition.

The first probe should expose whether these distinctions belong in separate capabilities, facets, or evidence dimensions. The foundation does not decide that in advance.

---

# 10\. Relationship to governed objects

## Capability Definition

Owns canonical meaning, boundaries, evidence logic, attractive failures, source basis, assurance treatment, and longitudinal evidence hypothesis.

## Practice Family

Defines a reusable deliberate-practice mechanism, inheriting capability meaning under System Constitution §7.1.

## Flight Package

Creates concrete evidence opportunities in a fixed Scenario World under controlled variation.

## Evaluation Contract

Specializes the Capability Definition into scene-specific evidence expectations, disqualifying failures, and authority limits.

## Assistance Profile

Records support supplied during the run. The Capability Definition states how relevant assistance kinds change evidential value. Assistance is not a layer in the capability ontology.

## Session Evidence Package

Records observed performance, route, assistance, ambiguity, and what the session cannot establish.

## Pilot Model LLM

Synthesizes repeated Session Evidence into contextual, provisional hypotheses while preserving contradictions, variation, assistance conditions, missing evidence, and transfer limits.

---

# 11\. Minimum structure for the first capability probe

The eventual governed Capability Definition MAY require the full content listed in System Constitution §6.2. The first probe SHOULD NOT manufacture a complete polished field set before evidence exists.

## 11.1 Required for probe 1

The first provisional definition MUST contain only the smallest set needed to test the model:

1. **Identity and status** — provisional name, version, and exploratory status.  
2. **Purpose and precise capacity** — why it matters and what portable human capacity is proposed.  
3. **Boundaries** — from Collins concepts, prescribed behaviors, and the most important adjacent construct.  
4. **Manifestations and observable evidence** — more than one legitimate expression and what a flight could expose.  
5. **Attractive false positives and non-evidence** — convincing performances that must not count.  
6. **Practice exposure** — the type of decision point or productive difficulty required to exercise it.  
7. **Evidence qualification** — how relevant assistance and variation alter what performance supports.  
8. **Evaluation authority** — what one run may support and what it cannot establish.  
9. **Source basis and disagreement** — which claims derive from Collins, practice, psychology, or product inference; unresolved disagreements remain visible.  
10. **Longitudinal and revision hypothesis** — what repeated pattern might strengthen or weaken confidence, and what findings would revise the definition.

Whether a Capability Definition attaches an assurance class, responsible authority, and uncertainty treatment to important rules is System Constitution §4.7's Decision, at SHOULD, and §6.2's field list. What this section adds is the relaxation: **a complete assurance catalogue is not required for the exploratory probe.**

**The relaxation reaches the catalogue and not the individual rule.** System Constitution §4.7's *Invariant* binds capability-evidence rules at MUST — they must state how their compliance can be known — and items 4, 5, 7 and 8 above are where such rules live. So no separate assurance field is needed and the minimum stays a minimum, but each evidence rule the probe definition states carries its own warrant in the rule, the way this document's do.

Compliance with the minimum above is checkable by inspection — the ten items are present or they are not. What it cannot check is whether a present field is *substantive*, which is §11.2's rule.

## 11.2 Deferred until promotion

The following may remain incomplete during probe 1 unless the probe makes them necessary:

- full maturity structure;  
- exhaustive transfer dimensions;  
- manifestations across every professional role;  
- complete assurance mapping;  
- detailed pilot-adaptation rules;  
- final YAML representation;  
- catalogue-level hierarchy or composition.

A field MUST be completed because it constrains practice or evidence — not because a template contains an empty box.

Whether a completed field constrains anything is a judgment, made by the design team and contestable. No inspection distinguishes a field that does work from one filled to look finished; what makes the judgment possible is that §11.1's set is small enough for every field to be argued for individually.

---

# 12\. Model structure remains open

We have not established whether the complete model should be flat, hierarchical, compositional, networked, process-based, or a shallow hybrid.

A sequence such as perceive → investigate → discriminate → respond may describe movement through a situation without defining the ontology.

**Hypothesis.** A shallow or compositional structure may fit better than a deep hierarchy. Not demonstrated; registered as `CM-H-05`.

Facets may prove useful. They SHOULD NOT be introduced merely to make the model elegant.

Variation, assistance, resistance, concept visibility, and transfer distance are external conditions referenced by Capability Definitions. They are not a third ontology layer.

**Decision.** The complete catalogue and ontology remain deferred until one capability is developed end-to-end. The structure will be chosen only after one full probe reveals actual overlap, inheritance, observability, and practice-design problems.

Nothing enforces this but the sequence itself: a catalogue authored before the probe would be visible as a catalogue, and §17's decision gate is where the deferral is either held or abandoned.

---

# 13\. Authoring method for the first probe

**Decision.** Ontology-blind elicitation precedes probe selection. The first capability MUST NOT be selected and defined solely from the design team's existing labels, so the authoring method begins with a small ontology-blind elicitation.

Compliance is auditable from the record §13.2 requires — whether elicitation happened, and in what order relative to naming. What it cannot establish is whether the elicitation was genuinely ontology-blind, which §13.2 states is procedural and unenforceable.

**Who does this work.** The **design team** is the collective accountable for capability design, for reviewing a Capability Definition against the rules in this document, and for the blindness §13.2 describes. The **scenario author** is a function within it — whoever authored a given decision-point set, recorded per set because §13.2's audit trail depends on it. This document uses no other term for the work.

## 13.1 Stage A — ontology-blind distinction elicitation

Prepare three or four short generated decision-point sets. Each set should contain enough organizational context, an information state, and two or more plausible pilot responses or next moves.

The material MUST NOT name:

- a capability;  
- Product Constitution §9's seven capabilities;  
- the provisional admission criteria;  
- the intended distinction behind the set.

This constrains the authored material. It is not an architectural guarantee that Moshiko or the independent reader has not encountered the distinction some other way — see §13.2.

Moshiko and one independent reader examine the material separately and answer:

- What materially differs between these responses?  
- Which response is stronger, weaker, or simply different—and why?  
- What human capacity, if any, seems to explain the difference?  
- What additional context would change the judgment?  
- What looks good but may be misleading?  
- Does the situation feel realistic enough to support the distinction?

The purpose is to elicit distinctions and scenario defects before a construct is named. It is not to discover an objective ontology from generated cases.

The scenario author records the intended manipulation or design rationale before judging begins. That rationale remains hidden from the readers and is compared with what they actually noticed afterward — the same procedural blindness §13.2 describes, not an architectural guarantee.

## 13.2 Method protections

The exercise records:

- who authored each decision point;  
- the intended but sealed distinction;  
- who saw what and in what order;  
- each reader's independent response before discussion;  
- disagreements;  
- scenario-realism concerns;  
- where outcome, style, or missing context altered judgment.

**This blindness is procedural, not architectural.** Unlike System Constitution §6.9's for an LLM role, it cannot be enforced by construction — a person cannot be architecturally blinded. It depends on the design team preparing material that does not leak the distinction (§13.1) and on nobody discussing it with a reader outside the record. What this section provides is a constraint on the material plus an audit trail of who saw what and when: enough to make a lapse visible after the fact, not enough to make one impossible. Conversation is the channel this cannot close.

For every candidate distinction, the design team MUST attempt to explain it using an already-proposed distinction or reclassify it as a behavior, condition, outcome, concept, or style preference.

This creates parsimony pressure without prematurely turning the admission criteria into the answer.

## 13.3 Stage B — candidate synthesis and probe selection

Only after Stage A should the design team:

1. compare elicited distinctions with Product Constitution §9 and Collins source structure;  
2. apply the provisional admission criteria;  
3. identify disagreements and missing anchors;  
4. select one capability for the full probe.

The selected capability may be one already proposed in Product Constitution §9, a revised construct, or a newly named candidate. Stage A does not automatically override current governance.

## 13.4 Stage C — end-to-end capability probe

Develop the chosen capability using the minimum structure in §11, then test it through:

- Collins tools, cases, contrasts, and provenance;  
- Moshiko's explicit practical distinctions;  
- appropriate practice-grounded evidence;  
- generated counterexamples and same-behavior/different-function variants;  
- attractive false positives;  
- one thin adjacent-construct contrast;  
- independent critical review;  
- at least one provisional Flight Package and Evaluation Contract.

The probe MUST be allowed to revise the capability, the admission logic, or this foundation.

---

# 14\. Governance position

## 14.1 Product target versus the first pilot

The Product Constitution is not person-specific in product language: its rules attach to the **pilot** seat (PC §4.1), and PC §3.1 records Roi as the first pilot rather than as the definitional user. Capability design is person-independent (§2.2), so the two agree.

What remains person-specific is deliberate: PC §3.1–§3.3 holds facts about the first pilot, and §2.1's premise that a rich Collins knowledge environment already exists is a fact about this deployment, not a product assumption.

## 14.2 Current seven capabilities

**Decision.** Product Constitution §9's seven primary capabilities remain operative until formally superseded.

Combining, removing, reclassifying, or replacing one MUST require:

- evidence from capability work;  
- an explicit decision;  
- Product Constitution amendment;  
- a DecisionRecord;  
- downstream review.

Compliance is auditable after the fact — each of the five leaves an artifact, and their absence is visible in the repository. Two limits are worth stating rather than leaving to be discovered. This procedure is stated **here and nowhere above**: neither the Product Constitution nor the System Constitution defines an amendment procedure, so the third item names a step whose form this document cannot fix. And the rule protects the seven against deletion by assertion; it does not make them correct — `CM-OQ-01` and `CM-OQ-02` hold their content open, and §7.1's authorship requirement is the one that bears on whether they were adequately grounded.

The apparent dual treatment of Transfer and Adaptive Response as both capabilities and maturity or evidence dimensions is a reason to test them, not a reason to delete them by assertion.

## 14.3 Field evidence interpretation

This document resolves how field evidence is read, as follows:

- external pilot field evidence is not a v0.1 runtime requirement;  
- private pilot records are not required;  
- practical capability authorship nevertheless requires appropriate non-synthetic grounding before promotion;  
- structurally abstracted or de-identified episodes satisfy this role without becoming product dependencies;  
- exploratory probes may begin with generated material but cannot become governed primary capabilities on generated material alone.

This is intended as a compatible operational interpretation of System Constitution §6.2, not an architecture change.

---

# 15\. Open questions

Each is registered under `CM-OQ-` in the Validation Register, which tracks status; this section is where they are stated. Decisions and hypotheses are stated where they apply, not gathered here.

- What is the correct first set of primary capabilities?  
- Which of Product Constitution §9's seven survive, change level, combine, or split?  
- How should conceptual Collins fluency and practical strategic judgment divide or compose?  
- What repeated evidence pattern strengthens a hypothesis for each capability?  
- Which assistance kinds preserve which types of evidence?  
- When does role context merely change manifestation, and when does it require different capability structure?  
- Which first capability best tests both authoring legitimacy and practice-system usefulness?

---

# 16\. Acceptance tests for this foundation

This foundation succeeds only if:

1. A designer can distinguish a Collins concept, observable behavior, practice mechanism, outcome, evidence condition, and capability.  
2. A Capability Definition can govern a Flight Package without the package inventing its own capability meaning.  
3. An Evaluator can distinguish observed performance from a capability hypothesis.  
4. Naming the correct Collins concept does not automatically count as capability.  
5. A fluent final answer after solution-bearing assistance is not treated as independent capability.  
6. One successful flight cannot establish stable capability or field competence.  
7. Moshiko can contribute practical distinctions before being shown the design team's capability label (tests procedural compliance with §13.1/§13.2, not an architectural guarantee).  
8. Generated probes are treated as tests of constructs, not as their sole evidence base.  
9. The first probe can expose that two proposed capabilities are redundant or at different logical levels.  
10. The first probe is allowed to revise this foundation rather than being forced to fit it.

Cross-role validity is not an acceptance condition for probe 1\.

---

# 17\. Next product-design step

The next step is not another abstract Capability Model document and not a YAML schema.

It is to run **Stage A: the ontology-blind distinction elicitation** at minimum scale.

## Minimum exercise

- three generated decision-point sets;  
- Moshiko and one independent reader;  
- independent responses before discussion;  
- sealed scenario-author intent (procedural, per §13.2 — not architecturally enforced);  
- one short synthesis of candidate distinctions, realism defects, disagreements, and redundancy challenges.

## Decision gate afterward

Proceed to a full capability probe only if the exercise produces at least one distinction that:

- materially affects Collins-informed strategic practice;  
- can plausibly be expressed in more than one way;  
- creates a possible deliberate-practice opportunity;  
- has identifiable false positives;  
- is not already better explained as a concept, behavior, outcome, condition, or existing candidate.

If it does not, revise the elicitation material or method rather than forcing a capability from weak output.

The first full probe is the next substantial design artifact. It SHOULD include the minimum Capability Definition, one provisional Flight Package, and one Evaluation Contract so that capability meaning, practice exposure, and evaluation authority are tested together.

This document authorizes the first capability probe. It does not authorize a complete capability catalogue.

