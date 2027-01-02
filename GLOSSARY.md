# Collins Strategic Flight Simulator

A deliberate-practice system that develops Collins-informed strategic advisory readiness through simulated flights. This file holds each term its governing documents, authored artifacts and code use, once. Where a document defines a term, the entry quotes that definition word for word, in quotation marks, and names its source; the source governs, and a test, `contracts.test.ts` (K41), fails if the quote and the source differ. Where no document defines a term, the entry gives the glossary's own definition, without quotation marks. Where one of those definitions disagrees with how a Constitution uses the term, the Constitution governs and the entry is corrected. A *See* line names where a term's rules are stated: `PC` is the Product Constitution, `SC` the System Constitution, `MVP` the MVP Definition.

## Language

### The pilot and the flight

**Pilot**:
"The person who flies." — PC §4.1
_Avoid_: learner
_See_: PC §4.1, §3.1, P1

**Advisor**:
"the pilot operates the simulator, while the advisor is the role performed inside the simulated situation." — PC §4.1
_See_: PC §30 OQ-13

**Flight**:
"A bounded deliberate-practice session in which the pilot performs a target strategic capability." — PC §4.2

**Active flight**:
A pilot's flight from its request until the pilot leaves the debrief, or until no flight could be prepared. A pilot has at most one.
_Avoid_: current flight, in IF-04's sense
_See_: interface specification, IF-04; MVP §1

**Next flight**:
A pilot's flight that has a Practice Brief, drawn when the flight before it ended, and no request yet. It is not active.
_Avoid_: waiting flight, upcoming flight
_See_: MVP §8

**Flight language**:
The language the pilot chose for a flight, with the form of address where that language needs one. It sets the words the pilot reads and writes, never what the flight demands or how it is judged.
_See_: MVP §8; IF-38

**Pilot word list**:
The terms we deliberately teach the pilot, each with its plain meaning.
_See_: DR-0025; MVP §8

**Scene**:
"A concrete strategic situation presented to the pilot." — PC §4.3
_See_: PC §12.2

**Independent attempt**:
"The pilot's first meaningful response before substantive teaching or a solution-oriented scaffold is provided." — PC §4.4
_See_: PC P2, §12.3

**Scaffold**:
"The smallest intervention that restores productive struggle." — PC §4.5
_See_: PC §14, P3

**Scaffold ladder**:
"Scaffolds are ordered from the least to the most substantive support." — PC §14.2
_See_: PC §14.2

**Ladder test**:
The test, stated in MVP §4, for where the simulated client's sparring ends and a scaffold begins.
_See_: MVP §4

**Arrival**:
"The point at which the pilot demonstrates the intended capability sufficiently for the current flight under the available information." — PC §4.6
_See_: PC §13

**Arrival classification**:
The assistance-aware classification of how a completed flight went: independent arrival, scaffolded arrival, or not yet arrived. SC §12.3 asks the Evaluator for it beside a separate final outcome classification.
_See_: PC §13.3, SC §12.3

**Productive stopping**:
"An honest end to a flight before arrival because further interaction is no longer producing useful struggle, the session burden has become excessive, direct teaching would dominate, or the pilot chooses to stop." — PC §4.7
_See_: PC §12.7, SC §14.1

**Debrief**:
"The debrief is what the pilot is shown of it." — SC §8.9
_See_: PC §12.8, SC §8.9

**First layer**:
"The first layer holds the one thing to take from this flight: the most important developmental edge, in the pilot's terms" — Evaluator Role Contract, Part 2
_See_: Evaluator Role Contract, EV-08; PC §21.3

**Route**:
"The route holds the classification, the final arrival and why it is defensible" — Evaluator Role Contract, Part 2
_See_: Evaluator Role Contract, EV-07, EV-08

**Declared route**:
Which of the pilot's replies followed a scaffold a Runtime Move declared, as code derives it from the Moves. Where the Evaluator's and the Session Analyzer's reading of the help the pilot had starts, not where it ends; not the route of the debrief.
_See_: Evaluator Role Contract, EV-05; Session Analyzer Role Contract, SA-06

**Detail**:
"The detail holds only what no other part holds: what the pilot could try later in an unfamiliar situation, and your confidence and uncertainty" — Evaluator Role Contract, Part 2
_See_: Evaluator Role Contract, EV-08; PC §21.3

**Dispute**:
A pilot's challenge to something the system recorded, claimed or judged about a flight.
_See_: SC §16.6, MVP §5

**Advisory move**:
"A concrete next intervention in the room" — PC §4.9
_See_: PC P1, P3, §12.3

**Conversational grounding**:
"Establishing contact with the client's actual frame before redirecting, challenging, or reframing it." — PC §4.8
_See_: PC §9.5

**Transfer**:
"The ability to use the underlying capability when the organization, industry, vocabulary, personalities, or surface details change." — PC §4.10
_See_: PC §9.7, §10.6

