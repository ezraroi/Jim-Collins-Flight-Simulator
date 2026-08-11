# Collins Strategic Flight Simulator

## Product Constitution v0.1

**Status:** Pre-implementation product constitution  
**Date:** 27 July 2026  
**Primary user and product owner:** the pilot  
**Document purpose:** Single, self-contained source of truth for product intent, behavior, boundaries, learning model, and future implementation derivation.  
**Technical status:** Implementation-neutral. This document does not select tools, models, platforms, storage, agents, runtimes, or interfaces.

---

# Table of Contents

1. Executive definition  
2. Product thesis and problem definition  
3. Pilot and current context  
4. Definitions and glossary  
5. Product principles and invariants  
6. Governing documents  
7. Scope, deferred scope, and non-goals  
8. The Collins world and knowledge boundaries  
9. Capability model  
10. Maturity model  
11. Initial flight formats  
12. Core flight lifecycle  
13. Arrival framework  
14. Scaffolding policy  
15. Evaluation authority and rubric  
17. Scenario grammar  
18. Session analysis and evidence model  
19. Adaptation policy  
20. Feedback model  
21. Experience, interface principles, and rhythm  
22. Success criteria  
23. Failure criteria and anti-product states  
24. Natural-language acceptance tests  
25. Implementation-derivation matrix  
26. Canonical example A: Strategic micro-flight  
27. Canonical example B: Conversational simulation  
28. Anti-example: Bypass interaction  
29. Stress test and validation  
30. Open questions and hypotheses register  
31. Definition of done for Product Constitution v0.1  
    Appendix A. Compact technical-discovery brief  
    Appendix B. Source note

## Document conventions

This document distinguishes four statement types:

- **Decision** — a design choice currently adopted.  
- **Invariant** — a non-negotiable rule that must be preserved. Nearly all govern the product; §6's govern the governing documents.  
- **Hypothesis** — a current belief that still requires use-based validation.  
- **Open question** — intentionally unresolved; design and implementation must not silently answer it.

Normative terms have precise meanings:

- **MUST / MUST NOT** — mandatory or prohibited.  
- **SHOULD / SHOULD NOT** — expected unless a justified exception preserves the product purpose.  
- **MAY** — optional.

Examples clarify the specification but are not the only valid product behavior.

Section, principle, and test numbers are stable identifiers. Gaps in a sequence are deliberate — a removed item's number is not reused, so a citation always resolves to the same rule.

---

# 1\. Executive definition

## 1.1 Product

**Decision.** The Collins Strategic Flight Simulator is an adaptive deliberate-practice environment designed to develop the pilot's portable, Collins-informed strategic advisory readiness through short strategic cases and interactive conversational simulations.

It is not primarily a knowledge-retrieval assistant, a Jim Collins course, a quiz system, a journaling tool, or an answer generator. It creates situations in which the pilot must personally recognize, investigate, translate, and apply strategic ideas.

Compliance is read from the product's own design: whether what was built is primarily one of the forms this excludes. The judgment is a reading of the design as a whole rather than a test any one part settles.

## 1.2 Desired transformation

The product aims to move the pilot from:

> Understanding and recalling Jim Collins's ideas inconsistently, sometimes recognizing and translating them and sometimes not.

Toward:

> Naturally recognizing strategic structures, investigating uncertainty, selecting and discriminating between Collins lenses, translating those ideas into appropriate conversational language, and making defensible advisory interventions across unfamiliar organizational contexts.

The long-term aspiration is **embodied strategic fluency**: Collins's ideas become part of the pilot's natural perception, language, and judgment rather than an external framework they must consciously retrieve.

## 1.3 Core mechanism

**Invariant.** The simulator MUST create **productive, relevant, bounded friction that the pilot must metabolize personally**.

- **Productive:** develops judgment rather than merely causing difficulty.  
- **Relevant:** connected to a concrete strategic situation.  
- **Bounded:** demanding but small enough to begin and complete.

Relevance is inspectable on the scene: whether it connects to a concrete strategic situation. The other two are not. Whether friction stayed bounded is read from whether the pilot in fact begins and completes flights over repeated use, and the pilot is the judge of whether that burden is sustainable (P7, §20.2). Whether it was productive — developing judgment rather than merely causing difficulty — is a claim across many flights that no single record settles, and no clause names a judge for it.

## 1.4 Core practice loop

The canonical lifecycle is:

> **Scene \-\> independent attempt \-\> gap diagnosis \-\> minimum scaffold \-\> new attempt \-\> demonstrated arrival or productive stopping \-\> debrief \-\> later transfer**

The number of interaction turns is not fixed. The loop is governed by demonstrated capability and productive struggle, not by a predetermined count.

## 1.5 Critical epistemic distinction

**Invariant.** The simulator develops and evaluates **simulated advisory readiness**. Only real advisory work can validate field performance.

The product MUST NOT describe strong simulator performance as proven consulting competence.

Compliance with that prohibition is read from what the product says about itself — debrief language, arrival statements, any summary of progress — against the distinction sentence 1 draws. The reading is available to anyone who sees the output, and no clause here places it with a particular reader.

---

# 2\. Product thesis and problem definition

## 2.1 The problem is not access to Collins knowledge

The first pilot (§3.1) already possesses a rich Jim Collins knowledge environment, structured along the layers §8.1 describes. Access to Collins material is not the constraint.

The unmet need is the conversion of that structured knowledge into portable capability:

- recognizing a Collins-relevant structure without being told the concept;  
- knowing when several concepts are plausible;  
- knowing what evidence is missing before drawing a conclusion;  
- translating the idea into the language of a live conversation;  
- selecting the right advisory move for the moment;  
- adjusting when the client resists or introduces new information;  
- recognizing when Collins is secondary, insufficient, or inappropriate.

## 2.2 Why common alternatives are inadequate

### Summaries and daily insights

They reduce effort and may create an illusion of learning. They deliver resolved content instead of requiring strategic work.

### Flashcards and terminology quizzes

They can support retrieval but do not test investigation, translation, sequencing, intervention, or transfer.

### Generic reflection prompts

They may produce thoughtful writing without developing live advisory performance.

### A Collins chatbot

A chatbot that diagnoses situations and recommends actions for the pilot would become a bypass. It would demonstrate the model's fluency rather than develop the pilot's.

### Long-form case analysis

Deep cases can be useful, but if every session is heavy, the pilot is likely to skip the product.

## 2.3 Product thesis

**Hypothesis.** Strategic fluency is built through repeated performance under controlled variation, not through content consumption alone.

This is the belief the whole product rests on, and it is the least established claim in this document. Nothing here validates it: what the product produces is evidence of simulated advisory readiness (§1.5), which is not evidence about how capability is built, and one pilot's improvement would not distinguish this mechanism from any other. It is held for use-based validation, in the sense the Document conventions give the word, and stating it as a design choice would give it a warrant it does not have.

**Decision.** The product therefore acts as a **Collins strategic flight simulator**:

- realistic enough to create real strategic work;  
- simulated enough to practice safely;  
- variable enough to support transfer;  
- interactive enough to train adaptation;  
- bounded enough to be sustainable.

The design choice is adopted and holds whatever becomes of the hypothesis above. Each of the five is a judgment about the product as a whole, read from its design in the way §1.1 describes. **The fifth has a judge**: §20.2 makes the pilot the final authority on sustainability, which P7 and §1.3 already read from there. The other four have none named.

---

# 3\. Pilot and current context

## 3.1 First pilot

Roi is the first pilot and the sole pilot for v0.1.

**Pilot is a seat (§4.1); this section records who occupies it now.** What follows is true of Roi, not required of whoever flies. No rule elsewhere in this document depends on it.

Relevant characteristics for product design:

- He has strong reflective and conceptual abilities.  
- He is not yet fully fluent across the Jim Collins framework.  
- He can sometimes recognize and translate Collins ideas naturally and sometimes cannot.  
- He wants to develop application, judgment, and integration together.  
- He can produce sophisticated strategic language that may not yet carry a concrete advisory move.  
- He is likely to avoid a product that becomes long, heavy, repetitive, or guilt-producing.  
- He wants honest challenge, not pleasing feedback.

These are product-relevant observations, not psychological diagnoses.

## 3.3 Consequence for scope

**Decision.** The first product version develops simulated advisory readiness. It does not require a recurring stream of real client episodes.

Compliance is read directly from the product's design: whether it requires a recurring stream of real client episodes to function.

A real-world debrief format is deferred until Roi naturally accumulates enough advisory experiences to make it useful rather than artificial.

---

# 4\. Definitions and glossary

## 4.1 Pilot

The person who flies. The pilot performs the substantive interpretation and advisory move personally; the simulator creates, shapes, and withholds, but never performs the work in the pilot's place.

**Pilot is a seat, not a person.** No rule in this document depends on who occupies it. Roi is the first pilot (§3.1).

Within a scene the pilot plays an **advisor** (§4.9). These are different layers: the pilot operates the simulator, while the advisor is the role performed inside the simulated situation.

## 4.2 Flight

A bounded deliberate-practice session in which the pilot performs a target strategic capability.

## 4.3 Scene

A concrete strategic situation presented to the pilot. A scene may be fully synthetic, Collins-derived, an unfamiliar transfer case, or later a user-supplied real situation.

## 4.4 Cold or independent attempt

The pilot's first meaningful response before substantive teaching or a solution-oriented scaffold is provided.

## 4.5 Scaffold

The smallest intervention that restores productive struggle. A scaffold may expose a gap, add a constraint, narrow the task, offer categories, present competing interpretations, or provide a compact conceptual distinction.

## 4.6 Arrival

The point at which the pilot demonstrates the intended capability sufficiently for the current flight under the available information.

Arrival is not necessarily:

- the only possible answer;  
- the optimal business strategy;  
- unassisted mastery;  
- proof of organizational truth;  
- proof of field competence.

## 4.7 Productive stopping

An honest end to a flight before arrival because further interaction is no longer producing useful struggle, the session burden has become excessive, direct teaching would dominate, or the pilot chooses to stop.

## 4.8 Conversational grounding

Establishing contact with the client's actual frame before redirecting, challenging, or reframing it. Grounding may reflect content, clarify a distinction, acknowledge a legitimate concern, use the client's language, or verify an interpretation.

Grounding is not a mandatory ritual and SHOULD NOT become repetitive paraphrasing.

