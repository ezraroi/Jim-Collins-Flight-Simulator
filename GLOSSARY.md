# Collins Strategic Flight Simulator

A deliberate-practice system that develops Collins-informed strategic advisory readiness through simulated flights. This file defines the terms its governing documents, authored artifacts and code use. A *See* line names where a term's rules are stated: `PC` is the Product Constitution, `SC` the System Constitution, `MVP` the MVP Definition.

## Language

### The pilot and the flight

**Pilot**:
The person who flies. A seat, not a person: whoever flies occupies it.
_Avoid_: learner, user
_See_: PC §3.1, P1

**Advisor**:
The role the pilot plays inside a scene. The pilot operates the simulator; the advisor acts within the simulated situation.
_See_: PC §3.1, PC §30 OQ-13

**Flight**:
A bounded deliberate-practice session in which the pilot performs a target strategic capability.

**Scene**:
A concrete strategic situation presented to the pilot. It may be fully synthetic, Collins-derived, an unfamiliar transfer case, or later a real situation the pilot supplies.
_See_: PC §12.2

**Independent attempt**:
The pilot's first meaningful response before substantive teaching or a solution-oriented scaffold is provided.
_Avoid_: cold attempt
_See_: PC P2, §12.3

**Scaffold**:
The smallest intervention that restores productive struggle. It may expose a gap, add a constraint, narrow the task, offer categories, present competing interpretations, or provide a compact conceptual distinction.
_See_: PC §14

**Scaffold ladder**:
The order of scaffolds from the least to the most substantive support. Each step on it is a **rung**.
_See_: PC §14.2

**Ladder test**:
The test for where the simulated client's sparring ends: a client line that, said by the simulator, would be a rung of the scaffold ladder from 1 to 9 is a scaffold.
_See_: MVP §4

**Arrival**:
The point at which the pilot demonstrates the intended capability sufficiently for the current flight under the available information.
_See_: PC §13

**Arrival classification**:
The record of the route a completed flight took: independent arrival, scaffolded arrival, or not yet arrived.
_See_: PC §13.3

**Productive stopping**:
An honest end to a flight before arrival.
_See_: PC §12.7

**Debrief**:
What the pilot reads about a completed flight. It is built from the Evaluation Report.
_See_: PC §12.8, MVP §8

**Advisory move**:
A concrete next intervention in the room: a reflection, a diagnostic question, a strategic reframe, a tentative hypothesis, a challenge, a recommendation, a comparison or story, or a deliberate decision not to intervene yet.
_See_: PC §9.5

**Conversational grounding**:
Establishing contact with the client's actual frame before redirecting, challenging, or reframing it.
_See_: PC §9.5

**Transfer**:
The ability to use the underlying capability when the organization, industry, vocabulary, personalities, or surface details change.
_See_: PC §9.7, §10.6

**Simulator**:
The product as the pilot meets it: everything that creates the scene, shapes the flight, withholds, conducts, and judges, taken as one.
_See_: PC Document conventions

**Flight Format**:
The interaction form of a flight: its general interaction grammar and modality assumptions. There are two, the strategic micro-flight and the conversational simulation.
_See_: SC §6.4, PC §11

**Strategic micro-flight**:
The Flight Format that moves from a short scene to a strategic interpretation and one usable advisory move.
_See_: PC §11.1

**Conversational simulation**:
The Flight Format in which the pilot responds, as in the room, to a simulated client over several turns.
_See_: PC §11.2

**Sparring**:
The Runtime's behavioral pattern that exposes independent capability and maintains productive friction.
_Avoid_: Sparring Partner (as an agent)
_See_: SC §13.1, §13.2

**Coaching**:
The Runtime's behavioral pattern that restores productive struggle after a specific limitation has been exposed.
_Avoid_: Coach (as an agent)
_See_: SC §13.1, §13.3

**Voice**:
Who speaks in a Runtime turn: the simulated client, or the simulator. It is independent of the behavioral pattern.
_See_: SC §13.4

**Step-out**:
A Runtime turn in the simulator's voice, stepping out of the client's role.
_See_: MVP §4

**Aim**:
The capability a flight targets.
_See_: MVP §7

### Capabilities

**Capability**:
A portable human capability the product intends to develop.
_See_: PC §9

**Capability Model**:
The authored definition of the portable human capabilities the product intends to develop.
_See_: SC §6.2

**Capability Definition**:
The definition of one capability within the Capability Model.
_See_: SC §6.2, §7.1

**Practice Family**:
A reusable deliberate-practice mechanism targeting one primary capability, possibly with one supporting capability.
_See_: SC §6.3

### Collins

