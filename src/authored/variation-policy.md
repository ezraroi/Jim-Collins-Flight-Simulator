# Variation Policy

**Version:** 0.6 **Date:** 19 December 2026 **Owner:** Roi
**Status:** First version, written before any generated flight. Revised from real flights; every revision is a new version, and each Flight Package records the version it was generated under.
**Kind:** An authored artifact (MVP §12) and a domain definition (SC §19.2). It is the policy SC §6.6 defines and SC §12.1 requires the Package Designer to obey. A model reads its numbered Parts only, each rule's *Force* and *Read from* without their citations; the rest of this file is for people (MVP §11, *How a request is built*).

**What this file is.** The rules for how one flight must differ from the pilot's earlier flights. Part 1 holds the two closed lists a Flight Package declares from, the eight structural dimensions, and the lists the simulated client's name is drawn from. Part 2 states the rules, each read from named fields of the Flight Package and the Practice Brief.

**Part of this policy:** [`variation-policy.ts`](variation-policy.ts), which holds the policy's version, the two closed lists, the name lists, and the number VP-03 uses. The lists are not repeated here, so they have one source. A change to any list is a new version of this policy.

**Who receives it.** The Package Designer generates within it and does not set its own bounds (SC §10.5). The Package Quality Gate checks each generated Flight Package against it and reports a failure by rule ID. The Flight Package schema checks VP-01 (its closed lists), and code checks VP-02 (`check-package-against-brief.ts`); the Gate's LLM judges VP-03 to VP-05.

**What it leaves to other artifacts.**

- The **shape** of a Flight Package, including the `organization` field, is the Flight Package schema's.
- The **Practice Brief** carries the per-flight values: the patterns to avoid and the minimum number of structural differences. The Practice Selection Policy computes them, under the Practice Selection Strategy (`practice-selection-strategy.md`).
- Whether a scene is a valid scenario at all is the scenario grammar's. Every grammar rule is judged on one scenario alone; every rule here compares a scenario with the pilot's earlier flights, except VP-01, VP-05 and VP-06.
- **How** the Package Quality Gate judges VP-03 to VP-05, and which failures block, is the Package Quality Rubric's (SC §6.7).
- **Which package the Gate and the Package Designer receive as the pilot's last flown package** is for the Role Input Contracts (SC §6.9).

**Citation convention.** `PC` is the Product Constitution, `SC` the System Constitution, `MVP` the MVP Definition. **Force** is the force the source clause carries; *own* marks a rule no source clause states, at the force this policy gives it. A rule with force `MUST NOT` states the condition that is barred. **Judged by** says who decides the rule: code, or the Package Quality Gate.

---

## Part 1. What the rules use

### 1.1 The two closed lists

A Flight Package declares one **industry** (what the organization does) and one **organizational form** (how it is owned and run), each a value from its closed list, `industries` or `organizationalForms`. There is no *other* value: a package whose scene fits no value is regenerated, and a value that is missing becomes a new version of this policy. Code can only count declared values, and a closed list is what makes a count reliable.

The package's field is `organization` (`industry`, `organizationalForm`). It also holds the organization's `name`, which no rule here counts: a different name is not a structural difference (VP-04).

### 1.2 The eight structural dimensions

Structural variation may alter eight things. This policy takes those eight, in the words of the clause that lists them. A package **differs** from another in a dimension when the two differ in what that dimension names. The **read from** column is where a reader looks in the Flight Package; where no field holds the dimension, the Gate reads it from the scene as a whole.

| ID | Dimension | Read from |
|---|---|---|
| D1 | the type of missing evidence | `scenarioWorld.facts` whose status is *explicitly unknown* or *unavailable to the simulated client* |
| D2 | the form of client resistance | `validPerturbations` of kind *resistance*; `scenarioWorld.simulatedClient.permissibleBehavior` |
| D3 | whether an intervention becomes unavailable | `validPerturbations` of kind *constraint* |
| D4 | whether new evidence contradicts the initial reading | `validPerturbations` of kind *fact*; `strategicStructure.rivalReadings` |
| D5 | who possesses authority | no field; the scene as a whole |
| D6 | whether the client's stated constraint is accurate | `scenarioWorld.facts` |
| D7 | which second-order consequence matters | no field; the scene as a whole (`consequentialTension` is the nearest field) |
| D8 | whether Collins remains the primary lens | no field; the scene as a whole, read against the flight's Collins Evidence Bundle |

**The pilot's last flown package on an aim** is the last Flight Package the pilot flew for that aim, meaning the last one that reached the Runtime. A package generated and rejected, or generated and not flown, is not one.

### 1.3 The simulated client's name