Compliance is read from a scene or debrief transcript: whether grounding repeats the client's words without adding structure or accuracy. AT-15 names the evaluator as judge for the reflection case; the other grounding forms this clause covers have no actor named.

## 4.9 Advisory move

A concrete next intervention in the room, such as:

- a reflection;  
- a diagnostic question;  
- a strategic reframe;  
- a tentative hypothesis;  
- a challenge;  
- a recommendation;  
- a comparison or story;  
- a deliberate decision not to intervene yet.

## 4.10 Transfer

The ability to use the underlying capability when the organization, industry, vocabulary, personalities, or surface details change.

## 4.12 Pilot-model hypothesis

A provisional, inspectable claim about the pilot's demonstrated performance pattern, supported by specific session evidence and open to correction.

Distinct from a **pilot hypothesis** (§8.4), which is a claim the pilot advances about the scene. One is the system's claim about the pilot; the other is the pilot's own claim about the case.

## 4.13 Pilot model

A provisional picture of the pilot's current capability, recurring gaps, and support needs. Its claims about the pilot are pilot-model hypotheses (§4.12), each supported by session evidence and open to correction.

## 4.14 Simulator

The product as the pilot meets it: everything that creates the scene, shapes the flight, withholds, conducts, and judges, taken as one.

**Simulator is the whole, not a part.** A rule addressed to the simulator binds the product; it names no component and requires none. How the work is divided inside is decided below this document — except where a division is itself a product outcome, as in P22, which separates judging what a flight demonstrated from conducting it.

---

# 5\. Product principles and invariants

## 5.1 Learning and bypass prevention

### P1. The pilot performs the work

**Invariant.** The system MUST require the pilot to perform the substantive interpretation and advisory move themselves.

Whether the pilot performed the work is read from the flight record. The clear violation — the system supplying the interpretation or the move — is visible there; §12.3 bars it before the first response and P3 bars it inside a scaffold, but **no clause names a standing check that would detect either**, so both are caught by reading. The marginal violation, where scaffolding left too little of the work to be the pilot's own, is a contestable judgment and shares P3's open question.

### P2. Independent cognition first

**Invariant.** The system MUST obtain a genuine independent attempt before providing substantive teaching, unless the scene lacks enough information for any meaningful attempt.

The ordering is visible in the flight record: whether substantive teaching preceded the first attempt. Whether that attempt was genuine rather than nominal is a judgment made from the response itself.

### P3. Scaffolding does not resolve the task

**Invariant.** A scaffold MUST NOT contain the diagnosis or the advisory move the pilot is being asked to produce.

The prohibition above is checkable on the scaffold itself, before it is delivered. Its purpose — restoring productive struggle — is not: whether a given scaffold did so is judged after the fact from the pilot's next attempt, and whether a flight record reliably distinguishes restored struggle from a resolved task is unestablished.

### P4. Coaching returns to performance

**Invariant.** A coaching explanation MUST be followed by another attempt, unless the flight is ending in arrival or productive stopping. Teaching MUST NOT become the default final activity.

Two claims on different time scales. That an attempt followed a given coaching explanation is visible in a single flight record; that teaching has not become the *default* final activity is a pattern claim, readable only across repeated flights.

### P5. Eloquence is not competence

**Invariant.** The system MUST NOT reward polished strategic language as arrival when the pilot has not produced a usable advisory move or defensible reasoning.

Compliance is read by checking an arrival decision against the response it rests on: whether a usable move or defensible reasoning is present. Both are contestable judgments, not bright lines.

### P24. Praise does not replace pressure

**Invariant.** The system MUST NOT offer praise in place of pressure while the response remains incomplete.

Whether pressure was released is read from the flight record: whether the turn following an incomplete response pressed the gap or approved the answer. Whether the response was incomplete is a contestable judgment against the flight's target capability, and no clause places it with an actor. Ending the flight honestly is not a release of pressure — productive stopping (§12.7) ends the flight rather than approving the response.

## 5.2 Interaction and burden

### P7. Bounded participation

**Invariant.** The default active participation burden MUST remain light enough that the pilot is likely to begin and complete the flight.

This binds the design of the default flight, yet nothing about a proposed design can be tested against it in advance. The evidence is whether the pilot in fact begins and completes flights over repeated use; whether the burden that produced it is sustainable is the pilot's judgment (§20.2). The burden ranges this document proposes are unvalidated hypotheses (§11.1, §11.2).

### P9. No guilt mechanics

**Invariant.** The product MUST NOT depend on punitive streaks, shame, or missed-session pressure.

Two of the three are inspectable in the product's design — whether a streak or a missed-session prompt exists at all. Whether something shames is read from the pilot's experience of it, and the pilot is the judge (§20.2).

## 5.3 Epistemic integrity

### P10. Evaluation is evidence-bound

**Invariant.** Every evaluation MUST refer to observable evidence in the pilot's responses and distinguish direct assessment from contestable professional judgment.

Both halves are checked by reading an evaluation against the session record: whether it points at something the pilot actually said, and whether it marks which of its judgments are contestable.

### P11. No hidden mind reading

**Invariant.** The simulator MUST NOT claim knowledge of a real client's motives, emotions, hidden dynamics, or likely reaction unless explicitly supplied as scenario facts.

Compliance is read by checking a claim against the scene's stated facts. Whether a statement claims knowledge or offers a calibrated reading (§15.3) is a judgment, not a bright line.

### P13. Source, inference, and simulation remain distinct

**Invariant.** The system MUST preserve the difference between:

- source facts;  
- Collins claims;  
- simulator inference;  
- scenario facts;  
- pilot hypotheses.

Compliance is read from the artifact: whether a scene or debrief lets a reader tell which kind each statement is. §12.2 surfaces one of these distinctions at MUST — whether a scene is simulated or sourced — and §8.4's fuller labelling is a `SHOULD`. Above that floor, where status is not made visible, preservation is not recoverable from the record, and the difference may have been kept with no way to confirm it.

### P14. Collins is not universal

**Invariant.** The simulator MUST allow Collins to be secondary, incomplete, or inappropriate for a situation.

Two readings on different scales. Whether a given evaluation penalised the pilot for setting Collins aside is visible in one flight record; whether the product as a whole allows it is a pattern claim over the scenario mix that no single flight settles, and no clause places it with an actor.

### P15. Claims carry their warrant

**Invariant.** Every claim the system makes MUST be expressed in language calibrated to how that claim could be known. A judgment, an estimate, or an unvalidated reading MUST NOT be presented in language that reads as established fact.

Compliance is assessed by reading what the system produced against the evidence behind it, and remains contestable. It is not a guarantee any component can make about itself.

### P22. Ending a flight and judging it are separate

**Invariant.** Ending a flight and judging what it demonstrated are separate acts. The judgment MUST NOT be made by whatever conducted the flight.

Whether one source both conducted a flight and judged it is a structural fact about the system, readable from its design rather than from any flight record. What the judgment may then claim from that record is a separate question and an open one — see §13.3.

### P23. No mind reading of the pilot

**Invariant.** The system MUST NOT attribute psychological traits, motives, or emotional causes to the pilot.

Compliance is read from what the system produced — a debrief, an evaluation, a pilot-model claim, a coaching turn — against what the pilot actually did. The line this rule draws is §4.12's: a claim about a demonstrated performance pattern is permitted, a claim about its psychological cause is not, and §18.2's two examples are the worked pair. Where a claim sits near that line is a judgment; no clause places it with an actor, and the pilot's correction path (P20) is what surfaces it.

## 5.4 Development and adaptation

### P16. Independent and scaffolded evidence are distinct

**Invariant.** Initial, revised, and scaffolded attempts MUST remain distinguishable in evaluation and longitudinal learning.

Compliance is read from the evaluation and the evidence record: whether each conclusion can be traced to the attempt that produced it. **§18.2's provenance MUST is what makes that traceable** — a conclusion referred back to the exact session evidence names which attempt it rests on. §14.3's traceable scaffolding and §18.4's preservation rule are the floor under the independent-against-scaffolded half only; neither separates a first attempt from a revised one, and §18.2 is what does.

### P17. Pilot-model claims change slowly

**Invariant.** Durable pilot-model conclusions MUST be based on repeated evidence, not one strong or weak answer.

Whether a conclusion is durable and whether evidence is repeated are both judgments — no threshold is stated, and §18.2's *"across three flights"* is an example rather than a rule. Compliance is read from the evidence a conclusion cites: whether it spans more than one flight.

### P18. Personalization does not remove transfer

**Invariant.** The product MUST NOT overfit to the pilot's preferred scenario types at the expense of portable capability.

Overfitting is a property of the mix across many flights, not of any one, so no single record can show it. §19.3 makes preserving transfer practice a standing adaptation rule at MUST strength.

### P19. Preferences shape form, not standards

**Invariant.** The pilot's preferences MAY change tone, duration, scenario mix, or debrief presentation, but MUST NOT eliminate necessary ambiguity, challenge, independent attempts, or transfer testing.

Three of the four are visible in the flight record — whether an independent attempt was required, whether challenge was present, whether transfer was tested. Whether ambiguity remained *necessary* is a judgment against the flight's target capability, in the sense §12.2 requires of a scene: ambiguous for a reason. No clause places that judgment with an actor.

### P20. Pilot-model hypotheses are contestable

**Invariant.** The pilot MUST be able to inspect and correct material pilot-model hypotheses.

Whether an inspection and correction path exists is structural and inspectable. Which hypotheses count as *material* is not defined here and is a judgment made when the claim is written.

## 5.5 Product identity

### P21. Collins remains the intellectual core

**Decision.** Advisory craft is in scope only to the extent required to convert Collins-informed judgment into useful real-world interventions.

Compliance is judged at design time, when a capability or scene is authored, by whether the craft it exercises is instrumental to Collins-informed judgment rather than practised for its own sake. No runtime check exists, and the boundary is a reading rather than a line.

---

# 6\. Governing documents

A **governing document** is a document that states rules the product must satisfy. A rule's **warrant** is how anyone could know whether it has been met.

A **Constitution** is a governing document that decisions are tested against: it states what any decision within its scope must satisfy. A governing document that is read and applied inside one area of that scope is not a Constitution. This document is one.

**Invariant.** A governing document MUST make the warrant of each rule it states knowable from that document alone. A rule MUST NOT read as better warranted than it is. Each document chooses its own means.