**Simulator**:
"The product as the pilot meets it: everything that creates the scene, shapes the flight, withholds, conducts, discloses, and judges, taken as one." — PC §4.14
_See_: PC §4.14

**Flight Format**:
"A Flight Format defines general interaction grammar and modality assumptions." — SC §6.4
_See_: SC §6.4, PC §11

**Strategic micro-flight**:
The Flight Format in which the pilot answers a short situation with a strategic interpretation and one advisory move.
_See_: PC §11.1

**Conversational simulation**:
The Flight Format in which the pilot holds a live conversation with a simulated client.
_See_: PC §11.2

**Sparring**:
The Runtime's behavioral pattern that exposes independent capability and maintains productive friction.
_See_: SC §13.1, §13.2

**Coaching**:
Explanation the simulator gives during a flight to restore the pilot's struggle after a limitation has been exposed. In the System Constitution, the Runtime's behavioral pattern for this.
_See_: PC P4, SC §13.1, §13.3

**Conversational voice**:
Who speaks in a Runtime turn: the simulated client or participant, or the simulator or facilitator. Here *simulator* names a voice, not the whole product that PC §4.14 calls the simulator.
_See_: SC §13.4

**Step-out**:
A Runtime turn in the simulator's conversational voice.
_See_: MVP §4

**Aim**:
The capability a flight targets.
_See_: MVP §7

### Capabilities

**Capability Model**:
"Defines the portable human capabilities the product intends to develop." — SC §6.2
_See_: SC §6.2, PC §9

**Capability Definition**:
The definition of one capability in the Capability Model.
_See_: SC §6.2, §7.1

**Practice Family**:
"A reusable deliberate-practice mechanism targeting one primary capability, possibly with one supporting capability." — SC §6.3

**Attractive failure**:
A failure that tempts the pilot, stated at the level of a capability, a Practice Family or one scene.
_See_: SC §7.2, §8.6

### Collins

**Collins world**:
"The Collins world is the product's conceptual and evidentiary grammar: the concepts, cases, contrasts, diagnostic tools and sources the product draws on, together with the relationships among them." — PC §8.1

**Substantive Collins claim**:
"A substantive Collins claim is a statement of what the Collins world holds: what a concept means, how it works or where it stops, what a case shows, or what a tool asks." — Collins grounding policy, Part 1
_See_: SC §6.8

**JIM COLLINS graph**:
The Collins knowledge graph the design team curates, outside the product.
_See_: MVP §6

**Product's copy of the Collins graph**:
"The product owns a versioned copy of the JIM COLLINS graph" — MVP §6
_Avoid_: the corpus
_See_: MVP §6, PC §8.1

**Source text**:
"source text is Collins's published words" — MVP §6

**Generated report**:
"generated report was written by a model from the sources when the graph was made" — MVP §6

**Collins Evidence Bundle**:
"A versioned evidence package available to the roles that need to make Collins claims." — SC §8.7
_See_: SC §8.7, Collins grounding policy

**Collins grounding policy**:
"Defines what constitutes a substantive Collins claim and how every generative role must ground such claims." — SC §6.8
_Avoid_: Collins Grounding Policy

**Atlas**:
The generated map of the product's copy of the Collins graph.
_See_: MVP §6

### What a flight produces

**Practice Brief**:
"The output of the Practice Selection Policy." — SC §8.1

**Flight Package**:
"A concrete, versioned exercise definition produced before the flight begins." — SC §8.2

**Package store**:
Where each Flight Package is kept, apart from the flights flown on it, with the Practice Brief it was made for, its Collins Evidence Bundle, its Quality Gate Report and its stamps. It carries no pilot's ID.
_Avoid_: library, catalog, inventory
_See_: MVP §5, §8

**Preparation**:
One run of the package loop for one Practice Brief in one language, up to three Flight Packages, kept in the package store. A flight names the preparation it uses.
_See_: MVP §5, §8, §11

**Retired package**:
A Flight Package in the package store that no new flight may use, because an authored text the Package Designer or the Package Quality Gate received for it has a new version since. It is never deleted.
_Avoid_: invalid package, expired package, rejected package
_See_: MVP §8

**Designer Output**:
What one run of the Package Designer produces: a Flight Package, and the list of Collins claims the Package Designer withheld or qualified.
_See_: SC §12.1

**Scenario World**:
"The material reality of the simulation." — SC §8.3
_See_: SC §8.3, §4.5

**Simulated client**:
The person in the scene whom the pilot advises, voiced by the Runtime. Part of the Scenario World, with its permissible behavior.
_See_: SC §8.3; scenario grammar §1.6

**Perturbation Instance**:
"A concrete pressure, fact, resistance, or constraint introduced during the Flight Run." — SC §8.4

