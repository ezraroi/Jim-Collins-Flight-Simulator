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
