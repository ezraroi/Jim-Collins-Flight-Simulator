# DR-0008 — Ending a flight and judging it are separate

**Status:** Adopted
**Date:** 6 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#20](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/20) · **Register:** `SC-D-03` · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** Product Constitution (§5.3 P22 new; §12.6, §13.3, §16.2 swept); Validation Register; `docs/validation/disposition.md`

---

## Decision

The Product Constitution gains **P22**:

> **Invariant.** Ending a flight and judging what it demonstrated are separate acts. The judgment MUST NOT be made by whatever conducted the flight.

**PC states the separation and names no one.** Which components fill the two places is the System Constitution's, and it already answers: the Runtime proposes, the Run Harness ends, the independent Evaluator classifies (§14.1).

**PC's four Flight Controller sites are resolved.** §12.6 loses the actor and points at P22; §16.2's *"decide arrival or productive stopping"* becomes *"end the flight on arrival or productive stopping"*; §13.3 loses *"made by the Flight Controller"*. **§16.5 is deliberately untouched** and §29.3 Test J needs no edit.

## Rationale

### The defect was a fused act, not a wrong actor name

Two acts exist. **Ending a flight** is live, and necessarily belongs to whatever is in the conversation — *"further interaction is no longer producing useful struggle"* cannot be judged from outside it. **Judging what the flight demonstrated** is post-hoc. PC §12.6 used the second as the criterion for the first, and once fused, naming the conducting role read as unremarkable.

Framing it as *"PC names the wrong actor"* would have produced a fix that swapped one role name for another and left PC allocating a topology it does not own.

### PC originated no independence rule, and its own failure states presuppose one

Verified across the whole document. Every statement of performer/judge independence in this project is the System Constitution's — §11.1's Invariant, §11.2, §14.1's Invariant, AT-02, AT-20. PC §16's preamble runs the other way: *"These are behavioral responsibilities, not a requirement for separate software agents."*

Meanwhile §23.6 *Flattering companion*, §23.7 *False grader* and §23.12 *Simulated-confidence inflation* each describe a system certifying its own work, and nothing in §5 forbade it. **The gap was verified before the clause was written**, on DR-0002's method: P10 governs evidence-grounding, P11 mind-reading, P13 source separation, P15 calibration, P16 attempt kinds. None reaches who may judge.

### The governing constraint is subsidiarity, not §6

The ticket framed this as PC §6's specialize-versus-contradict test, which asks *which document is wrong* and points at a correction upward. Ruled instead on **DR-0002's constraint — PC states outcomes, the System Constitution owns mechanism** — which asks *whether PC should be naming a topology at all*.

`docs/README.md` had already written the seam down without anyone noticing it settled this: **arrival and evaluation authority route to PC; role authority routes to the System Constitution.** PC §12.6 was answering a role-authority question. README states no rules the product must satisfy, so it is evidence about the set rather than a warrant — but it is a deliberate statement of the routing and it agreed.

### The rejected wording, recorded because it will be re-proposed

The natural alternative was **recoverability**:

> *Arrival MUST be established from the flight record.*

**Refused.** Whether scaffold weight is recoverable from a flight record is exactly what `BST-G-05` / `SC-OQ-15` says is unestablished, and PC §6 forbids a rule reading as better warranted than it is. That wording would have put PC in breach of §6 in the sentence fixing a warrant defect. **Separation is statable now; recoverability is not** — and P22's second sentence says so, pointing at §13.3, which already carries the open question.

A future session without `BST-G-05` in view will find the recoverability wording more natural. It is wrong for a reason that is not visible in the clause.

### Why §16.5 was not changed

Changing *"explain arrival or non-arrival"* to *"judge and explain"* would be PC allocating the judgment to a named PC role — the thing §12.6 was just corrected for doing. So PC now names **nobody** who judges. That reads like a hole and is not one: it is the shape of P16, which states an outcome and names no actor either. Whether §16 still allocates at all is a placement question for the `§12 + §16` cluster.

## Consequences

**The clause could not land alone.** With P22 in §5.3 and §12.6 still handing the judgment to the Flight Controller, PC would contradict itself in an always-loaded document. Three clauses were **swept into compliance, not disposed** — no warrant treatment, no binds verdict, no placement call — on [#15](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/15)'s precedent. Their clusters still owe all three axes.

**§12.6 may now be empty.** Its unique content was the actor. What remains restates §4.6 and §12.7. That is the `§12 + §16` cluster's placement question, and this record does not answer it.

**P22 is numbered out of numeric order inside §5.3**, because §5's numbers are stable identifiers with deliberate gaps and renumbering mid-pass is forbidden. The deferred renumbering sweep decides whether that stands.

**PC ends this ticket longer**, against the map's stated direction, knowingly. The rule earns it on a verified gap and three anti-product states with nothing behind them.

**`disposition.md`'s *"Naming the judge"* rule gains a third limb** — *in PC, naming an actor is itself a placement question* — because §13.3 was one of its two worked examples. #15 wrote that citation in good faith under the rule as it then stood.

**The pass's integrity check, layer 3, gains additions.** It was scoped to a PC clause *removed or rewritten*; #15 **added** text, and an addition asserting something checkable about another document cleared all five layers. A broader rule — cross-document checks on every actor-naming clause — was refused as wider than the evidence.

**The System Constitution's half stays open, as a force defect.** Its arrival rule is stated only in the indicative (§14.1 step 3, §12.3's output list) and a modal-less preamble (§12.2), while its narrower productive-stopping sibling carries an Invariant. Carried inside `SC-D-03` rather than split into a new ID, because splitting is how one half gets resolved and the other missed.

**One prior claim corrected.** [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19)'s cold reader held that *"System Constitution §14.1's own Invariant forbids PC's answer."* It holds for **productive stopping** and not for arrival — §14.1's Invariant is stopping-scoped. The contradiction is real either way; it is an assignment conflict, not a prohibition, on the arrival half.

## Open, not decided here

- **Whether §12.6 survives** — `§12 + §16` cluster.
- **Whether §16 still allocates the judgment at all** — same cluster.
- **The System Constitution's force defect** — `§2–§17` for §14.1, §12.2 and §12.3; `§18–§26` for AT-20's stopping-shaped Given.
- **PC's four arrival labels against the System Constitution's five** (§13.3 / §14.1), and PC's §26.7 and §27.3 using two labels PC never defines. Adjacent and untouched: *who* classifies is settled here, *into what* is not.
- **Whether this bumps PC's version.** Still v0.1; v1.0 is the map's to set.
