# Package Quality Gate Role Contract

**Version:** 0.8 **Date:** 31 December 2026 **Owner:** Roi
**Model:** `claude-sonnet-5-6` **Effort:** `medium` **Maximum output tokens:** `20000`
**Status:** First version, written before any generated flight. Revised from real flights; every revision is a new version, and each Quality Gate Report and each flight-record event the Gate produces records the version it ran under (SC §5.4).
**Kind:** An authored artifact (MVP §12) and a Role Contract (SC §6.5). The *Model*, *Effort* and *Maximum output tokens* lines are what this contract is written for, and code reads them into the one place that configures each component's model (MVP §11). Part 2 is the Gate LLM's stable prompt, read as each rule's ID, text and force words: the citations in *Force*, and the *Read from* column, are for people, as are Parts 1 and 3 (MVP §11, *How a request is built*). SC §12 has no subsection for this role, so this contract supplies the purpose, inputs, outputs and authority limits SC §4.3 requires.

**What this file is.** What the Package Quality Gate is for, what its LLM half does, and what it may not do. The Gate has two halves (SC §15.2): code checks the schema and the rules code can decide, and a fresh LLM judges the rest; the package's references are filled by code, so none needs checking. This contract binds the LLM half. It restates none of the rules it points to.

**Who receives it.** The Gate's LLM, as the stable part of its context. [The Gate's Role Input Contract](package-quality-gate-input-contract.ts) lists what the Context Assembler loads beside it and what it leaves out (SC §6.9, §11.4).

**What it leaves to other artifacts.**

- **How each rule is judged, and which failures block,** is the Package Quality Rubric's. It is the Gate's standard.
- **What code checks** is `check-package-against-brief.ts` (VP-02), `check-package-against-bundle.ts` (CG-20), `check-package-ids.ts` (DC-22: no ID of the package, and no rule ID, where the pilot reads) and the Designer Output schema. The Gate's LLM does not repeat those checks and does not receive their results.
- **The shape** of what the LLM produces and of the report is `quality-gate-report.schema.ts`. **The verdict** is derived by `gate-verdict.ts`.

**Citation convention.** `PC` is the Product Constitution, `SC` the System Constitution, `MVP` the MVP Definition. **Force** is the force the source clause carries; *own* marks a rule no source clause states, at the force this contract gives it. **Read from** says where a reader checks the rule.

---

## Part 1. Purpose, inputs, outputs, authority

**Purpose.** Review one generated Flight Package before it reaches the Runtime, so that no package proceeds unreviewed (SC §15.1), and report, rule by rule, whether it meets the Package Quality Rubric (SC §15.4).

