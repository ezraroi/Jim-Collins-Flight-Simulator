# Collins grounding policy

**Version:** 0.7 **Date:** 8 December 2026 **Owner:** Roi
**Status:** First version, written before any generated flight. Revised from real flights; every revision is a new version, and each Collins Evidence Bundle records the version it was composed under.
**Kind:** An authored artifact (MVP §12) and a domain definition (SC §19.2). It is the policy SC §6.8 defers to.

**What this file is.** What a substantive Collins claim is, how one flight's Collins Evidence Bundle is composed, how each LLM component grounds a claim in it, and what a component does when the bundle is silent.

**The constraint every rule here follows from.** For each LLM component, the Collins Evidence Bundle it received is the whole of the Collins world, and that bundle is fixed before the component runs (MVP §6). So choosing what goes into a bundle decides what can be claimed in that flight. A Collins dispute after the flight is the one case where a context receives more: the bundle and one entry the pilot picked, fixed before that context starts (CG-27).

**Who receives it.** `compose-bundle.ts` implements Part 2. The Role Contracts of the five LLM components state Parts 3 to 5 for their own role (SC §6.5), and the Context Assembler loads the bundle, and for a Collins dispute the entry the pilot picked (SC §11.4).

**What it leaves to other artifacts.**

- The **shape** of a bundle is the Collins Evidence Bundle schema's (`collins-evidence-bundle.schema.ts`).
- The **text** a bundle is composed from is the product's copy of the Collins graph (`collins/`), whose schema states what the copy does not hold.
- **How** the concept is drawn, and its weights, is the Practice Selection Strategy's (SC §9.1, MVP §7).
- That **no scene depicts a real organization** is the scenario grammar's.

**Citation convention.** `PC` is the Product Constitution, `SC` the System Constitution, `MVP` the MVP Definition. **Force** is the force the source clause carries; *own* marks a rule no source clause states, at the force this policy gives it. A rule with force `MUST NOT` states the condition that is barred.

---

## Part 1. What a substantive Collins claim is

A **substantive Collins claim** is a statement of what the Collins world (PC §8.1) holds: what a concept means, how it works or where it stops, what a case shows, or what a tool asks. A judgment that a pilot used a concept accurately or inaccurately is one, because it rests on what the concept means.

These are not substantive Collins claims:

- naming a concept without saying anything about it;
- a scenario fact, including what the simulated client says about its own organization;
- a pilot hypothesis;
- a simulator inference about the scene, stated as such. An inference about what the Collins world holds is a substantive Collins claim however it is labelled.

The last three are kinds PC P13 names, as the Collins claim is.

---

## Part 2. How a bundle is composed

The name in `code font` is a field of the Collins Evidence Bundle schema.

| ID | Rule | Force | Read from |
|---|---|---|---|
| CG-01 | One concept is drawn for each flight, by the Practice Selection Policy, as code. The Practice Brief names it as its Collins retrieval direction (SC §8.1). | own, MUST | `drawnConceptId` |
| CG-02 | The draw runs over every Concept node that the copy does not mark `Output`. | own, MUST | the copy's `direction` |
| CG-03 | The bundle holds the drawn concept's node, whole. | own, MUST | `entries[]`, role `drawn concept` |
| CG-04 | The bundle holds every tool that operationalizes the drawn concept, whole. | own, MUST | role `operationalizes` |
| CG-05 | The bundle holds, for each concept adjacent to the drawn concept, its *Essence* and *What It Is NOT* sections with the subsections under them, and nothing else of that node. A heading is matched with or without the graph's number before it. | own, MUST | role `adjacent concept`, `wholeNode` |
| CG-06 | The bundle holds two cases that demonstrate the drawn concept, drawn by code from a recorded seed, whole. Each brings one case it is a matched pair with, whole, where it has one. A concept with fewer than two cases brings what it has. | own, MUST | roles `demonstrates`, `matched pair`; `seed` |
| CG-07 | The bundle holds the stage the drawn concept belongs to, whole, where it has one. | own, MUST | role `belongs to` |
| CG-08 | The bundle holds an article, or more than 120,000 characters of section text. | MUST NOT | `entries[].nodeType`, `entries[].sections` |
| CG-09 | A flight has one bundle. Every LLM component that receives Collins evidence receives that bundle, unchanged, from the Context Assembler. No LLM component retrieves. The one addition is CG-27's: the contexts that answer a Collins dispute also receive the entry the pilot picked. | own, MUST | the assembled contexts (MVP §5, row 5) |
| CG-10 | The bundle names the version of the copy it came from, and the versions of this policy and of the two schemas. | MUST | `producedWith` |
| CG-11 | The same concept, seed and copy give the same bundle. | MUST | `compose-bundle.ts` |