The simulated client's name is not the Package Designer's to choose. Code draws it for each flight from lists grouped by culture, and the Practice Brief carries it; code writes it into the Flight Package, and the Package Designer writes everything else about the client: the job title, and a background that fits the name, which goes in the client's permissible behavior. Each culture has 8 first names and 8 family names, and a name is one first name and one family name of the same culture, given name first. A different name is not a structural difference (VP-04).

---

## Part 2. The rules

### Surface variation, counted by code

| ID | Rule | Force | Judged by | Read from |
|---|---|---|---|---|
| VP-01 | A Flight Package declares one industry and one organizational form, each from the closed lists `industries` and `organizationalForms`. | own, MUST (PC §19.3: scenarios vary in industry and organizational form) | code | `organization` |
| VP-02 | A Flight Package's industry is not among the industries in its Practice Brief's patterns to avoid, and its organizational form is not among the forms. | own, MUST NOT (PC §19.3: the same organizational pattern is not reused *repeatedly*; this policy reads *pattern* as each of the two, and *repeatedly* as any reuse within the pilot's last 5 flights, which is stricter than the clause) | code | `organization`; the Brief's `patternsToAvoid` |

Scenarios are required to vary in industry **and** in organizational form. A rule on the pair alone would let one stay fixed while the other changed, so VP-02 applies to each. A package that passes VP-02 also differs from each of the pilot's last 5 flights in the pair.

### Structural variation, judged by the Gate

| ID | Rule | Force | Judged by | Read from |
|---|---|---|---|---|
| VP-03 | Where the Brief's minimum number of structural differences is above 0, the package differs from the pilot's last flown package on the same aim in at least that many of the eight dimensions D1 to D8. | own, MUST (SC §10.5 and §12.1: obey the policy; PC §19.3: transfer practice preserved. The number is this policy's own.) | Gate | the dimensions' fields (Part 1.2); the Brief's `scenarioVariationConstraints` |
| VP-04 | A difference in names, industries, characters, numbers or superficial dialogue is not a difference in a dimension of VP-03. | own, MUST NOT count (SC §10.1; SC AT-08) | Gate | the two packages |
| VP-05 | Neither the requested response nor what the Evaluation Contract counts as arrival consists of naming, identifying or defining a Collins concept. | own, MUST NOT (PC §17.4: concept identification is not the dominant recurring scenario format) | Gate | `requestedResponse`; `evaluationContract.observableEvidenceOfArrival` |

**VP-03 applies from a pilot's second flight on an aim.** The Brief's minimum is 0 for an aim the pilot has not met, and the rule then holds nothing. It also needs the pilot's last flown package on the aim to be in front of the reader who judges it; which package the Gate and the Package Designer receive is for the Role Input Contracts.

**VP-03 is the only carrier of the rule that flights practise transfer, and it carries it narrowly:** the same aim, met again in a scene that differs structurally. It does not carry how far one scene lies from another, or transfer across different aims.

**VP-05 is stricter than the rule that concept identification is not the dominant scenario format.** That rule bars a dominant format across many flights, which no single scene shows. This rule bars it in each scene, so no flight can be one. A Conceptual accuracy flight must therefore test a pilot's use of a concept and never their recall of it. VP-05 overlaps SG-18 (no hidden-answer concept quiz) and SG-11 (more than a disguised terminology question): SG-18 bars a quiz whose answer is hidden, SG-11 asks for more than a terminology question at `SHOULD`, and VP-05 bars every flight whose request or arrival is naming, identifying or defining a concept, whether hidden or open.

### The Package Designer's part

| ID | Rule | Force | Judged by | Read from |
|---|---|---|---|---|
| VP-06 | The Package Designer generates within VP-01 to VP-05. It does not decide what counts as a difference between two packages; the Gate does (VP-03, VP-04). | MUST NOT be solely responsible for deciding what variation means (SC §10.5); MUST obey variation constraints (SC §12.1) | the design (this policy and the Gate's Role Contract) | the Gate's Quality Gate Report |

---

## What this version does not hold

- **How far one scene lies from another** (transfer distance), and **transfer across different aims**.
- **A threshold beyond a guess.** The 2 of VP-03 has no flight behind it; SC OQ-06 leaves open which dimensions create genuine transfer.
- **Lists of kinds** of strategic structure. Each package states its structure in words (scenario grammar).
- **How a Practice Family would vary its instances** (SC §10.4). No Practice Family exists in the MVP.
- **A rule on the other SC §6.6 dimensions** (organization size, the pilot's advisory role, client authority, decision type, pressure mechanism, concept visibility, conversational setting, scenario source). *Collins concept neighborhood* is varied by the concept draw (PS-07 of the Practice Selection Strategy); the rest are not governed.
- **A count of concept identification across flights.** VP-05 makes it unnecessary.