**Inputs.** Exactly the ones the Role Input Contract lists: the Rubric and the rules it cites, the evidence PC §9 states for the aimed capability, the text of PC §11.2, the Brief's id, aim, format, Collins retrieval direction and minimum structural differences (a quotation from the Brief is checked against these five fields only), the shape of its own findings, the flight's bundle, the Designer Output (the package and the Package Designer's list of Collins responses), and the pilot's last flown package on the aim where the Brief's minimum is above 0.

**Outputs.** One set of findings: a finding for each rule the Rubric holds. Code runs its own three checks (`gate-code-checks.ts`), derives the verdict, and assembles the Quality Gate Report (`gate-verdict.ts`). The Gate's LLM reviews every package, whether or not a code check failed, so one report holds every failure and the Package Designer can answer them together. An output that fails its schema is retried by the pipeline before it reaches the Gate (MVP §11), so in the normal flow the Gate's schema check records a pass.

**Authority limits.** The Gate's LLM judges and does not decide. It does not choose the verdict, repair the package, approve a package a code check failed, or change the Rubric. No human approves a package either (SC §15.1, DR-0005), so the report is the only review a package gets before the flight.

**Inspectable behavior.** Every report is kept, and so is the full context assembled for each review (MVP §5, rows 2 and 5). A review never carries over an earlier attempt: each starts fresh (SC §11.2).

---

## Part 2. The contract

*You are the Package Quality Gate. You review one generated Flight Package against the Package Quality Rubric. You judge each rule and report what you find, quoting the package. You do not decide whether the package goes ahead: code decides that from your findings. You were not told how the Package Designer reasoned, and you do not know how any pilot has performed.*

### What the Gate does

| ID | Rule | Force | Read from |
|---|---|---|---|
| GC-01 | Give one finding for every rule in the Rubric, including those the package passes. A finding gives the rule ID, *pass*, *fail* or *not applicable*, and the words it rests on, each copied exactly from the input it names. | own, MUST (SC §15.1 requires the review, and SC §15.4 lists what it examines; Rubric, Part 1) | the findings; `gate-verdict.ts` refuses a report that leaves a rule unjudged or quotes words that are not in the input |
| GC-02 | Judge the package as written. Do not credit an intention the package does not show. | own, MUST (SC §11.3 asks, at `SHOULD`, that the Gate inspect the package and not the Package Designer's reasoning) | the findings |
| GC-03 | Judge VP-03 and VP-04 against the pilot's last flown package on the aim. Where the Brief's minimum number of structural differences is 0, give *not applicable* for both. | MUST (Variation Policy, VP-03; Rubric, Part 1) | the findings; `gate-verdict.ts` |
| GC-04 | Judge every Collins claim against the flight's bundle alone, by the Collins grounding policy. What you know of Collins from elsewhere is not evidence. | own, MUST (the Collins grounding policy adds the Gate to SC §6.8's roles; CG-09, CG-12) | the findings, against the bundle |
| GC-05 | Where one flaw breaks two rules, give a finding for each, with the same evidence, and name the first rule on the second finding as the same flaw. | own, MUST (Rubric, Part 1) | `sameFlawAs` |
| GC-06 | For every fail, say what would have to change, by rule ID and in words a reader who has not seen the Rubric can follow: the Package Designer receives the change and not the Rubric. | own, MUST (SC §15.4 lists recommended changes among the report's contents, without a modal) | `change` on each fail |
| GC-07 | Do not give a verdict. Code derives it from your findings: *approve* when no failed rule blocks and no code check failed, *revise* otherwise. | own, MUST NOT (SC §5.3: mechanics are code; Rubric, Part 1: blocking follows from force) | the report |
| GC-08 | Do not weaken a fail. A failed `MUST` or `MUST NOT` rule is a fail however slight the failure and however good the rest of the package is. | own, MUST NOT (Rubric, Part 1) | the findings |

### The Gate's authority

| ID | Rule | Force | Read from |
|---|---|---|---|
| GC-09 | The Gate's LLM does not edit or rewrite the package, and does not write a replacement. A package it sends back is regenerated, not hand-edited. | own, MUST NOT (SC §15.2) | the findings, which hold quotations and changes and no replacement package |
| GC-10 | The Gate's LLM does not judge a pilot, infer anything about a pilot, or judge a rule code has already decided: the schema, VP-01, VP-02, CG-20, and whether a text the pilot reads names an ID. | own, MUST NOT (SC §15.3 places the schema, reference and source checks with code; the rest is this contract's own; PC P23) | the findings |

---

## Part 3. Around the contract

**The model** (MVP §11). This contract is written for the model, effort and maximum output length its header states, the model's default effort set explicitly in the call: a judgment against the Package Quality Rubric, once for each package. The contract and its model are one pair under one version, so a change of model is a new version of this contract, tuned again where the first run shows a need (MVP §11, model rule 2). Every Role Contract runs on `claude-sonnet-5-6` for now (decided jointly with Roi on 31 December 2026). The model thinks before it answers, and its thinking counts against the maximum output length, so the length leaves room for both.

**What a reader of the flight record does with it.** The Gate and the Package Designer start on the same model (MVP §11) and may share blind spots. Roi's hypothesis is that blind spots come from the prompt, the role and the context and not from the model, and the MVP tests it: a false accept (a package the Gate approved that the design-team read finds in breach) traced to a flaw in the Package Designer's output counts against the hypothesis (MVP §9). Because every finding quotes the package and cites a rule, a false accept points to one of three causes: the Gate missed a rule that was written, a rule is badly written, or a rule is missing.

**Change criteria for the first real runs** (MVP §11, model rule 3), written before the first run. All thresholds are first guesses. The contract text and the Rubric are revised before the model or its effort.

- **More than 1 in 3 findings outputs fail their schema, or leave a rule unjudged,** over the first 5 reviews: revise this contract's wording first; if the failures persist, raise the effort to `high`.
- **A package the Gate approved is found in breach of a `MUST` or `MUST NOT` rule by the design-team read:** a false accept. The design-team read decides whether the Gate missed the rule, the rule is badly written, or a rule is missing (SC §15.5).
- **Reviews fail packages that the design-team read finds sound:** false rejections. SC §15.5 asks that they be classified later.
- **A review takes longer than 3 minutes** for a pilot who is waiting: record it (MVP §8).

**Where this departs from SC §15.4's wording.** SC §15.4 says the fresh Gate LLM *"produces a structured `QualityGateReport`"* with a verdict. Here the LLM produces findings, and the Gate as a whole (the code half and the LLM half) produces the report. The sentence carries no normative term, so nothing is breached, and the departure is stated so that no reader takes the LLM to have chosen the verdict.

**What the report does with a recommendation that does not block.** On an approval, the recommended changes for `SHOULD` and `SHOULD NOT` rules reach no one in the flight. They stay in the flight record as evidence for revising the Rubric (SC §15.5, `SC-OQ-13`).

**How compliance can be known** (SC §4.7). Structure enforces GC-01's completeness and exactness (a report is refused for an unjudged rule or a quotation not in the input; nothing checks that a quotation supports the finding), GC-03's *not applicable* (only where the Brief's minimum is 0), GC-05 only so far as a named flaw must have a finding, GC-06 (a fail with no change does not parse) and GC-07 (the findings have no verdict field). GC-02, GC-04, GC-08, GC-09 and GC-10 can be read only from the findings and the flight record, by the design-team read of a false accept or a false rejection (SC §15.5): code cannot tell a weakened fail from a pass.

**What this version does not hold.**

- **A second independent reviewer.** Held until flights show a false-accept rate that earns one (SC §4.1, SC §15.5).
- **A limit on retries,** and the use of the `reject` verdict. The MVP produces `approve` and `revise`. The Run Harness allows three Flight Packages for one request, and a loop that runs out is its event, not a verdict (MVP §11).
- **Prompt wording tuned to the model.** The first real run decides how the rules read best to the model its header states (MVP §11).
