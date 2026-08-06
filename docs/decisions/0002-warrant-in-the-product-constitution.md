# DR-0002 — Warrant in the Product Constitution

**Status:** Adopted
**Date:** 3 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#15](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/15) · **Source decision:** [#4](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/4) · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** Product Constitution; Capability Model Design Foundation, `CLAUDE.md`, Validation Register, External Lens (references only)

---

## Decision

The Product Constitution gains **two non-overlapping clauses**, and one word.

**§5.3 P15 — *Claims carry their warrant.*** Every claim the system makes must be expressed in language calibrated to how that claim could be known. Governs **what the system asserts**.

**§6 — *Warrant in the governing documents.*** A governing document must make the warrant of each rule knowable from that document alone. Governs **how a stated rule can be known to be met**, and is the parent of System Constitution §4.7.

**PC's word is `warrant`. The System Constitution keeps `assurance`** for its four-class mechanism. A warrant is how strongly a claim can be known; an assurance class is a label the System Constitution applies to kinds of warrant. The layering is visible in the words: PC says *do not let a weak warrant wear strong language*; the System Constitution says *here are four classes of warrant.*

## Rationale

[#4](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/4) established that System Constitution §4.7 was **one clause doing two jobs from one layer too low** — product-facing (the system must not overclaim) and document-facing (our rules must make knowable how they are checked) — and that the document-facing rule had no home above it. That decision was recorded only in a closed issue. This record is its first durable home.

**The governing constraint, settled in this ticket:** each clause states an **outcome only**, is written **without reference to anything below it**, and earns its place by adding what PC does not already say. An earlier formulation — *"state what its children could not state for themselves"* — was **rejected**: it derives the parent's content from an inventory of children, which the highest document cannot hold and which licenses PC to reach downward. Subsidiarity is the constraint; non-redundancy is checked inside PC alone.

**P15 is broad, not narrow.** A narrower clause scoped to the gap actually found — the system's claims about its own process (arrival, scaffold weight, productive stopping) — was rejected on two grounds. It is scoped by enumeration, so every new artifact needs a new clause. And it is the only version that can never make §5.3 *smaller*: once the general rule is stated, later work can ask whether each specific one still earns its place.

**The gap was verified before the clause was written, not assumed.** §15's three authority levels (§14 before this change) are scoped entirely to judgments about the *pilot's response*; P10 governs *evaluations*. Nothing governed the system's claims about **the flight itself** — that arrival was reached, that scaffolding was light rather than substantial. §13.3 named no judge and no instrument.

**Ground Control was consulted as a lens** and its evidence is recorded because part of it cuts against this decision. Its highest document delegates downward in one sentence, states a mechanism only where one genuinely exists, and has **no general clause requiring rules to state their own warrant**. It is also roughly one-eighth the Product Constitution's length. The escalation past it is deliberate and was argued in #4: this document set already defines normative keywords and four statement types. **The precedent is a floor of what worked, not a ceiling on rigor.**

## Consequences

**P10 and §1.5 become instances of P15.** Neither is deleted here. Whether each still earns its place is a placement question for the §5 disposition cluster ([#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7)), where deletion is permitted.

**PC renumbers.** §6–§30 became §7–§31; §5.3's P15–P20 became P16–P21. Nothing outside PC cited a P above P13. CMDF's eight references to `Product Constitution §8` were reconciled to §9 as a mechanical reference fix. **The System Constitution needed no edits** — its only PC reference is §3.1, which did not move.

**The document is swept into compliance in the same pass.** §13.3 (formerly §12.3) now states who judges an arrival classification, from what, and what remains open. Both canonical examples state that a classification is a reading of the route rather than a measurement.

**Both new clauses state their own warrant.** A clause creating the obligation and then sitting silent is #9's failure mode exactly, so P15 and §6 were treated in the same pass as the rest. §6 also **drops the enumeration of fields** an earlier draft carried (*how known, who judges*): naming fields is a form-prescription, and PC states outcomes. `warrant` carries them. The System Constitution's mechanism keeps all three fields as its own choice.

**§6's reach is the product, not the work.** It binds the documents that govern the product beneath PC; it does not reach `method/`, which governs how Roi and a collaborator work. Stated because `governing document` is used in §6 and defined nowhere — the term's edges are [#11](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/11)'s, and until they are drawn §6 says in its own words what it does and does not reach. Consequence: **CMDF is now bound by a PC Invariant it does not satisfy**, which changes [#8](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/8)'s scope.

**That prose is provisional.** [#9](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/9) decided the in-situ pattern emerges from the first disposition cluster. Sweeping now made this ticket, not that one, the first place the pattern is written. It is surfaced for review before #7 proceeds, and #9's revision rule applies: a revision to the pattern sweeps back over every treatment already written.

**No acceptance test was added.** §24's tests are product-behaviour tests, so §6 would not fit among them, and P15 is already demonstrated in three places. If #7 finds P15 hard to apply, a test can be earned then.

## Open, not decided here

- **Whether this bumps PC's version.** The header still reads v0.1. v1.0 is the map's to set.
- **The granularity of DecisionRecords** now that editing is continuous. One record here is compatible with whatever the later clusters settle on.
- **Whether P10 and §1.5 survive as written** — [#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7).
- **What an arrival classification can honestly claim.** §13.3 now states its warrant; the judgment behind it belongs to the arrival cluster and to `BST-G-05`.