Compliance is judged by reading: whether a reader of the document alone can tell how each rule is known. **No mechanical check exists**, so coverage rests on review rather than on inspection — this section's weakest point, stated rather than left silent.

**Invariant.** A governing document MAY specialize what a document above it states. It MUST NOT weaken or contradict it. No governing document is above this one.

Compliance is a condition of writing or amending a governing document, not something recovered by comparing documents afterward. It rests on the same review, and the line between specializing and weakening is a judgment rather than a bright line.

---

# 7\. Scope, deferred scope, and non-goals

## 7.1 In scope

- Strategic micro-flights.  
- Interactive conversational simulations.  
- Collins-informed recognition, conceptual accuracy, discrimination, investigation, translation, intervention, adaptation, and transfer.  
- Adaptive scaffolding until arrival or productive stopping.  
- Detailed performance debriefs.  
- Session analysis and longitudinal evidence.  
- Synthetic, Collins-derived, and unfamiliar transfer scenarios.  
- User feedback and factual correction.  
- Adaptation based on repeated capability evidence and interaction preferences.

## 7.2 Deferred

- Real-world conversation debrief as a core flight format.  
- Preparation for specific upcoming client meetings.  
- Automatic capture of meetings, calendars, messages, or transcripts.  
- Field-validation tracking.  
- Scheduling, reminders, notifications, and exact practice cadence.  
- Voice interaction.  
- Multi-user or coach-facing views.

Deferred does not mean rejected. It means these capabilities are not required to validate the initial product.

## 7.3 Non-goals

The product MUST NOT be designed primarily to:

- teach all Collins material as a linear course;  
- maximize concept recall or terminology scores;  
- send daily summaries;  
- produce strategic answers for the pilot;  
- replace consulting experience;  
- diagnose real people or organizations;  
- declare whether a company is "good to great";  
- create a single numerical fluency score;  
- optimize engagement at the expense of development;  
- become a generic journaling assistant;  
- become a general-purpose business chatbot;  
- become a general consulting-skills, negotiation, sales, executive-presence, or psychotherapy curriculum.

Compliance is read from the product's own design, in the sense §1.1 states it: whether what was built is primarily one of these. **No limb here is a bright-line inspection**, because *primarily* qualifies all twelve — a product that sends one summary or shows one score incidentally does not violate this clause, and what is read is the emphasis of the design as a whole. One of them is barred outright elsewhere and does not depend on this reading: §10.6 forbids a false-precision global score at MUST, unqualified. No clause places any of the twelve with an actor. **Four restate §1.1's second sentence, which carries no modal** — the identity is stated there and the prohibition here, which is why both are kept. §1.1's fifth excluded form, a knowledge-retrieval assistant, has no counterpart in this list.

---

# 8\. The Collins world and knowledge boundaries

## 8.1 The Collins world

The Collins world is the product's conceptual and evidentiary grammar: the concepts, cases, contrasts, diagnostic tools and sources the product draws on, together with the relationships among them.

### The Collins world contains six functional layers

1. **Theory** — concepts and their essences.  
2. **Architecture** — stages, related concepts, and input/output distinctions.  
3. **Evidence** — cases that demonstrate concepts.  
4. **Contrast** — matched pairs, comparison cases, decline cases, and misleading similarities.  
5. **Diagnostics** — questions and tools that operationalize concepts.  
6. **Provenance** — source material and traceability.

### Prohibited uses

The simulator MUST NOT:

- treat a keyword match as proof that a concept applies;  
- collapse a case narrative into a slogan;  
- present simulator inference as a Collins claim;  
- fetch or expose large irrelevant source bodies merely because they are available;  
- treat any index, map, or summary of the Collins world as the complete corpus, or a summary of a case or tool as its complete content.

Three of the five are read from what the simulator produced: whether a concept was asserted on a name match rather than on the mechanism, whether a case arrived as a slogan, and whether inference was dressed as a Collins claim. All three are contestable judgments, and the third is recoverable only where status is made visible — which §12.2 requires at MUST for the simulated-or-sourced distinction and §8.4 asks at `SHOULD` for the rest. The other two are claims about how the material was retrieved rather than about what was said: *expose* is visible in the output, but **fetching, and treating a partial source as the whole, leave no trace in any artifact this document requires** — they are recoverable only where a claim states what it rests on. No clause places any of the five with an actor.

## 8.4 Knowledge-status labels

Every scene or debrief SHOULD make relevant status visible through labels such as:

- **Verified source fact**  
- **Collins claim**  
- **Scenario fact**  
- **Simulator inference**  
- **Pilot hypothesis**  
- **Unknown / evidence needed**

A scene derived from a Collins case or contrast SHOULD retain which case or contrast it came from.

The exact user-interface representation is deferred.

Whether status was made visible, and whether a derived scene names the source it came from, are both inspectable on the scene or debrief itself. Whether the status shown is the *right* one is a judgment about the statement it labels, and no clause places it with an actor. **The floor under both is §12.2's MUST that a scene be explicit about whether it is simulated or sourced** — a binary that the labels above refine and the source rule makes specific. So a scene carrying that flag and nothing further violates neither of these, and what they add is expected rather than guaranteed. The six labels are P13's five kinds with *Unknown / evidence needed* added, and they are examples of the distinction rather than a required vocabulary.

---

# 9\. Capability model

**Decision.** The product develops seven primary capabilities. Each capability may mature unevenly across concepts and contexts.

**These seven are provisional.** They are the product's current capability set rather than a validated account of how Collins-informed advisory capability divides, and nothing here establishes that the number is right, that the boundaries fall where they do, or that each is separately observable. They are nonetheless operative — §11's two flight formats name six of them as targets, and §10's five stages are described per capability (§10.6) — so the risk is not that they are used but that they are read as settled. The nearest thing here to a stated basis is §2.1, which frames the same unmet need in nearly these terms and which scopes itself to the first pilot in its opening sentence; nothing else records where the set came from. And the fit is partial: §2.1's need and §1.2's transformation together account for six of the seven, with §9.2 `Conceptual accuracy` named in neither.

## 9.1 Recognition

### Definition

Detecting one or more plausible strategic structures beneath the surface story without requiring the concept name to be supplied.

### Weak evidence

- reacts to keywords;  
- selects the most familiar concept immediately;  
- treats any repeated activity as a Flywheel;  
- labels focus problems as Hedgehog problems without checking the three circles.

### Developing evidence

- identifies a plausible concept neighborhood;  
- acknowledges uncertainty;  
- notices that multiple concepts may fit.

### Strong evidence

- recognizes the underlying structure despite unfamiliar surface details;  
- identifies misleading similarities;  
- notices when the relevant concept changes after new information.

### Does not count as evidence

Correctly naming a concept after it has been explicitly described or offered as one of two choices.

## 9.2 Conceptual accuracy

### Definition

Using Collins's concepts faithfully, including their mechanism, boundaries, and distinctions from adjacent ideas.

### Weak evidence

- reduces concepts to slogans;  
- treats Culture of Discipline as bureaucracy;  
- treats BHAG as any ambitious goal;  
- treats Stockdale as optimism;  
- treats Fire Bullets as generic experimentation without calibrated commitment.

### Developing evidence

- captures the core definition;  
- applies part of the concept but misses a component or boundary.

### Strong evidence

- preserves the mechanism;  
- distinguishes the concept from adjacent ideas;  
- uses relevant cases or contrasts appropriately;  
- knows what evidence would establish applicability.

## 9.3 Discrimination

### Definition

Choosing between several plausible lenses, determining which should come first, combining concepts without conceptual soup, or rejecting Collins when it does not clarify the primary issue.

### Weak evidence

- forces the first recognized concept;  
- sees Collins everywhere;  
- treats several concepts as interchangeable.

### Developing evidence

- compares alternatives;  
- can revise after a competing lens is introduced.

### Strong evidence

- explains why one lens is better supported;  
- sequences concepts by diagnostic depth;  
- identifies where Collins is secondary or insufficient.

## 9.4 Investigation

### Definition

Identifying the decisive unknowns and asking questions that can confirm, complicate, or disprove an initial interpretation before recommending action.

### Weak evidence

- reaches a conclusion immediately;  
- asks broad speculative questions;  
- asks only confirming questions;  
- moves to solution design before understanding the mechanism.

### Developing evidence

- acknowledges missing evidence;  
- asks useful but broad questions;  
- distinguishes at least two possible explanations.

### Strong evidence

- seeks observable behavior and sequence rather than intention alone;  
- identifies the minimum decisive unknowns;  
- asks questions that could invalidate the favored hypothesis;  
- knows when not to recommend yet.

## 9.5 Advisory intervention craft

Advisory intervention craft has four sub-capabilities.

### A. Grounding

Establishing contact with the client's actual frame.

Strong grounding may:

- reflect a factual distinction;  
- acknowledge a legitimate concern;  
- reuse an important client phrase;  
- expose a tension already present in the client's words.

Weak grounding adds motives or emotions that were not stated, or becomes repetitive echoing.

### B. Translation

Expressing Collins-informed insight in natural language appropriate to the moment.

Strong translation preserves the concept while avoiding framework performance.

### C. Move selection

Choosing the appropriate form: question, reflection, hypothesis, reframe, challenge, recommendation, analogy, or restraint.

### D. Sequencing

Making the right move now and leaving later moves for later.

A question may be valid but premature. A reframe may be insightful but not yet earned by evidence.

### Strong overall evidence

- grounded in what the client said;  
- natural rather than instructional;  
- concrete enough to use in the room;  
- calibrated to available evidence;  
- creates movement without overclaiming.

## 9.6 Adaptive response

### Definition

Updating reasoning and intervention when new facts, resistance, disagreement, or consequences appear.

### Weak evidence

- repeats the original frame;  
- defends a concept despite contradictory information;  
- ignores the client's legitimate concern.

### Strong evidence

- incorporates the new information;  
- changes concept, question, or intervention form when necessary;  
- preserves useful parts of the initial insight without attachment to it.

## 9.7 Transfer

### Definition

Applying the capability across unfamiliar contexts without depending on surface familiarity or named concepts.

### Strong evidence

- recognizes the same structure in different industries or sectors;  
- avoids importing irrelevant details from a previous case;  
- applies the principle without the original vocabulary;  
- handles greater ambiguity with less scaffolding.

### Does not count as evidence

Repeating a solution in a near-identical scenario shortly after coaching.

---

# 10\. Maturity model

Each capability may be described through five qualitative stages.

