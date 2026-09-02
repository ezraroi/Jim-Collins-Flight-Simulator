# DR-0010 — Arrival classification is mandatory

**Status:** Adopted
**Date:** 11 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22), cluster `§22–§31` · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** Product Constitution (§13.3 modal, third label and warrant; §15.2 and §15.3 each gain a bullet; §24 AT-10); `docs/validation/disposition.md`

---

## Decision

**Product Constitution §13.3 is raised from `MAY` to `MUST`.** A completed flight MUST classify the route as independent arrival, scaffolded arrival, or not yet arrived.

**`Not yet arrived` is widened to carry all non-arrival.** It read *"useful gap exposed but not resolved within productive bounds"* and now reads *"the target capability was not demonstrated and the flight ended without forced arrival, on any of §4.7's conditions or because the remaining gap is better tested later (§12.7), whether or not a useful gap was exposed."*

**AT-10 stands as written on the force**, and loses `independent mastery` for §10.6's `independent performance`.

**The classification is routed through §15**, splitting across two authority levels: scaffold-occurrence to §15.2 as directly evaluable, demonstration-sufficiency to §15.3 as contestable professional judgment.

Three labels. PC does not gain a fourth.

## Rationale

### The defect was found by opening the clause a test cites

AT-10 required at `MUST` — *"the system MUST record scaffolded arrival"* — what §13.3 permitted at `MAY`. An acceptance test cannot bind harder than the clause it tests without the document stating a rule in language stronger than its own warrant, which is §6's failure, and it is `CM-D-02`'s shape inverted: overclaiming rather than underclaiming, inside one document.

This was on no flag list. It surfaced because the cluster pasted §13.3's operative text into the draft before writing the claim about it — the method adopted after the `§7 + §11 + §19 + §21` cluster diagnosed why its citation ledger had failed.

### It was resolved in favour of force, and that is the unusual part

The available fix was to soften AT-10 to conditional phrasing — *where the route is classified, it must be scaffolded arrival* — which would have preserved §13.3's `MAY` and cost nothing. Roi ruled the other way: classification is not optional.

**Three mandatory clauses were leaning on an optional one.** §18.4 requires at `MUST` that the record answer *"Which scaffold unlocked progress?"*; **P16** requires initial, revised and scaffolded attempts to remain distinguishable at `MUST`; **§10.6** governs at `MUST` how a scaffolded arrival is recorded. Each presupposes a classification §13.3 left the product free not to make.