**Interaction Requirements**:
"Defines the minimum evidence opportunities the capability or Practice Family requires." — SC §8.5

**Evaluation Contract**:
"The scene-specific instantiation of inherited capability and Practice Family standards." — SC §8.6
_See_: SC §8.6, §7.1

**Quality Gate Report**:
"The structured output of the semantic quality review, produced for one Flight Package version." — SC §8.17

**Flight Run**:
"One actual interaction using one Flight Package version." — SC §8.8

**Runtime Move**:
The declaration of what one Runtime turn did.
_See_: MVP §4, SC §13.4

**Flight record**:
The record of one flight.
_See_: MVP §5

**Note**:
What the design team writes in the flight record about a flight, about one step of it, or about one entry of its Session Analyzer Output, from the design-team read. It is written once and never edited.
_Avoid_: finding, comment, annotation
_See_: MVP §1, §5; DR-0027

**Upgrade**:
What one change of shape does to an older flight-record event as it is read, never to the stored event.
_Avoid_: upgrade step, patch, migration
_See_: MVP §11

**Evaluation Report**:
"The record of the immediate assessment an independent Evaluator context produces after the Flight Run." — SC §8.9
_See_: SC §8.9, §12.3

**Consolidation**:
"The record of what an independent Consolidator context writes after the Flight Run: the flight's Collins concept — the concept its Collins Evidence Bundle was composed for — and where it appeared in the conversation." — SC §8.18
_See_: PC §12.10, SC §8.18

**Consolidator Output**:
What the Consolidator writes about one ended flight. Code checks it and builds the Consolidation from it.
_See_: SC §12.6

**Session Analyzer Output**:
What the Session Analyzer writes about one completed flight: judgments only. Code joins it with the flight record into the Session Evidence Package.
_See_: SC §12.4

**Session Evidence Package**:
"The structured post-flight evidence produced by an independent Session Analyzer context." — SC §8.10

**Analysis**:
What the Session Analyzer wrote about one ended flight, as the design team reads it: first the whole flight, then its single turns, beside the conversation. Code builds it from the flight record each time it is read, and never stores it.
_See_: MVP §1

**Analysis entry**:
One thing an analysis lists and a reader opens: one item of the Session Analyzer Output, or one turn where only the Evaluator found undeclared help. A note can be on an entry of the first kind only. Called an entry where the analysis is already named.
_See_: MVP §1; DR-0027

**Assistance Profile**:
"A structured account of what support the system supplied before a revised performance." — SC §8.15
_See_: SC §8.15, §16.5

**Feedback Record**:
"A structured record of the pilot's factual corrections, disputes, experience feedback, developmental observations, and later real-world outcomes." — SC §8.11
_See_: SC §8.11, §16.6

**Stamp**:
The record of what produced one LLM output.
_See_: SC §5.4, MVP §11

**Evidence Portfolio**:
"The deterministic longitudinal store of Session Evidence Packages and related artifacts." — SC §8.12
_See_: SC §8.12, §16.3

**Pilot model**:
"A provisional picture of the pilot's current capability, recurring gaps, and support needs." — PC §4.13
_See_: PC P17, P20

**Pilot Model Snapshot**:
"A versioned, provisional synthesis over accumulated evidence." — SC §8.13

**Pilot Adaptation Overlay**:
"A bounded, inspectable, schema-validated object describing permitted personalization for future practice." — SC §8.14
_See_: SC §8.14, §17.4

**Field Evidence Record**:
"A structured record of a real advisory episode or later real-world outcome." — SC §8.16
_See_: SC §8.16, §16.8

**Pilot-model hypothesis**:
"A provisional, inspectable claim about the pilot's demonstrated performance pattern, supported by specific session evidence and open to correction." — PC §4.12
_See_: PC P23, §18.2

**Pilot hypothesis**:
"a claim the pilot advances about the scene" — PC §4.12
_See_: PC §8.4, P13

### Components

**Practice Selection Policy**:
"The PracticeSelectionPolicy decides which capability a flight targets next and produces the Practice Brief" — SC §19.3
_See_: SC §9.1

**Practice Selection Strategy**:
The rules the Practice Selection Policy runs.
_See_: SC §9.1, §9.2, MVP §11

**Package Designer**:
The LLM component that creates a Flight Package.
_Avoid_: Scenario Designer
_See_: SC §12.1

**Package Quality Gate**:
The component that reviews each generated Flight Package.
_See_: SC §15

**Runtime**:
The LLM component that conducts the flight.
_See_: SC §12.2, §13

**Evaluator**:
The LLM component that judges a completed flight.
_See_: SC §12.3, §7.3

**Session Analyzer**:
The LLM component that turns a completed Flight Run into longitudinal evidence.
_See_: SC §12.4