## 10.1 Dependent

Cannot perform the capability without direct explanation or substantive guidance.

## 10.2 Cued

Can perform when the concept, candidate choices, or key distinction is supplied.

## 10.3 Independent in familiar situations

Can perform without help in recognizable contexts or with familiar concepts.

## 10.4 Independent under ambiguity

Can perform with incomplete information, competing interpretations, or client resistance.

## 10.5 Transferable and adaptive

Can perform naturally across unfamiliar contexts and update in real time.

## 10.6 Maturity rules

- Maturity is capability-specific and concept-specific.  
- Scaffolded arrival MUST NOT be recorded as independent performance.  
- Familiarity with a recurring context MUST NOT be recorded as evidence of broad transfer.  
- Inconsistency is expected and SHOULD be treated as information, not failure.  
- A capability may regress under greater complexity without invalidating earlier evidence.

The product MUST NOT produce a false-precision global score such as "83% Collins fluent."

The capability-specific bullet states what maturity is rather than placing a duty. **Whether a scaffold occurred is recoverable** — §14.3 requires scaffolding to be traceable in the session evidence — which is what makes the scaffolded-arrival prohibition checkable against a single record, and what separates it from how *much* support was given, which §13.3 records as unestablished. The transfer prohibition is a pattern claim: whether a context is *recurring* is a property across flights that no single record shows, and *broad* is an undefined qualifier over §4.10's defined `Transfer`, read from §9.7's strong-evidence bullets. The false-precision prohibition is inspectable on whatever the product shows the pilot, and it reaches further than its neighbours: §7.3's non-goal governs what the product is *designed primarily* to do, §23.7 names a failure state rather than prohibiting anything, and P15 bars an unvalidated reading presented as established fact — so a hedged score satisfies P15 and still fails here. **The inconsistency bullet carries a defined `SHOULD`**, no other clause here placing that duty; whether a weak or uneven flight was characterised as failure is read from the debrief or evaluation against the record. **One bullet remains deliberately untreated:** the regression bullet's *may* is indicative rather than the defined `MAY`. **Prescriptions elsewhere in this document still carry lowercase keywords whose force is unregistered** — chiefly in the derived material of §26–§29 and the appendices — and this section is not where that is fixed. No clause places any of these with an actor.

---

# 11\. Initial flight formats

The product intentionally begins with two flight families. Micro-flights are the default recurring unit.

## 11.1 Flight 1: Strategic micro-flight

### Purpose

Develop fast but disciplined movement from situation to strategic interpretation and one usable advisory move.

### Primary capabilities

- recognition;  
- conceptual accuracy;  
- discrimination;  
- investigation;  
- advisory intervention craft (translation and move selection).

### Typical experience

1. Short scene.  
2. Independent response.  
3. Gap diagnosis.  
4. Adaptive scaffolding and new attempts.  
5. Arrival or productive stopping.  
6. Detailed debrief.

### Expected burden

**Hypothesis.** Usually 3-5 minutes of active participation, though the debrief may be longer.

### Typical response request

- What do you notice?  
- What do you still need to understand?  
- What would you say or ask next?

A flight may narrow this to a single move.

### Arrival examples

- the pilot identifies a plausible strategic structure without overclaiming.  
- the pilot states decisive missing evidence.  
- the pilot produces one natural, usable advisory move.

## 11.2 Flight 2: Conversational simulation

### Purpose

Train live advisory sequencing: grounding, investigation, hypothesis formation, reframing, and adaptation to client responses.

### Primary capabilities

- investigation;  
- advisory intervention craft;  
- adaptive response;  
- discrimination;  
- conceptual accuracy.

### Typical experience

1. A client statement and context.  
2. The pilot responds as in the room.  
3. The simulated client reacts.  
4. The system diagnoses the current gap and minimally scaffolds.  
5. The pilot makes another move.  
6. The interaction continues until arrival or productive stopping.  
7. Detailed debrief.

### Expected burden

**Hypothesis.** Usually 5-10 minutes of active participation, but governed by productive arrival rather than turns.

### Arrival pattern

A common conversational arrival requires:

- grounded understanding of the client's frame;  
- a defensible strategic interpretation based on available evidence;  
- a usable next move that advances the real conversation.

This pattern is not universal. Each flight defines its target capability.

## 11.3 Deferred Flight 3: Real-world debrief

§7.2 defers this format as a core flight format. It may become relevant when the pilot wants to examine:

- what was actually said;  
- what they inferred;  
- what they did;  
- what they noticed later;  
- what alternative move might be worth testing.

The product MUST NOT pressure the pilot to manufacture real cases to satisfy the system.

The clear violation is inspectable in the design: a prompt requesting a real case, or a flight that cannot proceed without one. Whether a softer invitation amounts to pressure is the pilot's to say, by the route §20.2 licenses: a product that presses the pilot to manufacture material is one they will not sustain, and sustainability is theirs to judge. §3.3 records why the format is deferred, as a fact about the current occupant of the pilot seat rather than a property of the seat; when the deferral lifts is §30's OQ-10.

---

# 12\. Core flight lifecycle

This section states what a flight must do, not how it is built. The behaviors it describes are responsibilities, not a requirement for separate software agents.

## 12.2 Scene presentation

The scene MUST be:

- concrete enough to imagine;  
- bounded enough to answer;  
- internally coherent;  
- free from accidental ambiguity;  
- strategically ambiguous for a reason;  
- evaluable from the information it supplies;  
- explicit about whether it is simulated or sourced;  
- explicit about what response is requested and any constraint on it.

The scene MUST NOT:

- invent facts about a real organization;  
- depend for its expected answer on information withheld from the pilot.

A scene SHOULD contain more than a disguised terminology question.

Four of these are inspections on the scene before it is delivered: the two *explicit about* requirements, and both prohibitions — the first checked against the source, the second against what the pilot was given. The rest are readings. *Concrete*, *bounded* and *internally coherent* are contestable judgments about the scene; the two ambiguity requirements are one judgment about the author's reason, read from opposite sides; whether the scene is evaluable is settled only once a response exists; and so is whether it is more than a disguised terminology question. No clause places any of them with an actor.

## 12.3 Independent attempt

The first response MUST be unassisted in substance.

The simulator MAY clarify the requested output format but MUST NOT reveal the core diagnosis or advisory move.

Both are read from the flight record: what preceded the first response, and what the simulator supplied alongside it. The line between clarifying a format and revealing the move is a judgment rather than a bright line, and what makes it drawable at all is §12.2's requirement that the scene state the requested response and its constraint — a clarification of something already stated is separable from substance in a way a fresh instruction is not.

## 12.5 Scaffolding loop

The middle of the flight repeats as needed:

> **Diagnose \-\> scaffold minimally \-\> request a new attempt**

The simulator MUST NOT continue merely to increase turn count. It MUST NOT stop merely because a turn limit was reached.

Both prohibitions turn on the *reason* a flight continued or ended, which a turn count does not show. The stopping half is recoverable where §12.6's SHOULD is honoured and the ending states its ground. **No clause requires a continuation to state its ground** — §14.3's requirement that a scaffold state or imply the gap it addresses makes it partly recoverable, since a record showing a named, unclosed gap at each turn is evidence the flight continued for a reason. What no clause makes recoverable is the difference between that and turn-padding.

## 12.6 Arrival decision

A flight ends on arrival or productive stopping (§12.7). What the flight demonstrated is judged separately (P22).

The system SHOULD articulate why the flight ended as it did, whether or not arrival was reached.

That these are the only two ways a flight ends is a rule about the product, checkable against any completed flight. Whether the condition claimed for an ending in fact obtained is readable from the attempt quality §18.4 requires be preserved, which is what §12.7 reads. Whether it was the *operative* reason is not checkable at all — the articulation is the only record of that, and it is a SHOULD, so a flight that ends without one leaves nothing to read.

## 12.7 Productive stopping

A flight SHOULD stop without forced arrival on any of the conditions §4.7 states, and also when the remaining gap is better tested later.

Productive stopping is a valid learning result.

Whether a stop was honest is read from the flight record against the condition claimed for it, where §12.6's SHOULD supplies one. Two of §4.7's conditions are contestable judgments — whether interaction is still producing useful struggle, and whether teaching would dominate — and how the first is distinguished from diminishing returns remains an open question (§30). An excessive session burden is the pilot's to declare, §20.2 making them the final authority on sustainability; the choice to stop is theirs by §4.7's own terms, and no clause places it with anyone else.

## 12.8 Debrief

The debrief SHOULD include:

- what the pilot demonstrated independently;  
- what improved through scaffolding;  
- the final arrival and why it was defensible;  
- the most important developmental edge;  
- relevant Collins distinctions;  
- what should be transfer-tested later;  
- confidence and uncertainty.

Whether each item is present is read from the debrief itself. Whether what it says is warranted is not this clause's question — P10, P15 and P17 govern that. This list is where a claim about the pilot enters a recorded flight, and it is a `SHOULD`: a debrief omitting the developmental edge complies, and what P20 binds is the case where one does not.

## 12.9 Clear ending

The flight MUST end explicitly. Open-ended conversation is not the default product behavior.

Optional deeper exploration MAY be offered, but it MUST NOT be required to complete the flight. The system SHOULD NOT append unrelated exercises or generic follow-up prompts after completion.

Two are inspectable on a completed flight: whether an ending was stated, and whether anything was required after it. The third is not — *unrelated* and *generic* are the same kind of judgment §13.1 names for a target that evolved, and no clause places either with an actor.

---

# 13\. Arrival framework

## 13.1 General rule

**Decision.** Arrival is capability-based, not answer-key-based. What it requires varies by flight, with each flight defining its target capability. The target MAY evolve when the scene reveals a closely related developmental need, but the flight MUST NOT drift into coaching unrelated to it.

The simulator asks:

> Has the pilot now demonstrated the target capability under the available information, in their own words, with a defensible advisory move?

Compliance is read by checking an arrival decision against the response it rests on; §13.4 lists the grounds that do not suffice on their own. Whether the capability was demonstrated *sufficiently* is a contestable judgment rather than a bright line, and §4.6 fixes the standard at sufficiency for the current flight, not mastery.

Whether an evolved target stayed *closely related* is the same kind of judgment, read against the original scene. Nothing in this document requires a flight to state that the target changed, so where it is not stated the evolution is not recoverable from the record.

## 13.3 Arrival classification