**Sources.** CG-08 is PC §8.1's `MUST NOT` on fetching or exposing large irrelevant source bodies and SC §5.5's `MUST` that context assembly be purpose-specific; the number is this policy's own. CG-09's second half is MVP §6. CG-10 is SC §5.4. CG-11 is SC §11.4. CG-04 to CG-07 are how this version meets SC §8.7's `SHOULD` that retrieval include cases, contrasts, tools and relationships, not only concept summaries.

**Why the draw is code.** Nothing in the copy connects a capability to a node, and *Collins concept neighborhood* is a dimension of variation (SC §6.6). A draw gives coverage across concepts and adds no LLM component (SC §4.1).

**Why adjacent concepts bring two sections.** A scenario states a rival reading (scenario grammar, SG-20), and an adjacent concept is where one comes from. *What It Is NOT* is the graph's own statement of a concept's boundary.

---

## Part 3. How a component grounds a claim

These rules bind the Package Designer, the Package Quality Gate, the Runtime, the Evaluator and the Session Analyzer. SC §6.8 names four of them and the Pilot Model LLM, which the MVP does not have (MVP §3). The Package Quality Gate is this policy's own addition: it judges a Flight Package's Collins grounding (SC §15.4), and it cannot do that without the bundle.

| ID | Rule | Force | Read from |
|---|---|---|---|
| CG-12 | A substantive Collins claim rests on text in the bundle the component received, and the component can name the entry and the section it rests on: the section's heading, or its position in the entry where it has none. What the component knows of Collins from anywhere else is not evidence. | MUST | the component's output, against the bundle |
| CG-13 | A claim goes no further than the text it rests on. Accurate paraphrase is permitted. | own, MUST | the component's output, against the section |
| CG-14 | Any section of the bundle can ground a claim, whatever its kind, and the claim is stated plainly. | own, MAY | `sections[].kind` |
| CG-15 | Exact words are attributed to Collins, and the words are not in a section whose kind is *source text*. | own, MUST NOT | the component's output, against `sections[].kind` |
| CG-16 | A claim treats the two sections of an adjacent concept as that concept's complete content, or a case's entry as more than the graph's account of that case. | MUST NOT | `wholeNode`, the component's output |
| CG-17 | A component asserts that a concept applies to a situation because a name or a keyword matches. | MUST NOT | the component's output |
| CG-18 | A component collapses a case into a slogan. | MUST NOT | the component's output |
| CG-19 | When the Evaluator judges a pilot's use of a concept as wrong, it names the entry and the section it relied on, as CG-12 names one. | own, MUST | the Evaluation Report |
| CG-20 | A Scenario World fact that is graph-grounded names, by its node ID, a node that is in the flight's bundle, and a scene modelled on a case names, by its node ID, a case that is in it. A node's name is not its ID. | own, MUST | the Flight Package's `scenarioWorld.facts[].source`, `sceneSource` |

**Sources.** CG-12 is SC §6.8's Invariant and SC AT-17; its second sentence is this policy's own, and follows from the constraint at the head of this file. CG-13 is how this policy reads *resolve* in that Invariant, and its permission is SC §6.8's. CG-15 rests on PC P15: a generated report's words are not Collins's, and giving them as his would state a claim more strongly than it can be known. CG-16, CG-17 and CG-18 are PC §8.1's prohibited uses.

**What kind does and does not change.** Every section states its kind: *source text* is Collins's published words, and *generated report* was written by a model from the sources when the graph was made. No component speaks as Collins, so a claim resting on either kind is stated the same way. Kind changes one thing, CG-15. The difference between the kinds is kept in the bundle and in the flight record, which holds the full context each component received (MVP §5, row 5).

**The copy can be wrong.** A cold read of three nodes found four errors in generated text. This policy does not compensate for the copy at run time. CG-19 gives a pilot's dispute something to check, and CG-28 routes an error to the graph.

---

## Part 4. When the bundle is silent

**A bundle holds a concept when the concept has its own entry**: whole for the drawn concept, two sections for an adjacent concept. A mention of a concept inside a tool, a case, a stage or another concept's entry does not make the bundle hold it; a component may state such text as what that tool, case, stage or concept says. The bundle is **silent** on a concept it does not hold, and on anything past the two sections it holds for an adjacent concept.

A pilot may reach for a concept the bundle does not hold, or go past the two sections it holds for an adjacent concept. Choosing among lenses is itself PC §9.3's Discrimination, so this is expected, not a pilot error.

SC §6.8: *"When sufficient support is unavailable, the component MUST qualify, defer, or withhold the claim rather than assert it confidently."* This policy gives each word a meaning.

