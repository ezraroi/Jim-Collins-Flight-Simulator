# DR-0017 — A committed rule is repaired, not raised

**Status:** Adopted
**Date:** 31 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24) · **Register:** `SC-D-09`, `SC-D-11`, `SC-D-12` · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** `docs/governance/system-constitution.md` §15.1, §15.2, §16.6 · `CLAUDE.md`

---

## Decision

**Three gaps of one shape — the set states a rule and binds it nowhere — are decided by one test rather than three times over.**

> **Has the set already committed to this rule, by a shed taken on the claim that it holds, or by an adopted decision?**
>
> If yes, stating it at force requires nothing the set does not already require. That is a compliance repair, and the pass's bar on raises does not engage.
> If no, stating it originates a rule the set has never decided, and the bar refuses it.

**The test is mined, not coined.** Two clusters already registered clauses on it by name — §12.2's preamble and §14.1's step 3, both recorded as *"Compliance repair, not a raise"* and *"It requires nothing the set does not already require."* This states the discriminator they used.

**Three verdicts:**

| | Committed | Verdict |
|---|---|---|
| `SC-D-09` — nothing requires a `FeedbackRecord` to be created or retained | **By a shed.** The Product Constitution gave up relevance, burden and interaction-preference feedback naming §16.6 as the carrier | **Repair** — §16.6 at `SHOULD` |
| `SC-D-12` — no human is barred from approving a package instance | **By an adopted decision.** [DR-0005](0005-the-human-authors-the-gate.md) ruled that nobody approves an instance | **Repair** — §15.1 at `MUST NOT` |
| `SC-D-11` — nothing bars the pilot revealing hidden facts or deciding compliance for their own run | **No.** AT-26 names the acts; §20 rules that an acceptance test states no rule; no shed, no decision, no parent | **Record, not repair** |

## Rationale

### The question is not warrant, and establishing that is what made it decidable

All three clauses already state their own gap in situ, in their own words — §16.6, §14 and §15.2 each said plainly that the rule was unbound. So Product Constitution §6 was satisfied and §4.7's in-situ pattern had done its work. **On the pass's own axes the documents were already compliant.**

What was left is a product question: does the product want each rule? That is the Architect-Director's, not the disposition instruments'.

### Why one test rather than three rulings

Each gap had been refused by its own cluster on the same ground — *it originates a rule the cluster was not asked for and would owe a DecisionRecord*. **That ground was scope, never merit.** Three separate rulings invite the third getting a different answer than the first two by accident, which is the failure this record exists to prevent.

### The near-miss that looks like a counterexample

`SC-D-08` — nothing barred the pilot reading the Flight Package — was this exact shape and was **fixed** ([DR-0013](0013-the-package-is-unread.md)). It could be, because it rode in on the **shed-member rule**: removing §15.2's step 3 dropped a member, and a dropped member travels into the carrier and takes the carrier's force. That is a mechanical consequence of a shed. **None of these three has a shed to ride in on**, which is why four clusters refused them and one did not.

### The alternative test, and why it loses rather than merely scoring worse

*Could the MVP violate it?* returns yes / yes / no and would repair `SC-D-09` and `SC-D-11` and defer the approval rule. It is not the pass's `binds` column: that column tests **a clause that exists**, and here there is none, so the question becomes *could the MVP violate this rule if we wrote it* — a different question wearing the same name. **It cannot distinguish origination from repair at all**, and origination is exactly what the raise bar is about.

### `SC-D-09`'s force is the shed's, not a choice

The Product Constitution clause whose shed named §16.6 as the carrier was a sixteen-field list under a **`SHOULD`**. Writing `MUST` would state the rule more strongly than the claim that was made about it, which is the failure this whole pass exists to stop. `SHOULD` makes the claim true at exactly its own strength, and the unevenness beside AT-12's `MUST` over a *correction* is now stated in the clause as the design.

**Registering §16.2's preservation stem was the other available route and was refused.** That clause's `MAY` gates *synthesis* on the artifacts existing and requires none of them to exist, so closing the gap there would have reached the whole six-item run record — a far wider raise than the shed asserted.

**The `SHOULD` is scoped to feedback *other than a correction*, and the scope is the same argument as the force.** An unqualified sentence would have restated at `SHOULD` a duty AT-12 binds at `MUST` over that one category — a lower document carrying its parent weaker, which is `CM-D-02`'s shape committed in the sentence closing a warrant gap. The shed only ever claimed the non-correction categories, AT-12 having covered corrections all along, so the repair carries exactly the commitment and no more.

### `SC-D-12`'s scope was checked against DR-0005 rather than inherited

DR-0005's Decision line reads *"No human approves a Flight Package instance before flying it"*, and its third line says *"regenerated, never hand-edited by someone who may fly it"* — both of which could scope the rule to whoever flies, which §14 already carries, dissolving the gap entirely. **They do not.** Its Consequences state that *"§14's package-approval seat is empty by architecture"* and that *"a gate seat that contains no human at all is a stronger guarantee than a bar on one human occupying it."* The wide rule was adopted deliberately, as the stronger guarantee.

### Why §15.1 and not §15.2 or §14

