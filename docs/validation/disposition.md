# Disposition — the seal pass

**Status:** Live worklist. **Scope:** every normative clause in the Product Definition and the System Constitution.
**Source:** map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3); schema settled in [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10); assurance form settled in [#9](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/9).

This is a worklist, not a permanent classification register. Once the documents are amended it becomes the audit trail behind the DecisionRecords. **No assurance class letter is recorded here or anywhere else** — the four-class taxonomy stays descriptive in Constitution §4.7.

---

## Standing line

**Assurance treatment does not inform the binds verdict.** A clause does not bind less because its warrant is weak.

This is *derived from*, not quoted from, Constitution §4.7 Invariant 2, which reads: *"Assurance classification is descriptive, not a hierarchy of importance. The product MUST NOT discard essential but semantically or empirically assessed requirements merely because they cannot be mechanically proven."* Stated as a derivation because this pass's whole subject is not letting a weaker warrant wear stronger language.

## The warrant pattern — the Product Definition's

Each treated clause must survive one question:

> **Read alone, does the clause say how compliance is known and who judges it? Where it doesn't, state it. Where the clause's language points to a firmer warrant than it has, say what it is not.**

**One-directional, by PD's own rule.** PD §6: *"A rule MUST NOT read as better warranted than it is."* PD forbids only overclaiming, so PD's treatments only ever correct downward.

### The unit is the document, not the clause

PD §6 requires warrant to be knowable *"from that document alone"* — the document, not the clause. A clause may therefore borrow its warrant from a sibling in PD, and **a row that borrows names the route**.

This is forced by the **governing order**, not by how a session happens to load files. PD is the highest document with nothing above it, so it cannot borrow upward; and a rule that leaned on its own subordinate to explain how it is known would invert the order. That holds whatever a future session loads — working one document at a time is this pass's method, not a permanent fact about reading.

**A sibling counts only if it states how compliance is known or who judges it. Restating the duty is not stating its warrant.** AT-06 says a scene must be labeled and says nothing about who judges whether a label was clear; §12.5 repeats P6's prohibition without saying how it is checked.

None of the first ten rows was rescued by a sibling, so all ten stand as recorded.

**The Constitution's pattern will be wider, and this file does not set it.** Constitution §4.7 Invariant 1 forbids something different: *"The same normative language MUST NOT imply that every rule is assured in the same way."* That catches underclaiming too. Its worked example is **§11.4** — *"Selective blindness MUST be testable by inspecting the assembled context or its manifest. It is not a behavioral promise made by the receiving LLM"* — which corrects a reader **upward**, toward a firmer warrant than the language suggests. §11.4 is therefore an instance of the Constitution's rule and **not** of PD's, although both #9 and [#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7) name it as the model.

PD cannot adopt the wider rule. `docs/README.md` records PD as *"highest product authority, with nothing above it"*, so there is no document whose needs could license PD to state an obligation broader than §6.

### Fused clauses

**When a clause carries two warrants, rewrite so the MUST attaches to the half that can carry it; the softer half survives as stated purpose with its warrant stated.**

Not "one treatment naming both" — that leaves the firm language covering for the soft rule, which is the failure mode itself. Worked case: **P3**, below.

**This fires only where a separable firm half exists.** Where both halves are soft — stripping either one makes the clause vaguer rather than firmer — the clause **keeps its shape and takes a treatment instead of a split**, because there is no firm language doing any covering. Worked case: **P7**, below, where *"burden MUST remain light"* has no content without the qualifier that follows it.

### Naming the judge

**Name the judge where an actor exists; where judgment is genuinely distributed, say what the judgment rests on instead.** §13.3 names the Flight Controller and P7 names the pilot, because actors exist there. §6 and P15 name the evidence instead — and §6 *cannot* name an actor without reaching into `method/`, the layer its own second paragraph disclaims. Forcing an actor into the second kind would be false precision, which is the failure this pass exists to stop.

### Form is not fixed

The existing instances run from four words (§26.7) to three sentences (§6). What is constant is the move, not the length or the wording. This is a test each clause must survive, **not a template with fields to fill** — Constitution §4.7's Decision names three fields (class, responsible authority, uncertainty treatment) and DR-0002 records that PD §6 deliberately **dropped** that enumeration, because naming fields is form-prescription and PD states outcomes.

### When a §5 clause is redundant — the deletion test

> **Is the rule protected by a definition, or only by a spec?**

**Definition-protected** → §5 restating it is redundant, because the rule cannot be lost without dismantling the product. **Spec-protected only** → §5's Invariant wrapper is doing real work, because a spec can be rewritten.

The paradox is deliberate and worth stating: **the more essential a rule is, the less it needs §5.** Genuinely essential rules are already load-bearing in §1 and §4. §5 earns its keep on rules that could plausibly be traded away under pressure.

Second discriminator, where the rule *is* restated downstream: **delete when the downstream clause is the rule fully stated; keep when the downstream clause is a list or structure that has no rationale without the principle.** Delete P5 and §13.4's six prohibitions become arbitrary triggers. Delete P6 and §12.5 says the identical thing.

Worked case: **P6**, below — the pass's first deletion, and the one the test was drawn from. **P12** was also deleted but on different grounds: its subject was removed from the product, not its warrant found redundant.

**A `delete` row still records `binds`, against the rule rather than the clause.** That verdict is what licenses relying on the surviving statement, so removing the clause never quietly removes the obligation.

## The columns

1. **Clause** · 2. **Assurance treatment** · 3. **Binds?** (`yes` · `defer to post-MVP`) · 4. **Reason** (mandatory) · 5. **Flag** (only when wrong) · 6. **Placement** (`stays` · `candidate to relocate` · `rewrite` · `delete`)

**Binds** asks: *could the MVP as stated violate this clause?* — not *does the MVP have the machinery.*

**Where a clause governs documents rather than the system, that test does not apply and the verdict is still `yes`.** PD §6 is the first case: the MVP cannot violate it, only the document set can — and is being judged against it in this very pass. `defer to post-MVP` would be plainly false for a clause we are complying with now, and would turn the column into an escape hatch. **The Constitution has a much larger population of these**; its pass should not re-derive this each time.

**Placement** asks: *does this clause earn its place in the document it is in?* It names **no destination**; relocation from PD is downward, and the document set is designed from what lands in the bucket afterward. Gated by defensibility — *state in one line each what would violate this clause and what compliance looks like.* Failing that means the wording is defective, not the rule: **first move is rewrite, never delete.**

**Rows are written in document order; they are worked in influence order.** An ordering is a claim, and Constitution §4.7 Invariant 2 refuses a hierarchy of importance — so the work queue is kept out of the artifact.

---

## Product Definition — §5 and §6

| Clause | Assurance treatment | Binds? | Reason | Flag | Placement |
|---|---|---|---|---|---|
| **§1.5** — Critical epistemic distinction | **Self-identifying — no change.** Sentence 2 (*"Only real advisory work can validate field performance"*) **is** the warrant prose: it states what evidence would be required and that the simulator cannot supply it. No denial needed — the clause is a prohibition and does not overclaim. | yes | The MVP produces debriefs and arrival classifications, any of which could describe simulator performance as proven competence. | — | **`stays`.** Sentences 1–2 are a scope statement — what the product develops and evaluates — that nothing else in PD carries. **Argued against on the record:** sentence 3 is the closest thing in this cluster to genuine redundancy with P15. The defence is that P15 governs *"claims the system makes"* while §1.5 governs how *the product describes itself*, reaching things no runtime component says. Real but thin; a reasonable reading trims sentence 3. |
| **§5.1 P1** — The pilot performs the work | **Prose written.** Reads as a structural guarantee and is not one. Compliance is read from the flight record; the judge for the clear case is named (answer leakage, §16.11) and the marginal case — scaffolding that left too little of the work to be the pilot's own — is marked as a contestable judgment sharing P3's open question. | yes | The MVP runs flights that could hand the pilot an interpretation. This is the clause §28's anti-example violates. | — | **`stays`.** The product's core rule; §23.3 (*Answer generator*) and AT-01 both rest on it. **Third clause in one family**, with P3 and §1.3 — each with a distinct subject (the pilot performs / a scaffold does not resolve / the simulator does not perform), which is why all three are kept. Flagged to the `§1 + §13 + §14` cluster: the question there is whether the family needs three clauses, not whether §1.3 survives. |
| **§5.1 P2** — Independent cognition first | **Prose written.** Separates the firm half from the soft word: the *ordering* is visible in the flight record, while *"genuine"* is a judgment made from the response itself. No downward correction on the ordering — it is firmer than most of §5, and PD's pattern corrects downward only. | yes | The MVP could provide substantive teaching before eliciting a first attempt. §12.3 and AT-01 are its operative forms. | — | **`stays`.** |
| **§5.1 P3** — Scaffolding does not resolve the task | **Prose written.** Two warrants were fused under one MUST. The MUST now carries only the content prohibition, checkable by reading a scaffold before it is delivered. The restoration aim survives as stated purpose, with its judge (after the fact, from the pilot's next attempt) and its open question (whether a flight record distinguishes restored struggle from a resolved task — `BST-G-05` / `SC-OQ-15`) both stated. | yes | The MVP runs real flights with scaffolds, so a scaffold that hands over the diagnosis violates this in the MVP as stated. Nothing in it waits on the pilot model or the adaptation layer. | — | **`rewrite` — applied.** Failed defensibility: no compliance line can be written for *"restored productive struggle"*, because it is an outcome hoped for rather than a state observable at the time of the scaffold. Non-redundancy against §1.3 **settled: `stays`** — §14's ladder authorises rungs 8 and 9 (*"give a compact conceptual reminder"*, *"teach the distinction directly"*), which walk up to exactly this line, and §1.3 constrains the simulator generally without reaching the ladder. The heading was changed from *"Scaffolding restores struggle"* to name the rule rather than the softer half it was split from. **The redundancy is symmetric and only half of it is visible from this cluster** — §1.3 sits in the Executive definition, which is framing, so it is arguable that §1.3 is the clause that should shed. Flagged to the `§1 + §13 + §14` cluster. |
| **§5.1 P4** — Coaching returns to performance | **Prose written.** Fused on a **time-scale** seam, which is new to this cluster: sentence 1 is per-flight and visible in one record; sentence 2 (*"default final activity"*) is a pattern claim readable only across repeated flights. Nothing splits — they are already separate sentences. What was missing is that one warrant was implied for both. | yes | The MVP could end flights on teaching. | — | **`stays`.** |
| **§5.1 P5** — Eloquence is not competence | **Prose written.** Compliance is read by checking an arrival decision against the response it rests on; both tests (*usable move*, *defensible reasoning*) are contestable judgments rather than bright lines. | yes | The MVP classifies arrivals and could mark one on polished prose alone. | — | **`stays`.** Relates to §13.4's arrival prohibitions as P10(ii) relates to §15's authority levels — §13.4 is the operative list, P5 the principle behind it, and deleting the principle strands the list. AT-07 tests it. |
| **§5.2 P6** — Arrival, not turn count | **Not reached.** Deleted on placement before a treatment was written. It carried no how-known sentence and no sibling supplied one, so it would have taken limb-1 prose had it stayed. | yes | The MVP must decide when a flight ends, and could ship a turn budget. The verdict is recorded against the rule, which survives; the clause does not. | — | **`delete` — applied.** Entailed by two definitions. §4.6 makes arrival *"the point at which the pilot demonstrates the intended capability"*, so a count cannot be the passing criterion; §4.7 gives a count its only legal role. The line underneath is **a count may end a flight (productive stopping, §12.7) but may never pass one**, and it is drawn by definitions — the layer above the spec — so the rule cannot be lost by editing §12. The prohibition also survives twice at MUST strength: §12.5 (*"MUST NOT stop merely because a turn limit was reached"*) and §16.2. **Cost accepted on the record:** the Invariant wrapper is lost, and PD's conventions define an Invariant as a rule *"every implementation must preserve."* Nothing in or outside PD references P6. |
| **§5.2 P7** — Bounded participation | **Prose written.** Names the judge the document already gives it elsewhere — the pilot, per §20.2's *"final authority on sustainability"* — and states that satisfaction is read from whether the pilot in fact begins and completes over repeated use. The subject is sharpened to the **design of the default flight**, and the burden ranges are marked as the unvalidated hypotheses they are (§11.1, §11.2, §21.2 / `PD-OQ-02`, `PD-OQ-03`). Fused, but **not split**: *"burden MUST remain light"* has no content without its qualifier. | yes | The MVP could ship a heavy default flight tomorrow and violate this. What is hypothetical is the burden *numbers*, not the duty to keep the default beginnable. | — | **`stays`.** Considered and rejected: reclassifying to **Hypothesis** (§2: *"a current belief that still requires use-based validation"*), which describes P7 as originally written. Rejected because it trades away a real design obligation to fix a phrasing problem, and would leave §23.10's *"Heavy curriculum"* anti-product state with no binding rule behind it. |
| **§5.3 P10** — Evaluation is evidence-bound | **Prose written**, how-known limb only. The denial half deliberately does **not** fire: P10 does not read firmer than it is, and PD's pattern is one-directional. Fused on *subject* (evidence-grounding + calibration) rather than on a firm/soft seam — both halves share one warrant, so no split. | yes | The MVP produces evaluations, and one that asserts a judgment without pointing at what the pilot said violates this immediately. | — | **`stays` whole.** **(i)** *refer to observable evidence* is not covered by P15 — P15 governs how strongly a claim is phrased, (i) governs whether there are grounds at all. **(ii)** *distinguish direct from contestable* is a P15 instance that earns its place: §15's authority levels are named with (ii)'s own two terms, so deleting it leaves §15's structure with no principle in §5. **The ticket's warning that this row has downstream reach into the Constitution is stale** — DR-0002 made **§6** the parent of Const §4.7; P10 was the pre-existing instance, not the derivation source. |
| **§5.3 P12** — Simulation is labeled | **Not reached.** Deleted before a treatment was written. Had it stayed it would have taken limb-1 prose: whether a label is *present* is inspectable on the scene, but *"clearly"* is a reading of the delivered scene, judged by the pilot and surfacing through factual correction (§20.1). | yes | The MVP shows scenes and could ship one unlabeled. Recorded against the rule, which survives in §12.2 and §16.1. | — | **`delete` — applied, conditional on Medison's removal.** **It fails the deletion test in the other direction, and that is on the record:** nothing definitional requires a scene's status to be *disclosed* — §4.3 gives a scene a source, §12.2 is a spec — so on structure alone this was a clause whose Invariant wrapper was doing real work. What disposes of it is the removal of Medison-specific material from the product (Roi's decision). The corruption P12 exists to stop — §23.9 *Fictional client intelligence*, §29.3 Test F — is **fiction remembered as fact**, which requires fiction resembling a real organization the pilot knows; Medison was the only such source. Fully synthetic scenes have no real referent to be confused with, Collins-derived scenes are real and sourced, and **§12.2's *"explicit about whether it is simulated or sourced"* is broader than P12 was** and covers the residue, with §16.1's MUST alongside. **If Medison ever returns, P12 returns with it.** Nothing in or outside PD references P12. |
| **§5.3 P15** — Claims carry their warrant | **Self-identifying — no change.** *"Compliance is assessed by reading what the system produced against the evidence behind it, and remains contestable. It is not a guarantee any component can make about itself."* States how known and denies the firmer reading. Written by [#15](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/15) as provisional; **adopted, no sweep**. | yes | The MVP emits claims about the flight — arrival reached, scaffolding light or substantial — and could state any of them as established fact. | — | **`stays`.** Decided broad and kept in DR-0002; that record verified the gap it fills rather than assuming it (§15's three authority levels are scoped to judgments about the *pilot's response*, so nothing governed the system's claims about the flight itself). |
| **§6** — Warrant in the governing documents | **Self-identifying — no change.** *"No mechanical check exists, so coverage rests on review rather than on inspection — this section's weakest point, stated rather than left silent."* **Adopted, no sweep.** This also settles the open item on [#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7) that §6 names only two of #9's three fields: that describes the draft DR-0002 discarded, not the shipped text. | yes | Governs documents, not the system — see the note on the binds column. It binds now and this pass is where it is being met or missed. | — | **`stays`.** PD's by DR-0002 and the parent of Constitution §4.7. |

### Propagation named, not followed

**P3 → §4.5, §14.1** (integrity layer 4, vocabulary). *"Restores productive struggle"* is the definitional language in §4.5 (Scaffold) and the policy in §14.1. Both sit in the `§1 + §13 + §14` cluster. The aim is unchanged by the rewrite, so neither breaks; both should be re-read against P3's stated warrant when that cluster is worked.

**AT-10 is untouched.** It governs *recording* a scaffolded arrival, not scaffold content.

**Integrity check for the two deletions — run, clean.** Layer 1: no clause in PD names P6 or P12. Layer 2: no acceptance test rests on P6; **AT-06 is P12's test** and now stands on §16.1 and §12.2 — it is itself Medison-scoped and goes when Medison does. Layer 3: the Constitution and CMDF carry **no** turn-count rule and no scene-labeling rule derived from either clause (the Constitution's *"labeled as"* hits are Pilot Model Snapshots, §11.5). Layer 4: neither clause solely defines a term. Layer 5: no reference in `CLAUDE.md`, the Validation Register, `docs/decisions/`, or External Lens.

**Numbering.** The deletions leave gaps in §5's sequence. **Renumbering is deferred to one sweep at the end of PD's clusters** — further deletions are expected, and renumbering now would invalidate every reference already written: this file's rows, `CLAUDE.md`'s P13 and P15, and DR-0002's P15.

### Register cross-check

**§5 and §6 carry no `Hypothesis` or `Open question` statements** — PD's live in §11.1, §11.2 and §21.2. The `PD-H` prefix gap recorded in the Validation Register belongs to those clusters, not this one.