| ID | Rule | Force | Read from |
|---|---|---|---|
| CG-21 | **Withhold.** The component does not state what the concept holds. | MUST, one of three | the component's output |
| CG-22 | **Defer.** A component that addresses the pilot neither credits nor counts against the pilot their use of the concept, and tells the pilot what it did judge (*"I judged how your use of Flywheel fit the scene's facts"*). It never tells the pilot that the evidence does not cover the concept, and never names the bundle. | MUST, one of three; own, MUST NOT for the last sentence | the component's output |
| CG-23 | **Qualify.** The component states what the bundle supports, and says in plain words that it takes the claim no further (*"that's as far as I'd take it here"*). A component that addresses the pilot never names the bundle or the evidence. | MUST, one of three; own, MUST NOT for the last sentence | the component's output |
| CG-24 | Each such response is recorded in the component's own output: the concept named, which of the three it was, and where in the flight. | own, MUST | the flight record (MVP §5, row 8) |
| CG-25 | The Evaluator still judges the pilot's reasoning against the scenario's facts. Only the judgment of what the concept holds is deferred. | own, MUST | the Evaluation Report |

The typical cases: the Runtime withholds mid-flight; the Evaluator defers in the debrief; any component qualifies where the bundle holds an adjacent concept's two sections and the claim would need more.

---

## Part 5. Collins disputes

SC §16.6: for a Collins/content correction the system *"SHOULD retrieve and re-examine the relevant Collins evidence. Neither pilot nor system wins automatically without evidence."*

| ID | Rule | Force | Read from |
|---|---|---|---|
| CG-26 | Where the bundle holds the concept in dispute, the dispute is re-examined against the bundle, by fresh Evaluator contexts while the pilot is at the debrief (MVP §5; Evaluator Role Contract, EV-17, EV-18). | SHOULD | the flight record |
| CG-27 | The pilot may pick the entry they mean from the names in the product's copy of the Collins graph; the pick is offered on every Collins dispute, since the pilot cannot see the bundle (interface specification, IF-22). Where the bundle does not hold the picked entry, code loads it, whole, before either context that answers the dispute starts; a pick the bundle holds loads nothing. The dispute is then re-examined as CG-26 says, against the bundle and any entry loaded. Picking names the concept the pilot meant; nothing infers that the concept applies to the scene (CG-17). A concept not in the copy is decided *not judged*: the pilot is told what was judged, as CG-22 says, and the dispute is stored as a Feedback Record. | own, MUST | the Feedback Record; the dispute contexts (MVP §5, row 5) |
| CG-28 | A dispute that shows the copy to be wrong is corrected in the graph, and reaches flights with the next version of the copy. No component is told to correct for it. | own, MUST | the copy's manifest |

**Who re-examines.** The Evaluator, in fresh contexts that talk the dispute through and then decide it (EV-15, EV-17, EV-18).

**Why the pilot picks the entry.** Building material for a concept the bundle lacks needs something that turns the pilot's words into a node: a keyword match, which PC §8.1 bars as proof, or a new LLM step, which SC §4.1 asks to be earned. The pilot naming the entry needs neither: it is the pilot's own statement of what they meant, and code loads what was named. Each context that receives it still has its Collins material fixed before it runs. Until version 0.3 the design team read these disputes by hand, and the pilot never heard the outcome, since the MVP has no view of past flights (DR-0021). What still goes by hand is a claim that the copy itself is wrong (CG-28).

---

## What this version does not hold

- **Three of SC §8.7's entry fields**, all at `SHOULD` there: an identifier for the Collins work a text came from, a locator finer than a section, and a permitted use or known limitation. The copy does not hold them.
- **Status labels the pilot can see.** PC §8.4 asks at `SHOULD` for visible labels. Under CG-14 a pilot does not see whether a claim rested on source text or on a generated report.
- **Whether Collins can be secondary across many flights** (PC P14). Every flight starts from a drawn concept. P14's pattern claim is over the scenario mix, and no single flight settles it.
- **Cases that fit the aim.** The two cases are drawn, not chosen, so they may fit a flight's aim poorly.
- **Articles.** A component can attribute exact words to Collins only from a tool or from the book excerpts a concept node carries. Of the drawable concepts, Five Stages of Decline carries under 600 characters of excerpt; the others carry 2,800 or more.
- **A *What It Is NOT* section for every concept.** Level 5 Leadership has none under that heading, so as an adjacent concept it brings its *Essence* only.
- **Collins material after the flight beyond a dispute.** A dispute's contexts receive the one entry the pilot picked (CG-27); nothing else is added after the flight (DR-0021).
- **The Pilot Model LLM.** SC §6.8 names it; the MVP does not have one.