**§15.2 is barred by its own warrant** — the composition is marked for relocation, and *registering a clause on its way out asserts as a system rule the very thing that verdict calls a design choice.* **§14 is pilot-scoped**: its three limbs govern what the pilot may not do during their own flight, and a prohibition reaching every human is not that section's subject. **§15.1 stays, carries the gate's only binding rule, and its warrant already names DR-0005's stakes.**

The prohibition is stated as **procedural rather than architectural**, on `CM-D-01`'s pattern and §14's precedent: its violation is a person having read something before any context assembly exists, so §6.9 cannot reach it and the Assistance Profile — recording only what the system supplied *during* the run — leaves no trace of it.

### What `SC-D-11` ships as

**AT-26 keeps naming two acts that nothing in either document prohibits** — *reveal hidden facts*, *decide compliance for that run* — permanently, with the gap stated in §14's warrant. This is the uncomfortable half of the ruling and it was weighed rather than discovered: the first pilot flies his own flights, so it is the gap with the most available violation, and the test declines to close it because the set has never decided the rule. **Trimming AT-26 to mirror §14 stays refused** — that would remove the set's only statement of both acts, which is force-reduction by deletion.

## Consequences

**Five edits, all in the System Constitution, plus one pointer.** §16.6 gains a retention `SHOULD` and its closing warrant is restated present-tense; §15.1 gains the approval `MUST NOT` and a procedural-assurance paragraph; §15.2's warrant is repointed from §14 to §15.1; `CLAUDE.md`'s spine cites §15.1 rather than §15.2 for *no human approves an instance*.

**No Product Constitution edit is implied, established rather than assumed.** That document states no approval rule anywhere, carries zero occurrences of AT-26's two orphan acts, and AT-12's `MUST` reaches a correction only. A fix wanting a *principle* rather than a mechanism would have reached it; none did.

**AT-10 gains a clause behind it.** *"The disagreement must be typed and preserved with the evidence"* read for a preservation this document did not require. It now reads against §16.6's retention `SHOULD`.

**The test is available to whatever meets this shape next**, and it is the discriminator to cite before proposing any registration in a document this pass has finished.

**Overturnable.** By [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s test this is a real decision: no rule in force entailed it, four clusters had refused these three on scope, and the reading that dissolves `SC-D-12` was live in DR-0005's own Decision line until it was checked.

---

## Correction — 31 August 2026, from the whole-document cold read

**Found by the blind read this ticket ran after the record was committed** — a fresh reader holding the two Constitutions and nothing else. **The Decision above stands. One paragraph of the Rationale does not**, and it is left as written per the standing rule that a superseded argument stays legible; this block carries the correction. Nothing new was decided, so no superseding record is owed.

### The scoping paragraph was wrong, and the sentence it justified is reverted

The paragraph beginning *"The `SHOULD` is scoped to feedback other than a correction"* rested on a premise the reader falsified: that **Product Constitution AT-12 covers corrections as a kind**. It does not.

- **AT-12's `Given` is a single case** — *"the pilot explains that a weak response resulted from ambiguous wording rather than conceptual difficulty"* — a correction of the system's reading of a response. **It names none of §16.6's seven categories**, and in that taxonomy sits nearest *Professional-judgment dispute*, which the carve-out did not remove.
- **The Product Constitution's own Document conventions scope it further**: *"Examples clarify the specification but are not the only valid product behavior."* Generalising AT-12's `MUST` from its example to a category was never supported.
- **And the carve-out contradicted §8.11**, which defines a `FeedbackRecord` as *"a structured record of the pilot's **factual corrections**, disputes, experience feedback…"*. The definition places corrections inside the object; the scoped rule removed them from the duty to create it. **A definition and a rule in one document pointing opposite ways.**
- **Its net effect was to reopen the gap one category over**: at least one named correction category would have been retained by nothing, anywhere, at any force — which is what `SC-D-09` existed to close.

**§16.6 now reads *"Pilot feedback SHOULD be retained as a `FeedbackRecord`"* unqualified**, and its warrant states that the `SHOULD` reaches every category, that this is what §8.11's definition requires, and that AT-12 binds harder in the one case it describes without the two being co-extensive.

**The method lesson, and it is the transferable part.** The scoping was proposed to avoid `CM-D-02`'s shape — a lower document restating its parent weaker — and the guard was applied **without checking the parent's actual population**. *Name the clause that carries the force, and say at what strength* was the rule CMDF adopted after [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19); this record's own repair needed the other half — **check what the named clause actually reaches before scoping anything to it.**

### Three further repairs to §15.1's warrant, all from the same read

The approval prohibition's warrant **described the wrong violation**: it glossed approving as *reading* the Scenario World and the Evaluation Contract, near-verbatim from §14, and the gloss does not transfer — a person may read without approving, which nothing bars and which authoring §15.2's standards requires, and may approve without reading. It also **asserted an audit trail nothing requires**: no clause obliges an approval, an approver, or any pre-flight human touch to be recorded, and §15.5's preserved list reaches only the gate verdict and the post-flight read. And it **named no actor**, where its neighbours all close by placing the judgment or recording that none is placed, which AT-24 requires. All three are repaired in the clause.