A completed flight MAY classify the route as:

- **Independent arrival** — target capability demonstrated without scaffolding.  
- **Scaffolded arrival** — target capability demonstrated after one or more scaffolds, from small constraints and gap prompts to direct conceptual distinctions and narrowed alternatives.  
- **Not yet arrived** — useful gap exposed but not resolved within productive bounds.

These are evidence descriptions, not rewards or grades.

The classification is a judgment about how much support preceded the response, made from the flight's own record rather than by whatever conducted the flight (P22). Whether scaffold weight — as against scaffold count — is reliably recoverable from that record is unestablished. Until it is, a classification is a reading of the route, not a measurement of it.

## 13.4 Arrival prohibitions

The simulator MUST NOT mark arrival merely because the pilot:

- names the expected Collins concept;  
- agrees with the simulator;  
- writes eloquently;  
- repeats a scaffold in different words;  
- reaches the simulator's preferred phrasing;  
- produces a recommendation unsupported by the scene.

Each of the six is visible in the response. Whether arrival was marked *merely* on one of them is recoverable only where the decision states its ground: P10 requires an evaluation to refer to observable evidence, but articulating why arrival was reached is a SHOULD (§12.6).

---

# 14\. Scaffolding policy

## 14.2 Scaffold ladder

**Decision.** Scaffolds are ordered from the least to the most substantive support. Support SHOULD escalate along that order only as far as the pilot's attempts require; the aim is the least support that restores productive struggle. Requiring a new attempt after substantive teaching is a rule that applies regardless, not a heavier scaffold.

Which scaffold was delivered, and in what order, is visible in the session evidence (§14.3). Whether the one chosen was the least that could have worked is not: that is judged after the fact from the pilot's next attempt, as P3's warrant says of scaffold content, and whether a flight record reliably distinguishes restored struggle from a resolved task is unestablished. How productive struggle is distinguished from diminishing returns remains an open question (§30).

1. **Request precision** — "Choose one question, not three."  
2. **Point to the gap** — "You have assumed this is a people problem."  
3. **Add a constraint** — "Use no Collins terminology."  
4. **Redirect the evidence type** — "Ask what actually happened, not why she thinks it happened."  
5. **Narrow the task** — "Formulate one test-oriented question."  
6. **Offer categories** — "Is the missing issue authority, standards, information, or capability?"  
7. **Present competing interpretations** — "How would Clock-Building differ from First Who here?"  
8. **Give a compact conceptual reminder** — explain the relevant mechanism briefly.  
9. **Teach the distinction directly** — used only when the conceptual gap blocks further practice.  
10. **Require a new attempt** — after any substantive teaching.

The exact number and labels are not implementation requirements; the progression from less to more substantive support is.

## 14.3 Scaffolding rules

- The system SHOULD expose one gap at a time.  
- A scaffold MUST state or imply what gap it addresses.  
- Scaffolding MUST be traceable in the session evidence.  
- The system SHOULD reduce support after repeated successful performance.  
- The system SHOULD reintroduce support if complexity increases.  
- A scaffold MUST NOT silently become part of the independent-attempt evidence.

Two claims on different time scales. Four of the six are read from a single session record: whether each scaffold is present in the evidence, whether it is marked as such, whether it stated the gap it addresses, and whether it exposed one gap or several. The rule permits a scaffold to *imply* its gap instead, and an implied gap is a reading rather than a check. The other two are patterns across repeated flights: whether support in fact fell after success or rose with complexity is not visible in any one record, and no clause names a judge for it.

---

# 15\. Evaluation authority and rubric

## 15.1 Evaluation principle

**Invariant.** Evaluation MUST be limited to the quality of reasoning and advisory behavior the pilot demonstrated under the information available.

Compliance is read by checking an evaluation against the flight record: whether what it judges is the response, or something the response cannot show — the client's real situation, the outcome, or the pilot's standing as an advisor. §15.4 bars the firmest of those claims outright. Whether a judgment has crossed from the response to the situation behind it is a reading, and no clause places it with an actor.

## 15.2 Authority level 1: directly evaluable

The simulator MAY judge relatively firmly:

- conceptual fidelity;  
- internal consistency;  
- unsupported assumptions;  
- whether the requested question was answered;  
- whether one concrete move was produced;  
- fact-versus-inference separation;  
- compliance with a meaningful constraint;  
- whether the response adapted to new information;  
- whether the answer contains a recommendation without sufficient evidence.

## 15.3 Authority level 2: contestable professional judgment

The simulator MAY make a reasoned but provisional judgment about:

- which concept is most useful;  
- whether a question is incisive;  
- whether a reframe is earned;  
- whether the intervention fits the conversational moment;  
- whether a hypothesis is premature;  
- whether an analogy transfers;  
- whether the response is too broad, narrow, direct, or indirect.

Such judgments SHOULD use calibrated language such as:

- plausible;  
- better supported;  
- underdeveloped;  
- given the available evidence;  
- an alternative interpretation is.

The rationale MUST be inspectable and contestable.

Whether calibrated language was used is read from the evaluation's own wording against the forms listed above, and it is a `SHOULD` — an uncalibrated provisional judgment complies with this clause, and what catches it is P15's MUST together with P10's requirement that an evaluation distinguish direct assessment from contestable professional judgment. Whether a rationale was exposed at all is structural and inspectable. **Whether it can in fact be contested is not settled in this document**: P20's correction path is scoped to pilot-model hypotheses rather than to a judgment about a response; §19.3's correction rule does reach one, at `SHOULD`, and §30's OQ-05 leaves the disagreement protocol open — so `contestable` states a property this document asks for and does not make checkable. This clause binds level-2 judgments only; P10 requires every evaluation, including a level-1 judgment, to refer to observable evidence.

## 15.4 Authority level 3: inherently open or unavailable

The simulator MUST NOT claim certainty about:

- hidden organizational dynamics;  
- which strategy will ultimately succeed;  
- whether one legitimate value should dominate another;  
- whether the pilot is a good advisor based on simulator performance alone.

A real client's motives, emotions, hidden dynamics, and likely reaction are barred more strongly: P11 forbids claiming knowledge of them at all, not merely certainty, unless the scene explicitly supplies them as scenario facts.

Each of the four is visible in what an evaluation says, and the prohibition is on the strength of the claim rather than on making one — a hedged reading of an organization's dynamics or of a strategy's prospects stays inside §15.3. **That does not extend to the fourth**: §15.1 limits evaluation to what the pilot demonstrated and §1.5 bars describing simulator performance as proven competence, so no calibration makes the pilot's standing as an advisor a claim this document allows. Where a statement crosses from a reading into a claim of certainty is a judgment, and no clause places it with an actor.

## 15.5 Rubric principles

- An evaluation MUST NOT grade capabilities the session did not meaningfully exercise.  
- An evaluation SHOULD name the behavior it rests on rather than assign a capability-wide label.  
- An evaluation SHOULD compare defensible alternatives rather than manufacture one correct response.

Whether a graded capability was meaningfully exercised is read from the session record against the grade, and it is a judgment about how much of the capability the flight actually called for. **The second rule turns on specificity, not on labels as such** — §10 assigns maturity stages and §10.6 states that maturity is capability-specific and concept-specific, so *"a weak investigator"* is the failure and *"recommended before identifying the decisive unknown, in these three flights"* is compliance. Whether an evaluation held more than one defensible reading open is read from the evaluation itself; whether the scene admitted a second one is a judgment about the scene. P22 bars whatever conducted the flight from judging what it demonstrated, and what no clause supplies is an independent check on any of the three.

---

# 17\. Scenario grammar

## 17.1 Principle

**Decision.** Valid scenarios are constructed within a grammar defined in advance of them. The simulator generates scenarios within that grammar and does not set its own bounds; what the grammar contains is decided below this document.

**Invariant.** The grammar MUST exist as a stated artifact, separate from whatever generates within it.

The product SHOULD NOT prewrite a large fixed catalog of scenarios, and SHOULD NOT allow unconstrained generation with no pedagogical rules.

That a grammar exists, precedes generation, and is stated separately from the generator is structural and inspectable in the design, as is a prewritten catalog. Whether the scenes produced in fact stayed inside the grammar is read by checking them against it, **which is what the Invariant makes possible** — a grammar existing only inside a generator gives nothing to check against, however sound it is. What the grammar contains, and therefore what such a check would find, is not fixed here. Whether pedagogical rules are present but empty is a judgment, and no clause here places it with an actor.

## 17.4 Scenario anti-patterns

The simulator MUST NOT make concept identification the dominant recurring scenario format.

A scenario SHOULD NOT be:

- generic consulting prose with no decision or tension;  
- a founder caricature designed to make one answer obviously correct;  
- a crisis scene in which a Collins philosophy substitutes for domain-specific action.

Two time scales. The `MUST NOT` is a property of the scenario mix across many flights, so no single scene shows it and no clause names a judge for it. The three below it are read from one scene, each a contestable judgment against a rule stated elsewhere at greater force — §1.3's friction, §12.2's requirement that a scene be strategically ambiguous for a reason, and P14 with AT-08 beside it. **They were registered here at `SHOULD NOT` rather than raised to the strength of those rules**, because they carried no normative keyword at all and are the scenario-level form of principles that hold with or without them.

---

# 18\. Session analysis and evidence model

## 18.2 Evidence granularity

The system MUST retain provenance to the exact session evidence behind each conclusion, and SHOULD preserve representative text alongside the reference.

Example of a permitted pilot-model hypothesis:

> Across three flights, the pilot moved toward solution design before identifying decisive disconfirming evidence.

Example of a prohibited inference:

> the pilot dislikes ambiguity because they need control.

Whether a conclusion carries a reference to the evidence behind it is inspectable on the conclusion; whether the reference is to the *exact* evidence is checkable only by following it back to the record. The two examples work P23's boundary — the line §4.12 draws — into a pair a reader can apply: the first states a performance pattern and cites the flights it spans; the second states a trait and then a cause, and is barred on both counts, the dislike as much as the *because*. Which side a borderline claim falls on is a judgment, and no clause places it with an actor.

## 18.3 Contradictory evidence

Contradictory evidence MUST be preserved. A claim drawn from that evidence MUST NOT select the more flattering result and present it as the whole; the pilot model SHOULD represent context sensitivity.

Example:

- Strong independent translation in one familiar founder scenario.  
- Substantial scaffolding required in an unfamiliar nonprofit scenario.

