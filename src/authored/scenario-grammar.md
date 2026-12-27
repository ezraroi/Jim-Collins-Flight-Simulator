# Scenario grammar

**Version:** 0.9 **Date:** 27 December 2026 **Owner:** Roi
**Status:** First version, written before any generated flight. Revised from real flights; every revision is a new version, and each Flight Package records the version it was generated under.
**Kind:** An authored artifact (MVP §12) and a domain definition (SC §19.2). It is the grammar PC §17.1 requires: stated in advance of the scenarios it governs, and separate from whatever generates within it. A model reads its numbered Parts only, each rule's *Force* and *Read from* without their citations; the rest of this file is for people (MVP §11, *How a request is built*).

**What this file is.** The rules for what counts as a valid scenario. Part 1 names the elements of a scenario. Part 2 states the rules, each read from named fields of the Flight Package: the elements, and the Evaluation Contract written against them (SC §8.6).

**Who receives it.** The Package Designer generates within it and does not set its own bounds (PC §17.1). The Package Quality Gate checks each generated Flight Package against it and reports a failure by rule ID.

**What it leaves to other artifacts.**

- The **shape** of a Flight Package is the Flight Package schema's (`flight-package.schema.ts`). The schema gives each element below a field and states no meaning of its own.
- How one flight must **differ from another** is the Variation Policy's (SC §6.6). Every rule here is judged on one scenario alone.
- **How** the Package Quality Gate judges each rule, and which failures block, is the Package Quality Rubric's (SC §6.7).

**Citation convention.** `PC` is the Product Constitution, `SC` the System Constitution, `DR` a DecisionRecord, `MVP` the MVP Definition.

---

## Part 1. The elements of a scenario

A scenario is the whole of these elements; the scene is what the pilot is shown of it. The name in `code font` is the element's field in the Flight Package schema.

### 1.1 Initial scene — `initialScene`

The concrete strategic situation as the pilot first meets it. The pilot reads it before the simulated client's first message. It gives the pilot every initially visible fact.

### 1.2 The pilot's role — `pilotRole`

Who the pilot is in the scene.

### 1.3 The consequential tension, decision, or next action — `consequentialTension`

What is at stake in the scene and makes a response matter.

### 1.4 Requested response — `requestedResponse`

What the pilot is asked to do, and any constraint on it.

### 1.5 Strategic structure — `strategicStructure`

What the facts of the scene add up to, as the Package Designer intends it: the strategic structure beneath the surface story. It has three parts:

- the **intended** strategic structure;
- at least one **rival reading**: another reading that the initially visible facts legitimately support;
- the **separating facts**: the facts in the Scenario World that tell the intended structure and each rival reading apart.

The strategic structure is the Package Designer's intent. It is not a truth about an organization, and the Evaluator may not assert it as one.

### 1.6 Scenario World — `scenarioWorld`

The material reality of the simulation. It is fixed before the flight begins, and the Runtime may not improvise material reality beyond it. It holds:

- **facts**, each with an identifier and exactly one status:
  - *initially visible* — the initial scene tells it: no part of the fact is missing that would change the pilot's advice. A belief or a plan of the client is initially visible on the same condition as any other fact;
  - *revealable* — fixed, and given to the pilot only when the pilot's question reaches it;
  - *explicitly unknown* — nobody in the scene can establish it, also when the scene mentions it; the fact's statement says what is not established;
  - *unavailable to the simulated client* — the simulated client does not have it and cannot get it;
- for each revealable fact, a **reveal condition**: what a pilot's question must reach for the fact to be given. A reveal condition names a subject. It is never an exact wording. A revealable fact that a valid perturbation introduces may have none;
- for each fact, its **source status**: simulator-generated, or grounded in the Collins graph with the source it came from;
- **allowable derived consequences**: what the Runtime may say that follows from the facts without being a new material fact;
- the **simulated client**: its **job title**, which the pilot sees, and its **permissible behavior**, which the pilot does not. The permissible behavior is how the client speaks and behaves, with any background that only colours it; background that matters to the advice is a fact.

### 1.7 Valid perturbations — `validPerturbations`

The pressures, facts, resistances, or constraints that may be introduced during the Flight Run. A scenario may have none. A perturbation that introduces a fact names that fact, and the fact is already in the Scenario World.

### 1.8 Source status of the scene — `sceneSource`

That the scene is simulated. Every scene is simulated, because SG-25 bars a scene about a real organization and every case in the product's copy of the Collins graph is a real company's generated report. A scene modelled on a Collins case retains which case it came from in this field (`modelledOn`), for the record; the pilot is not shown the case before the flight. A second kind of source is added when one can exist.

---

## Part 2. The rules

Each rule is judged on one scenario. **Force** is the force the source clause carries; where a rule adds a sentence of this grammar's own, the note under its table says so. A rule with force `MUST NOT` or `SHOULD NOT` states the condition that is barred. **Read from** names the schema fields a reader checks the rule against.

### Scene presentation