**This pass had refused four force raises before this one** — [#25](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/25)'s caution against raising force under cover of a phrasing borrow, the §14.1 merge, §19.3's correction rule, and §21.4's on-demand bullet. That is why this one takes a record: it is the precedent the next raise will cite, and the discriminator is that here the raise **removes an inconsistency the document already contained** rather than adding reach the pass had not decided.

### The warrant splits, and the MUST does not warrant accuracy

§13.3's warrant runs on the **firm / soft** seam, and the split is §15's own: whether any scaffolding preceded the response is directly evaluable, while whether the capability was demonstrated sufficiently is a contestable judgment made from the flight's own record rather than by whatever conducted it (P22).

**An earlier form of this warrant said the MUST binds only that a classification exists.** A cold reader falsified it: the clause requires a flight to classify the route **as** one of three, so the duty is the assignment, and a warrant paragraph may state how compliance is known without changing what compliance is. Removed.

This distinction is load-bearing rather than decorative. Whether scaffold weight — as against scaffold count — is recoverable from a flight record is unestablished (`BST-G-05` / `SC-OQ-15`), and [#20](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/20) refused the wording *"arrival MUST be established from the flight record"* precisely because it asserted what that question leaves open. A mandatory classification would commit the same error if the clause did not say what the MUST does and does not warrant. **It requires the reading to be made; it does not warrant that the reading is right.**

### A fourth label was recommended, applied, and withdrawn before it landed

The raise creates a coverage question a `MAY` did not: every completed flight must now fit one of three labels. The System Constitution §14.1 recognises **five** outcomes, and two of PC's missing ones — `productive stopping` and `user-ended session` — looked like the gap. Adding `productive stopping` was recommended and agreed.

**It fails on §12.6.** *"A flight ends on arrival or productive stopping."* In PC's frame the ending is binary, so every non-arrival flight **is** a productive stop, and `Not yet arrived` and `Productive stopping` would name the same set — two names for one concept, which `CLAUDE.md` forbids outright. The System Constitution can carry both because it holds richer run state; PC cannot.

**The real defect was the gloss.** `Not yet arrived` described one kind of ending — a gap exposed and left unresolved — while the `MUST` now makes it carry all of them. §4.7's conditions include *"the session burden has become excessive"* and *"the pilot chooses to stop"*, neither of which requires a gap to have been exposed, so under the raise the label would have been false of those flights. Widened from §4.7 — and, after the cold read, from §12.7's fifth stopping ground as well, *"when the remaining gap is better tested later"*, which §4.7 does not carry and which the first repair therefore missed.

PC keeps three labels and remains a label-for-label subset of the System Constitution's five, which is the relation the `§1 + §13 + §14` cluster established as §6 specialization rather than divergence.

### The raise required routing the classification through §15, and the cold read is what forced it

The first form of this decision raised the modal and left the classification where it sat. **A cold reader established that where it sat was outside the document's entire evaluation-authority apparatus**: absent from §15.2's directly-evaluable list and §15.3's contestable list, excluded by §15.3's own closing sentence (*"This clause binds level-2 judgments only"*), out of §15.5's reach because §13.3 disclaims grade status, and arguably out of **P10's** — P10 binds *"every evaluation"* while §13.3 calls its labels *evidence descriptions*. Its only ground-stating duty was §12.6's `SHOULD`.

A `MAY` could sit there. A `MUST` cannot: it would be the document's single mandatory judgment, with the weakest warrant of any judgment it governs.

**So the classification is routed through §15, and it splits.** *Whether any scaffolding preceded the response* is **directly evaluable** and joins §15.2 — §14.3 requires scaffolding to be traceable in the session evidence, and §10.6's warrant already certifies that the fact of a scaffold is recoverable. *Whether the target capability was demonstrated sufficiently* is a **contestable professional judgment** and joins §15.3 — §4.6 fixes the standard at sufficiency for the current flight and §13.1 says in terms that it is not a bright line.

**This adds an obligation, and the record says so rather than presenting it as clarification.** §15.3's *"The rationale MUST be inspectable and contestable"* now reaches arrival classification, which it did not before. The under-warrant is closed by a MUST, not by prose — which is the only repair §6 permits, since prose can describe an overclaim but cannot correct it.

**One warrant defect was fixed alongside.** §13.3's paragraph had hedged the classification on whether **scaffold weight** is recoverable — a caveat inherited from [#15](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/15) that **none of the three labels reads**, since the independent-against-scaffolded boundary turns on whether *any* scaffold occurred. It is vestigial, left behind when the `§1 + §13 + §14` cluster deleted the fourth label that did read weight. The judgment all three labels turn on — sufficiency — went unnamed. Both corrected; the weight sentence is kept and reframed, because §10.6's warrant points here for it.

## Consequences

**The System Constitution now states the mechanism at less force than PC states the outcome.** SC §14.1 gives classification as indicative flow text — *"The independent Evaluator classifies the completed outcome as…"* — sitting under two `MAY` steps, with no modal of its own. PC now requires it at `MUST`. That is `CM-D-02`'s shape across two documents rather than inside one, and it is [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23)'s to fix with that document open. Not touched here: one document per session.

**`BST-G-05` / `SC-OQ-15` becomes more load-bearing, not less.** A mandatory classification whose accuracy rests on an unestablished recoverability question is a larger standing exposure than an optional one. The clause says so; the register entry is unchanged.

**AT-10 now tests §13.3 and §10.6 rather than an undefined term.** `mastery` survives in PC only in §4.6's negative list and §13.1's warrant, neither normative.

**Overturnable.** By [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s test this is a real decision — no governing rule entailed it, and the cheaper repair was available and refused.
