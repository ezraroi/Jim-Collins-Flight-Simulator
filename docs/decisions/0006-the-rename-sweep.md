# DR-0006 — The rename sweep

**Date:** 2026-08-06
**Source:** GitHub [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18), executing [#11](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/11)/[DR-0004](0004-the-governing-document-set.md); map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** all 15 Markdown files; two filenames

---

## What was decided

**The Product Definition is the Product Constitution; the six role Constitutions are Role Contracts.** DR-0004 decided both. This record covers what executing them required and what could not be decided mechanically.

**`High-Level` leaves the System Constitution's name.** Three sites said `High-Level System Constitution` while `docs/README.md`, `docs/tooling/domain.md`, five DecisionRecords, the Validation Register and the map all said `System Constitution`, and the filename is `system-constitution.md`. Two names for one document. `High-Level` also carried the framing DR-0004 rejected — it records that demoting the document to *"High Level System Design"* was argued down as underclaiming. `high-level` survives as an ordinary adjective describing scope.

**The abbreviations are `PC` and `SC`.** Neither appears in any governing document — all three write both names in full — so this governs working files only. `Const` retired: an abbreviation of a word that now names two documents cannot resolve. The pair was chosen over retiring abbreviations entirely because the Validation Register's ID scheme already keyed `SC-` to the System Constitution, so prose and identifiers were two half-consistent systems for one pair of documents.

**Register ID prefixes sweep: `PD-` becomes `PC-`.** The objection considered and rejected was the Product Constitution's own Document conventions — *"a citation always resolves to the same rule"* — which governs **section, principle and test numbers**, not register IDs. What did govern was the register's own table, headed *"IDs are prefixed by source document"*: the prefix is name-derived, so leaving it makes the scheme's stated logic false. `SC-`, `CM-` and `BST-` are unaffected.

**The sweep reaches records of what was decided at a time.** Ruled by Roi against the recommendation, and against the map's standing rule that DecisionRecords never break — you add a new one, never edit the old. All five prior records, DR-0002's filename, and External Lens's `**Inputs read:**` provenance line are swept. **One mention survives by necessity:** DR-0004 §17 narrates this rename and cannot state it without naming both sides, so it reads *"renamed by this record from its former name, `Product Definition`"* — a mention, marked as a term, not a live use.

**Hard limit, not a choice:** git commit messages and closed issue bodies still read `Product Definition` and `PD-OQ-nn`. "Everything" means everything in the working tree.

## Why the sweep edited twelve normative clauses

**`Constitution` was doing two jobs, and #11 reserved only one.** It named specific artifacts, and it served as the generic term for *authored, governed and binding*. Reserving the name to two documents silently narrows every clause using the generic sense.

**§5.4 proves the generic sense included the role artifacts**, inside one section: *"All constitutions, prompts, domain definitions, policies, schemas, and rubrics MUST be source-controlled and versioned"* — followed immediately by a traceability list naming `Runtime Constitution`, `Evaluator Constitution`, `Session Analyzer Constitution`, `Pilot Model Constitution`.

Three consequences would have followed from renaming and leaving the generic sense alone:

- **§4.7 Invariant 1** — *"Constitutional requirements … MUST state how their compliance can be known"* — would stop reaching rules stated in a role artifact, leaving only §4.7's **Decision**: a `SHOULD`, limited to *"important rules"* — the limiter [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10) ruled Invariant 1 does not carry. **A MUST-to-SHOULD downgrade on assurance, caused by a rename.**
- **AT-24** — identical shape, identical consequence.
- **§5.5's Invariant** — *"Always-loaded constitutions and definitions"* — would empty, since §17.3 names the always-loaded thing as prompt-context layer 1, the role artifact itself.

**So the ticket's own constraint compelled the edits.** *"No clause changes meaning"* is not satisfied by leaving these alone; **not-editing is what changes them.** The repairs restate existing reach and add no rule. The twelve are listed in the Validation Register under `SC-D-04`.

**§5.2 needed nothing** — *"definitions, contracts, rubrics, policies, or constitutions"* becomes more accurate after the rename, not less.

## What was considered and rejected

**Coining a class term for the generic sense.** Rejected: there is no new distinction, only a list that got short, and §5.2 is the document's own precedent for completing an enumeration instead.

**Keeping `constitutional` as a generic adjective beside a reserved `Constitution`.** Rejected as re-opening exactly what #11 closed.

**Splitting the ticket** so only the Product Constitution rename landed now. Rejected: the role rename is where all twelve affected clauses live, and deferring it ships a document whose assurance Invariant does not reach the artifacts it was written for.

## Consequences

**`Role Contract` beside `Role Input Contract` — ruled nesting, and the ruling is contested.** The reasoning was that §6.9 governs what a role *receives* while the Contract governs what it *does and may conclude*, so the former reads as the input-facing part of the latter. **An independent cold read of the document set, taken after this record was written, called it a collision** — *"two which differ by one word and by kind, a behavioral prompt versus an allowlist"* — and mapped **six** live senses of `Contract` across the set: Role Contract, Role Input Contract, Evaluation Contract, *core evidence contract* (System Constitution §6.3), *stable/must-vary contracts* (§24.2), and *the Collins-world contract* (Product Constitution Appendix A). The ruling above stands as taken; it is recorded here as contested rather than settled, and resolving it means renaming `Role Input Contract` — a fresh vocabulary decision, not a rename sweep. The name was not coined here — the Product Constitution §16 is titled *"Behavioral component contracts"*, §29.2 says *"Separate contracts"*, §29.3 says *"the Flight Controller contract"*, and System Constitution §6.5 defined these artifacts in its own words as *"Stable prompts and behavioral contracts."* The lower document adopted the higher one's existing vocabulary. If a later session finds the two confused in practice, `Role Input Contract` is the one to rename, being the specialization.

**Renaming to `Contract` is not a demotion in force.** DR-0004: `Constitution` marks *what a decision is tested against*, never how strongly a rule binds. §6.5's *"Role Contracts contain product laws and authority boundaries"* is unchanged.

**A new citation defect was created and fixed.** With two Constitutions, a bare `Constitution §6.2` no longer resolves. CMDF carried four such citations and the working files carried more; all are now prefixed.

**The `§2–§17` cluster inherits twelve edited clauses** and must disposition the new text rather than the original. Recorded as `SC-D-04`.

## Not done here

The Product Constitution's version is untouched — whether this pass bumps it is the map's, deliberately reserved. §18's `Manual Approval Initially` node is [#12](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/12)'s edit and belongs to the `§2–§17` cluster. §6.1 defining its own parent, and §18/§19.1 conflating document identity with context assembly, remain for that cluster. CMDF's internal mixing of the full name with the abbreviation was left as found — a disposition question owned by [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19).
