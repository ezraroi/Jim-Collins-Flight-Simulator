# DR-0019 — A Flight Package states its strategic structure

**Status:** Adopted
**Date:** 10 October 2026
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#39](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/39) · **Map:** [#31](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/31)
**Changes:** `docs/governance/system-constitution.md` §8.2, §8.3, §15.3, §19.2 · `docs/validation/validation-register.md` · `src/authored/scenario-grammar.md`

---

## Decision

**Three additions to the System Constitution, all found while writing the first versions of the scenario grammar and the Flight Package schema.**

1. **A Flight Package states its strategic structure** — what the scene's facts add up to, as the Package Designer intends it — **and at least one other reading the scene's facts legitimately support.** §8.2's list of contents gains the item.
2. **Each revealable fixed fact carries a reveal condition** — what a pilot's question must reach for the fact to be given — **unless a valid perturbation introduces it.** §8.3 states it.
3. **The scenario grammar is a domain definition.** §19.2's list gains it, with the Product Constitution clause that requires it.

**Two limits bind the first, and the scenario grammar states them** (rules SG-20 and SG-21): the package states the rival reading and the facts that separate the two, and the Evaluation Contract does not define arrival as naming the intended strategic structure.

## Rationale

### Why the package states it

**Product Constitution §12.2 requires a scene to be *"strategically ambiguous for a reason"*, and a reason that is written nowhere cannot be checked.** The Package Quality Gate reads a package, not the Package Designer's reasoning (§11.3), so a designed ambiguity and an accidental one look the same to it unless the package says which facts are meant to support which reading. The design-team read after a flight has the same problem.

**Both hand-written Flight Packages already carried it.** The scaffold-recoverability flights each held a section stating what the facts added up to, and each Evaluation Contract was written against it. §8.2's list had no item for the thing both packages needed first.

### Why the two limits

**A single stated truth invites what three clauses bar.** §12.1 bars a package that relies on *"one magic undisclosed fact"* and requires it to *"preserve legitimate interpretation"*; §7.3 bars the Evaluator from asserting *"the organization's hidden real problem"* as objective truth. A package that states one structure and defines arrival as finding it is a hidden-answer exercise with a longer route.

**So the item is the structure together with a rival reading, never the structure alone**, and what the pilot is judged on stays an observable move (§8.6) rather than a match against the designer's intent.

### Why *strategic structure*

**Mined, not coined.** Product Constitution §9.1 defines Recognition as detecting *"plausible strategic structures beneath the surface story."* The hand-written packages called it *the mechanism*, which was refused: the word already names a Collins concept's mechanism (Product Constitution §9.2) and a Practice Family's developmental mechanism (§6.3, §10.4).

### Why the reveal condition

**Two components need it and nothing held it.** The Runtime must know when a revealable fact may be given without retrofitting it to the pilot's question (§4.5). The Session Analyzer must be able to tell whether what the simulated client gave answered what the pilot asked (MVP §4). The scenario grammar requires a reveal condition to name a subject and never an exact wording, because a wording is what turns a scene into a fact-hunting puzzle (§12.1).

**A fact that only a perturbation introduces carries none.** The Runtime introduces it whether or not the pilot asks, so a reveal condition on it would be untrue. It stays a revealable fixed fact, named by the perturbation that introduces it, and a fifth fact status was refused so that §8.3's distinctions stay seven.

### Why §19.2

The Validation Register logged the gap as real with the decision untaken: Product Constitution §17.1 requires the grammar to exist as a stated artifact, and a builder working from the System Constitution could not learn that one was owed. The first version of the scenario grammar now exists, so the list names it.

### What was refused

**Lists of kinds** — of strategic structure, and of information condition — were proposed and refused. No binding clause needs them, and each Flight Package states its strategic structure in words and is stored, so kinds can be derived later from real packages.

## Consequences

**Three edits to the System Constitution, each indicative.** None carries a statement type or a normative term, matching the lists they join; under §2 they describe the artifacts and state no rule. **The rules are the scenario grammar's** — SG-20 and SG-23 at `MUST`, SG-21 at `MUST NOT` — which a domain definition may state as a specialization of §8.2 and §12.1.

**No Product Constitution edit is implied.** That document names no components and no package contents; §12.2 and §17.1 are the parents and both are unchanged.

**§15.3's warrant no longer says that no schema exists.** It said so truthfully until this change; it now says that what *conforms to schema* covers is the Flight Package schema's to state.

**§8.3's seven distinctions stay seven.** The reveal condition is a property of one of them, not an eighth.

**The System Constitution is v1.1.**