**Consolidator**:
The LLM component that shows the pilot, after the flight, the flight's Collins concept and where it appeared in the conversation.
_See_: SC §12.6

**Pilot Model LLM**:
The LLM component that synthesizes accumulated evidence into the pilot model.
_Avoid_: Pilot Model (for the component)
_See_: SC §12.5, §17

**Context Assembler**:
"A ContextAssembler enforces each Role Input Contract." — SC §11.4

**Run Harness**:
"a thin deterministic Run Harness owns mechanical state, architectural constraints, and the immutable event record." — SC §14

**Flight Controller**:
The responsibility for conducting a flight.
_See_: SC §14

**Flight pipeline**:
"The flight pipeline is every step from the pilot's request for a flight, or from the preparation that comes before it, to the end of the Session Analyzer's work" — MVP §11

**Sweep**:
"the sweep is a job the worker runs every hour and when it starts, which reads the record and queues the job for whatever each ended flight still owes" — MVP §11
_See_: MVP §11, *The Run Harness*

**Refuse**:
"Refuse is the Run Harness's word for an output it will not use, a turn included" — MVP §11
_See_: MVP §11, *The Run Harness*

**Reject**:
"reject is only the Package Quality Gate's verdict" — MVP §11
_See_: MVP §11, *The Run Harness*

**Selective blindness**:
"Selective blindness is an architectural property enforced by context assembly." — SC §6.9
_See_: SC §11.3, §11.4

### Authored artifacts

**Authored artifact**:
"An authored artifact is one the design team writes or curates and the MVP runs on: a component reads it, enforces it, or is built to it." — MVP §12

**Generated artifact**:
An artifact the system writes, such as a Flight Package or an Evaluation Report.
_See_: SC §19.6

**Role Contract**:
"Stable prompts and behavioral contracts" — SC §6.5
_Avoid_: Runtime Contract, Evaluator Contract, and the other per-role names
_See_: SC §6.5, §17.3

**Role Input Contract**:
"A RoleInputContract is a source-controlled, human-readable and machine-enforceable allowlist and denylist." — SC §6.9

**Scenario grammar**:
"The scenario grammar is the grammar Product Constitution §17.1 requires to exist as a stated artifact, separate from whatever generates within it." — SC §19.2

**Variation Policy**:
"Defines dimensions through which practice instances may differ." — SC §6.6
_See_: SC §6.6, §10

**Package Quality Rubric**:
"Defines the semantic standards a generated Flight Package must meet before use." — SC §6.7
_See_: SC §6.7, §15.4

**Interface specification**:
The authored artifact that states what the pilot sees and what each act of the pilot does.
_See_: MVP §8

### The application

**Build**:
"A build is the fixed deployable package" — MVP §11
_Avoid_: artifact, for the deployable
_See_: MVP §11, *How the application runs*

**Release**:
"a release is a build together with its configuration" — MVP §11
_See_: MVP §11, *How the application runs*

**Real stack**:
"`up` builds and starts the real stack, on Anthropic's real models, with the settings in the checkout's `.env`" — MVP §11
_See_: MVP §11, *The local stack*

**Fake stack**:
"`up --fake` starts the fake stack: the same stack on a fake of Anthropic's API, so that it calls no real model" — MVP §11
_See_: MVP §11, *The local stack*

**Check stack**:
"`npm run check` runs its end-to-end tests on a throwaway stack of its own, the check stack" — MVP §11
_See_: MVP §11, *The local stack*

**Back office**:
The design team's web service for reading flights. It is not part of the application.
_Avoid_: admin, dashboard
_See_: MVP §1, §11; ADR 0002

### Governance

**Governing document**:
"A governing document is a document that states rules the product must satisfy." — PC §6

**Constitution**:
"A Constitution is a governing document that decisions are tested against: it states what any decision within its scope must satisfy." — PC §6

**Clause**:
"A clause is a rule together with any prose stating its warrant (§6)." — PC Document conventions
"A clause is a statement that binds, together with any prose stating how its compliance can be known." — SC §2

**Warrant**:
"A rule's warrant is how anyone could know whether it has been met." — PC §6

**Assurance**:
The System Constitution's name for how a rule's compliance can be known, stated in one of four registers: structurally enforced, mechanically auditable, semantically assessable, or empirically validated.
_See_: SC §4.7

**DecisionRecord**:
"concise rationale and consequences for a change to governance or domain definitions" — SC §19.7
_Avoid_: Decision Record

**Validation Register**:
"open hypotheses, experiments, test cases, results, failures, confidence, and next action" — SC §19.7

**ADR**:
A record of an architecture decision about the code.
_See_: docs/adr/README.md

**Design team**:
The people who design the product and write its authored artifacts.
_See_: MVP §1

**Design-team read**:
The design team's reading of a flight's record, the Flight Package against its outcome among it.
_See_: MVP §1; DR-0026
