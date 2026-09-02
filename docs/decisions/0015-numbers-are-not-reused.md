# DR-0015 — Numbers are not reused, and each document says so itself

**Status:** Adopted
**Date:** 31 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24), close-out · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** `docs/governance/system-constitution.md` (§2), `docs/governance/capability-model-design-foundation.md` (§1), `docs/validation/disposition.md`.

---

## Decision

**No renumbering.** The gaps this pass opened stay open, in all three governing documents, permanently.

**And the System Constitution and CMDF each state the convention in their own §2 and §1**, naming the kinds of number each document actually has.

## Only half of this is a decision

**The renumbering half is an application, not a decision.** The Product Constitution's Document conventions already state it: *"Section, principle, and test numbers are stable identifiers. Gaps in a sequence are deliberate — a removed item's number is not reused, so a citation always resolves to the same rule."*

**[#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18) already fixed that sentence's scope**, and that ruling is what makes it dispositive here. When the Validation Register's ID prefixes swept from `PD-` to `PC-`, the stability objection was raised against them and **found misapplied** — *"the Document conventions govern **section, principle, and test numbers**, not register IDs."* The prefixes swept because they fell outside the sentence. Section numbers, principle numbers and test numbers are exactly what it covers, and exactly what this ticket asked about.

**The adoption half is a decision**, on [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s test. No rule entailed it: the Product Constitution's conventions block is scoped to that document by its own opening (*"This document distinguishes four statement types"*), so it never governed the other two. PC §6's Invariant reaches the warrant of **rules**, and a numbering convention states none — so §6 did not require this either.

## Rationale

### The rule is empirically working, and the check is repeatable

Every explicit cross-document citation in the repository was resolved against the current documents. **Twelve distinct targets dangle and all twelve are deliberate**: [DR-0004](0004-the-governing-document-set.md) naming System Constitution §6.1, §23 and §25; [DR-0006](0006-the-rename-sweep.md) naming Product Constitution §16; `disposition.md`'s rows naming Product Constitution P8, §12.1, §12.4, §17.2, §18.1 and §20.1; and `CLAUDE.md`'s own sentence that System Constitution §26 *"no longer exists."*

**Zero live citations break.** And the direction matters more than the count: **the gaps are what make that history writable at all.** Reuse §25 and DR-0004 silently starts pointing at a different rule — which is the failure the sentence exists to prevent, stated in the sentence's own words.

### Cost was not the input

The repository carries **10,212 citations** — 8,694 `§`, 856 `Pn`, 662 `AT-` — of which 8,694 sit in `disposition.md` and the Validation Register. That number is a **cost** argument and `CLAUDE.md` bars cost as a decision input, so the decision does not rest on it. It is recorded as the *consequence* of a sound rule rather than as a reason to keep one.

The argument that does the work is #18's scope ruling plus the dangling-citation check above.

### Two things the ticket framed as untidiness are the rule working

1. **Product Constitution P22, P23 and P24 sit out of numeric order** inside §5.1 and §5.3 — appended by number, placed by topic. #24's body listed this among the cleanup. **Stability says a number keeps pointing at the same rule; it says nothing about numbers ascending down the page.** Renumbering them to restore ascent is the thing the sentence forbids.
2. **The Product Constitution's fourteen subsection gaps and six section gaps**, and the System Constitution's six, are the same case.

### Each document names its own kinds, and neither restates the other

The Product Constitution numbers *sections, principles and tests*. The System Constitution numbers **sections, subsections, acceptance tests and open questions** and has no principles. CMDF numbers **sections and subsections** only. Copying PC's noun list into either would have stated a convention over identifiers that do not exist there.

**CMDF's addition says in the clause why it is not a restatement**, because CMDF §1 forbids one: *"This document states only rules it owns… a second statement of one rule drifts from the first."* It is not a second statement of one rule — the Product Constitution's convention governs that document's numbers and this one governs these, so a reader of CMDF alone needs it in CMDF.

**Both are indicative, matching the parent's force exactly.** Registering a modal would place a duty on whoever amends the document, which the Product Constitution does not do, and would make a lower document firmer than the one above it on a point the parent left as a convention.

## Consequences

**A reader of the System Constitution alone can now tell §17 → §19 from a broken document.** That gap and the document ending at §22 were unexplained; the `§6 + §7` cluster flagged it, and cluster 9 added five more gaps and re-flagged rather than answering, on the ground that stating the convention would pre-answer this ticket. It no longer does.

**One finding is raised and deliberately not fixed.** The Product Constitution states the gap convention but **not** the ordering one, and it is the only document with out-of-order items — P22, P23 and P24. A reader meeting P24 between P5 and P7 has nothing telling them the position is deliberate. A clause was drafted for the System Constitution, where there are no out-of-order items, and **withdrawn**: adding it to the document that does not need it while the one that does goes without is backwards. **Registered as `PC-D-01`** and listed on [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24) — the register because #24 closes with the map and the Validation Register outlives it, which is the map's own rule for what survives.

**Product Constitution §20's single subsection is not this decision's.** The `§15 + §18 + §20` cluster routed *"whether a one-subsection §20 should remain a section"* here as a renumbering call. It is not one — §20 Feedback model holds only §20.2, and whether that earns sectionhood is the **placement** axis, the pass's third criterion. Held for the bucket.

**A fourth identifier surface is governed elsewhere and stays there.** DecisionRecord file numbers are `docs/README.md`'s — *"Files are numbered and slugged… so the sequence is the order decisions were taken."* Neither Constitution reaches them, and neither should.
