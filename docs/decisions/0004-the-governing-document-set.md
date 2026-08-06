# DR-0004 — The governing-document set

**Status:** Adopted
**Date:** 5 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#17](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/17) · **Source decision:** [#11](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/11) · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** Product Constitution (§2 conventions, §6, ToC); `docs/README.md`; `CLAUDE.md`

---

## Decision

**A `governing document` is a document that states rules the product must satisfy.** A property, never an inventory.

**A governing document MAY specialize what a document above it states; it MUST NOT weaken or contradict it. No governing document is above the Product Constitution.** Both land in PC §6, which is renamed from *Warrant in the governing documents* to **Governing documents** — the section's subject is now the set, and warrant is one of two rules it states about it.

**`Constitution` names the document a decision is tested against, and exactly two documents qualify** — the **Product Constitution** — renamed by this record from its former name, `Product Definition` — and the **System Constitution**, which keeps the word. Everything below loses it; the six role Contracts become `Contract`s. **Decided here, executed in [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18)** with the rename it describes.

**PC §2's definition of `Invariant` drops its bearer.** *"A non-negotiable rule that every implementation must preserve"* became *"a non-negotiable rule that must be preserved. Nearly all govern the product; §6's govern the governing documents."*

## Rationale

### The property, and why intensional

PC §6 binds *"every document that governs the product"*, and §6's own Invariant requires that reach be knowable from PC alone. But DR-0002's governing constraint writes each PC clause **without reference to anything below it**, and explicitly rejected deriving PC's content from an inventory of children. §6 could not satisfy itself by naming the System Constitution and the Capability Model Design Foundation.

Subsidiarity forbids an inventory, not a property. **PC §4.1 already defines `Pilot` as a seat by property rather than as a list of people** — the same move, one layer up.

Two qualifiers carry the property, and both were verified against the whole repository rather than assumed. ***States*, not *quotes* or *records*** puts DecisionRecords, the Validation Register and External Lens outside — their MUSTs are quotations of governing-document rules, never new ones. ***The product*, not *the work*** puts `method/` and `tooling/` outside, and makes §6's old sentence *"It does not reach documents about how the work is done"* **derivable rather than stipulated**, so it sheds. That sentence named a category PC never names, which is why §6 failed its own test at its boundary clause — recorded in DR-0002 as knowingly accepted until this decision.

**A class, not a role.** A document either is a governing document or is not; it is not governing merely *in respect of* some rules. System Constitution §6's stable domain artifacts therefore stay outside, which keeps §6's reach reviewable: three documents, all written.

