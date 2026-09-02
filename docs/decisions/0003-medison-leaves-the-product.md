# DR-0003 — Medison leaves the product

**Status:** Adopted
**Date:** 3 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7) · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** Product Constitution; System Constitution, Validation Register, `docs/tooling/domain.md` (references only)

---

## Decision

**Medison is no longer a scenario source.** *Medison-shaped simulation* is removed from the Product Constitution as a defined term, a scenario world, a generation dimension, an acceptance test, an anti-product state, a stress test, and a hypothesis.

**Medison remains where it is a fact about a person.** §3.2 records that Roi works privately with Meir Jakubson and with Daniel; System Constitution §12 records Moshiko's twenty years applying Collins within Medison. Both are true and neither is scenario material.

**Where a real rule sat underneath the Medison wording, the rule was generalized rather than dropped.** The scenario grammar, the component contracts, the adaptation examples and the derivation matrix now name *a real organization* or *a familiar context* in place of Medison.

## Rationale

Roi: *"we will leave any Medison specific data outside completely… it was an idea me and Moshiko had but now I think it is not relevant and will complicate things."*

The scenario source was a **relevance device** — real organizational texture the pilot already knows, to make a synthetic scene land. Its cost is a permanent boundary problem: every Medison-shaped scene has to be marked, and the marking has to hold, or fiction becomes remembered as client fact. PC carried that cost in six places (P12, §8.3's Invariant, §16.1, AT-06, §23.9, §29.3 Test F). Removing the source removes the boundary rather than policing it.

**Nothing else in the product depended on it.** The remaining scenario sources — fully synthetic, Collins-derived, unfamiliar transfer, and the deferred user-supplied real situation — cover the full range §17.2 varies over. Transfer, which was the capability Medison was most likely to distort (§16.8, §19.2), is better served without a recurring familiar context.

## Consequences

**PC sheds roughly seventy lines**, on the direction [#15](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/15) recorded: PC should end this map shorter.

**§8.3's Invariant is deleted rather than generalized** — *"MUST NOT quietly invent a fictional Medison and later treat its own invention as client knowledge."* Generalized it becomes a provenance rule about inventing facts on a sourced organization, and §8.1 already carries that at MUST strength (*"present simulator inference as a Collins claim"*), with P13 behind it. Generalizing would also have reopened the corruption mode cited as P12's deletion ground.

**§23.9 and §29.3's Test F go with it.** Both describe the same corruption — fiction remembered as fact — which requires fiction resembling a real organization the pilot works with. Medison was the only such source.

**P12 was deleted on this decision.** *Simulation is labeled* fails the disposition pass's deletion test in the other direction — nothing definitional requires a scene's status to be disclosed — so it survived on its own structure and fell only when its subject was removed. §12.2's *"explicit about whether it is simulated or sourced"* is broader than P12 and covers the residue. **If Medison ever returns, P12 returns with it.**

**PC-OQ-07 is marked withdrawn, not deleted.** The Validation Register records status, and a hypothesis that stopped being live is a status rather than an erasure.

**Numbering gaps are left deliberately.** §4.11, §8.3, §23.9 and **AT-06** are absent without renumbering, consistent with the same call taken for P6, P8 and P12. Renumbering happens once, in a single sweep at the end of PC's clusters — AT numbers in particular are cited across the disposition table, the map and §29.3, and renumbering now would break all of them.

## Open, not decided here

- **Whether this bumps PC's version.** The header still reads v0.1, and this is the second substantive amendment since. v1.0 is the map's to set, as DR-0002 also recorded.
- **Whether §3.2 earns its place at all.** It is biographical, and §3.1 already states that no rule depends on it. That is a placement question, and §3 currently sits in no cluster — the hole in the map's fog recorded in this ticket.
- **Whether removing the relevance device costs engagement.** Medison-shaped scenes were a bet on personal relevance. Nothing replaces it, and no evidence said the bet was wrong — only that the boundary cost was not worth paying. Worth watching once flights are real.
