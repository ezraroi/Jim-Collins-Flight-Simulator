# DR-0011 — The bucket opens

**Status:** Adopted
**Date:** 14 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23), cluster `§3 + §4 + §5` · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** `docs/validation/disposition.md`. The System Constitution's text is **unchanged** — see *Consequences*.

---

## Decision

**System Constitution §5.4's thirteen-item traceability enumeration takes `candidate to relocate`.** It is the pass's first positive Test A verdict, and it opens [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10)'s bucket.

**The rule stays where it is; the enumeration is what is marked.** *"A completed session SHOULD remain traceable to…"* survives as stated. What belongs one layer down is the list of thirteen specific artifact-and-prompt versions beneath it.

**No text is removed.** Test A's verdict is capped at `candidate to relocate` and never reaches `delete`, because the destination does not exist and no carrier check is therefore possible.

Roi's ruling, in his own words: ***"this level of detail will need to be in a future document we still did not create, but not in the highest technical governing document."***

## Rationale

### Test A returns its first positive, one cluster earlier than predicted

The test is *does the rule survive a different design choice below?* Run on §5.4's third statement, the two halves come apart cleanly:

- **The rule survives any topology.** *A completed session remains traceable to what produced it* is true of any design that could implement this system.
- **The enumeration does not.** Ten of the thirteen items name a specific component's contract-and-prompt version — Package Quality Rubric, Runtime Contract, Evaluator Contract, Session Analyzer Contract, Pilot Model Contract, Pilot Adaptation Overlay, Practice Selection Policy, Variation Policy. They enumerate the five-role design the document currently describes. **Choose a different division of responsibilities below and the list is wrong while the rule is untouched** — which is the definition of a clause stating the design rather than a rule about it.

This is the shape `disposition.md`'s header worked out in advance for §8's *"may contain"* field lists, and cluster 3 was expected to be where it first fired. It fired in cluster 1.

### The verdict stops at `candidate` for a structural reason, not a cautious one

Below the System Constitution there is nothing yet: the six Role Contracts, the Capability Definition, the Practice Family, the Variation Policy and the Quality Rubric are all unwritten. **Every shed here is uncheckable**, and the pass has evidence for what that produces — PC's `§12 + §16` cold read found four rules gone with no carrier, and that was *with* a destination available.

The ticket's standing constraint states the same thing from the other side: **do not thin what nothing below is holding.**

### Why the record is owed now rather than at close-out

