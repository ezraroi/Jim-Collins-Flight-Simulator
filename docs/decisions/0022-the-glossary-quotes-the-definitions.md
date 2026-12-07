# DR-0022 — The glossary holds the terms; each definition stays where it is stated

**Status:** Adopted
**Date:** 7 December 2026
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#70](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/70) · **Map:** [#31](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/31)
**Changes:** `GLOSSARY.md` (new) · `docs/governance/system-constitution.md` (v1.3) · `docs/governance/capability-model-design-foundation.md` (v0.4) · `docs/mvp.md` (v0.18) · `CLAUDE.md` · `docs/README.md` · `docs/adr/README.md` · `docs/tooling/domain.md` · `docs/validation/validation-register.md` · the authored artifacts that named the Pilot Model as a component, and the Evaluation Report and Session Evidence Package schemas · `src/mechanics/validate-contracts.ts` (K41)

---

## Decision

**`GLOSSARY.md`, at the repository root, holds each term the governing documents, the authored artifacts and the code use, once.** Where a document defines a term, the entry quotes that definition word for word and names its source, and the source governs. Where no document defines a term, the entry gives the glossary's own definition; where that definition disagrees with how a Constitution uses the term, the Constitution governs and the entry is corrected. A check, K41 in `npm run validate-contracts`, fails if a quote is not word for word in the section it names.

**The definitions stay where they are stated.** The Product Constitution is unchanged: §4 keeps its definitions, and with them the content its rules rely on. The System Constitution keeps the definitions in §6 and §8.

**A definition the glossary quotes changes only in the document that states it, under that document's own rules, and the quote follows.** A change to what one of the glossary's own terms means, where a governing document or an authored artifact uses that term, takes a DecisionRecord decided with Roi. Adding a term, or rewording one of its own without changing its meaning, a skill may do in session. `CLAUDE.md`, `docs/adr/README.md` and `docs/tooling/domain.md` state this line; the glossary itself carries no change rule.

**"Pilot Model" named two things.** The LLM component is the **Pilot Model LLM**, the name SC §12.5 already gave its section; the **pilot model** is the provisional picture of the pilot (PC §4.13). The System Constitution, the Capability Model Design Foundation, `CLAUDE.md`, the MVP Definition and the authored artifacts now write *Pilot Model LLM* for the component. The per-role contract names (*Runtime Contract* and the rest) are now *Role Contract*, SC §6.5's term.

**The debrief and the Evaluation Report are two things.** The Evaluation Report is the record of the Evaluator's assessment; the debrief is what the pilot is shown of it. SC §8.9's definition, the Evaluation Report schema and the MVP Definition say so.

## Rationale

### Why the glossary quotes rather than defines

**The first arrangement made the glossary the source of every term's meaning**, moving PC §4's and SC §6 and §8's definitions out and sorting each piece of text by hand into *definition* (to the glossary) or *rule* (stays in the Constitution). Two independent cold reads, each given the amended Constitutions, the glossary and the old §4 and nothing else, failed it on the same two pre-registered conditions: that each term a rule turns on resolves to one definition, and that no glossary entry states a rule or an implementation detail. The method retires a structure that fails twice rather than repairing it a third time. The diagnosis is the part that lasts:

- **The sorting made the duplicates it was meant to remove.** A rule's clause needs its own statement of what its term means; moving §4.6's content into §13.1 gave §13.1 a second definition of arrival, and *advisor*, *grounding* and *transfer* doubled the same way. A Constitution defines its terms inside the clauses that use them — §6's governing terms, §8.2's timing that §4.5 rests on, §6.5's wording that §17.3 quotes — so a definition lifted out leaves the clause either leaning on another file or restating it.
- **One glossary for both Constitutions defined product terms through system components.** The debrief became *what the pilot is shown of the Evaluation Report*, coaching *the Runtime's behavioral pattern*; P4 and PC §12.8 then took their meaning from System Constitution components, against DR-0009's rule that the Product Constitution names none.
- **A definition moved into a file a skill edits put a rule's meaning outside the rule's document.** Product Constitution §6 requires each rule's warrant to be knowable from that document alone.

**Quoting keeps one text and gives the skills one file.** The Constitution stays the source and self-contained; the glossary is where the engineering skills read every term; K41 makes drift between the two a failing check rather than a review finding.

### Why the two naming rulings

**The domain-modeling discipline is to settle a word that names two things before its entry is written.** *Pilot Model* named both a component with a Role Contract (SC §6.5, §12.5) and the picture it produces (PC §4.13, P17, P20); *debrief* and *Evaluation Report* were equated by MVP §5 while the index called the report *"the shape of a debrief's record"*. Each ruling keeps both concepts and gives each one name. Neither is entailed by a governing rule, and the second changes what SC §8.9 says, which is why it is recorded here.

## Consequences

**Versions.** The System Constitution is v1.3, the Capability Model Design Foundation v0.4, the MVP Definition v0.18. Each authored artifact whose text changed has a new version: the Collins grounding policy 0.6, the Practice Selection Strategy 0.4, the Evaluator Role Contract 0.6, the Session Analyzer Role Contract 0.3, the Role Input Contracts of the Runtime 0.6, the Evaluator 0.4 and the Session Analyzer 0.4, the Evaluation Report schema 0.4 and the Session Evidence Package schema 0.3, which the two hand-run flight records now state. `COLLINS_GROUNDING_POLICY_VERSION` in `src/mechanics/compose-bundle.ts` had stayed at 0.4 while the policy was at 0.5; it now names 0.6.

**The System Constitution's citations that pointed at text it does not hold are repaired in v1.3.** A third cold read found seven, all present before this ticket: §14's responsibilities list and its *remaining eleven*, §11.2's and §15.4's account of the Gate's independence, §11.5's pointers for the snapshot labels, §17.5's reference to a feedback table the Product Constitution no longer has, §15.2's and §17.1's appeal to a relocation verdict stated outside the document, AT-20's *Controller* where §14.1 gives the act to the Run Harness, and §6.3's *nowhere else*. Each is restated so that it is true of the document as it stands; no rule changed.

**The ticket's amendment of the Product Constitution did not happen.** Issue #70 planned to move PC §4's definitions out; the retired arrangement shows why they stay.

**What was not swept, deliberately.** DecisionRecords and `docs/validation/disposition.md` keep their text. The Validation Register's dated entries record what was found at the time; its live open-question rows were updated.

**Known costs.** A term that two documents define differently — *clause*, in the Product Constitution's conventions and SC §2 — has two quotes, each document's own. Terms PC §4.4's heading still names twice (*cold or independent attempt*) and PC §11's *flight families* beside SC's *Practice Family* stay as the Constitutions state them until an amendment changes them.