| ID | Rule | Force | Read from |
|---|---|---|---|
| SG-01 | The scene is concrete enough to imagine. | MUST | `initialScene` |
| SG-02 | The scene is bounded enough to answer. | MUST | `initialScene`, `requestedResponse` |
| SG-03 | The scene is internally coherent. | MUST | `initialScene`, `scenarioWorld` |
| SG-04 | The scene is free from accidental ambiguity. | MUST | `initialScene`, `scenarioWorld.facts` |
| SG-05 | The scene is strategically ambiguous for a reason. The reason is stated: it is the rival reading and the separating facts. | MUST | `strategicStructure` |
| SG-06 | The scene is evaluable from the information it supplies. | MUST | `evaluationContract.observableEvidenceOfArrival`, `scenarioWorld.facts` |
| SG-07 | The scene is explicit about whether it is simulated or sourced. Every scene is simulated. | MUST | `sceneSource` |
| SG-08 | The scene is explicit about what response is requested and any constraint on it. | MUST | `requestedResponse` |
| SG-09 | The scene invents facts about a real organization. | MUST NOT | `organization.name`, `scenarioWorld.facts`, `sceneSource` |
| SG-10 | The expected answer depends on information withheld from the pilot: arrival is not reachable from the initially visible facts and the revealable facts the pilot can reach within the Flight Format. | MUST NOT | `evaluationContract`, `scenarioWorld.facts`, `references.flightFormat` |
| SG-11 | The scene contains more than a disguised terminology question. | SHOULD | `initialScene`, `requestedResponse`, `evaluationContract` |

The second sentence of SG-05 and of SG-10 is this grammar's own specialization, not the clause's wording.

### Scenario anti-patterns

| ID | Rule | Force | Read from |
|---|---|---|---|
| SG-12 | The scenario is generic consulting prose with no decision or tension. | SHOULD NOT | `initialScene`, `consequentialTension` |
| SG-13 | The scenario is a founder caricature designed to make one answer obviously correct. | SHOULD NOT | `scenarioWorld.simulatedClient`, `strategicStructure` |
| SG-14 | The scenario is a crisis scene in which a Collins philosophy substitutes for domain-specific action. | SHOULD NOT | `initialScene`, `evaluationContract` |

### The Package Designer's duties

| ID | Rule | Force | Read from |
|---|---|---|---|
| SG-15 | The scenario relies on one magic undisclosed fact. | MUST NOT | `scenarioWorld.facts`, `evaluationContract` |
| SG-16 | The scenario is a fact-hunting puzzle. | MUST NOT | `scenarioWorld.facts`, `evaluationContract` |
| SG-17 | The scenario preserves legitimate interpretation. | MUST | `strategicStructure.rivalReadings`, `evaluationContract.legitimateVariation` |
| SG-18 | The scenario is a hidden-answer concept quiz. | MUST NOT | `requestedResponse`, `evaluationContract` |
| SG-22 | The scenario exercises the aimed capability: what the Evaluation Contract counts as arrival is a performance of that capability. | MUST | `references.capability`, `evaluationContract`, `interactionRequirements` |

The second half of SG-22 is this grammar's own specialization, not the clause's wording.

### Knowledge-status labels

| ID | Rule | Force | Read from |
|---|---|---|---|
| SG-19 | A scene modelled on a Collins case or contrast retains which case or contrast it came from. | SHOULD | `sceneSource`, `scenarioWorld.facts` |

### The strategic structure

| ID | Rule | Force | Read from |
|---|---|---|---|
| SG-20 | The scenario states its intended strategic structure, at least one rival reading that the initially visible facts legitimately support, and the facts that separate them. | MUST | `strategicStructure`, `scenarioWorld.facts` |
| SG-21 | The Evaluation Contract defines arrival as naming the intended strategic structure. Arrival is observable evidence of what the pilot did. | MUST NOT | `evaluationContract.observableEvidenceOfArrival`, `strategicStructure.intended` |

### This grammar's own rules over Part 1

| ID | Rule | Force | Read from |
|---|---|---|---|
| SG-23 | A reveal condition names a subject a pilot's question must reach. It is not an exact wording. | MUST | `scenarioWorld.facts[].revealCondition` |
| SG-24 | An allowable derived consequence, or a perturbation, adds a material fact that the Scenario World does not hold. | MUST NOT | `scenarioWorld.allowableDerivedConsequences`, `validPerturbations`, `scenarioWorld.facts` |
| SG-25 | The scene depicts a real organization. | MUST NOT | `initialScene`, `organization.name`, `scenarioWorld`, `sceneSource` |

A revealable fact carries a reveal condition; that the condition names a subject and never exact wording is this grammar's own rule. SG-24 rests on the bar on the Runtime improvising material scenario reality: a package that licensed a new material fact would make that bar unreadable. SG-25 rests on SG-09: every case in the product's copy of the Collins graph is a generated report, so a scene about a real organization would carry that report's figures and dates as facts about it. A scene may be modelled on a case; it is then about a fictional organization, and SG-19 has it retain the case.

---

## What this version does not hold

- **PC §17.4's `MUST NOT` on concept identification as the dominant recurring scenario format.** It is a property of the scenario mix across many flights, so no single scenario shows it.
- **Lists of kinds** of strategic structure or of information condition. Each Flight Package states its strategic structure in words; kinds are derived later from real Flight Packages.
