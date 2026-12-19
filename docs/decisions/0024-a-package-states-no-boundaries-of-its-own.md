# DR-0024 — A package states no runtime boundaries of its own

**Status:** Adopted
**Date:** 18 December 2026
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#114](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/114) · **Evidence:** [the trial](../validation/first-package-approval/record.md)
**Changes:** `docs/governance/system-constitution.md` (v1.5) · `docs/mvp.md` · `src/authored/flight-package.schema.ts` · `src/authored/designer-output.schema.ts` · the Role Contracts of the Package Designer, the Runtime, the Session Analyzer and the Consolidator · the Role Input Contracts of the Runtime, the Evaluator and the Consolidator · `src/authored/package-quality-rubric.md`

---

## Decision

**A Flight Package no longer holds package-specific runtime boundaries** (System Constitution §8.2). What they protected binds the Runtime in every scene instead, as one rule of its Role Contract, RC-22: the client never says that the decision the scene turns on is already made, and never proposes an option of its own beyond those the scene and the facts state; the simulator never says that the pilot's reading is right or wrong, though it may still point to an assumption the pilot has not supported, and correct a conceptual distortion.

## Rationale

**The boundaries cost more than they protected.** The Package Quality Gate's rule on them, RB-07, was the most frequent reason it sent a first package back. Seventeen recorded boundaries were read against their packages: four protected something no other rule held, and those four came to three things, none of which belonged to one scene. Nearly all the rest contradicted or restated their own package, often through the word *only*.

**A stricter rule did not help.** The Package Designer Role Contract 0.11 stated everything RB-07 judges, and all five first packages written under it were still sent back.

**The rest of the package already says what is particular to a scene**: its facts with their status and reveal conditions, the client's permissible behavior, and the perturbations, which now name every fact they bring in (DC-23).

## Consequences

- **RB-07 and RC-04 are retired and their numbers are not reused** (DR-0015).
- **A flight recorded with boundaries is still read**: code leaves them out when it rebuilds the package, and the record keeps them.
- **Known risk: RC-22 had been in no flight when this was decided.** Like the rule it replaces, it is read only by the design-team read.
- **Known risk: a scene that does need a limit of its own has no field for it.** A flight that shows one is the evidence for bringing the field back.
