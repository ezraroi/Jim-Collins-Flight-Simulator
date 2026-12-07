# Product Constitution texts for the roles

**Version:** 0.1 **Date:** 7 December 2026 **Owner:** Roi
**Copied from:** Product Constitution v1.0
**Status:** First version. The sections below are verbatim copies of the Product Constitution's; nothing in them is reworded. When a copied section changes in the Product Constitution, it is copied here again, as a new version of this file.
**Kind:** An authored artifact (MVP §12). The Role Input Contracts load from it the capability text — the section of PC §9 for a flight's aim, one for each aim the Practice Selection Strategy can draw (PS-05) — the flight-format text, PC §11.2, and the scaffold-ladder text, PC §14.2 and §14.3 (`INPUT_ARTIFACT_SOURCES` in `role-input-contract.schema.ts`). It stands alone, so that no role's context is read from `docs/governance/`, and the MVP has no check that it still matches the Product Constitution (MVP §11, *How the application runs*). Decided jointly with Roi on 7 December 2026 (#89); the scaffold-ladder text joined it for the Runtime (#91).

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
7. Detailed debrief.

### Expected burden

**Hypothesis.** Usually 5-10 minutes of active participation, but governed by productive arrival rather than turns.

### Arrival pattern

A common conversational arrival requires:

- grounded understanding of the client's frame;  
- a defensible strategic interpretation based on available evidence;  
- a usable next move that advances the real conversation.

This pattern is not universal. Each flight defines its target capability.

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