**Two exits were on the table and rejected.** *Narrowing §6 to this document*, with each lower document self-adopting the rule, gives back exactly what [#4](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/4) found — the document-facing rule with no home above the System Constitution — and *"a document that never adopted the rule is simply outside it"* is how the Capability Model Design Foundation reached its current state. *A separate document-system layer* puts something above or beside the document that has nothing above it, on zero evidence.

### Subordination, and why it could not stay in the index

Subordination is the rule **the whole authority order rests on**: every ordering argument in this project, #4's finding, and the disposition pass's derivation-downward integrity layer all stand on it. It lived only in `docs/README.md`, which said so in as many words. [#13](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/13) made that file hold **facts about the set**; an obligation on the set is not a fact. Leaving the structural rule of the set in a convention-enforced index, inside a set whose §6 demands rules make their warrant knowable, is that inversion at the level of the set.

**The split with `docs/README.md` follows README's own rule** — *"what it must not hold is anything a single document already states about itself."* **PC owns the rule and its own position; README owns which documents fill the order.** So *"the ordering is derived, not quoted"* stays true: what stopped being derived is the invariant over the order, not the order.

### Primacy is a consequence, not a separate claim

PC's primacy is asserted by System Constitution §6.1 — from below — and by `docs/README.md`, and nowhere in the document it is about.

The argument for fixing it is **not** that §6 was violated. §6 governs the warrant of rules PC *states*, and PC stated no primacy rule, so there was nothing to violate. **Stating subordination is what forces stating primacy:** a rank rule that never says where this document sits is incomplete on its face.

It is therefore one sentence inside the subordination Invariant, with no warrant sentence of its own and no disposition row. It sits inside the wrapper on **§1.5's precedent** — that Invariant's second sentence (*"Only real advisory work can validate field performance"*) is a fact, not a rule, so PC's wrappers label the block rather than every sentence.

### The warrant of subordination

The first draft made compliance a **comparison performed by a reader** — *"read by comparing the lower document's rule against the higher one."* Rejected by Roi: *"I don't think we need to compare things all the time… when we write them and approve/review changes, we will force the order."*

**Compliance is a condition of writing or amending a governing document, not something recovered by comparing documents afterward.** That is the same warrant §6's other rule already states — *"coverage rests on review rather than on inspection"* — and it is why the rule can be knowable from PC alone while the order it ranges over is not.

**The clause uses `above` without populating it,** and that is deliberate. Populating a relation means naming its members, which subsidiarity forbids. The precedent is again §4.1: `Pilot` is defined as a seat, and who occupies it lives in §3.1, not in the definition.

### `Constitution`, and why the System Constitution keeps the word

The criterion is Roi's: a Constitution is what you **test a decision against** and get an honest assessment from, as distinct from a document you read and follow. That is `CLAUDE.md`'s own naming test — *does this term encourage the behavior we want?*

**The practice was already there while the name was not.** System Constitution §23, System Constitution §25's definition of done, PC §29's stress test, both acceptance-test sections, External Lens and the entire seal pass all **test against** PC. `Definition` invites reading; `Constitution` invites verdicts. **The rename is not coining** — PC's own status line reads *"Pre-implementation product constitution"*, its Appendix A says *"deriving capabilities and constraints from this constitution"*, and System Constitution §6.1 already calls it `Product Constitution`. Both names were live in the material.

**Demoting the System Constitution to *"High Level System Design"* was argued down as underclaiming.** That document carries `**Invariant.**` statements, 31 acceptance tests and a validation section, and **System Constitution §4.7 Invariant 1 is the clause against it** — *"The same normative language MUST NOT imply that every rule is assured in the same way."* Unlike PC's rule, the System Constitution's catches underclaiming too. The anticipated *"technical constitution below the product one"* **already exists**; it is that document. What does not exist is the document making System Constitution §22's deferred choices — language, storage, model vendor, interface, deployment. That one selects tools, so it is a design, derived, and does not take the word.

**`governing document` and `Constitution` do not compete for one slot.** `Constitution` is a subset, so *several governing documents, one Constitution* is simply true. The proliferation was one layer below where it was being looked for: `Constitution` currently names the system document, the Product Constitution, and six role contracts plus `Role Contracts` as a class. The role layer is where the word is cheapened, and it already has a competing name next door in §6.9's `Role Input Contract`.

### Why §2's `Invariant` definition changed

PC §2 defined an Invariant as *"a non-negotiable rule that every implementation must preserve."* **§5's P1–P21 all take the system, the product, or the simulator as their subject — §6 was the sole exception in the document**, which is why it is the one clause in `disposition.md` whose binds verdict is `n/a — governs documents`. Adding subordination would have made two, in the section whose whole subject is rules not reading as more than they are.

This is the **fourth axis** — *who is bound, as against who judges* — logged by #7's cold read and undecided in the map's fog. First case where it forces a wording decision rather than a note.

**The bearer was dropped rather than generalized, deliberately.** A general rule (*"binds whatever its subject names"*) would have **blessed P19's `the pilot's preferences MUST NOT eliminate…`** — preferences cannot be obligated. The passive form fixes §6's case and leaves the axis open, which is where it belongs.

### SC §7.1 is not §6's child

System Constitution §7.1 reads *"Lower levels may instantiate and add specificity. They MUST NOT weaken, remove, or contradict higher-level standards"* — a near-verbatim twin of the new §6 Invariant with a different subject. It governs a runtime chain (Capability Definition → Practice Family → Flight Package → Evaluator); §6 governs documents. **Neither derives from the other.**

`docs/README.md` already carried a guardrail against §7.1, written after two files misattributed it for document subordination. The guardrail was going to be deleted on the reasoning that the correct citation now exists. **Reversed:** the failure mode does not disappear, it changes — a reader now meets two almost identical Invariants and infers a derivation. The guardrail is kept, repointed at the new distinction.

**The verb counts differ, and correctly.** §7.1 forbids *weaken, remove, or contradict*; §6 forbids *weaken or contradict*. A lower **document** has no power to remove a higher rule, only to fail it or contradict it; a lower runtime **artifact** can drop a standard.

## Consequences

**The Capability Model Design Foundation is a governing document** — tier 3, governing but not a Constitution. It carries zero MUSTs and zero Invariants but four `Decision`s, and this project treats `Decision` as normative. It is therefore bound by PC §6 and does not satisfy it; [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19) owns the gap. **System Constitution §5.5 needs no edit** — its subject is bloat, not class membership, so CMDF's status was unstated rather than contradicted.

**`docs/README.md` gains less than #11 sketched.** The `Constitution`-reserved fact defers to #18 with the rename it describes, rather than putting a name in an always-loaded index for a document that does not carry it yet. CMDF's class membership needed no new sentence — the list already states it. What changed: the IOU to #11 is gone, the rule points at §6, the §7.1 guardrail is repointed, and *"with nothing above it"* was trimmed from the Product Constitution's index line, since PC now states that about itself.

**Two live claims about PC survive and are not fixed here.** System Constitution §6.1 enumerates PC as a stable domain foundation and paraphrases its parent's contents in six bullets — a subordinate document defining the document above it, which is #4's *"one layer too low"* finding pointed the other way. §18's flow and §19.1's list put PC among the role Contracts, so one list answers both *what kind of document is this* and *what may a Context Assembler include*. Both are attached to the System Constitution fog, not to this record.

**§6 grew.** Four paragraphs to five: it sheds one sentence and folds another, and gains a definition, a rule and a warrant sentence — **net about two sentences** for two new rules. Called growth rather than near-neutrality, which is what the ticket expected.

## Open, not decided here

- **The rename sweep** — [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18). This record writes `Product Constitution` throughout; the sweep picks it up.
- **CMDF's four Decisions state no warrant** — [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19).
- **The fourth axis** — dropping the bearer from §2 fixes §6 and closes nothing. P16, P17 and P19's non-actor subjects remain as #7 logged them.
- **The System Constitution's own conventions block carries the identical defect.** Its §2 reads *"**Invariant** — a rule every implementation must preserve"*, and §4.7's Invariants bind the document, not an implementation. Found by this pass's layer-4 sweep and **not fixed** — one document per session, PC before the System Constitution. Routed to the `System Constitution §2–§17` fog.
- **§31's `Decision` does not fit §2 either.** *"v0.1 meets this definition of done"* is a claim about this document, not *"current product behavior that v0.1 adopts."* Same family, different wrapper; it sits in the `§22–§31` cluster.
- **Whether this bumps PC's version.** The header still reads v0.1.
