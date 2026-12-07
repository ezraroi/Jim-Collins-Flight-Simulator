# DR-0022 — The glossary is the source of the project's terms

**Status:** Adopted
**Date:** 7 December 2026
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#70](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/70) · **Map:** [#31](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/31)
**Changes:** `GLOSSARY.md` (new) · `docs/governance/product-constitution.md` (v1.1) · `docs/governance/system-constitution.md` (v1.3) · `docs/governance/capability-model-design-foundation.md` (v0.4) · `docs/mvp.md` (v0.18) · `CLAUDE.md` · `docs/README.md` · `docs/adr/README.md` · `docs/tooling/domain.md` · `docs/validation/validation-register.md` · the authored artifacts and checks that cited Product Constitution §4 or named the Pilot Model as a component

---

## Decision

**`GLOSSARY.md`, at the repository root, defines each term the governing documents, the authored artifacts and the code use, once.** A definition there states what a term is. The rules about a term stay in the document that states them, and each entry names where they are.

**Product Constitution §4's definitions move to the glossary, and any content of a §4 entry that a clause relies on moves into that clause.** The four conditions for productive stopping are now stated in §12.7; arrival's standard of sufficiency, and what arrival is not, in §13.1; the line between a performance pattern and its cause in P23's warrant; *"Pilot is a seat, not a person"* and the advisor layer in §3.1; the grounding `SHOULD NOT` and its compliance text in §9.5; and *"Simulator is the whole, not a part"* in the Document conventions. §4 keeps its heading and points to the glossary; §4.1 to §4.14 are retired and their numbers are not reused (DR-0015).

**The System Constitution's terms are defined in the glossary too.** Each section of SC §6 and §8 loses its definition sentence and keeps what it states beyond it. Two definition sentences stay because a clause relies on them: §8.2's *"produced before the flight begins"*, whose timing §8.2's warrant and §4.5 rest on, and §6.9's statement of what a `RoleInputContract` is, which now names the LLM role its scope is read from. §6.8's opening sentence stays as the deferral its warrant cites.

**A change to what a term means, where a governing document or an authored artifact uses that term, takes a DecisionRecord decided with Roi.** Adding a term, or rewording an entry without changing its meaning, a skill may do in session. The glossary itself carries no change rule; `CLAUDE.md`, `docs/adr/README.md` and `docs/tooling/domain.md` state this line.

**"Pilot Model" named two things, and now names neither alone.** The LLM component is the **Pilot Model LLM**, the name SC §12.5 already gave its section; the **pilot model** is the provisional picture of the pilot. The System Constitution, `CLAUDE.md`, the MVP Definition and the authored artifacts now write *Pilot Model LLM* for the component.

**The debrief and the Evaluation Report are two things.** The Evaluation Report is the record of the Evaluator's assessment; the debrief is what the pilot reads, built from it. SC §8.9's *"immediate user-facing assessment"* is replaced by the glossary's entry.

## Rationale

### Why one source

**The engineering skills read one root `GLOSSARY.md`**, and the governing documents defined the same terms in PC §4, SC §6 and SC §8. Two homes for a definition is the split `CLAUDE.md` forbids for names (*never leave two names for one concept alive*), applied one level down: whichever copy is edited, the other goes stale. With the glossary as the source, the Constitutions point to it rather than repeat it.

### Why rules moved into clauses rather than staying in §4

**Product Constitution §6 requires each rule's warrant to be knowable from the document alone.** Eight §4 entries carried more than a name: §12.7 and §13.3 rested on *"the conditions §4.7 states"*, §13.1 and §13.3 on §4.6's standard of sufficiency, P23 and §18.2 on the line §4.12 drew, §20.2 on §4.14. Had those entries moved whole into a file a skill may edit, a session could have changed what §12.7 requires with no amendment and no DecisionRecord. Moving each piece of rule content into the clause that relies on it keeps every rule, and how it is known, inside the Product Constitution, and leaves the glossary holding definitions only — which is also all the glossary format allows, one or two sentences on what a term is.

### Why a meaning change takes a DecisionRecord

**A governing document's rules now take their terms' meaning from a file outside it.** System Constitution §19.7 routes a change to a domain definition through a DecisionRecord; the line drawn here applies that to the glossary while leaving the routine work — a new term, a clearer wording — to the skills that maintain it.

### Why the two naming rulings

**The domain-modeling discipline is to settle a word that names two things before its entry is written.** *Pilot Model* named both a component with a Role Contract (SC §6.5, §12.5) and the picture it produces (PC P17, P20); *debrief* and *Evaluation Report* were equated by MVP §5 while the index called the report *"the shape of a debrief's record"*. Each ruling keeps both concepts and gives each one name.

## Consequences

**Version bumps.** Every authored artifact whose text changed has a new version, citation-only changes included (MVP §12: every revision is a new version): the Collins grounding policy 0.6, the Practice Selection Strategy 0.4, the scenario grammar 0.6, the interface specification 0.3, the Runtime Role Contract 0.7, the Evaluator Role Contract 0.6, the Session Analyzer Role Contract 0.3, the Runtime Move schema 0.5, and the Role Input Contracts of the Runtime 0.6, the Evaluator 0.4 and the Session Analyzer 0.4. The two hand-run flight records state the Runtime Move schema's new version. `COLLINS_GROUNDING_POLICY_VERSION` in `mechanics/compose-bundle.ts` had stayed at 0.4 while the policy was at 0.5; it now names 0.6.

**What was not swept, deliberately.** DecisionRecords keep their citations of PC §4 as written, and so does `docs/validation/disposition.md`, the audit trail behind them. The Validation Register's dated entries record what was read and found at the time and keep their citations; its live open-question rows were updated.

**Known costs.** Five SC §8 sections now hold only a pointer to the glossary, and their numbers stay so that citations resolve. A reader of a Constitution opens a second file for a term's meaning.