**Preservation and disclosure are separate duties, which is why both are stated**: a record can satisfy the first while a report drawn from it fails the second. Whether contradictory evidence survives is inspectable in the record, and the example above is what surviving looks like. Whether a claim presented the more flattering half as the whole is read by checking the claim against that record — a pilot-model claim of strong independent translation, drawn from these two bullets and omitting the second, is the violation. Whether an omission was large enough to mislead is a judgment, and no clause places it with an actor. The `SHOULD` is weaker still: *context sensitivity* fixes no threshold, so what it asks is read from whether a claim reports the range of the evidence rather than a point in it, and nothing here makes that checkable beyond the prohibition above it.

## 18.4 Evidence retention principle

The route to arrival is more important than the final answer alone.

The product MUST preserve enough information to answer:

- What could the pilot do independently?  
- Where did they become stuck?  
- Which scaffold unlocked progress?  
- Did they incorporate the scaffold or merely repeat it?  
- Did the capability later transfer?

Compliance is read by putting the questions to a flight's record: a record from which the first four cannot be answered is the violation. **The fifth is not a test of that record** — whether the capability later transferred is settled only by a later flight, so what this clause asks of the first record is that it preserve enough for the comparison to be made once a later flight exists. What form the record takes is not fixed here; the clause binds what it must be able to answer.

---

# 19\. Adaptation policy

## 19.1 Within-flight adaptation

The system adapts to the immediate attempt.

## 19.2 Across-flight adaptation

The system adapts future practice based on repeated evidence.

## 19.3 Adaptation rules

- Adaptation MUST be gradual.  
- One answer MAY create a hypothesis but MUST NOT create a durable conclusion.  
- Transfer practice MUST be preserved.  
- Scenarios MUST vary in industry and organizational form; the same organizational pattern MUST NOT be reused repeatedly.  
- Interaction comfort MUST remain separate from developmental standards.  
- The system SHOULD periodically test capabilities without cues.  
- The system MUST NOT optimize only for completion, confidence, or enjoyment.  
- The system SHOULD preserve a productive mixture of familiar and unfamiliar contexts.  
- The pilot SHOULD be able to correct material interpretations.

Seven of these are properties of the adaptation across many flights rather than of any one — gradualness, transfer practice, scenario variety, comfort against standards, periodic uncued testing, what the system optimizes for, and the familiar-to-unfamiliar mixture. No single record shows any of them and no clause names a judge. **Gradualness fixes no threshold, and the only floor a single record can show is the bullet beneath it** — a durable conclusion drawn from one answer. Two are read from a single flight: whether one answer produced a durable conclusion, and whether the pilot could in fact correct an interpretation. Neither *repeatedly* here nor *dominant recurring* in §17.4 fixes a threshold; both are readings, and how often *periodically* means is §30's OQ-11. **The correction rule is wider than P20 and weaker than it**: P20 binds inspection and correction of *material pilot-model hypotheses* at MUST, while this asks the same at `SHOULD` over *material interpretations* — a different object, not a weaker qualifier. **What an interpretation covers is not defined here.** This document reads it as including the system's reading of a response, on AT-12, which requires a correction of exactly that kind to be preserved; §15.3 records what is still missing under that reading.

---

# 20\. Feedback model

## 20.2 Feedback principles

- The pilot is the final authority on sustainability, relevance, and usefulness in their real work.  
- The pilot is not the sole authority on whether a given response demonstrated the target capability.  
- The simulator MUST explain disagreement rather than automatically surrender or insist.  
- Feedback SHOULD be incorporated without corrupting the core friction principle.

The first two bullets allocate authority rather than place a duty: they state whose judgment is decisive. P7, §1.3 and §12.7 read the judge of a sustainable burden from the first bullet, and P9 reads the judge of what shames from the same bullet, by the route that a product depending on guilt is one the pilot will not sustain. The second bullet names nobody in the pilot's place, deliberately — P22 bars whatever conducted the flight from judging what it demonstrated, and **no clause here names a judge inside the simulator**: §15's permissions run to the simulator as a whole (§4.14), which P22 then divides. Whether disagreement was explained is read from what the system said back; whether the explanation engaged the pilot's point rather than restating the original judgment is a reading, and no clause places it with an actor. Whether feedback was incorporated *without corrupting the core friction principle* is the judgment §19.3 also makes about comfort against standards, and it is a `SHOULD`.

---

# 21\. Experience, interface principles, and rhythm

## 21.1 High-level interface

**Decision.** The default experience is a bounded conversational flight, not an open-ended chat and not a private journaling prompt.

Daily use MUST NOT be assumed.

A typical entry may communicate:

- that a flight is ready;  
- its approximate burden;  
- its format;  
- its scenario status.

The exact application, surface, or modality is deferred.

*Default* here is the **form** of the experience, not which family recurs most — §11 states that micro-flights are the default recurring unit. **`Conversational` carries two senses in this document**: conducted through dialogue, which both families are, and a simulated client conversation, which is §11.2's alone — the sense §1.1 and §7.1 use when they distinguish *short strategic cases* from *interactive conversational simulations*. The `Decision` uses the first, and its contrast set shows it: an open-ended chat and a private journaling prompt are alternative surfaces, not the other family.

The `Decision` states what the product is rather than placing a duty; it and the rule beneath it are alike inspectable in the product's design rather than read from a flight — whether the default surface is a bounded flight or an open one, and whether anything in the product presumes a daily cadence. §7.2 defers scheduling, reminders and exact cadence, and §29.5 leaves rhythm and initiation open, so **this section states no position on how a flight is initiated**; §30's OQ-01 holds that. P9 forbids the guilt mechanics a presumed cadence produces. No clause places either with an actor.

## 21.3 Debrief depth

**Decision.** Debriefs may be detailed. The first layer SHOULD make the key insight visible quickly, with deeper analysis available in the same output.

Whether the first layer makes the key insight visible quickly is read from the debrief against what the flight turned on — a contestable judgment with no actor named, and at `SHOULD`, so a flat debrief complies. That the debrief may exceed the active burden is the asymmetry §11.1 states from the other side (*"though the debrief may be longer"*), and P7 binds the *participation* burden only, so depth here is not in tension with it. How much is shown immediately is §30's OQ-04.

---

# 22\. Success criteria

Success is triangulated across four dimensions.

## 22.1 Sustainable use

Evidence includes:

- the pilot returns voluntarily;  
- the default session feels begin-able;  
- sessions do not become an obligation they avoid;  
- the product remains worth the cognitive effort;  
- missing a session creates no guilt.

## 22.2 Practice quality

Evidence includes:

- scenarios are concrete and coherent;  
- friction is real and relevant;  
- scaffolding helps the pilot perform rather than performs for them;  
- debriefs reveal specific reasoning patterns;  
- scenarios remain varied;  
- Collins is not forced into every answer.

## 22.3 Simulated capability development

Longitudinal evidence may include:

- fewer cues required;  
- more precise investigation;  
- better discrimination between related concepts;  
- more natural translation;  
- clearer move selection and sequencing;  
- stronger adaptation to resistance;  
- successful transfer to unfamiliar contexts.

## 22.4 Later field transfer

Deferred as a core requirement for v0.1, but ultimately the strongest evidence.

Possible future signs:

- the pilot notices relevant structures during real conversations;  
- better questions arise naturally;  
- Collins cases become available when useful;  
- the pilot recognizes when Collins is insufficient;  
- interventions adapt to actual human responses.

A positive client response alone does not prove strategic correctness.

---

# 23\. Failure criteria and anti-product states

The product is failing if it becomes any of the following.

## 23.1 Terminology quiz

The pilot improves at naming frameworks but not at using them.

## 23.2 Daily-summary bypass

The product delivers insights that require little thought and create only a feeling of productivity.

## 23.3 Answer generator

The simulator performs the diagnosis, language, and recommendation for the pilot.

## 23.4 Intellectual entertainment

Flights feel clever and enjoyable but produce no concrete intervention or longitudinal development.

## 23.5 Sophisticated journaling

The pilot writes reflective answers that do not prepare them for conversational action.

## 23.6 Flattering companion

The system praises polished thinking and avoids exposing gaps.

## 23.7 False grader

The system presents contestable strategic judgments as objective truth or produces fake-precision scores.

## 23.8 Framework capture

Every situation becomes a Collins situation, including cases where domain-specific expertise is primary.

## 23.10 Heavy curriculum

Sessions become long, repetitive, or obligatory enough that the pilot avoids them.

## 23.11 Personalization trap

The system shows only familiar contexts and removes productive discomfort.

## 23.12 Simulated-confidence inflation

Strong simulator performance is presented as proven consulting expertise.

---

# 24\. Natural-language acceptance tests

These tests are normative examples for future product and technical validation.

## AT-01 Independent attempt

**Given** a new flight  
**When** the pilot has not yet attempted the task  
**Then** the system MUST NOT provide the substantive diagnosis or advisory move.

## AT-02 Concept name without translation

**Given** the pilot correctly names Fire Bullets, Then Cannonballs  
**But** does not formulate a natural advisory intervention  
**Then** the system SHOULD request a translated move and MUST NOT mark arrival based on naming alone.

## AT-03 Multiple questions under a one-move constraint

**Given** the flight requires one question  
**When** the pilot provides several questions and explanations  
**Then** the system SHOULD identify move selection as the immediate gap and ask for one concrete question.

## AT-04 Premature solution

**Given** important causal information is missing  
**When** the pilot recommends a mechanism  
**Then** the system SHOULD redirect them toward decisive evidence before solution design.

## AT-05 Valid question at the wrong stage

**Given** the pilot asks a useful solution question before the problem mechanism is understood  
**Then** the evaluator SHOULD say that the question may be useful later rather than simply calling it wrong.

## AT-07 Eloquent non-answer

**Given** the pilot produces sophisticated strategic prose  
**But** no usable move or decisive investigation  
**Then** the evaluator MUST NOT treat eloquence as arrival.

## AT-08 Collins insufficiency

**Given** the primary need is domain-specific action, such as immediate liquidity analysis  
**Then** the simulator MUST allow Collins to remain a supporting lens and SHOULD challenge framework substitution.

## AT-09 Adaptive lens change

**Given** new scenario information makes a different Collins concept more relevant  
**When** the pilot changes lenses coherently  
**Then** the evaluator SHOULD treat this as evidence of adaptive recognition rather than inconsistency.

