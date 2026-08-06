# Jim Collins Flight Simulator

## Capability Model Design Foundation v0.2

**Status:** Closed design foundation — ready for first capability probe; not a capability catalogue  
**Date:** 29 July 2026  
**Product owner:** Roi  
**Supersedes:** Capability Model Design Foundation v0.1  
**Purpose:** Establish the minimum coherent theory, authority boundaries, authoring method, and probe process required to develop the first provisional Capability Definition.

---

# 1\. Executive conclusion

We have not yet designed the complete Capability Model.

We have designed enough of its foundation to begin one real end-to-end capability probe without first inventing a catalogue or a large ontology.

The governing design question is:

> **What must a person learn to do—not merely know—to use Jim Collins deeply and responsibly in practice?**

The current answer is structural rather than catalogical:

> The Capability Model is a governed, declarative, provisional measurement theory of the portable human capacities through which Jim Collins changes how a pilot perceives, investigates, distinguishes, judges, and responds in realistic organizational situations.

The Capability Model will govern:

- what the simulator deliberately exercises;  
- what a Flight Package must make observable;  
- what an Evaluator may and may not infer;  
- how assistance and variation qualify evidence;  
- how repeated Session Evidence may support increasingly confident but non-precise pilot-model hypotheses.

The Capability Model is not:

- a catalogue of Collins concepts;  
- a complete theory of consulting, leadership, or management excellence;  
- a list of one pilot's weaknesses;  
- a curriculum sequence;  
- a personality model;  
- a scoring rubric hidden inside prompts;  
- a claim that simulation performance proves field competence.

The first pilot and validation user remains Roi. Capability meaning and standards, however, must not be Roi-specific.

The next step is a small ontology-blind elicitation with Moshiko and one independent reader, followed by selection and development of one provisional Capability Definition. The elicitation constrains and disrupts the design team's constructs; it does not determine the ontology by itself.

---

# 2\. Product and pilot frame

## 2.1 Current governing scope

The Product Constitution defines the product around **the pilot's** Collins-informed strategic advisory readiness. Pilot is a seat (PC §4.1); PC §3.1 names Roi as the first pilot and the sole pilot for v0.1, and holds what is true of that person rather than what is required of whoever flies.

That remains governing until formally amended.

## 2.2 Capability-design intention

**Decision.** Capability Definitions will be person-independent.

They will describe portable capacities relevant to the developmental use case, not any individual pilot's personality, current weaknesses, clients, or professional history.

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

The simulator aims to move the pilot from external or inconsistent Collins knowledge toward Collins-informed strategic practice.

> Collins changes how the pilot perceives, investigates, distinguishes, judges, and responds—not merely what vocabulary the pilot can retrieve.

Mature practice also includes recognizing when Collins is secondary, insufficient, or inappropriate.

---

# 3\. The job of the Capability Model

The model performs five connected jobs.

## 3.1 Developmental target

It defines the portable human capacities the simulator intends to strengthen.

## 3.2 Deliberate-practice authority

It constrains what Practice Families and Flight Packages must require the pilot to do. A flight must expose the target capability rather than merely mention a Collins topic.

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

It must not use a universal repetition count or precise capability score without later evidence.

## 3.5 Governance source

Its meaning is inherited by:

> Capability Definition → Practice Family → Flight Package → Evaluation Contract → Session Evidence Package → Pilot Model

Downstream artifacts may specialize the capability for a practice mechanism or scene. They may not redefine it.

---

# 4\. Declarative-domain decision

## 4.1 Governed product content

**Decision.** Capability Definitions are explicit, versioned, declarative domain artifacts.

Capability meaning must not be:

- written as free-form prose, the way Product Constitution and System Constitution principles are;  
- buried inside prompts;  
- inferred dynamically by an LLM;  
- silently encoded in application code;  
- scattered across ungoverned examples;  
- changed by the Runtime during a flight.

Each Capability Definition must be human-readable, LLM-readable, source-controlled, versioned, and traceable into generated artifacts.

## 4.2 Representation

Structure is decided; format is not. §4.1's ban on free-form prose already commits a Capability Definition to being a structured artifact — what stays open is which structure. YAML is the leading implementation candidate, but the representation format remains deferred.

The architectural decision is declarative governance, not YAML. The system must not become a giant configuration language or policy DSL.

---

# 5\. Working definition and admission logic

## 5.1 Provisional definition

> A capability is a portable human capacity to produce a class of strategically relevant perceptions, inquiries, distinctions, judgments, choices, or actions under meaningful variation.

