# DR-0012 — Context assembly is deterministic

**Status:** Adopted
**Date:** 15 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23), cluster `§6.9 + §11 + §12` · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** `docs/governance/system-constitution.md` §11.4; `docs/validation/disposition.md`; `docs/validation/validation-register.md`; `docs/README.md`.

---

## Decision

**System Constitution §11.4 gains an `Invariant`: *Context assembly MUST be deterministic.***

The sentence existed. It read *"A deterministic `ContextAssembler` enforces each Role Input Contract"* — bare prose, no statement type, no normative term, therefore **orientation** under §2's binding test. What changes is that the requirement now binds.

**The Invariant carries one sentence and one modal, deliberately.** A first draft kept *"A `ContextAssembler` enforces each Role Input Contract"* inside the wrapper, which would have created a durable statement at unregistered force — the shape cluster 1 shed at §3's Invariant 2 and restored at §11.6, and the shape this cluster is tracking. The descriptive sentence sits outside the wrapper, introducing the responsibilities list as before.

**This is a force raise and is recorded as one** — the eighth raise question this pass has faced and the fourth accepted, after [DR-0010](0010-classification-is-mandatory.md), cluster 1's §11.6 restoration and cluster 3's `strategic correctness` sweep.

## Rationale

### No clause required a deterministic assembler, and the two nearby Invariants do not entail one

Every statement of it in the document was unregistered — §11.4's opening in the indicative, §19.4's modal-less bullet, AT-25's lowercase `must`, §18's diagram node.

The two Invariants around it reach something narrower:

- **§6.9** — *"Selective blindness … MUST NOT depend on an LLM being instructed to ignore information it has already received."* A prohibition on the **wrong mechanism**.
- **§11.4** — *"Selective blindness MUST be testable by inspecting the assembled context or its manifest."* A requirement about the **result**.

**The entailment was checked and does not hold.** An LLM-driven assembler that emitted a reproducible manifest and instructed no receiving role would satisfy both — and is exactly the assembly this design excludes. `deterministic` is the word carrying the architecture, and it carried no force.

### The decisive evidence is this pass's own output

Cluster 1's §4.3 treatment corrects a reader **upward**, under the licence §4.7 Invariant 2 gives this document and the Product Constitution cannot state:

> *no hidden access to unrelated context* is not a promise the role makes but what §6.9 and §11.4 enforce through **deterministic context assembly** … a reader who takes it as a contract term the role is trusted to honour is underrating it.

**An upward correction this pass wrote was resting on a word carried only in orientation.** That is not a drafting preference discovered late; it is the pass's own instrument pointing at a mechanism the document does not require.

### The alternatives were put and refused

**Hand it to cluster 8 with the gap recorded** — cluster 3's §8.2 precedent. Refused because there is no stable state at the other end: if cluster 8 registers AT-25's lowercase `must`, the **only** clause requiring the deterministic assembler is an acceptance test binding harder than any clause it tests — DR-0010's shape a third time, after PC §13.3/AT-10 and §4.1/AT-15. If cluster 8 de-modalizes instead, the architecture is unbound. Cluster 4 is where the parent lives, so it is where the choice belongs.

**Rule that no gap exists** — that `deterministic` describes how a compliant design meets §6.9 and §11.4 rather than adding a requirement. Refused on the entailment check above.

### Why this owes a record where cluster 1's and cluster 3's raises did not

[#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s test: a record attaches to something **decided** that no governing rule already entailed.

- **Cluster 1's §11.6 restoration** returned durability the same cluster had removed three commits earlier. Restoration, not decision.
- **Cluster 3's `strategic correctness` sweep** moved a member into a `MUST NOT` list where no member can enter without taking the list's force. An application of the shed-member rule.
- **This originates.** The Product Constitution names no components ([DR-0009](0009-pc-names-no-components.md)), so no parent entails it and *specialize or shed* has nothing to test it against. The document now requires of any implementation something it did not require yesterday.

## Consequences

**Three rules now govern context assembly and they are not co-extensive**, which the clause says outright so a reader does not merge them:

| Clause | Requires |
|---|---|
| §5.5 Invariant 3 | the assembly is **purpose-specific** |
| §11.4 (this) | the assembly is **deterministic** |
| §11.4 Invariant | what it produced is **testable** |

An assembler can satisfy any two and fail the third. One loading every artifact a Role Input Contract permits, on every run, deterministically, with a retained manifest, satisfies two and violates §5.5 — which is §5.5's own recorded warrant, checked rather than assumed.

**AT-25's handoff to cluster 8 flips sign.** Its lowercase `must` — *"a deterministic Context Assembler must enforce its Role Input Contract"* — now has a parent that binds, so registering it becomes a **compliance repair** rather than a test binding harder than its clause. Cluster 8 should not re-derive this.

**`CLAUDE.md` needs no edit, checked rather than assumed.** Its invariant reads *"Selective blindness is architecture, never instruction (SC §6.9, §11.4, AT-25). A deterministic Context Assembler enforces each Role Input Contract."* All three citations resolve, and the sentence it states as the rule is now the rule.

**`SC-OQ-14` is untouched.** Which technical tools implement the assembler stays open; determinism is a property any of them must have, which is the register [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23) set — *this document governs implementation by stating what any design must satisfy, never by choosing among designs still open.*

**Not read by any instrument.** Clusters 3–9 run no cold read, so this raise ships unread; it is named first on the list of what the cluster leaves untested, and it is the largest single act of the cluster. The argument that §6.9 and §11.4 do not entail determinism is a reading of two clauses **by the session that wanted the conclusion**, and [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24)'s whole-document read is the first instrument that reaches it.

**Overturnable**, on [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s test.