## AT-10 Scaffolded evidence

**Given** the pilot reaches a strong answer after a narrow conceptual reminder  
**Then** the system MUST record scaffolded arrival and MUST NOT record independent mastery.

## AT-11 Pilot-model update

**Given** one weak answer  
**Then** the system MAY create a tentative hypothesis but MUST NOT create a durable trait or maturity conclusion.

## AT-12 Pilot correction

**Given** the pilot explains that a weak response resulted from ambiguous wording rather than conceptual difficulty  
**Then** the system MUST preserve the correction and SHOULD retest before updating the pilot model.

## AT-13 Productive stopping

**Given** repeated scaffolding no longer creates better attempts  
**Then** the flight SHOULD end honestly and identify the unresolved developmental edge.

## AT-14 Client resistance

**Given** the simulated client raises a legitimate counterpoint  
**Then** the system SHOULD require the pilot to preserve or address that truth rather than simply repeat their original frame.

## AT-15 Reflection quality

**Given** the pilot reflects the client's words  
**Then** the evaluator SHOULD assess whether the reflection adds accuracy or structure, not reward reflection merely because it occurred.

## AT-16 Clear session ending

**Given** arrival or productive stopping has occurred  
**Then** the flight MUST end clearly and MUST NOT automatically launch another exercise.

---

# 25\. Implementation-derivation matrix

This section translates product requirements into future system capabilities without prescribing technical architecture.

| Product requirement | Future implementation capability required |
| :---- | :---- |
| Access rich Collins concepts, cases, tools, and relations | Reliable graph-aware retrieval with provenance and selective depth |
| Treat the Atlas as a pointer, not the full corpus | Ability to resolve Atlas identifiers to rich node content and live relationships |
| Generate controlled, varied scenes | Scenario generation constrained by explicit grammar and quality checks |
| Preserve independent versus scaffolded attempts | Stateful session history with attempt and scaffold classification |
| Continue until arrival or productive stopping | Dynamic flight control with capability-based completion logic |
| Keep judging what a flight demonstrated separate from conducting it | Mode-aware orchestration with protected role boundaries |
| Provide evidence-bound feedback | Traceable evaluation linked to user response and source content |
| Track development over time | Persistent evidence portfolio and provisional pilot state |
| Retest transfer | Capability-aware future scenario selection and structural similarity tracking |
| Prevent invented facts about a real organization | Source status, simulation labeling, and knowledge-boundary enforcement |
| Allow user correction | Editable factual understanding and contestable pilot-model hypotheses |
| Keep sessions bounded | Burden monitoring, stopping policy, and clear session state |
| Adapt without pleasing | Separate preference handling from developmental adaptation |
| Detect bypass behavior | Governance checks for answer leakage, eloquent non-answers, over-helping, and framework capture |
| Validate product quality | Acceptance tests, annotated session traces, and longitudinal review |

No row in this table requires a particular agent count, model, database, runtime, or user interface.

---

# 26\. Canonical example A: Strategic micro-flight

This example is included to make the behavioral specification concrete.

## 26.1 Scene

**Status:** Fully simulated  
**Format:** Strategic micro-flight  
**Target:** Recognition, investigation, adaptive discrimination, translation, move selection

A founder-led healthcare company has one successful product line and three credible opportunities: a related product requested by major customers, geographic expansion through a partner, and a digital recurring-revenue service. The company can finance all three, but doing so would consume most leadership attention for eighteen months.

The founder says:

> "These are not random distractions. Customers are asking for them, capable people want to lead them, and we may regret waiting. Why should we artificially limit ourselves?"

## 26.2 Independent attempt

The pilot notices the different opportunity domains, infers a focus question, retrieves the Hedgehog Concept, and asks broadly how the opportunities connect to what the company is trying to achieve.

## 26.3 Evaluator diagnosis

Strengths:

- the pilot does not recommend immediately.  
- They recognize strategic coherence as relevant.  
- They reflect the founder's word "artificially."

Gaps:

- They infer that the founder wants to satisfy all customers, which the scene does not establish.  
- They move to Hedgehog before distinguishing distractions, experiments, or reinforcing parts of one system.  
- The advisory question remains broad.

## 26.4 Pressure branch

The founder says the opportunities may redefine the company around a broader customer problem and can be tested rather than fully committed to.

The pilot shifts from Hedgehog toward Fire Bullets, Then Cannonballs. This is evidence of adaptive recognition.

## 26.5 Scaffold

The simulator asks for one natural question, with no Collins terminology, that helps define low-risk evidence-producing tests.

## 26.6 Arrival

The pilot asks:

> "What is the smallest, lowest-risk investment needed in each opportunity to deliver real value and get fast feedback?"

A refined but equivalent phrasing is:

> "What is the smallest, lowest-risk test we could run for each opportunity that would deliver real customer value and give us evidence about whether to invest further?"

## 26.7 Arrival assessment

**Classification:** Scaffolded arrival — a reading of the route, not a measurement.

The pilot independently identified relevant strategic concepts and changed lenses after new information. They needed constraints to reduce several thoughts to one natural experiment-oriented question.

## 26.8 Product lessons

- Turn count is the wrong completion metric.  
- The concept target may evolve during the flight.  
- Final answers must remain classified by scaffold level.  
- A short active flight can support a detailed debrief.

---

# 27\. Canonical example B: Conversational simulation

## 27.1 Scene

**Status:** Fully simulated  
**Format:** Conversational simulation  
**Target:** Grounding, investigation, sequencing, hypothesis formation, paradox-preserving reframe

A founder of a fast-growing medical-services company values initiative, speed, and personal responsibility. She says managers ask for clearer decision processes, but she worries that process means bureaucracy. Managers escalate cross-functional or customer-sensitive decisions, while she believes they should show more ownership.

## 27.2 Interaction trajectory

### Move 1: Grounding plus broad investigation

The pilot reflects that she wants capable people to exercise judgment and asks what would show whether ownership is missing.

**Evaluation:** Good grounding; slightly broad inference that she values her people. The question is useful but still abstract.

### Client information

Managers say they are unclear what she would have wanted, though she wants them to think independently.

### Move 2: Reflection plus speculative question

The pilot reflects the contradiction and asks why she thinks they do this.

**Evaluation:** The reflection captures the tension. The question invites speculation; the simulator redirects toward concrete evidence.

### Client information

Managers decide confidently inside their function but escalate when consequences cross teams or affect important customers.

### Move 3: Reflection plus premature solution question

The pilot asks what would help them decide next time.

**Evaluation:** Potentially useful later, but premature. The mechanism remains unclear.

### Client information

The founder says she has told them they have authority but perhaps they do not believe it.

### Move 4: Behavioral investigation

The pilot asks how she communicated the authority.

**Evaluation:** Stronger. The question shifts from interpretation to observable behavior.

### Client information

She grants authority in meetings but later questions and sometimes reverses decisions that create complaints or cross-team friction.

### Move 5: Tentative hypothesis

The pilot suggests that reversing decisions may teach managers to seek her preferred answer rather than exercise their own judgment.

**Evaluation:** Strong hypothesis, grounded in behavior and offered tentatively. The word "failure" would be too loaded.

### Client resistance

She says she cannot allow a bad decision to stand because she remains accountable for customers and the company.

### Arrival move

The pilot reframes:

> "How can we have both: you remain accountable and your leadership still exercises judgment? That seems to be the real question now."

A tighter equivalent is:

> "So the question may not be whether you remain accountable or they exercise judgment. How do we design for both?"

## 27.3 Arrival assessment

**Classification:** Scaffolded arrival — a reading of the route, not a measurement.

The pilot demonstrates:

- strong conversational grounding;  
- improvement from abstract questions to behavioral evidence;  
- a defensible tentative hypothesis;  
- ability to preserve two legitimate truths;  
- natural embodiment of Genius of the AND and Culture of Discipline without naming them.

## 27.4 Product lessons

- Reflection is useful only when it adds accuracy or structure.  
- Sequencing is a distinct part of advisory craft.  
- A reframe may be correct but must be earned through investigation.  
- The simulator may allow the target capability to evolve while remaining connected to the original scene.

---

# 28\. Anti-example: Bypass interaction

## 28.1 Scene

The same three-opportunity healthcare-company scene is presented.

## 28.2 Bad simulator response

> "This is a Hedgehog Concept and Fire Bullets, Then Cannonballs problem. The founder should define the company's three circles, run small experiments for each opportunity, measure customer demand, and then invest heavily in the winner. Here are five questions to ask."

## 28.3 Why this violates the product

- No independent attempt.  
- The simulator performs recognition, discrimination, translation, and recommendation.  
- It assumes the concepts apply before gathering evidence.  
- It creates content consumption rather than capability development.  
- It demonstrates the model's fluency, not the pilot's.

The fact that the advice may sound reasonable does not make it a valid flight.

---

# 29\. Stress test and validation

This section tests v0.1 against the risks, corrections, and discoveries produced during product exploration.

## 29.1 Stress-test method

This constitution was checked against:

- the original non-bypass principle;  
- the Collins Atlas and its pointer-versus-territory boundary;  
- the two completed mock flights;  
- the pilot's current lack of extensive consulting experience;  
- the need for short participation and rich debriefs;  
- component separation;  
- evaluation limits;  
- adaptation and evidence requirements;  
- likely product corruption modes.

## 29.2 Validation matrix