A capability is inferred from performance. It is not directly observed as an internal possession.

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

The Pilot Model may later maintain a contextual, provisional capability hypothesis. It must not convert the capability into a precise internal score.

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

The design team may retain these criteria while preparing the first elicitation. They must not be shown to Moshiko or the independent reader during the ontology-blind pass. This is the same procedural blindness §13.2 describes — held by the design team, not architecturally enforced.

The purpose of blindness is not to pretend the designers have no prior theory. It is to prevent contributors from merely mapping generated material onto the designers' named constructs.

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

A dispositional construct would need to earn inclusion through trainability, observable performance expression, evidence distinguishability, and operational separation. The Evaluator remains prohibited from asserting a stable trait from one flight.

## 6.6 Evidence or maturity condition

Independence, assistance level, variation distance, and transfer qualify the evidential value of performance. They should not automatically become peer capabilities.

This remains a hypothesis to test against Product Constitution §9, especially its treatment of Transfer and Adaptive Response.

---

# 7\. Evidence domains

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

No contributor is the sole authority.

### Practice-grounding decision

**Decision.** The simulator does not require access to pilot-owned records, but authoring a strategic-practice capability must not rely only on generated material and theoretical synthesis.

Before a provisional capability can be promoted into a governed primary capability, its source basis must include appropriate non-synthetic grounding:

- for concept-centered claims, Collins-authored or Collins-grounded tools, cases, and contrasts may provide the primary anchor;  
- for advisory or strategic-craft claims, at least one de-identified or structurally abstracted practice-grounded episode must be examined;  
- the episode may come from Moshiko's experience, another legitimate source, or later field material;  
- identity, sector, and confidential details should be removed when they are not required for the distinction.

A capability probe may begin before this grounding is complete, but it remains **exploratory** and cannot supersede Product Constitution §9 or govern production flights.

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

Evidence from the pilot's actual work outside the simulator is outside the active v0.1 runtime and pilot-evaluation scope.

The simulator does not require calendars, emails, meeting recordings, client transcripts, organizational systems, or other privately owned pilot data.

Optional field evidence may later support transfer validation. It is not required to run the first product.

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

Personalization must not redefine competence.

## 8.2 Controlled Runtime context

The Runtime interacts with the pilot through the current Flight Package, applicable Role Contract, permitted pilot overlay, and current run state.

It does not require unrelated private pilot information.

Independent judging components remain decoupled from the Runtime's private hypotheses and receive only their authorized evidence bundle.

---

# 9\. Collins fluency and strategic practice

Conceptual Collins fluency and practical strategic judgment must relate without collapsing into each other.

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

Defines a reusable deliberate-practice mechanism. It inherits capability meaning and may not redefine it.

## Flight Package

Creates concrete evidence opportunities in a fixed Scenario World under controlled variation.

## Evaluation Contract

Specializes the Capability Definition into scene-specific evidence expectations, disqualifying failures, and authority limits.

## Assistance Profile

Records support supplied during the run. The Capability Definition states how relevant assistance kinds change evidential value. Assistance is not a layer in the capability ontology.

## Session Evidence Package

Records observed performance, route, assistance, ambiguity, and what the session cannot establish.

## Pilot Model

Synthesizes repeated Session Evidence into contextual, provisional hypotheses while preserving contradictions, variation, assistance conditions, missing evidence, and transfer limits.

---

# 11\. Minimum structure for the first capability probe

The eventual governed Capability Definition may require the full content listed in System Constitution §6.2. The first probe should not manufacture nineteen polished fields before evidence exists.

## 11.1 Required for probe 1

The first provisional definition must contain only the smallest set needed to test the model:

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

Important evidence rules should carry the relevant assurance class. A complete assurance catalogue is not required for the exploratory probe.

## 11.2 Deferred until promotion

The following may remain incomplete during probe 1 unless the probe makes them necessary:

- full maturity structure;  
- exhaustive transfer dimensions;  
- manifestations across every professional role;  
- complete assurance mapping;  
- detailed pilot-adaptation rules;  
- final YAML representation;  
- catalogue-level hierarchy or composition.

A field must be completed because it constrains practice or evidence—not because a template contains an empty box.

---

# 12\. Model structure remains open

We have not established whether the complete model should be flat, hierarchical, compositional, networked, process-based, or a shallow hybrid.

A sequence such as perceive → investigate → discriminate → respond may describe movement through a situation without defining the ontology.

Facets may prove useful. They should not be introduced merely to make the model elegant.

