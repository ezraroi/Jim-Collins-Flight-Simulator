# DR-0013 — The gate binds, and the package is unread

**Status:** Adopted
**Date:** 17 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23), cluster `§13 + §14 + §15` · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** `docs/governance/system-constitution.md` (§14, §15.1, §15.2), `docs/validation/disposition.md`, `docs/validation/validation-register.md` (`SC-D-08`), `CLAUDE.md` (system spine).

---

## Decision

Two clauses, and they are one act: **[DR-0005](0005-the-human-authors-the-gate.md)'s consequences finish here.**

**1. §15.1 is registered at `MUST NOT`.** *"A generated Flight Package MUST NOT proceed directly to Runtime without quality review."* The modal was lowercase; nothing else in the document required a package to pass the gate at any force.

**2. §14 states that the pilot MUST NOT read the Flight Package before flying it**, marked procedural in the clause. This replaces the `package-approval` seat DR-0005 emptied, rather than the seat name simply being struck.

## Why this is a decision and not an application

**DR-0005 removed a seat, and the content that seat was incidentally carrying had no other carrier.** So finishing DR-0005 required *putting a rule into the document* — not restating one already in force somewhere else. That is [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s test met: no governing rule entailed either clause.

The two are one record because they are the same act seen from two sides. DR-0005 moved the human read after the flight; **§15.1 is what makes the remaining automated gate binding, and §14's prohibition is what stops the removed human step being reintroduced informally by the one person who both generates and flies.**

## Rationale

### The gap was verified, not assumed

`SC-OQ-20` had already diagnosed the exposure in DR-0005's own ticket — *"Approving is reading the answer key… §12.3's first response MUST be unassisted in substance then has no referent, and §8.15's Assistance Profile records only what the system supplied **during** the run, so the contamination is invisible in the record it contaminates"* — and then removed the seat without stating the rule.

**Product Constitution §12.3 does not reach it.** Its own warrant scopes the rule to *"what preceded the first response, and what the simulator supplied alongside it"* — the simulator's contribution, not the pilot's prior knowledge. Both documents were searched for a clause barring prior access to a package; there is none.

**It bites the MVP rather than a later phase.** The MVP is two people who both fly, one of whom generates.

### The carry is forced by a rule already in force, not chosen

The **shed-member rule** (cluster 3, in `disposition.md`'s header): when a shed clause carries a member the surviving carrier lacks, the member travels rather than being dropped. `package-approval` was such a member. The alternative — striking the word and logging the gap — was offered and refused.

### §15.1 originates; it does not specialize

The Product Constitution states no gate rule and, naming no components ([DR-0009](0009-pc-names-no-components.md)), cannot state one. So *specialize or shed* does not reach §15.1, and §4.7's second Invariant is the pass's worked case of an originating clause. **This is recorded because the justification differs from a compliance repair**, and an origination described as a compliance repair is the failure this pass keeps logging.

### Procedural, and the clause says so

`CM-D-01`'s third instance. The violation is a person having read something, before any context assembly exists, so **§6.9 cannot reach it** and no artifact records it. The clause states this on §11.4's model and CMDF §13.2's precedent, so it cannot be read as an architectural guarantee. What it gives is a stated constraint and an audit trail, held by whoever runs the flight.

### What was refused

**Registering §15.2's internal ordering.** Deterministic-before-semantic is stated nowhere at force and nothing depends on it — AT-06 splits the two authorities, AT-13 requires both, neither states a sequence. Registering it would attach force to an efficiency preference with no parent, and would **strengthen a clause on its way out**, asserting as a system rule the thing §15.2's `candidate to relocate` verdict calls a design choice.

**Importing AT-26's two non-corresponding items.** *Reveal hidden facts* and *decide compliance for that run* have no counterpart in §14; letting them ride in on a rename would author two prohibitions. Routed to cluster 8 as integrity layer 2.

## Consequences

**§15.1 is the pass's fifth accepted raise.** The ledger stood at four — §8.16's `strategic correctness`, §11.4's determinism ([DR-0012](0012-context-assembly-is-deterministic.md)), and two earlier — against several refused.

**A sixth raise landed in the same cluster and takes no record, and the reason is stated so the asymmetry is not read as an oversight.** §14 now carries *"The Run Harness MUST enforce an immutable Scenario World"*, because §4.5's landed warrant claimed the enforcement was *placed with* §14 and §19.4 and both were modal-less lists. That is **DR-0012's ground applied**, not new ground: the mechanism the design depends on was carried only in the indicative. Under #21's test it is an application of a precedent already set, so no record is owed — recorded as overturnable.

**`SC-OQ-20` does not reopen.** Nobody approves an instance; that stands. What changes is that the rule the seat was carrying is now stated where a reader meets it.

**Two premises of #12 are corrected in the register rather than here** — §14's opening paragraph and §14.1 step 3 were both cited by DR-0005 as foreclosing seats, and neither stated a rule at the time. See `SC-D-08`'s method findings.

**One residue is owed to whoever draws the bucket down.** §15.2 states *"No human approves a package instance before it is flown"*, and §14's `MUST NOT` — the clause that binds — reaches **the pilot** only. A human who approves and never flies is barred by nothing, where DR-0005 decided *nobody* approves an instance. §15.2 is `candidate to relocate`, so that sentence leaves with the composition unless it is registered where it lands or restated in a clause that stays. Recorded in `disposition.md`'s row on [DR-0011](0011-the-bucket-opens.md)'s precedent, which established that Test A has no residue rule of its own.

**A narrowing was committed in the rewrite and caught before the cluster was declared done.** The first draft barred *"choose the flight's next move, decide whether it continues… classify their own support level"* — one and a half of the three acts §14's opening gives the controller, and `self-classification` narrowed to the assistance level rather than §14.1's five outcome labels. **A weakened `MUST NOT` inside the sentence fixing a coined-vocabulary defect**, and the exact move this cluster refused twice elsewhere. Found by a check none of the four pre-registered conditions performs — *does the act form cover what the seat form covered?* — now recorded as condition 5.

**What ships untested.** The wording of both clauses is this cluster's and has had no cold read; clusters 3–9 run none, so it goes to [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24)'s whole-document read carrying nine clusters' surface. **The specific untested claim is that §14's prohibition and §15.1's requirement do not overlap** — they were written against each other deliberately, §15.1 binding the gate and §14 binding the pilot's prior reading, and no reader has met them together.

**Overturnable**, per #21.