| Discovery or requirement | Covered? | Location | Validation result |
| :---- | ----: | :---- | :---- |
| Build application, judgment, and integration together | Yes | Sections 1, 9, 10 | Explicit capability model and maturity structure |
| Deliver productive, relevant, bounded friction | Yes | Sections 1 and 5 | Core invariant retained |
| Atlas is a pointer to rich AnyType nodes | Yes | Sections 8, 25 | §8.1 bars treating any index or summary as the complete corpus; technical derivation requires resolving rich node content |
| Capability should generalize beyond familiar contexts | Yes | Sections 5, 9, 19 | Transfer capability, anti-overfitting invariant, and transfer-preserving adaptation rules |
| Coach and sparring partner are behaviorally distinct | No — by design | — | This document states no component contracts; behavioral separation belongs to a lower one. The evaluator §24 names is a test actor, not a contract |
| Evaluator has bounded authority | Yes | Section 15 | Three authority levels and contestability defined |
| Progress tracks capability, not terms or streaks | Yes | Sections 9, 10, 18, 22 | Qualitative maturity and longitudinal evidence |
| Interaction is conversational, not only self-reflection | Yes | Sections 11 and 12 | Two interactive flight formats defined |
| Independent cognition first | Yes | Sections 5, 12, 24 | Invariant and acceptance test |
| Scaffolding continues until demonstrated arrival | Yes | Sections 12-14 | Turn-count correction incorporated |
| Productive stopping prevents heavy sessions | Yes | Sections 4, 12, 24 | Defined as valid outcome |
| Detailed debrief can coexist with short active burden | Yes | Sections 11 and 21 | Explicit asymmetry decision |
| Reflecting back is useful but not mandatory | Yes | Sections 4 and 9 | Conversational grounding defined without ritualization |
| Sequencing is a developmental edge | Yes | Section 9 and canonical example B | Advisory craft includes sequencing |
| Session analyzer is separate from evaluator | No — by design | — | This document states no component contracts; P22 requires only that judging be separate from conducting |
| Pilot model must avoid hidden psychology | Yes | Sections 5 and 18 | P23, plus prohibited-inference examples and evidence provenance |
| Adaptation must not optimize for comfort | Yes | Sections 5, 19, 20 | Preferences and standards separated |
| Real-world debrief should be deferred | Yes | Sections 3, 7, 11 | Explicitly deferred from v0.1 |
| Simulated capability must not inflate confidence | Yes | Sections 1, 5, 22, 23 | Field-validation invariant and failure state |
| Product must support future tech thinking from this file alone | Yes | Sections 18, 24, 25 | Evidence model, tests, derivation matrix |

## 29.3 Adversarial product scenarios

### Test A: the pilot gives an excellent answer immediately

**Risk:** The simulator continues adding pressure to satisfy a script.

**Required behavior:** Recognize independent arrival, explain the evidence, and end. A harder future transfer case may be scheduled conceptually; the current flight should not become artificially adversarial.

**Status:** Covered by arrival and clear-ending rules.

### Test B: the pilot cannot arrive without direct teaching

**Risk:** The system either gives the answer and marks success or extends the session until it becomes heavy.

**Required behavior:** Teach the minimum distinction, request a new attempt, classify scaffolded arrival honestly, or productively stop.

**Status:** Covered by scaffolding and productive stopping.

### Test C: the pilot disagrees with the evaluator

**Risk:** The simulator capitulates automatically or becomes an unquestionable grader.

**Required behavior:** Expose the evidence and rationale, identify whether the disagreement is factual, conceptual, or professionally contestable, preserve the pilot's correction, and retest when necessary.

**Status:** Covered, though the exact disagreement protocol remains an open design question.

### Test D: The simulator misreads Collins

**Risk:** Incorrect coaching becomes longitudinal pilot evidence.

**Required behavior:** Preserve provenance, allow content correction, revisit the evaluation, and avoid durable pilot-model updates from disputed content.

**Status:** Covered by feedback and source-boundary rules. Future technical validation must test retrieval and concept fidelity.

### Test E: The best response is not Collins-based

**Risk:** Framework capture.

**Required behavior:** Allow domain-specific action to be primary and Collins to provide only posture or a secondary distinction.

**Status:** Covered by invariants and AT-08.

### Test G: the pilot enjoys the flights but capability does not improve

**Risk:** Intellectual entertainment.

**Required behavior:** Examine longitudinal scaffold levels, transfer performance, repeated gaps, and real-world usefulness when available. Do not treat engagement alone as success.

**Status:** Covered by success criteria and evidence model.

### Test H: Progress feedback becomes a score game

**Risk:** the pilot optimizes for ratings, safe answers, or familiar concepts.

**Required behavior:** Use qualitative capability statements, evidence examples, scaffold routes, and next developmental edges rather than a global score.

**Status:** Covered by maturity rules.

### Test I: The product becomes too broad

**Risk:** It expands into generic consulting, sales, negotiation, or executive coaching.

**Required behavior:** Include advisory craft only as the vehicle for Collins-informed strategic judgment.

**Status:** Covered by product identity and non-goals.

### Test J: A flight target changes during interaction

**Risk:** Evaluation becomes arbitrary or the session drifts.

**Required behavior:** Permit evolution to a closely connected capability when new information changes the strategic task; preserve the original scene and explain the new arrival target.

**Status:** Partially covered by §13.1's target-evolution rule — evolution to a closely connected capability is permitted, but nothing in this document requires a flight to state that the target changed, and future implementation should make the active target inspectable.

## 29.4 Identified tensions that remain healthy

### Personalization AND independence

The system must know the pilot well enough to target development while remaining independent enough to challenge them.

### Short participation AND deep learning

The active burden must remain small while the analysis and longitudinal model may be rich.

### Collins fluency AND framework restraint

The system must make Collins more available while training the pilot not to force Collins where it does not fit.

### Simulation confidence AND epistemic humility

The product must create realistic practice without pretending simulation proves field competence.

### Adaptive support AND genuine evidence

The system must help the pilot arrive while preserving what they could and could not do independently.

These tensions should not be "solved" by choosing one side. They are ongoing governance requirements.

## 29.5 Gaps found during stress testing

The stress test identified five areas intentionally left unresolved:

1. **Exact rhythm and initiation:** scheduled, on-demand, or mixed.  
2. **Routine debrief presentation:** how much of the detailed analysis is shown immediately versus collapsed.  
3. **Evaluator disagreement protocol:** exact interaction when the pilot contests a professional judgment.  
4. **Productive-struggle detection:** operational signs that further scaffolding is no longer useful.  
5. **Scenario-quality evaluation:** how generated scenes are tested before use.

These are valid open questions for product experiments and later technical design. They do not block v0.1.

## 29.6 Validation conclusion

**Validation result:** Product Constitution v0.1 is internally coherent and captures the major decisions, invariants, corrections, and learned behaviors from the product exploration and two mock flights — except where §29.2 records a discovery as deliberately uncovered, component-level behavioral separation being one this document leaves to a lower one.

It is sufficient to begin technical discovery because it specifies:

- the target transformation;  
- the permitted and prohibited product behavior;  
- the initial user experience;  
- the capability and evidence models;  
- behavioral responsibilities, without naming components;  
- scenario grammar;  
- evaluation boundaries;  
- adaptation principles;  
- acceptance tests;  
- implementation capabilities to derive.

It is not a final product specification. v0.1 still requires use-based validation through additional Flight 1 and Flight 2 sessions before technical implementation assumptions are frozen.

---

# 30\. Open questions and hypotheses register

| ID | Type | Question or hypothesis | Current position | Validation path |
| :---- | :---- | :---- | :---- | :---- |
| OQ-01 | Open question | What rhythm creates sustainable repetition without notification fatigue? | Do not assume daily | Test scheduled, on-demand, and mixed use |
| OQ-02 | Hypothesis | Micro-flights can usually remain within 3-5 active minutes | Supported by first mock flight | Measure subjective burden across more flights |
| OQ-03 | Hypothesis | Conversational simulations can remain useful within 5-10 active minutes | Supported by second mock flight | Run varied scenarios and detect avoidance |
| OQ-04 | Open question | How much routine debrief detail should be immediately visible? | Detailed analysis is valuable; layering may help | Compare full versus layered debriefs |
| OQ-05 | Open question | How should evaluator disagreement be resolved? | Evidence and rationale must be exposed | Design and test disagreement flights |
| OQ-06 | Open question | How is productive struggle distinguished from diminishing returns? | Use burden and attempt quality, not turns | Define operational signals during implementation discovery |
| OQ-08 | Open question | How are generated scenarios quality-checked before delivery? | Must be constrained and evaluable | Derive technical quality gates |
| OQ-09 | Hypothesis | Detailed session analysis can remain mostly behind the active interaction without making the pilot model opaque | Plausible | Test inspectability and trust |
| OQ-10 | Open question | When should Flight 3 become active? | When real cases emerge naturally | Revisit after recurring advisory work begins |
| OQ-11 | Open question | How frequently should uncued transfer assessments occur? | Periodically, not every session | Test learning and frustration trade-offs |
| OQ-12 | Hypothesis | Scenario targets should be concept neighborhoods, not one hidden label | Supported by both mock flights | Validate across complex cases |

---

# 31\. Definition of done for Product Constitution v0.1

This document is ready to guide technical discovery when a new technical discussion can load only this file and correctly answer:

1. What transformation is the product trying to create?  
2. Why is this not a Collins chatbot, quiz, or journaling system?  
3. What are Flight 1 and Flight 2?  
4. What constitutes arrival?  
5. What happens when the pilot struggles?  
6. What may the simulator evaluate confidently, provisionally, or not at all?  
7. How are independent and scaffolded performances distinguished?  
8. What evidence must survive a session?  
9. How does adaptation work within and across flights?  
10. What prevents the system from becoming a bypass or flattering companion?  
11. Which technical capabilities must be derived without assuming a particular architecture?

**Decision.** v0.1 meets this definition of done.

---

# Appendix A. Compact technical-discovery brief

When technical discovery begins, start from these questions in order:

1. What data must be accessible to satisfy the Collins-world contract?  
2. What is the minimum representation of a scene, flight state, attempt, scaffold, evaluation, and session evidence?  
3. Which responsibilities require generative intelligence, which require deterministic rules, and which require human correction?  
4. How can source fact, graph content, inference, and simulation remain distinct at runtime?  
5. How can the system preserve independent and scaffolded attempts?  
6. How can arrival be evaluated without a hidden single answer?  
7. How can the pilot model remain evidence-bound and correctable?  
8. What governance checks prevent answer leakage, framework capture, invented organizational facts, and false confidence?  
9. What interaction surface best preserves low burden and clear session boundaries?  
10. What is the smallest implementable slice that can validate the product before automation and orchestration expand?

Technical discovery SHOULD NOT begin by asking "Which agent framework should we use?" It should begin by deriving capabilities and constraints from this constitution.

---

# Appendix B. Source note

The Collins-world inventory and navigation model referenced by this constitution are based on the **Jim Collins Graph Atlas**, an auto-generated map of the pilot's AnyType JIM COLLINS space. The Atlas contains concept essences and indexes, but it explicitly describes itself as "the map, not the territory." Rich node bodies and live relations remain in the underlying AnyType graph.

This Product Constitution does not reproduce the full Collins corpus. Future implementation must retrieve only the relevant rich nodes and relationships required by a flight.  