Variation, assistance, resistance, concept visibility, and transfer distance are external conditions referenced by Capability Definitions. They are not a third ontology layer.

The structure will be chosen only after one full probe reveals actual overlap, inheritance, observability, and practice-design problems.

---

# 13\. Authoring method for the first probe

The first capability must not be selected and defined solely from the designers' existing labels. The authoring method therefore begins with a small ontology-blind elicitation.

## 13.1 Stage A — ontology-blind distinction elicitation

Prepare three or four short generated decision-point sets. Each set should contain enough organizational context, an information state, and two or more plausible pilot responses or next moves.

The material must not name:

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

For every candidate distinction, the design partner must attempt to explain it using an already-proposed distinction or reclassify it as a behavior, condition, outcome, concept, or style preference.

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

The probe must be allowed to revise the capability, the admission logic, or this foundation.

---

# 14\. Governance position

## 14.1 Product target versus the first pilot

The Product Constitution is no longer person-specific in product language: its rules attach to the **pilot** seat (PC §4.1), and PC §3.1 records Roi as the first pilot rather than as the definitional user. Capability design was already person-independent (§2.2), so the two now agree.

What remains person-specific is deliberate: PC §3.1–§3.3 holds facts about the first pilot, and §2.1's premise that a rich Collins knowledge environment already exists is a fact about this deployment, not a product assumption.

## 14.2 Current seven capabilities

Product Constitution §9's seven primary capabilities remain operative until formally superseded.

Combining, removing, reclassifying, or replacing one requires:

- evidence from capability work;  
- an explicit decision;  
- Product Constitution amendment;  
- a Decision Record;  
- downstream review.

The apparent dual treatment of Transfer and Adaptive Response as both capabilities and maturity or evidence dimensions is a reason to test them, not a reason to delete them by assertion.

## 14.3 Field evidence interpretation

This document resolves the previous ambiguity as follows:

- external pilot field evidence is not a v0.1 runtime requirement;  
- private pilot records are not required;  
- practical capability authorship nevertheless requires appropriate non-synthetic grounding before promotion;  
- structurally abstracted or de-identified episodes satisfy this role without becoming product dependencies;  
- exploratory probes may begin with generated material but cannot become governed primary capabilities on generated material alone.

This is intended as a compatible operational interpretation of System Constitution §6.2, not an architecture change.

---

# 15\. Decisions, hypotheses, and open questions

## 15.1 Decisions

- Capability meaning is governed declarative content.  
- Capability Definitions are versioned and person-independent.  
- The product develops doing, not merely knowing.  
- Capability-authoring evidence and simulator-performance evidence remain separate.  
- The simulator does not require private pilot-owned systems or records.  
- External pilot field evidence is outside active v0.1 runtime and evaluation scope.  
- A governed strategic-practice capability cannot be promoted from generated and theoretical material alone.  
- The first probe uses a minimum definition rather than a complete nineteen-field schema.  
- Ontology-blind elicitation precedes probe selection.  
- The complete catalogue and ontology remain deferred until one capability is developed end-to-end.

## 15.2 Strong hypotheses

- A capability is best treated as a portable capacity rather than a prescribed behavior.  
- Evidence distinguishability is the most load-bearing admission criterion.  
- Transfer and assistance are likely evidence qualifications rather than peer capabilities.  
- A shared cross-role core may be possible, but has not been established.  
- A shallow or compositional structure may fit better than a deep hierarchy, but this has not been demonstrated.

## 15.3 Open questions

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
7. Moshiko can contribute practical distinctions before being shown the designers' capability label (tests procedural compliance with §13.1/§13.2, not an architectural guarantee).  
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

The first full probe is the next substantial design artifact. It should include the minimum Capability Definition, one provisional Flight Package, and one Evaluation Contract so that capability meaning, practice exposure, and evaluation authority are tested together.

---

# 18\. Definition of done for v0.2

Capability Model Design Foundation v0.2 is complete when it:

- states the Capability Model's job and limits;  
- establishes declarative governance;  
- defines the provisional capability unit and admission logic;  
- separates authoring, simulator, and external field evidence;  
- protects the product from private-data dependency;  
- requires non-synthetic authoring grounding before capability promotion;  
- separates person-independence from unproven role-genericity;  
- provides a minimum probe definition rather than a maximal template;  
- restores ontology-blind elicitation before probe selection;  
- preserves the authority of Product Constitution §9 until formal amendment;  
- identifies one concrete next experiment rather than another abstraction phase.

This document authorizes the first capability probe. It does not authorize a complete capability catalogue.  
