# Product Constitution texts for the roles

**Version:** 0.2 **Date:** 14 December 2026 **Owner:** Roi
**Copied from:** Product Constitution v1.1
**Status:** First version. The sections below are verbatim copies of the Product Constitution's; nothing in them is reworded. When a copied section changes in the Product Constitution, it is copied here again, as a new version of this file.
**Kind:** An authored artifact (MVP §12). The Role Input Contracts load from it the capability text — the section of PC §9 for a flight's aim, one for each aim the Practice Selection Strategy can draw (PS-05) — the flight-format text, PC §11.2, the scaffold-ladder text, PC §14.2 and §14.3, and the evaluation-authority text, PC §12.8, §13 and §15 (`INPUT_ARTIFACT_SOURCES` in `role-input-contract.schema.ts`). It stands alone, so that no role's context is read from `docs/governance/`, and the MVP has no check that it still matches the Product Constitution (MVP §11, *How the application runs*). Decided jointly with Roi on 7 December 2026 (#89); the scaffold-ladder text joined it for the Runtime (#91), and the evaluation-authority text for the Evaluator (#94). PC §13 has no §13.2, so the copy has none.

---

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
7. Consolidation and detailed debrief.

### Expected burden

**Hypothesis.** Usually 5-10 minutes of active participation, but governed by productive arrival rather than turns.

### Arrival pattern

A common conversational arrival requires:

- grounded understanding of the client's frame;  
- a defensible strategic interpretation based on available evidence;  
- a usable next move that advances the real conversation.

This pattern is not universal. Each flight defines its target capability.

## 12.8 Debrief

The debrief SHOULD include:

- what the pilot demonstrated independently;  
- what improved through scaffolding;  
- the final arrival and why it was defensible;  
- the most important developmental edge;  
- what should be transfer-tested later;  
- confidence and uncertainty.

The flight's Collins concept, with where it lived in the conversation, is shown in the consolidation (§12.10); the debrief still judges how the pilot used Collins ideas (§15.2).

Whether each item is present is read from the debrief itself. Whether what it says is warranted is not this clause's question — P10, P15 and P17 govern that. This list is where a claim about the pilot enters a recorded flight, and it is a `SHOULD`: a debrief omitting the developmental edge complies, and what P20 binds is the case where one does not.

## 13.1 General rule

**Decision.** Arrival is capability-based, not answer-key-based. What it requires varies by flight, with each flight defining its target capability. The target MAY evolve when the scene reveals a closely related developmental need, but the flight MUST NOT drift into coaching unrelated to it.

The simulator asks:

> Has the pilot now demonstrated the target capability under the available information, in their own words, with a defensible advisory move?

Compliance is read by checking an arrival decision against the response it rests on; §13.4 lists the grounds that do not suffice on their own. Whether the capability was demonstrated *sufficiently* is a contestable judgment rather than a bright line, and §4.6 fixes the standard at sufficiency for the current flight, not mastery.

Whether an evolved target stayed *closely related* is the same kind of judgment, read against the original scene. Nothing in this document requires a flight to state that the target changed, so where it is not stated the evolution is not recoverable from the record.

## 13.3 Arrival classification

A completed flight MUST classify the route as:

- **Independent arrival** — target capability demonstrated without scaffolding.  
- **Scaffolded arrival** — target capability demonstrated after one or more scaffolds, from small constraints and gap prompts to direct conceptual distinctions and narrowed alternatives.  
- **Not yet arrived** — the target capability was not demonstrated and the flight ended without forced arrival, on any of §4.7's conditions or because the remaining gap is better tested later (§12.7), whether or not a useful gap was exposed.

These are evidence descriptions, not rewards or grades.

**The classification has two halves and they sit at different levels of §15's authority.** Whether any scaffolding preceded the response is directly evaluable (§15.2): §14.3 requires scaffolding to be traceable in the session evidence, so the independent-against-scaffolded boundary is read from the record. **Whether the target capability was demonstrated sufficiently is a contestable professional judgment** (§15.3), and it is what all three labels turn on — §4.6 fixes the standard at sufficiency for the current flight rather than mastery, and §13.1 says in terms that sufficiency is not a bright line. So §15.3 reaches this classification: the judgment SHOULD use calibrated language, and **its rationale MUST be inspectable and contestable**.

The judgment is made from the flight's own record rather than by whatever conducted the flight (P22). The conducting side must form a working view in order to stop; what P22 governs is the recorded judgment, not that view.

**What is unestablished is finer than these three labels.** Whether scaffold *weight* — as against scaffold count — is reliably recoverable from the record is unsettled, which is why this classification records a route and not a measure of how much support was needed. The MUST requires the classification to be made and assigned; §15.3 is what governs how firmly it may be stated.

## 13.4 Arrival prohibitions

The simulator MUST NOT mark arrival merely because the pilot:

- names the expected Collins concept;  
- agrees with the simulator;  
- writes eloquently;  
- repeats a scaffold in different words;  
- reaches the simulator's preferred phrasing;  
- produces a recommendation unsupported by the scene.

Each of the six is visible in the response. Whether arrival was marked *merely* on one of them is recoverable only where the decision states its ground: P10 requires an evaluation to refer to observable evidence, but articulating why arrival was reached is a SHOULD (§12.6).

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
- whether the answer contains a recommendation without sufficient evidence;  
- whether any scaffolding preceded the response.

## 15.3 Authority level 2: contestable professional judgment

The simulator MAY make a reasoned but provisional judgment about:

- which concept is most useful;  
- whether a question is incisive;  
- whether a reframe is earned;  
- whether the intervention fits the conversational moment;  
- whether a hypothesis is premature;  
- whether an analogy transfers;  
- whether the response is too broad, narrow, direct, or indirect;  
- whether the target capability was demonstrated sufficiently for the flight (§13.3).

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
