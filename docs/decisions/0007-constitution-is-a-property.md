# DR-0007 — `Constitution` is a property, stated in the Product Constitution

**Status:** Adopted
**Date:** 6 August 2026
**Decided by:** Roi (Architect-Director)
**Source:** cold read of [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18)'s twelve repairs; completes [DR-0004](0004-the-governing-document-set.md)'s deferred item · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** Product Constitution §6; `docs/README.md`

---

## Decision

**A `Constitution` is a governing document that decisions are tested against: it states what any decision within its scope must satisfy. A governing document that is read and applied inside one area of that scope is not a Constitution.** Landed in PC §6, beside `governing document` and `warrant`.

`docs/README.md` now records which documents hold the property, DR-0004 having deferred that to the rename.

## Why this was found, and why it could not be left

An independent cold read of the System Constitution — given that document alone, with no access to `decisions/`, `validation/`, or this project's history — reported that **`Constitution` is used as a class term the document never defines.** It was right, and the use is load-bearing: [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18) put *"a Constitution or a Role Contract"* into **§4.7 Invariant 1 and AT-24**, the assurance floor.

The gap pre-dated the repair — *"Constitutional requirements"* was undefined too — but the repair turned a vague adjective into a **noun class doing normative work**. That is what made it worth fixing rather than noting.

**The root was larger than the clause.** DR-0004 reserved `Constitution` to two documents. That reservation was stated in **no governing document at all** — only in DR-0004, which [#11](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/11) itself ruled sits *outside* the governing set because it quotes rules rather than states them. The set's own naming rule had no governing home.

## What was rejected

**Enumerating instead of naming the class**, inside the System Constitution — *"requirements stated in this constitution, in the Product Constitution, or in a Role Contract."* It fails in both sizes. Applied to §4.7 and AT-24 only, the document enumerates in two places and invokes the class in four (§5.4, §5.5, §19.1, §19.7) — an inconsistency worse than the gap. Applied to all six, the System Constitution ends up **holding an inventory of the document set**, which is exactly what DR-0004 refused when it made `governing document` a property.

**Defining the class in the System Constitution.** Barred twice already: [#4](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/4)'s *"one layer too low"*, and #11's finding that **§6.1 defines its own parent**. A subordinate document cannot define the class the document above it belongs to.

**Leaving it as a register line.** Considered and overruled by Roi: the term was already load-bearing in two repaired Invariants, and an unowned note leaves it that way until a cluster happens to reach §6.

## How the property was written

**From DR-0004's own words, not coined.** Its criterion is Roi's: a Constitution is *"what you test a decision against… as distinct from a document you read and follow."* DR-0004 stated that as a criterion and never as a property; this record states it as one.

Three constraints shaped the wording, all inherited:

- **Property, never inventory** — the move DR-0004 made for `governing document`, and PC §4.1 made for `Pilot`. §6 names no member.
- **[DR-0002](0002-warrant-in-the-product-constitution.md)'s subsidiarity** — the clause makes no reference to anything below PC, and states an outcome rather than a mechanism.
- **Within-PC non-redundancy** — PC called itself a Constitution in its own title and status line while never saying what one is.

**It discriminates, checked case by case.** The Product Constitution and the System Constitution: decisions in their scope are tested against them. The Capability Model Design Foundation: read and applied inside the Capability Model. The six per-role artifacts: applied inside one role. The document that will make System Constitution §22's deferred technology choices: DR-0004 already ruled it *"a design, derived,"* and it is read and applied inside implementation.

**No warrant sentence.** It is a definition, and §6's other two definitions carry none. PC §6's Invariant governs the warrant of rules *stated*; a definition states no rule.

**`This document is one` rides inside it**, on [#17](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/17)'s precedent that PC states its own position rather than leaving it to inference from the title.

## Consequences

**The System Constitution needs no edit.** A subordinate document using a term its parent defines is ordinary — SC §14 already cites *"Product Constitution §3.1"* for the pilot seat, and `pilot` is defined in PC §4.1 and used throughout SC without complaint. What was wrong was that the term had **no home anywhere**; it now has one, in the only document that could hold it.

**A verified citation error was corrected in `docs/README.md` while the section was open:** it credited the Capability Model Design Foundation's deference to both Constitutions to §2.1 and §14.2, but both of those defer to the Product Constitution only. The deference to the System Constitution is at §7.1 and §14.3. Found by the same cold read.

**PC §6 grew again** — two sentences, after DR-0004's net two. Against the map's standing expectation that PC ends shorter, and taken anyway: the set's naming rule had no governing home, and §6 is the only place it can live.

## Not done here

No pointer was added at the System Constitution's uses of the term. Six citations would be noise, and the one-document-per-session rule already bent far enough in this session. §19.1's plural heading over a list containing one Constitution is **left for the `§18–§26` cluster**, because #11 found §19.1 conflates document identity with context assembly — whether the System Constitution belongs in that list has no determinate answer until the conflation is resolved.
