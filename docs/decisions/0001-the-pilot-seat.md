# DR-0001 — The person who flies is the pilot

**Status:** Adopted
**Date:** 3 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#14](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/14) · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** Product Constitution, System Constitution, Capability Model Design Foundation, and every derived artifact

---

## Decision

**The person who flies is the `pilot`.** `learner` is retired across the document set. The Product Constitution's rules attach to the **seat**, not to a name; **Roi is the first pilot** (PC §3.1) and also the Architect-Director, and those are different roles.

`Pilot` is defined once, in **PC §4.1**. The System Constitution's §14 no longer names who occupies the seat — it points at PC §3.1.

## Rationale

The concept was **used 116 times and defined zero times.** PC §4 is the glossary and had no entry for the person. *Define once, reference everywhere* was already the right architecture; the define-once half had never been built.

On the word itself, tested against the Product Constitution's own text rather than against aviation:

- **`learner` is the register of what PC explicitly rejects.** §1.1 — *"not primarily a knowledge-retrieval assistant, a Jim Collins course, a quiz system…"*; §2.2 rejects flashcards and terminology quizzes; §22.1 *Terminology quiz*; §22.10 *Heavy curriculum*. A learner is what a course, a curriculum and a quiz have.
- **`pilot` carries agency**, which is P1 and §1.3. An aircraft that flies itself has no pilot — the word fails on contact with §22.3 *Answer generator*, where `learner` survives unembarrassed.
- **`advisor` was unavailable** — §4.9 names the character played *inside* the scene. The seat had to sit above it: *you are the pilot · you fly a flight · in it you play an advisor.*

**Accepted against:** `learner` was the word that said *human development tool* out loud. Resolved by division of labour — **the objects carry what accrues** (§9 maturity model, Evidence Portfolio, the Pilot Model); **the person's name carries what they do.**

**Two arguments were raised and withdrawn**, recorded so they are not re-run: that aviation's sim-hours/command-hours distinction gives §1.5 for free, and that the check-ride rule makes §14 self-evident. Both required the reader to import aviation institutional knowledge. **The governing correction: the flight-simulator naming is a *theme*; components are defined by their contracts, never by name heuristics.** A third — that `Flight Controller` becomes a misnomer — was withdrawn as over-reading: the Flight Controller controls the flight, exactly as SC §14 describes.

## Consequences

**A defect was found and fixed, not propagated.** `learner hypothesis` meant **two opposite things** in one document — the system's claim *about* the person (SC §4.6, §8.1, §12.5) and the person's *own* claim about the case (SC §12.2's P13 list). Now permanently separated:

- **`pilot hypothesis`** — a claim the pilot advances about the scene. PC §7.4's knowledge-status label and §5.3 P13. This also retired PC's `Roi hypothesis` / `user hypotheses` collision, which had two names for one thing.
- **`pilot-model hypothesis`** — the system's provisional claim about the pilot. PC §4.12.

**Domain objects renamed** (SC §6/§8, manually governed): `Learner Model` → **`Pilot Model`** · `Learner Model Snapshot` → **`Pilot Model Snapshot`** · `Learner Adaptation Overlay` → **`Pilot Adaptation Overlay`** · `Learner Model LLM` → **`Pilot Model LLM`**. Two undeclared aliases were folded into the declared names: `learner snapshot` and the 3-vs-16 case where `learner-model hypothesis` was used almost only where it was declared.

**Person-independence is now stated where it was previously only intended.** CMDF §2.2 had already decided Capability Definitions are person-independent while §2.1 and §14.1 recorded PC as Roi-specific. Both were rewritten; the standing live tension in `CLAUDE.md` is closed.

**What deliberately stays person-specific:** PC §3.1–§3.3 (facts about the first pilot), §2.1's premise that a rich Collins knowledge environment already exists — a fact about this deployment, not a product assumption — §10.3 and §28.1. In the System Constitution, Roi survives only as **Architect-Director**: the owner line, §6.2's Capability Model authorship, AT-24, and §22's validation runs.

**Gendered pronouns were neutralized** in every clause that became seat-facing. §3.1's characteristics keep *he*, because they are about Roi.

## Open, not decided here

- **Whether this bumps the Product Constitution's version.** The header still reads v0.1 and CMDF still cites it as such. SC §5.4 requires version stamping; the seal pass ([#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)) is where v1.0 is set, so no bump was taken unilaterally.
- **Where the person-to-seat binding belongs.** It now lives in PC §3.1, the highest document — but the question of whether the document set states this kind of rule in the right place is [#11](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/11)'s.
- **The seat bar itself** — what a package approver may see and still fly — remains [#12](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/12) / `SC-OQ-20`. This decision made §14 seat-facing; it did not answer it.
