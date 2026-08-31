# DR-0016 — The Product Constitution names the first pilot, and fixes no number

**Status:** Adopted
**Date:** 31 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24), close-out — the blocking repair · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** `docs/governance/product-constitution.md` (§3.1), `docs/governance/system-constitution.md` (§14, §16.8), `docs/governance/capability-model-design-foundation.md` (§2.1, §14.1, §14.3), `docs/validation/validation-register.md`, `docs/validation/disposition.md`.

---

## Decision

**Product Constitution §3.1 reads *"Roi is the first pilot."*** Both other limbs go: *"and the sole pilot"* and *"for v0.1."*

**The Product Constitution records who first occupied the seat and fixes no number of pilots.** The seat's occupancy in a given phase is not a product rule, and this document states none.

## Why this is a decision and not an application

**Removing *"sole"* alone would have been an application.** [#6](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/6) settled that Moshiko flies as a pilot, and the MVP is an internal phase for both — so the word was already false and correcting it decides nothing.

**What is decided is the absence.** Nothing required the Product Constitution to stop at the first pilot rather than record current occupancy. The set has exactly one occupancy site by design — the System Constitution delegates naming to §3.1 at two places, and CMDF §14.1 rests on it — so ruling that the single site records **identity and not a count** settles something #6 never reached. [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s test met.

## Rationale

### It was never a §6 contradiction, and the frame matters

The System Constitution §16.8 permits *"separate product runs by more than one pilot"* at `MAY`, and §3.1 asserted a sole pilot. That looks like a lower document contradicting a higher one, and the ordering rule then decides which yields.

**It is not.** *"Roi is the first pilot and the sole pilot for v0.1"* carries **no statement type and no normative term** — the only wrapper in §3 is §3.3's `Decision` — so under the binding test this pass applies throughout, §3.1 **states no rule**. There was nothing for §16.8's permission to contradict.

The finding is simpler and it lands on one document: **the Product Constitution asserted a fact the project had decided against.** A §6 frame would have invited *"which document yields"*, and neither should have.

### The counterweight that went, precisely

[#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23)'s `§16 + §17` cluster generalized §16.8 from *"separate product runs by **Roi and Moshiko**"* to *"by **more than one pilot**."* **The named second pilot left the set; the permission survived.** So the escalation to blocking was right and its stated ground was narrow: the set did not stop permitting two pilots, it stopped naming one.

### Why the Product Constitution does not point at what depends on it

§3.1's warrant reads *"No rule elsewhere in this document depends on it."* That is accurate and correctly scoped — but **four clauses in two lower documents do** depend on it, which is this pass's *load-bearing without saying so* trigger, and a first draft of this repair named them in the clause.

**It was withdrawn.** [#15](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/15) ruled that the Product Constitution states **outcome only, with no reference to anything below** — an early formulation licensing it to reach downward was rejected there because *"the highest document cannot hold an inventory of children."* Verified before deciding: **the Product Constitution references no lower document anywhere, in any clause.** So the pointer belongs in the lower documents, where it already is, and the set is coherent without the edit.

What §3.1 gains instead is a claim it **can** make about itself: *"this document fixes no number of pilots."*

### The System Constitution's two pointers were over-promising and are corrected

Both read *"Who occupies the pilot seat is stated in Product Constitution §3.1, not here."* With §3.1 now recording the **first** pilot and disclaiming a count, that sends a reader to find current occupancy where it is not stated. Both now read *"Naming whoever flies is the Product Constitution's (§3.1), not this document's"* — a statement about **authority**, which stays true whatever the Product Constitution chooses to record.

This is [#20](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/20)'s widening applied: a rewrite propagates as surely as a deletion.

### `v0.1` was the Product Constitution's last in-body version reference

The `§22–§31` cluster stripped §22.4's. **§3.1 held the last**, so removing it closes that thread in this document and dissolves any interaction with the deferred version-bump item. CMDF still carries two (§7.3, §14.3), where the phrase scopes runtime requirements rather than a fact about a person — a separate question and not this one's.

## Consequences

**The blocking repair clears.** Everything remaining on [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24) is non-blocking.

**Two DR-0014 sites in CMDF were found and fixed in the same pass, and they are a defect in that sweep rather than a new class.** CMDF §14.1 read *"The Product Constitution is **no longer** person-specific… so the two **now agree**"* and §14.3 read *"This document resolves the **previous ambiguity**."* Both are change-history in an always-loaded governing document. **[DR-0014](0014-a-clause-states-what-governs-now.md)'s sweep ran its full pattern set on the two Constitutions and a narrower one on CMDF**, and missed them. Corrected here; the failure is recorded rather than folded in, because it is the third inventory error of the same shape in one session.

**One finding is logged and not opened.** §3.1's seven characteristic bullets shaped product design from one pilot's profile, and two people now fly. Whether the product presupposes that profile is adjacent to `PC-OQ-14`, and is recorded there rather than decided here.
