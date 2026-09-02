# DR-0009 — The Product Constitution names no components

**Status:** Adopted
**Date:** 8 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22), cluster `§12 + §16` · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** Product Constitution (§16 deleted; §12.1, §17.3, §21.5 deleted or merged; §5.1 P24 and §5.3 P23 new; §4.13 new; §10.6, §12.2, §12.3, §12.6, §12.7, §12.9, §13.1, §14.3, §15.5, §17.4, §18.2, §18.3, §19.3 amended); `CLAUDE.md`; Validation Register; `docs/validation/disposition.md`

---

## Decision

**§16 Behavioral component contracts is deleted in full, and the Product Constitution names no component anywhere.** Which components exist, what each receives, and what each may conclude is the System Constitution's alone.

The rule this was decided on, and which now governs every remaining Product Constitution cluster:

> **A clause earns its place in the Product Constitution by stating an outcome the product must reach or must not reach. Where it fixes *how* — which component, which sequence, which fields — it spends a decision belonging to a lower document.**

Three guards were adopted with it, because the rule is misreadable in three ways: **specificity is not the defect, altitude is** (P3 is the sharpest clause in §5 and is squarely the Product Constitution's); **this document constrains below by design**, so the rule forbids pre-empting the *means*, never constraining at all; and **the first move is rewrite, never delete**.

Fourteen outcomes were relocated out of §16 keeping their exact modals. Two became new Invariants — **P23 No mind reading of the pilot** and **P24 Praise does not replace pressure**.

## Rationale

### §16 was two things, and only one of them was the Product Constitution's

Its preamble claimed behavior — *"behavioral responsibilities, not a requirement for separate software agents"*. Its body allocated a topology: eleven named components, each with a `Purpose`, a `Responsibilities` list, and duty lists keyed to the component rather than to the act.

The discriminating test was **can this MUST/MUST NOT be restated without the role name and still bind?** Most of §16 passed it — which is the finding, not a reprieve. A duty that binds without its role name is a rule the document already states elsewhere, and almost every one of §16's did: §16.7's *reduce evidence to a single score* against §10.6's false-precision prohibition, §16.6's *treat one session as a durable trait* against P17 and §10.6, §16.10's three MUSTs against P17, P18 and P19.

**The topology was in the modal-less blocks.** §16.2's *distinguish system modes internally* is the purest case: it prescribes internal architecture and binds nothing observable about the product.

### The evidence that the layer below already held these duties

Three of the eleven role names — `Scenario Designer`, `Feedback Interpreter`, `Governance Layer` — appeared **nowhere in the repository except their own headings**, and zero times in the System Constitution, which calls the first `Package Designer` in nineteen places.

A layer-3 search then found the System Constitution already stating *infer personality, motives, pathology, or hidden emotional causes*, *infer pilot psychology*, *infer hidden psychology* and *reward incompleteness with praise* — at role scope. **Four of the duties the Product Constitution was carrying at component scope already existed one layer down.** The shed removed duplication across documents, not only within one.

### The brake was weaker than it looked

Four warrant sentences leaned on §16 — P1 and P14 on §16.11, P18 on §16.10, §14.3 on §16.4. **Two were already broken.** §16.11 carried no `MUST` and no `MUST NOT` at all, so P1 and P14 took their warrant from a modal-less list; and §14.3's citation of §16.4 described a duty §16.4 never placed. Both were defects independent of this decision, and both are repaired here.

### Why two Invariants were added against the "PC ends shorter" direction

**P23.** No clause outside §16 forbade the system from psychologizing the pilot — P11 and §15.4 are both scoped to *a real client's* motives, and §18.2's counter-example sits under a SHOULD. Widening P11 was rejected: its carve-out (*"unless explicitly supplied as scenario facts"*) is meaningful for a client and meaningless for the pilot.

**P24.** *Praise instead of pressure* was uncovered at MUST strength — P5, §13.4 and AT-07 are all arrival-scoped, forbidding the *marking* of arrival rather than the withholding of pressure. The evidence is a pattern in the document's own structure: nearly every anti-product state has a §5 Invariant behind it, and **§23.6 *Flattering companion* was the one without**, which DR-0008 recorded and P22 only half-closed.

Both gaps were verified before either clause was written, on DR-0002's method.

## Consequences

**The Product Constitution now names an actor in four acceptance tests and nowhere else.** AT-05, AT-07, AT-09 and AT-15 give *the evaluator* judging language. That split was the ticket's third inherited question; deleting §16.5 dissolved one side of it rather than adjudicating it, and what remains is an actor named in §24 — a placement question for `§22–§31`. AT-07 is the only one at MUST strength.

**§4.13 `Pilot model` was added, forced rather than chosen.** §16.8's `Purpose` was the only place the term had a meaning, and it is used in P17, §10.6, §18.3, §19.3, AT-12, `PC-OQ-09` and Appendix A.

**Every relocated rule keeps its modal; several do not keep their bearer, and one product obligation is genuinely strengthened.** §16's duties were addressed to named components, and a document that names no components cannot carry a role-scoped duty — so each was restated against the product, the artifact or the act. **De-scoping widens who is bound.** For five of them that changes nothing about what is required. **§18.2 is the exception and is recorded as a strengthening:** §16.6's MUST bound the Session Analyzer where the merged clause binds the system, and the old §18.2 allowed *"representative text **or** precise references"* at SHOULD, so a system preserving text with no precise reference satisfied it and violates the merged clause. That is a decision this record owns, not an artefact of relocation.

**Force was also added to four sections** — §15.5, §17.4, §18.2 and §19.3 each gained a modal where they had none.

**Three sections outside the cluster lost text** — §12.1 entire, §17.3 merged into §12.2, §21.5 merged into §12.9 — and seven received a relocated rule. Their **binds and placement verdicts belong to their own clusters**; only coherence was swept here.

**P24 is held less firmly than P23, on the record.** The §23-to-§5 correspondence is a pattern in the document, not a rule about it.

**DR-0008 quotes §16's preamble.** Records are never edited after adoption; the sentence survives in §12's opening with the same content.

**The cold read did not clear, and the record should say so.** Four rules had been shed with no surviving carrier — scene variety was the serious one and is restored into §19.3 — and seventeen defects sat in text written the same session, nine of them claims about a clause the writer had not opened. All are fixed or logged in `disposition.md`. **The ruling was not what failed; its execution was**, in two distinct ways, and both are recorded there rather than smoothed over here.

**Two names PC could not carry were removed on this record's own logic.** The first attempt at §29.2 and §29.6 named the System Constitution — an external dependency in a document whose §6 requires warrant knowable from that document alone. DR-0004's reasoning forbids the repair that would have kept it: PC cannot name its children, which is why `governing document` is a property and never an inventory. The rows now say *"a lower one"*.

## Open, not decided here

- **Whether §24's four evaluator-naming tests survive** — `§22–§31`.
- **Whether §17.4 and §15.5 keep the rules relocated into them**, now that both carry a modal — `§8 + §17` and `§15 + §18 + §20`.
- **`sparring` and `answer leakage`** survive only in §25, §29.2 and Appendix A, describing distinctions the Product Constitution no longer draws — `§22–§31`.
- **P19's bearer analysis** cited §16.9 and §16.10 as components already carrying part of its duty. Both are gone; the duty is now §19.3's. Logged back to [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s inventory.
- **Whether this bumps the version.** Still v0.1; v1.0 is the map's to set.
