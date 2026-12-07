# DR-0021 — A Collins dispute is answered at the debrief

**Status:** Adopted
**Date:** 4 December 2026
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#37](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/37) · **Map:** [#31](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/31)
**Amends:** [DR-0020](0020-the-bundle-is-the-whole-of-the-collins-world.md), its fourth decision
**Changes:** `src/authored/collins-grounding-policy.md` · `src/authored/evaluator-role-contract.md` · `src/authored/evaluator-input-contract.ts` · `src/authored/feedback-record.schema.ts` · `src/authored/role-input-contract.schema.ts` · `docs/mvp.md`

---

## Decision

**When a pilot disputes a Collins point about a concept the flight's bundle does not hold, the pilot picks the entry they mean from the names in the product's copy of the Collins graph, code loads that entry, and the Evaluator answers the dispute while the pilot is still at the debrief.** Two fresh Evaluator contexts — one that talks the dispute through with the pilot, one that decides it — each receive the bundle and that entry, fixed before they start.

This replaces DR-0020's fourth decision, *"a Collins dispute about a concept the bundle lacks is read by hand, by the design team against the copy."* What stays by hand is a dispute claiming the copy itself is wrong: it is corrected in the graph (CG-28).

**DR-0020's constraint stands.** For each LLM component's context, the Collins material it received is the whole of the Collins world, fixed before it runs. A dispute's contexts receive more than the flight's bundle, and receive it before they start.

## Rationale

### Why the pilot must hear an answer

**The MVP has no view of past flights** (MVP §8), so a dispute read by hand later had no way back to the pilot: the debrief could only say that the point was kept, and Moshiko, who has no access to the repository, would never learn the outcome. Roi's standard for what the pilot meets is that the pilot stays trusted, focused and safe, and does not meet the system talking about its own limits. A stored dispute with no answer fails it.

### Why the pilot picks the entry

**DR-0020 refused building material for a disputed concept because turning the pilot's words into a node needs either a keyword match, which Product Constitution §8.1 bars as proof that a concept applies, or a new LLM step, which System Constitution §4.1 asks to be earned.** A dedicated LLM to check disputes against the graph was proposed in session and set aside on the same ground: the Evaluator's dispute contexts already exist, so the judge was never missing, only the text. Having the pilot pick the entry needs neither a keyword match nor an LLM: it is the pilot's own statement of which concept they meant, and code loads what was named. Nothing infers that the concept applies to the scene; the Evaluator judges what the entry says against what the debrief claimed.

### Why the material is loaded before the context starts

**A context that fetched evidence mid-run would fill its own context outside the Context Assembler** (System Constitution §11.4), and the flight record could no longer show what a judgment rested on (MVP §2). Loading the entry before either dispute context starts keeps each context's material fixed and recorded (MVP §5, row 5).

## Consequences

**The Collins grounding policy is version 0.3.** CG-09 names the one addition; CG-27 is rewritten; CG-26 names who re-examines; the paragraph *Why by hand* is replaced. CG-22 is reworded in the same version, from a separate decision in the same ticket: a component that defers tells the pilot what it judged, never that the evidence does not cover the concept.

**MVP §9's held question, whether a post-flight Collins Evidence Bundle is earned, is answered before the count it waited for:** only for a dispute, and only the entry the pilot picked. Nothing else is added after the flight.

**Known costs.** The pilot spends one pick to open such a dispute. A pilot who disputes a case rather than a concept picks from a longer list. A concept that is not in the copy at all gets the plain answer CG-22 gives, and the dispute is stored. The count of disputes that take each path is still recorded, and still bears on whether anything more is earned.

**No governing-document edit is implied.** System Constitution §6.8 requires grounding against the material a role received, and §16.6 asks that a Collins dispute be re-examined against the relevant evidence; this decision meets both more fully than reading by hand did.