**Collins world**:
The product's conceptual and evidentiary grammar: the concepts, cases, contrasts, diagnostic tools and sources the product draws on, together with the relationships among them.
_See_: PC §8.1

**Substantive Collins claim**:
A statement of what the Collins world holds: what a concept means, how it works or where it stops, what a case shows, or what a tool asks.
_See_: SC §6.8, Collins grounding policy

**JIM COLLINS graph**:
The Collins knowledge graph the design team curates, outside the product.
_See_: MVP §6

**Product's copy of the Collins graph**:
The product's own versioned snapshot of the JIM COLLINS graph: its concepts, cases, tools and sources, the links among them, and provenance.
_Avoid_: the corpus, the graph (for the copy)
_See_: MVP §6, PC §8.1

**Source text**:
A section of the product's copy of the Collins graph that holds Collins's published words.
_See_: MVP §6

**Generated report**:
A section of the product's copy of the Collins graph that a model wrote from the sources when the graph was made.
_See_: MVP §6

**Collins Evidence Bundle**:
A versioned evidence package available to the roles that make Collins claims: the part of the product's copy of the Collins graph that one flight loads.
_See_: SC §8.7, Collins grounding policy

**Collins grounding policy**:
The authored artifact that states what a substantive Collins claim is and how every generative role must ground one.
_Avoid_: Collins Grounding Policy
_See_: SC §6.8

**Atlas**:
The map of the product's copy of the Collins graph: every node's name and ID, and each concept's Essence. It is generated from the copy and is not the copy.

### What a flight produces

**Practice Brief**:
The output of the Practice Selection Policy, which the Package Designer reads.
_See_: SC §8.1

**Flight Package**:
A concrete, versioned exercise definition produced before the flight begins.
_See_: SC §8.2

**Designer Output**:
What one run of the Package Designer produces: a Flight Package's content, and a record of each Collins claim it withheld or qualified for lack of evidence.
_See_: SC §12.1

**Scenario World**:
The material reality of the simulation.
_See_: SC §8.3, §4.5

**Perturbation Instance**:
A concrete pressure, fact, resistance, or constraint introduced during the Flight Run.
_See_: SC §8.4

**Interaction Requirements**:
The minimum evidence opportunities the capability or Practice Family requires of a flight.
_See_: SC §8.5

**Evaluation Contract**:
The scene-specific instantiation of inherited capability and Practice Family standards.
_See_: SC §8.6, §7.1

**Quality Gate Report**:
The structured output of the semantic quality review, produced for one Flight Package version.
_See_: SC §8.17, §15.4

**Flight Run**:
One actual interaction using one Flight Package version: the part of the flight record from the scene shown to the end of the flight.
_See_: SC §8.8

**Runtime Move**:
The declaration of what one Runtime turn did. The pilot never sees it.
_See_: MVP §4, SC §13.4

**Flight record**:
Everything kept about one flight: its events, from the pilot's request to the end of the Session Analyzer's work, each written once and never changed.
_See_: MVP §5

**Evaluation Report**:
The record of the Evaluator's assessment of one completed Flight Run, made in an independent Evaluator context. The debrief is what the pilot is shown of it.
_See_: SC §8.9, §12.3

**Session Analyzer Output**:
What the Session Analyzer writes about one completed flight: its judgments, and nothing code already holds.
_See_: SC §12.4

**Session Evidence Package**:
The structured post-flight evidence produced by an independent Session Analyzer context.
_See_: SC §8.10

**Assistance Profile**:
A structured account of what support the system supplied before a revised performance.
_See_: SC §8.15, §16.5

**Feedback Record**:
A structured record of the pilot's factual corrections, disputes, experience feedback, developmental observations, and later real-world outcomes.
_See_: SC §8.11, §16.6

**Dispute**:
A pilot's challenge to a judgment of the debrief, held as a conversation of its own outside the flight.
_See_: SC §16.6, MVP §5

**Stamp**:
The record of what produced one LLM output: the component, its model and effort, and the versions of the artifacts its context was built from.
_See_: SC §5.4, MVP §11

**Evidence Portfolio**:
The deterministic longitudinal store of Session Evidence Packages and related artifacts.
_See_: SC §8.12, §16.3

**Pilot model**:
A provisional picture of the pilot's current capability, recurring gaps, and support needs. Its claims about the pilot are pilot-model hypotheses.
_See_: PC P17, P20

**Pilot Model Snapshot**:
A versioned, provisional synthesis over accumulated evidence.
_See_: SC §8.13, §11.5

**Pilot Adaptation Overlay**:
A bounded, inspectable, schema-validated object describing permitted personalization for future practice.
_See_: SC §8.14, §17.4

