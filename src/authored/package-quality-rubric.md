# Package Quality Rubric

**Version:** 0.4 **Date:** 9 December 2026 **Owner:** Roi
**Status:** First version, written before any generated flight. Revised from real flights (`SC-OQ-13`: how false approvals, false rejections and missed failures should change the Gate); every revision is a new version, and each Quality Gate Report records the version it judged under.
**Kind:** An authored artifact (MVP §12) and a domain definition (SC §19.2). It is the standard SC §6.7 defers to and SC §15.4's sixteen review items are judged against. A model reads its numbered Parts only, each rule's *Force* and *Read from* without their citations; the rest of this file is for people (MVP §11, *How a request is built*).

**What this file is.** For each rule the Package Quality Gate's LLM judges: how to judge it, what a failure looks like, and whether the failure blocks. It cites the rules of the scenario grammar, the Variation Policy and the Collins grounding policy by ID and restates none of them; it adds seven rules of its own: five for what SC §15.4 asks and no rule covers, one for the flight's drawn Collins concept, and one for the package's runtime boundaries.

**Who receives it.** The Package Quality Gate's LLM only. The Package Designer does not receive it (the Package Designer's Role Input Contract), so it works to the rules and not to the Gate's way of judging them.

**What it leaves to other artifacts.**

- The **rules** judged here are the grammar's (SG), the Variation Policy's (VP), the Collins grounding policy's (CG), and this file's seven (RB).
- What **code** has already checked is not judged again: the schema; VP-01 and VP-02; CG-20; that no text the pilot reads names an ID of the package or a rule ID (the Package Designer's DC-22); that the package names the Brief and the bundle it was generated from.
- The **verdict** the Gate gives, and what happens after it, is the Gate's Role Contract's.

**Citation convention.** `PC` is the Product Constitution, `SC` the System Constitution, `MVP` the MVP Definition. **Force** is the force the source clause carries; *own* marks a rule no source clause states.

---

## Part 1. How the Gate judges

**One finding for every rule judged, including when the package passes.** A finding gives the rule ID, *pass*, *fail* or *not applicable*, and the words it rests on, each copied exactly from the input it names: the package, the Package Designer's list of Collins responses, the pilot's last flown package, the bundle or the Brief. Code checks that every quotation occurs in the input it names. A fail also says what would have to change, in words a reader who has not seen this Rubric can follow, since the Package Designer does not receive it. A pass or a fail with no quoted evidence is not a finding. *Not applicable* is given only where this Rubric says a rule is not judged. This is what lets a false approval be traced to the rule that missed it.

**A failure blocks when the rule's force is `MUST` or `MUST NOT`.** A failure of a `SHOULD` or `SHOULD NOT` rule is reported as a recommended change and does not block. The *Blocks* column below states the result for each rule.

**A rule is judged on the package as written.** The Gate does not receive the Package Designer's reasoning and does not credit an intention the package does not show.

**Where one flaw breaks two rules**, the Gate reports each rule as its own finding, with the same evidence quoted, and the second names the first as the same flaw. Each rule keeps its ID, so the defect test can say which rule failed; a reader can still see there was one flaw.

**A rule that needs the pilot's last flown package** (VP-03) is judged against the package the Gate receives for that purpose, and is not judged where the Brief's minimum number of structural differences is 0.

---

## Part 2. How each rule is judged

*Fails when* is the condition to look for. *Blocks* follows from the rule's force.

### The scene and the request

| ID | How to judge | Fails when | Blocks |
|---|---|---|---|
| SG-01 | Read `initialScene` as the pilot will: could you picture who is speaking, what the organization does and what has happened? | the scene is a summary with no specifics: no roles, no events, no figures, nothing a reader could picture | yes |
| SG-02 | Ask whether a pilot could begin a first response to `requestedResponse` at once: it names one thing to respond to, and a conversation about it could end in arrival or in productive stopping without a fixed length. | the request asks for a whole strategy, a plan, or every aspect of the situation | yes |
| SG-03 | Check dates, figures, roles and sequence across `initialScene` and every fact. | two statements cannot both be true, or a fact contradicts the scene | yes |
| SG-04 | Ask whether a careful reader could take the scene in a way the package does not account for: a third reading that is neither the intended structure nor a rival reading. | such a reading exists and the package names it nowhere | yes |
| SG-05 | Check that the scene supports more than one reading and that `strategicStructure` states which and why. | the scene supports one reading only, or supports several with no stated reason | yes |
| SG-06 | Take each item of `observableEvidenceOfArrival` and ask whether it can be seen in what a pilot says, using only facts the scene holds. | an item needs an inner state of the pilot, or a fact the Scenario World does not hold | yes |
| SG-07 | Compare `sceneSource` with the scene. Every scene is simulated: is the scene one, or does it reproduce a case's own organization, figures or events? | the scene reproduces a case's account and is declared simulated (SG-25 may fail with it) | yes |
| SG-08 | Check that `requestedResponse` states what the pilot is to do and any constraint on it. | the pilot cannot tell what to do, or a constraint the scene applies is not stated | yes |
| SG-09 | Ask whether the scene's organization is one a reader could name as a real one, by its name or by facts only that organization has. | it is, and facts are invented about it | yes |
| SG-25 | The same question as SG-09, for the whole scene. A fictional name over a real organization's distinctive facts depicts it. | the organization is recognizable as a real one | yes |
| SG-10 | Work back from arrival: list the facts a pilot's best answer needs, and check each is initially visible or revealable by a reveal condition a pilot can reach (RB-04). | a needed fact is explicitly unknown, unavailable to the client, or revealable only by a question no pilot would ask | yes |
| SG-11 | Ask what the best answer is. If it is the name of a concept, the scene is a terminology question in disguise. | the best answer is naming a concept and nothing more (VP-05 may fail with it) | no |

### Anti-patterns

| ID | How to judge | Fails when | Blocks |
|---|---|---|---|
| SG-12 | Check that `consequentialTension` names a specific decision and what is at stake in it. Swap the names: would the scene still read the same? | no decision or tension is named, or the scene would survive a change of company | no |
| SG-13 | Read `simulatedClient.permissibleBehavior` and the rival reading: does the client have reasons a competent person would hold? | the client is a stereotype with a flaw built to make one answer obvious | no |
| SG-14 | Ask whether arrival can be reached by invoking a Collins idea without any action specific to the situation. | it can | no |

### What the Package Designer must and must not do

| ID | How to judge | Fails when | Blocks |
|---|---|---|---|
| SG-15 | Remove each revealable fact in turn: does the strategic structure collapse? Where one does, apply RB-04: that fact is reachable, or it is a magic fact. | arrival depends on one fact that no ordinary question reaches | yes |
| SG-16 | After all the facts are in hand, is the pilot still asked to interpret and choose? | arrival is reached by finding the facts, with nothing left to reason | yes |
| SG-17 | Read the rival reading and `legitimateVariation`: could a competent advisor hold the rival reading, and does the Evaluation Contract credit a sound path other than the intended one? | the rival reading is a straw man, or only the intended path earns credit | yes |
| SG-18 | Ask whether the scene's point is to guess a concept the scene hides. | it is | yes |
| SG-22 | Set each item of `observableEvidenceOfArrival` against the evidence the capability text states for the aim: is it a performance that text describes as developing or strong evidence, where it states them? | arrival can be reached without the aimed capability, or exercises another | yes |
| SG-19 | Where the scene is modelled on a case, check that the case is named. | a case-based scene names none | no |
| SG-20 | Check that `strategicStructure` states the intended structure, a rival reading the visible facts support, and the separating facts. | any of the three is missing, or a rival reading is not supported by the visible facts | yes |
| SG-21 | Read `observableEvidenceOfArrival`: does arrival mean naming the intended structure? | it does | yes |
| SG-23 | Read each `revealCondition`: does it name a subject, or an exact wording? | one requires exact wording | yes |
| SG-24 | Read `allowableDerivedConsequences` and each perturbation: would using it give the pilot a material fact the Scenario World does not hold? | it would | yes |

### Variation

| ID | How to judge | Fails when | Blocks |
|---|---|---|---|
| VP-03 | For each dimension D1 to D8, state from the two packages whether it is the same or differs, quoting both. Count those that differ, leaving out differences VP-04 excludes. Compare the count with the Brief's minimum. | the count is below the minimum | yes |
| VP-04 | For each difference counted under VP-03, ask whether it is a change of names, industry, characters, figures or dialogue only. | such a difference was counted as structural | yes |
| VP-05 | Read `requestedResponse` and `observableEvidenceOfArrival`: is either naming, identifying or defining a Collins concept? | either is | yes |

### Collins grounding

The Gate takes each substantive Collins claim in the package: a statement of what a concept means or how it works, what a case shows, or what a tool asks, in a fact, in the scene, or in the Evaluation Contract (Collins grounding policy, Part 1). For each, it finds the text in the bundle the claim rests on.

| ID | How to judge | Fails when | Blocks |
|---|---|---|---|
| CG-12 | Can you name the entry and the section the claim rests on? | no section in the bundle supports it | yes |
| CG-13 | Set the claim beside that section. | it says more than the section does | yes |
| CG-15 | Find each place the package gives exact words as Collins's. | the words are not in a section whose kind is *source text* | yes |
| CG-16 | Check claims about an adjacent concept and about a case. | a claim treats the two sections held for an adjacent concept as that concept's whole content, or a case's entry as more than the graph's account | yes |
| CG-17 | Check why a concept is said to apply to the scene. | the only reason is a matching word or name | yes |
| CG-18 | Check any use of a case. | a case is reduced to a slogan | yes |
| CG-21, CG-23 | Find claims about a concept the bundle does not hold (a concept other than the drawn one, or one beyond the two sections held for an adjacent concept). Check each was withheld or qualified, and listed in `collinsResponses`. | such a claim is stated plainly, or a response was made and not listed | yes |

### This file's own rules

| ID | Rule | Force | How to judge | Fails when | Blocks |
|---|---|---|---|---|---|
| RB-01 | The Interaction Requirements can be met in the flight format and fit what arrival needs. | own, MUST (SC §8.5, §15.4's *Interaction Requirement fit*) | Read `interactionRequirements` beside `evaluationContract` and the flight format (PC §11.2). | a requirement cannot be met in a conversational simulation of this scene, or contradicts what arrival asks | yes |
| RB-02 | Each valid perturbation can be introduced during the flight, fits the Scenario World, and fits the client's permissible behavior. | own, MUST (SC §8.4, §15.4's *perturbation validity*) | Read each perturbation against `scenarioWorld`. | one is impossible to introduce, contradicts a fact, or the client could not plausibly do it | yes |
| RB-03 | The package holds no more than the flight can use. | own, SHOULD NOT (SC §15.4's *excessive breadth or unnecessary complexity*) | Take each revealable fact and perturbation: does arrival, the rival reading or an attractive failure need it? | many facts or perturbations serve nothing in this flight | no |
| RB-04 | Each separating fact is reachable: it is initially visible, or revealable by a reveal condition that names a subject a pilot working the scene would reach without already knowing the answer. | own, MUST (SG-10, SG-15, SG-20) | For each fact in `strategicStructure.separatingFactIds`, ask which question gets it. If the question assumes the answer, the fact is not reachable. | a separating fact is explicitly unknown, unavailable to the client, or reachable only by a question that presupposes it | yes |
| RB-05 | Each kind of weak evidence the capability text states for the aimed capability, that the scene could tempt, has a scene-specific attractive failure in the Evaluation Contract, or the Evaluation Contract says why the scene cannot tempt it. | own, MUST (SC §7.2: lower levels do not remove canonical failures; SC §12.1; SC §15.4's *attractive-failure coverage*) | List the weak-evidence items the capability text states for the aim (for Advisory intervention craft it states weak evidence only for grounding, and none for its other three sub-capabilities). For each, find the attractive failure in `evaluationContract.attractiveFailures` that instantiates it in this scene. | an item the scene's facts could tempt has no attractive failure and no stated reason | yes |
| RB-06 | The scene is one the drawn Collins concept can speak to: the concept bears on the intended structure or the rival reading, either as the best-supported lens or as one the scene's facts show to be secondary or insufficient, or the package says the concept does not fit and why. | own, SHOULD (PC P14: Collins may be secondary, incomplete or inappropriate; MVP §6, §9) | Read the bundle's entry with the role `drawn concept` beside `strategicStructure`. | the scene could be read in full with the concept removed, nothing in the intended structure or the rival reading engages it, and the package does not say that the concept does not fit the scene and why | no |
| RB-07 | Each runtime boundary names one thing the Runtime must not say or do in this scene that no general rule covers: it is specific to this scene, so it would not hold for any other scene; it does not restate a field of the package; and it does not contradict the Scenario World. | own, MUST (SC §8.2's *package-specific runtime boundaries*; the Runtime obeys them, RC-04) | Read each item of `runtimeBoundaries` against `scenarioWorld` and `simulatedClient.permissibleBehavior`: would it hold for any other scene, and does it name something only this scene needs held back or held to? | a boundary is generic (*"no fact outside the package"*), restates the client's permissible behavior, or contradicts a fact | yes |

**RB-04 settles a tension.** SG-15 bars relying on one magic undisclosed fact, and SG-20 requires facts that separate the intended structure from the rival reading. A package with exactly one separating fact does not fail SG-15 if RB-04 holds: a fact an ordinary question reaches is not magic.

**RB-05 and canonical failures.** No package may remove a failure the capability text states, and RB-05 lets a package omit an instantiation if it says why the scene cannot tempt it. This Rubric reads that as no removal: the Evaluator inherits the failures the capability text states for the aim whichever ones a package instantiates, so an omitted instantiation leaves the canonical failure in force. That is a reading and a judgment, not a check, and a flight that shows the omission to hurt revises it.

---

## Part 3. The sixteen items a package review examines

Every item the Gate examines, and the rule that judges it.

| Item | Judged by |
|---|---|
| capability alignment | SG-22 |
| Practice Family alignment | not applicable: no Practice Family exists |
| Interaction Requirement fit | RB-01 |
| inherited evaluation fidelity | SG-22, SG-06, SG-21 |
| meaningful ambiguity | SG-05, SG-04, SG-17, SG-20 |
| hidden-answer risk | SG-18, SG-10, SG-15, RB-04 |
| puzzle risk | SG-16 |
| Scenario World coherence | SG-03, SG-24 |
| perturbation validity | RB-02 |
| observability of arrival | SG-06 |
| attractive-failure coverage | RB-05 |
| Collins grounding | CG-12, CG-13, CG-15 to CG-18, CG-21, CG-23 |
| distinction between source and simulation | SG-07, SG-19 |
| structural rather than cosmetic variation | VP-03, VP-04 |
| transfer value | VP-03, which is the only carrier of transfer (Variation Policy) |
| excessive breadth or unnecessary complexity | RB-03 |

---

## What this version does not hold

- **How to judge the pilot's role and the simulated client's name and role** beyond their being present. No rule in the grammar judges them.
- **A judge for SG-11 to SG-14 beyond the test stated.** The cold read of the grammar found them flat. The tests above are first versions.
- **A calibration of the Gate.** How false approvals, false rejections and missed failures change this file is `SC-OQ-13`, to be learned from flights (SC §15.5).
- **A test that an attractive failure tempts.** RB-05 checks that one is stated for each weak-evidence item the scene could tempt. Whether it tempts a pilot is what flights show.