[#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23) and `disposition.md`'s header both pre-named this trigger: *"a shed under Test A may earn a DecisionRecord where PC's did not — relocating to a document that does not exist is a decision about the document set, not an application of a rule already in force."* Both guessed cluster 8 or 9 would be first.

**An ambiguity in the trigger was surfaced before the ruling and is resolved here.** *"The first cluster that actually moves a clause into the bucket"* is not the same act as *records `candidate to relocate`*, and under Test A nothing can ever be physically moved inside this map, because the destination is not built in it. So the trigger had two readings — the bucket ceasing to be empty, or a relocation that may never occur — and on the second reading the record would never be written at all.

**Ruled on the first reading.** What is being decided is not the wording of one clause. It is that **the document set needs a layer the set does not have**, and that this is the first thing established as belonging to it. [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10) ruled that *the document set is designed from what lands in the bucket, afterward*; the bucket is now non-empty, and that is a fact about the set rather than about §5.4.

### Why the clause is not simply a `stays`

The alternative reading is that §5.4's list is the ordinary specificity a technical governing document carries, and that Test A should not reach it. It was put and rejected on the register [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23) ruled for this document: **the System Constitution governs implementation by stating what any design must satisfy, never by choosing among designs still open.** Thirteen named artifacts, each with a prompt version, is a description of one design's parts list. The rule it sits under is what any design must satisfy.

## Consequences

**The System Constitution's text does not change in this decision, and that is the point.** A `candidate to relocate` verdict records where a clause belongs; it does not execute a move that has nowhere to land. Anyone reading §5.4 today reads it unamended.

**The bucket is now the input to designing the layer below**, per [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10). Later clusters' Test A candidates accumulate against this entry rather than each earning their own record — §8's sixteen domain objects and their *"may contain"* field lists are the largest expected addition, and §15.3's ten deterministic code checks are named in the header.

**This is the precedent the next Test A positive will cite**, in the way DR-0010 is the precedent for a force raise. The discriminator it establishes: the record attaches to **opening a destination the set does not have**, not to each clause routed there afterward.

**`CLAUDE.md` is unaffected, checked rather than assumed.** Its *"Version-stamp everything (SC §5.4)"* invariant quotes §5.4's **second** statement — *generated artifacts retain references to the versions that produced them* — which is a `MUST`, is untouched by this verdict, and takes its own row as `stays`.

**§5.4 originates rather than specializes, verified by search.** The Product Constitution states no versioning or source-control rule anywhere; its `traceable` uses are §14.3's scaffold traceability and §18.2's evidence provenance, both different subjects. So *specialize or shed* does not reach this clause, and the placement question is Test A's alone.

**Overturnable.** By [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s test this is a real decision: no rule in force entailed it, the trigger's own wording admitted two readings, and one of them would have deferred the record indefinitely.

---

## Correction — 15 August 2026

**Found by cluster 1's consistency audit**, an agent holding this record, `disposition.md`'s pass header and the System Constitution, and nothing else. **The Decision above stands. The Rationale does not, and the corrected argument is stronger than the one it replaces.**

Everything above is **left as written**, per the standing rule that a superseded argument stays legible; this block carries the corrections. Nothing new was decided, so no superseding record is owed ([#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21): a record attaches to a real project decision, and *"same verdict, better reasons"* is not one).

### The load-bearing sentence carries two false counts

*"**Ten** of the thirteen items name a specific component's **contract-and-prompt version**"* — the supporting list names **eight**, and only **five** of the thirteen carry *"and prompt version"* (Package Quality Rubric, Runtime Contract, Evaluator Contract, Session Analyzer Contract, Pilot Model Contract). Practice Selection Policy, Variation Policy and Pilot Adaptation Overlay are named plain *version*, and the Overlay is a generated runtime artifact under §8.14 and §19.6, not a component contract at all.

*"They enumerate the **five-role design** the document currently describes"* — **there is no Package Designer entry**, though §6.5 and §19.1 both name a Package Designer Contract and §12.1 is the Package Designer LLM. The list covers four of §12's five roles plus the Quality Rubric.

### The counterfactual presupposed what this document denies

*"Choose a different division of responsibilities **below** and the list is wrong while the rule is untouched."* That presupposes the division of responsibilities is decided below the System Constitution. **This document decides it here** — the header block (*"It defines responsibilities"*), §1 (*"what responsibilities the system contains"*), §3's `Decision`, §6.5's six Role Contracts, §12.1–§12.5's five roles. Run as written, the same argument reaches §6.5, §12, §19 and §18, which is the spine.

**The repaired argument, which does not presuppose it.** This document decides *what responsibilities exist*; it does **not** decide that each is implemented as a separately-versioned contract-and-prompt artifact. A design implementing the same five responsibilities without separate prompt artifacts makes items 6–10 wrong while *a completed session remains traceable to what produced it* is untouched. That is Test A's question answered without reaching for component-naming.

### It used the discriminator the pass header disclaims

The header states *"**The test is not 'does the clause name a component.'**"* This record's evidence is precisely that the items *"name a specific component's contract-and-prompt version."* The header's worked relocations each turn on a different question — a permissive list constrains nothing; a diagram is illustration — and this introduced a fourth the header bars. The repaired argument above turns on implementation-independence instead.

### No in-document carrier check ran, and it cuts toward relocate

The Consequences section checks `CLAUDE.md` and checks the Product Constitution, and never asks what **inside the System Constitution** already holds this content. Three clauses hold pieces: **AT-14** (*"the system must be able to identify the exact package, definitions, prompts, evidence, and model outputs involved"*) generically; **§11.4** (*"validating artifact and prompt versions"*, *"retaining the final assembled context or a reproducible manifest for audit"*); and **§14** (the Run Harness owns *"package and prompt versions"*). Sharpest: **item 13 — *the final assembled role context where operationally feasible* — is held at greater force by §11.4.**

**This strengthens the verdict rather than weakening it.** *"Every shed here is uncheckable"* overstates the risk for this clause: AT-14 survives whatever happens to the enumeration.

### Two citations break the convention this cluster wrote

*"its `traceable` uses are **§14.3**'s scaffold traceability and **§18.2**'s evidence provenance"* names Product Constitution clauses **bare**. Under the convention — stated in `disposition.md`'s header because cluster 1 had already broken it twice — a bare `§` is the System Constitution's, where **§14 has only §14.1 and §18 has no subsections at all.** Read as written they resolve to nothing. They are `PC §14.3` and `PC §18.2`.

### Two claims about the pass header are false

*"cluster 3 was expected to be where it first fired"* and *"Both guessed cluster 8 or 9 would be first."* **The header makes no cluster prediction for Test A** — verified by search. The expectation existed in a row and in this record, not in the header they attribute it to.

### One thing the correction does not fix

*"A completed session SHOULD remain traceable to:"* ends in a colon and is syntactically dependent on the list. It cannot *"survive as stated"* once the list leaves. Nothing breaks today because no text moves, but **whoever executes the relocation owes the stem a rewrite**, and Test A has no residue rule of its own — the header's residue rule belongs to the lowercase ruling's outcome 2.
