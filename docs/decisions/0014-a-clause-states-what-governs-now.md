# DR-0014 — A clause states what governs now, never what it used to say

**Status:** Adopted
**Date:** 31 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24), close-out · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** `docs/governance/system-constitution.md` (22 paragraphs), `docs/governance/product-constitution.md` (§17.4), `docs/governance/capability-model-design-foundation.md` (§7.1), `docs/validation/validation-register.md` (`SC-D-08`), `docs/validation/disposition.md`.

---

## Decision

**Warrant prose stays. Change-history-shaped warrant prose goes.**

A warrant paragraph states how a rule's compliance can be known. It MUST NOT state what the clause used to say, what force it used to carry, or which register entry an edit closed. Where the past-tense sentence was pure provenance it was cut; where it carried live argument it was rewritten in the present tense.

**[#9](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/9)'s sweep does not fire.** The in-situ prose pattern is untouched and every landed treatment stands.

## Why this is a decision and not an application

`SC-D-08`'s method finding asked whether the pass should have been writing change-history into an always-loaded document at all, and routed the question here because it reaches every registration the pass has landed.

**No rule in force settles it.** System Constitution §5.5's Invariant is a `SHOULD`, and its own warrant records that the judgment is *"contestable at the margin"* and that *"no clause places it with an actor"*; `extensive` and `repeated` are undefined and *"carry the whole judgment"*. Directly beneath it sits a `MAY` permitting a Constitution to *"summarize the rationale necessary to interpret a rule."* So §5.5 licenses the prose as readily as it discourages it, and twenty-four one-sentence openers clear no threshold because §5.5 states none. `CLAUDE.md` states the bar harder — *amend by clean replacement, no "removed Y because…"* — but it binds sessions, not the product, and is not a governing document.

**AT-31 does not close it either, and it is the first place a reader will look**, because §5.5's own warrant names it — *"AT-31 restates the expectation as a test."* The test reads *"current governance belongs in the governing artifact and extended history belongs in a `DecisionRecord` or `ValidationRegister`… the constitution should not duplicate the complete historical argument."* But [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23)'s `§20 + §21` cluster ruled that **an acceptance test states no rule of its own**, and §20 now says so in terms. So AT-31 restates the expectation without adding force, and *complete historical argument* is a higher bar than a one-sentence opener clears. **§5.5's `SHOULD` remains the whole of what governs.**

That is [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s test met: something was decided that no governing rule entailed.

## Rationale

### The verdict is redundancy, not violation — and the framing is what makes it survive a reader

A finding of *"these breach §5.5"* is not available from §5.5's text, for the reasons above. What **is** available was checked at every site: **each past-tense opener is redundant with present-tense content in its own paragraph.**

- §15.1 already said *"**The rule originates here**"*.
- §12.2 already said *"…is Product Constitution **P22** at `MUST NOT`"*.
- §17.6 already said *"**`reversible` has no carrier anywhere in either document**"*.
- §22 already said *"Nothing else in either document states it"*.

All ten registration-openers — §12.2, §12.3, §14, §14.1 ×2, §15.1, §16.2, §16.6, §17.6, §22 — carried their parentage, origination, or carrier in the present tense before the edit. The opener bought nothing a reader needed and cost a sentence that narrated the document's own editing.

### What the removed sentences were actually addressed to

*"The modal was unregistered and now carries the force the sentence already wore"* tells a **governance auditor** that the pass raised no force without authority. That is a true and useful claim, and it is a claim about the pass rather than about the rule. Its home is `docs/validation/disposition.md`'s rows — which hold it for every site, verified at §15.1, §12.3 and §17.6 before the cut — and the DecisionRecords. This is System Constitution §5.5's own four-way separation applied: governance carries current rules, the register and the records carry how they came to be.

A reader meeting `MUST` needs to know it is a `MUST`. Whether it was lowercase last month changes nothing they can act on.

### Two removals beyond the class, named rather than buried

1. **`SC-D-03`'s pointer left §12.2.** *"— `SC-D-03`'s force half, first of its two sites in this section"* records which register defect an edit closed. That is the pass's bookkeeping, and it was the only register-defect ID anywhere in the three governing documents.
2. **§22's count is dropped, not corrected.** Its warrant read *"§1 states the register these **eighteen** instance"* over a list of **seventeen** — stale after a deletion. It now reads *"the register they instance"*, on the precedent already set when §4.7's *"exactly two documents"* went: a count where the set states a property.

## Consequences

**The defect was never confined to the System Constitution.** #24's first inventory found 14 sites and its patterns were too narrow twice over; the corrected sweep found **24 paragraphs**, including **Product Constitution §17.4** and **CMDF §7.1**. Any future claim that a defect class is confined to one document owes the same scan on the others before it is stated.

**The redundancy check is reusable and is the transferable part.** Before removing a sentence from a warrant paragraph, ask whether the paragraph already states the same thing in the present tense. Where it does, the sentence is provably lossless to cut; where it does not, the fix is a rewrite and never a deletion.

**One sibling question is NOT settled and stays open on [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24).** Whether a warrant paragraph may state an unresolved **cross-document question** inside the clause — §13.3's *"P4's subject is a coaching explanation and this clause's is substantive coaching; whether those pick out the same turns is stated in neither document"* — is a different question from whether it may state change-history. That sentence stands untouched.

**No rule changed force, and no rule was added or removed.** Every edit is to warrant prose. The `MUST`/`SHOULD`/`MAY` statements, the enumerations, and all 31 System Constitution and 15 Product Constitution acceptance tests are untouched.