**Field Evidence Record**:
A structured record of a real advisory episode or later real-world outcome.
_See_: SC §8.16, §16.8

**Pilot-model hypothesis**:
A provisional, inspectable claim about the pilot's demonstrated performance pattern, supported by specific session evidence and open to correction.
_See_: PC P23, §18.2

**Pilot hypothesis**:
A claim the pilot advances about the scene.
_See_: PC §8.4, P13

### Components

**Practice Selection Policy**:
The component that decides which capability a flight targets next and produces the Practice Brief.
_See_: SC §9.1, §19.3

**Practice Selection Strategy**:
The rules the Practice Selection Policy runs to draw a flight's aim and Collins concept.
_See_: SC §9.1, §9.2

**Package Designer**:
The LLM component that creates a Flight Package.
_Avoid_: Scenario Designer
_See_: SC §12.1

**Package Quality Gate**:
The component that reviews a generated Flight Package before it can be flown: deterministic validation in code, and a semantic review by an LLM.
_See_: SC §15

**Runtime**:
The LLM component that conducts the interactive flight in one coherent conversation.
_See_: SC §12.2, §13

**Evaluator**:
The LLM component that produces immediate, evidence-bound judgment after the Flight Run.
_See_: SC §12.3, §7.3

**Session Analyzer**:
The LLM component that converts the completed Flight Run into structured longitudinal evidence.
_See_: SC §12.4

**Pilot Model LLM**:
The LLM component that periodically synthesizes accumulated evidence into provisional pilot-model hypotheses and adaptation recommendations.
_Avoid_: Pilot Model (for the component)
_See_: SC §12.5, §17

**Context Assembler**:
The deterministic code that builds each LLM component's context under its Role Input Contract.
_See_: SC §11.4

**Run Harness**:
The thin deterministic code that owns a flight's mechanical state, its architectural constraints, and the immutable event record.
_See_: SC §14

**Flight Controller**:
The responsibility for conducting a flight. The Runtime holds its semantic part and the Run Harness its mechanics.
_See_: SC §14

**Flight pipeline**:
Every step from the pilot's request for a flight to the end of the Session Analyzer's work.
_See_: MVP §11

**Selective blindness**:
Keeping from an LLM component the information that would anchor its judgment. It is an architectural property, enforced by context assembly.
_See_: SC §6.9, §11.3, §11.4

### Authored artifacts

**Authored artifact**:
An artifact the design team writes or curates and the MVP runs on: a component reads it, enforces it, or is built to it.
_See_: MVP §12

**Generated artifact**:
An artifact the system writes, such as a Flight Package or an Evaluation Report.
_See_: SC §19.6

**Role Contract**:
The stable prompt and behavioral contract of one LLM component, holding its product laws and authority boundaries.
_Avoid_: Runtime Contract, Evaluator Contract, and the other per-role names
_See_: SC §6.5

**Role Input Contract**:
The allowlist and denylist of the information one LLM component may receive.
_See_: SC §6.9, §11.4

**Scenario grammar**:
The stated rules for what counts as a valid scenario, separate from whatever generates within them.
_See_: PC §17.1

**Variation Policy**:
The definition of the dimensions through which practice instances may differ.
_See_: SC §6.6, §10

**Package Quality Rubric**:
The semantic standards a generated Flight Package must meet before use.
_See_: SC §6.7, §15.4

**Interface specification**:
The rules for what each screen shows the pilot and what each act of the pilot does.
_See_: MVP §8

### Governance

**Governing document**:
A document that states rules the product must satisfy.
_See_: PC §6

**Constitution**:
A governing document that decisions are tested against: the Product Constitution and the System Constitution.
_See_: PC §6

**Clause**:
A rule together with any prose stating its warrant.
_See_: PC Document conventions, SC §2

**Warrant**:
How anyone could know whether a rule has been met.
_See_: PC §6

**Assurance**:
The System Constitution's statement of a rule's warrant, made in one of four registers: structurally enforced, mechanically auditable, semantically assessable, or empirically validated.
_See_: SC §4.7

**DecisionRecord**:
The concise rationale and consequences for a change to governance or to a domain definition.
_Avoid_: Decision Record
_See_: SC §19.7

**ADR**:
A record of an architecture decision about the code.
_See_: docs/adr/README.md

**Validation Register**:
The record of what the governing documents left open: hypotheses, experiments, results, failures, confidence, and next action.
_See_: SC §19.7

**Design team**:
The people who design the product and write its authored artifacts.

**Design-team read**:
The design team's occasional reading of a stored Flight Package against its outcome, made when a flight visibly goes wrong or a criterion dispute is filed.
_See_: MVP §1
