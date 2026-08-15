# Validation Register

**Status:** Live tracking artifact. **Required by:** System Constitution §5.5 and §19.7.

---

## What this is

System Constitution §5.5 separates the documentation system into four kinds: **governance** (current rules), **decision records** (why a governing decision changed), **validation register** (hypotheses, experiments, failures, findings, status), and **generated evidence** (packages, runs, evaluations, snapshots).

This is the third. §19.7 defines its contents as *"open hypotheses, experiments, test cases, results, failures, confidence, and next action."*

The governing documents deliberately mark claims as **Hypothesis** and **Open question** — things refused from theory and committed to being settled by real use. This register tracks their state so that settling one does not require editing a governing document.

## How it works

- **This register is authoritative for status.** The source documents remain authoritative for the question as authored. They keep their lists as written; this file tracks what has happened to them.
- **An item is permanent.** It moves between states; it is not deleted. Findings that failed are preserved — System Constitution §4.6 requires the system to seek evidence that weakens its hypotheses, and a register that only retains successes cannot do that.
- **Issues are the active queue, not the record.** When an item becomes live work it gets a GitHub issue citing its ID; when the work resolves, the finding is written back here and the issue closes.
- **If a finding changes governance, it becomes a DecisionRecord**, and the item here points at it. Register → issue → finding → DecisionRecord.
- **Never resolve an item silently.** An item moves to Settled only with a stated finding and a source.

**States:** `Open` · `Active` (has an issue) · `Settled` (finding recorded) · `Retired` (no longer meaningful; reason stated).

## ID scheme

IDs are prefixed by source document because the source documents collide: `OQ-03` is "Capability Model" in the System Constitution and "Conversational simulations can remain useful within 5-10 active minutes" in the Product Constitution.

| Prefix | Source |
|---|---|
| `PC-` | Product Constitution |
| `SC-` | System Constitution |
| `CM-` | Capability Model Design Foundation |
| `BST-` | Behavioural-Spec Testing (findings record, not governance) |

Numbers preserve each source's own numbering where the source has one. Cite the prefixed ID everywhere — issues, DecisionRecords, commits.

---

## Dependency order

Sourced from the documents, not inferred:

- **`BST-G-05` / `SC-OQ-15` — scaffold-weight recoverability — sits upstream of most of the register.** Behavioural-Spec §22: *"Gate 5 is the one to answer first"*; *"Several of the most important specs are un-gradeable until this resolves."* System Constitution §16.5 states the same hypothesis and requires it be *"validated empirically in early manual or prototype flights before longitudinal pilot claims rely heavily on it."* External Lens reaches it independently as the first thing it would want to know. It needs no code and no harness — a handful of hand-run flights with a sealed self-report and an independent reader.
- **`BST-G-01` — at least one Capability Definition — is named "the upstream dependency for everything"** (Behavioural-Spec §22.1) for the behavioural-test suite specifically.
- **`CM-OQ-*` are gated behind Stage A**, the ontology-blind elicitation (CMDF §17), which has its own decision gate before any full probe.

---

## Product Constitution — §30

| ID | Type | Question or hypothesis | Current position | Validation path | Status |
|---|---|---|---|---|---|
| PC-OQ-01 | Open question | What rhythm creates sustainable repetition without notification fatigue? | Do not assume daily | Test scheduled, on-demand, and mixed use | Open |
| PC-OQ-02 | Hypothesis | Micro-flights can usually remain within 3-5 active minutes | Supported by first mock flight | Measure subjective burden across more flights | Open |
| PC-OQ-03 | Hypothesis | Conversational simulations can remain useful within 5-10 active minutes | Supported by second mock flight | Run varied scenarios and detect avoidance | Open |
| PC-OQ-04 | Open question | How much routine debrief detail should be immediately visible? | Detailed analysis is valuable; layering may help | Compare full versus layered debriefs | Open |
| PC-OQ-05 | Open question | How should evaluator disagreement be resolved? | Evidence and rationale must be exposed | Design and test disagreement flights | Open |
| PC-OQ-06 | Open question | How is productive struggle distinguished from diminishing returns? | Use burden and attempt quality, not turns | Define operational signals during implementation discovery | Open |
| PC-OQ-07 | Hypothesis | Medison-shaped scenarios increase relevance without harming transfer when clearly labeled and limited | **Withdrawn — the subject was removed from the product.** Medison-shaped simulation is no longer a scenario source (DR-0003), so there is nothing left to validate | None. Retained rather than deleted because the register records status, and a hypothesis that stopped being live is a status | Withdrawn |
| PC-OQ-08 | Open question | How are generated scenarios quality-checked before delivery? | Must be constrained and evaluable | Derive technical quality gates | Open |
| PC-OQ-09 | Hypothesis | Detailed session analysis can remain mostly behind the active interaction without making the pilot model opaque | Plausible | Test inspectability and trust | Open |
| PC-OQ-10 | Open question | When should Flight 3 become active? | When real cases emerge naturally | Revisit after recurring advisory work begins | Open |
| PC-OQ-11 | Open question | How frequently should uncued transfer assessments occur? | Periodically, not every session | Test learning and frustration trade-offs | Open |
| PC-OQ-12 | Hypothesis | Scenario targets should be concept neighborhoods, not one hidden label | Supported by both mock flights | Validate across complex cases | Open |
| PC-OQ-13 | Open question | Is the pilot's in-scene role a seat, as the pilot itself is? §4.1 makes the **pilot** a seat but leaves *"within a scene the pilot plays an advisor"* as essence | **Created by a decision.** Roi, working [#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7): *"we start with Advisor/consult (me for now) but later it might be also for CEO."* **Ruled out of scope for this phase and the MVP**, so PC is sealed with `advisor` as the essence | Reaches §1.2, §1.5, §4.9 and §9.5. Because it pressures §9.5 (**Advisory intervention craft**), a change runs CMDF §14.2's full procedure for the seven capabilities, plus a PC amendment and a DecisionRecord. **One further consequence, added by [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§12 + §16` cluster:** deleting §12.1 removed the only requirement that a flight tell the pilot what role they play, and Roi ruled PC should **not** restate it — the role is constant at `advisor` while this question stays deferred, so nothing varies per flight. **If it resolves and the role generalizes, the role starts varying and the disclosure question returns.** **Now stated in §30 as `OQ-13`** — added by the `§22–§31` cluster, stripped of the procedure clause, because PC cannot name CMDF or a DecisionRecord without reaching at its own children (DR-0004) | Open — deferred by decision |

| PC-OQ-14 | Open question | Does the product presuppose a pilot who arrives already knowing Collins? | **Created by a finding** ([#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§8 + §17` cluster). §2.1's problem statement rests on the pilot *already possessing* a rich Collins knowledge environment; §1.2 describes a transformation beginning from inconsistent recall; **§10.1 `Dependent` admits a pilot who cannot perform the capability at all.** The three are not obviously compatible. §2.1 now scopes its claim to the **first pilot (§3.1)** rather than generalizing it, which keeps the document true without answering the question | Answered by a second pilot, or by deciding the admission condition when one is defined. **Now stated in §30 as `OQ-14`** — [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§22–§31` cluster, which owned the call, added it on §2's own convention that design must not silently answer an open question. The §30 row is self-contained, naming no document outside PC | Open |
| PC-H-01 | Hypothesis | Strategic fluency is built through repeated performance under controlled variation, not through content consumption alone (§2.3) | **Created by a finding.** This is the claim the whole product rests on, and PC stated it as a `Decision` — the firmest wrapper available for an adopted choice — while registering it nowhere. Re-typed as a `Hypothesis` in [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§8 + §17` cluster | **The product cannot validate it from its own output.** Simulated performance cannot establish how capability is built (§1.5), and one pilot improving would not distinguish this mechanism from any other. Validation needs a comparison the product does not contain | Open |

> **Note on PC-H-01.** **Now in §30's list as `H-01`**, added by [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§22–§31` cluster: §30 uses bare IDs and this register prefixes them, so the `PC-H` prefix survives the addition unchanged. Leaving it out would have been the inconsistent choice, §30 already carrying `OQ-02` and `OQ-03`, which are likewise inline wrappers in §11.1 and §11.2. Originally the **first `PC-H` entry** — the prefix the coverage gap below records as missing. Registered under `PC-H` rather than as a fourteenth `PC-OQ` because `PC-OQ-nn` mirrors §30's own numbering and this claim is not in §30; `SC-H-01` and `CM-H-01`..`CM-H-05` set the convention. **The recorded gap narrows rather than closes:** PC's `**Hypothesis.**` wrappers in the body were all the same burden claim, already carried as `PC-OQ-02` and `PC-OQ-03` under §30's IDs, so PC's body coverage was better than the count suggested. This was the uncounted one, and it was uncounted because it was not wearing the wrapper. **The count is now two, not three** — [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§7 + §11 + §19 + §21` cluster deleted **§21.2**, which stated §11.1's and §11.2's numbers a second time; the claim is unchanged and stays where each format uses it.

> **Note on PC-OQ-10.** External Lens §7 argues the stated premise for deferring Flight 3 — too few real advisory episodes — may have expired, and that Flight 3 is the only format with an external forcing function. Not governance; recorded here as a challenge to the current position.
>
> **PC no longer states that premise.** [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§7 + §11 + §19 + §21` cluster shed it from §11.3 on structural grounds reached independently of the Lens: the stated reason depended on a fact about whoever occupies the **pilot seat**, and §4.1 says no rule may depend on the occupant. The deferral now rests on §7.2 and gives no reason. The Lens's challenge stands unaffected, and its developmental counter-argument — real episodes are unrepeatable and cannot be varied to test transfer — remains **unadopted**: taking it would be a product decision owing its own DecisionRecord, not a disposition.

> **Note on PC-OQ-01.** §21.4 `Rhythm` restated this question's current position *and* its validation path inside PC, and was deleted by the same cluster. The position now stands as a rule rather than a table cell — *"Daily use MUST NOT be assumed"* in §21.1, beside *"On-demand initiation SHOULD be possible"* — and the validation path lives here alone.

---

## System Constitution — §21

§21's stated validation path for all of these: *"The following remain open and must be learned through actual flights."* Where the System Constitution states a current position, it is recorded; where it does not, the cell is `—` rather than invented.

| ID | Type | Question or hypothesis | Current position | Status |
|---|---|---|---|---|
| SC-OQ-01 | Open question | Productive-struggle detection — how reliably can the Runtime determine whether another challenge or scaffold will remain productive? | — | Open |
| SC-OQ-02 | Open question | Session duration and modality — how long do useful flights naturally take, and how do voice and text change the experience? | No architectural timing limit is adopted yet | Open |
| SC-OQ-03 | Open question | Capability Model — what are the correct primary capabilities, sub-capabilities, boundaries, maturity descriptions, canonical attractive failures, evaluator authority, and evidence standards? | Deferred to dedicated design; CMDF authorizes one probe | Open |
| SC-OQ-04 | Open question | Repeated-evidence sufficiency — what pattern of repeated evidence, under what variation and support conditions, justifies increasingly confident capability hypotheses without false precision? | Avoid false precision such as one universal repetition count | Open |
| SC-OQ-05 | Open question | Practice Family grammar — which deliberate-practice mechanisms are reusable enough to become predefined families? | **Promotion is permitted; it is not required to be manual.** This cell read *"Promotion is manual (§6.3)"* and over-read the clause: §6.3's `Decision` is a permission — *repeatedly useful flight mechanisms MAY be proposed and manually promoted* — and **no clause in either Constitution requires promotion to be manual.** Corrected in [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23)'s `§6 + §7` cluster, which registered the modal and stated the limit in the clause | Open |
| SC-OQ-06 | Open question | Variation dimensions — which dimensions create genuine transfer and which create only cosmetic novelty? | — | Open |
| SC-OQ-07 | Open question | Package generation reliability — how much manual review or repair will generated packages require? | **Changed by DR-0005.** No longer *"manual approval initially"* — no human approves an instance before flying it. The review is post-flight, on package and outcome together, which is where the answer to this question now accumulates | Open |
| SC-OQ-08 | Open question | Evaluator and Analyzer disagreement — how should the system present and use disagreement between independent post-flight judgments? | — | Open |
| SC-OQ-09 | Open question | Pilot Model update cadence — when is enough related evidence available to justify a new Pilot Model Snapshot? | — | Open |
| SC-OQ-10 | Open question | Adaptation authority — which Pilot Adaptation Overlay fields may eventually be applied automatically? | Initially advisory and inspectable only (§17.5) | Open |
| SC-OQ-11 | Open question | Selection-strategy transition — what evidence should trigger movement from broad exploration toward more pilot-informed selection? | — | Open |
| SC-OQ-12 | Open question | Evidence Extractor separation — can one Session Analyzer reliably separate direct observation from interpretation, or will future evidence justify two independent stages? | One Analyzer initially | Open |
| SC-OQ-13 | Open question | Quality Gate reliability — how should false approvals, false rejections, and missed package failure modes change the gate prompt and rubric? | No separate calibration agent initially (§15.5). **Stakes raised by DR-0005:** with no human approval step, the gate is the only thing between generation and a flight | Open |
| SC-OQ-14 | Open question | Interface and persistence implementation — which technical tools best support the defined responsibilities without adding unnecessary complexity? | Intentionally not decided (§22) | Open |
| SC-OQ-15 | Open question | Assistance-profile recoverability — can independent Evaluator and Session Analyzer contexts reliably distinguish procedural, discriminative, conceptual, and solution-bearing support from the complete event record? | §16.5 states it as a Hypothesis and requires empirical validation in early manual or prototype flights before longitudinal claims rely on it | **Open — upstream of much of this register.** See `BST-G-05` |
| SC-OQ-16 | Open question | Runtime Contract reliability — can one Runtime Contract reliably preserve productive friction, avoid overhelping, ground Collins claims, and stop honestly across varied packages and pilot responses? | Behavioural-Spec Part II is the method for answering this, gated behind its readiness gates | Open |
| SC-OQ-17 | Open question | Evaluator relationship drift — what pattern of disputes, corrections, deference, or disengagement would justify explicit product-health intervention? | Signals logged, not interpreted; no drift-detection agent initially (§16.7) | Open |
| SC-OQ-18 | Open question | Field evidence use — how should uncontrolled real-world episodes influence Capability Model revision and pilot synthesis without being overread? | Ingestion begins now; Flight 3 remains deferred (§16.8) | Open |
| SC-OQ-19 | Open question | Capability fidelity threshold — what evidence shows that PC §9 fidelity has stopped being sufficient for package targeting, so the package ← capability link must tighten to a real Capability Definition? | **The scaffolding's removal condition.** #5 held §6.2 and §6.3 as binding, satisfied at PC §9 fidelity, on the ground that the capability model is *volatile* rather than that the coupling is wrong. Directional: fidelity rises, never falls. Read off real flights — which flight-time facts turn out to need the capability and which do not | Open |
| SC-OQ-20 | Open question | Approver disclosure — what may a package approver see and still fly that package, and who approves Roi's packages when he is the only person in the repo? | **Settled — nobody approves an instance, so nobody sees it.** Approval is schema validation plus the Quality Gate LLM applying authored standards; the human read moves post-flight; a rejected package is regenerated, never hand-edited by someone who may fly it. The second half of the question dissolves rather than being answered — there is no approver seat to fill. **DR-0005**; see Findings | **Settled** — [#12](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/12) |
| SC-H-01 | Hypothesis | Initial practice selection should use simple coverage-aware random exploration — not pure random selection, not a rigid one-pass round robin (§9.2) | Stated as an initial strategy, not a permanent product law | Open |
| SC-D-01 | Defect | §26 item 3 reports assurance classification as delivered in v0.3. It was not applied — a taxonomy was defined and never attached to anything | §4.7 defines four classes; **zero** of the System Constitution's 37 Invariants and 68 MUSTs carries one, and PC never uses the word | **Settled — finding recorded.** Correction lands in the seal; see Findings |
| SC-D-02 | Defect | The System Constitution carries two names for one governed concept: §19.7 defines `DecisionRecord`, while **AT-31 (§20)** and **§24.2** write "Decision Record" | Three occurrences: `DecisionRecord` once, "Decision Record(s)" twice. CMDF §14.2 carried it too and was swept in [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19), so the split is now the System Constitution's alone — but it still propagates into anything quoting either. **Sites corrected by cluster 1 after opening the clauses:** this entry read *"§5.5's consequent and §24"*, and **§5.5 is not a site.** Its four-way list writes *governance · decision records · validation register · generated evidence* — four **lowercase generic categories**, consistently, describing kinds of documentation rather than naming objects; §19.7 names the objects. If §5.5's *"decision records"* were a site then its *"validation register"* would be one too, against §19.7's `ValidationRegister`, and this entry never claimed that. The capitalized proper-name uses are **AT-31** and **§24.2** | **Open, and it is not cluster 1's.** A live *vocabulary is architecture* violation inside a governing document; the fix is a one-term sweep and belongs to the seal, not to a derived artifact. **Routed to `§20 + §21` (AT-31) and `header + §1 + §18 + §19 + §22 + §23–§26` (§24.2, and §19.7 as the definition site).** [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23)'s body routes this to "C1 and C9" on the superseded attribution; **C1 has nothing to sweep** |
| SC-D-03 | Defect | PC and the System Constitution name different judges of arrival. **PC §12.6, §13.3, §16.2** gave it to the **Flight Controller** (§16.5's Evaluator only *explains*); **SC §14.1** gives it to the **independent Evaluator** | **Fixed in PC, open in the System Constitution.** PC gains **P22** — *ending a flight and judging what it demonstrated are separate acts; the judgment MUST NOT be made by whatever conducted the flight* — and §12.6, §16.2 and §13.3 are swept. **The System Constitution's half is a force defect, carried here rather than split into its own ID:** its arrival rule is stated only in the indicative (§14.1 step 3, §12.3's output list) and a modal-less preamble (§12.2, *"It does not perform final evaluation"*), while its narrower **productive-stopping** sibling carries an Invariant (§14.1). **DR-0008**; see Findings | **Open — the System Constitution's half only.** Routed by [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23)'s cluster draw to `§6.9 + §11 + §12` (§12.2's preamble, §12.3's output list), `§13 + §14 + §15` (§14.1 step 3) and `§20 + §21` (AT-20). **One site worse than first recorded: AT-20 carries no `MUST`** — see the correction under Findings |

> `SC-H-01` is not in §21's list. It is a standalone **Hypothesis** in §9.2, surfaced by sweeping the document for hypothesis statements.
>
> `SC-D-01` is not a question the documents asked. It is a **Defect** — a governing document's self-report falsified by reading the document. Recorded here because §4.6 requires the system to seek evidence that weakens its own claims, and a register holding only open questions cannot carry that.
>
> `SC-OQ-19` is not in §21's list. It was **created by a decision** — #5 accepted a lowered fidelity as temporary, and a temporary reading with no recorded removal condition silently becomes permanent. The register is where that condition lives.
>
> `SC-OQ-20` is not in §21's list either. It was **forced by #6** — deciding that both owners fly leaves the System Constitution's one named seat-bar with no mechanism and no second approver, in a repo with one person in it.
>
> `SC-D-03`'s `SC-` prefix marked **where a §6 violation would sit** — the lower document departing from the higher — not a judgment that the System Constitution's text was the one to change. [#20](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/20) ruled the correction **upward**, so the prefix now names the document with the remaining work rather than the one at fault. **It stays one entry deliberately:** the two halves are one defect seen from two sides, and splitting them is how a cluster resolves one and misses the other — the `CM-D-01` / §8.2 failure this register has now recorded twice.
>
> `PC-OQ-13` is not in §30's list. It was **created by a decision** to *defer* — and a deferral with no recorded consequence silently becomes a permanent shape. The consequence is binding on four future clusters: those reaching §1.2, §1.5, §4.9 and §9.5 **must not** treat *"advisory"* as a defect to correct. It is registered here rather than only on map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3), whose **Out of scope** section never graduates and is discarded when the map closes.

---

## Capability Model Design Foundation

Validation path for all of these: Stage A ontology-blind elicitation, then the first end-to-end capability probe (§13, §17). CMDF §13.4 requires that *"the probe MUST be allowed to revise the capability, the admission logic, or this foundation."*

**Source locations changed in [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19).** CMDF's §15 was a summary register that restated the body and had drifted from it. The **open questions remain in §15**, which is now titled for them and is their sole statement. The **hypotheses moved into the body** where they apply — `CM-H-01` §5.1, `CM-H-02` §5.2, `CM-H-03` §6.6, `CM-H-04` §2.3, `CM-H-05` §12 — which also closes part of the registered coverage gap below: all five now carry a `Hypothesis` wrapper, where before only one did.

| ID | Type | Question or hypothesis | Status |
|---|---|---|---|
| CM-H-01 | Hypothesis | A capability is best treated as a portable capacity rather than a prescribed behavior | Open |
| CM-H-02 | Hypothesis | Evidence distinguishability is the most load-bearing admission criterion | Open |
| CM-H-03 | Hypothesis | Transfer and assistance are likely evidence qualifications rather than peer capabilities | Open — PC §9 treats Transfer and Adaptive Response as capabilities; CMDF §14.2 says test, do not delete by assertion |
| CM-H-04 | Hypothesis | A shared cross-role core may be possible, but has not been established | Open — explicitly not an acceptance condition for probe 1 |
| CM-H-05 | Hypothesis | A shallow or compositional structure may fit better than a deep hierarchy, but this has not been demonstrated | Open |
| CM-OQ-01 | Open question | What is the correct first set of primary capabilities? | Open |
| CM-OQ-02 | Open question | Which of Product Constitution §9's seven survive, change level, combine, or split? | Open — any change requires a PC amendment and a DecisionRecord (§14.2) |
| CM-OQ-03 | Open question | How should conceptual Collins fluency and practical strategic judgment divide or compose? | Open |
| CM-OQ-04 | Open question | What repeated evidence pattern strengthens a hypothesis for each capability? | Open |
| CM-OQ-05 | Open question | Which assistance kinds preserve which types of evidence? | Open |
| CM-OQ-06 | Open question | When does role context merely change manifestation, and when does it require different capability structure? | Open |
| CM-OQ-07 | Open question | Which first capability best tests both authoring legitimacy and practice-system usefulness? | Open — the selection question Stage A exists to inform |
| CM-D-01 | Defect | Human blindness is procedurally maintained and unenforceable — a person cannot be architecturally blinded — but §5.3, §13.1 (two claims), §13.2, §16 AT7 and §17 were written in language that borrows System Constitution §6.9's architectural guarantee | Fix applied in [#16](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/16) — all six clauses now state in-situ that this blindness is procedural, not architectural. Checked and clean: PC and the System Constitution carry no equivalent human-blindness claim outside CMDF. See Findings | Fixed |

> `CM-D-01` is not a question CMDF asked. It is a **Defect** in the same sense as `SC-D-01` — an asymmetry found by reading, between the standard the documents enforce on their own components and the one they rely on for their most important human reader.

| ID | Type | Question or hypothesis | Status |
|---|---|---|---|
| CM-D-02 | Defect | CMDF restated four rules it does not own, each in weaker language than its source: §3.5 and §10 narrowed System Constitution §7.1's *"MUST NOT weaken, remove, or contradict"* to *"may not redefine"*; §4.1 and §4.2 restated §5.1–§5.4's MUST Invariants as lowercase prose; §8.2 restated §6.9's architectural guarantee as flat description | Fixed in [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19) — all four now cite rather than restate. See Findings | Fixed |

---

## Behavioural-Spec Testing — §22 readiness gates

These are preconditions, not questions. Each is settled by existing, not by being answered. Behavioural-Spec Part II should not be run until they hold.

| ID | Type | Gate | Status |
|---|---|---|---|
| BST-G-01 | Readiness gate | At least one Capability Definition — *"the upstream dependency for everything"* | Not met |
| BST-G-02 | Readiness gate | At least one complete Flight Package with a fixed Scenario World — the external referent that makes the cleanest specs judgeable | Not met |
| BST-G-03 | Readiness gate | A written Role Contract — the actual thing under test, not a sketch | Not met |
| BST-G-04 | Readiness gate | A handful of real flight transcripts, to harvest realistic provocations. Can be run entirely by hand | Not met |
| BST-G-05 | Readiness gate | An answer to the scaffold-recoverability question — whether scaffold *weight*, not merely scaffold *count*, is visible in a flight record | **Not met — answer this first.** Method in §22: hand-run flight → sealed self-report before any grading → fresh-context reader on the transcript alone → compare |

---

## Findings

Each entry records the item ID, what was done, what was found, confidence, and any resulting Decision Record.

### `SC-D-01` — §26.3 overclaimed assurance classification

**Date:** 2026-08-01 · **Source:** GitHub [#4](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/4) (map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3), sealing PC v1.0 and System Constitution v1.0)

**What was done.** Read System Constitution §4.7, AT-24, §23, §25.20 and §26 against the full normative surface of the Product Constitution and the System Constitution, to decide whether §4.7's classification requirement binds the System Constitution's own text.

**What was found.**

1. **§26 item 3 is false as written.** It reports that *"important requirements are classified as structurally enforced, mechanically auditable, semantically assessable, or empirically validated."* No requirement in either document is so classified. §4.7 defines the taxonomy and gives four illustrative examples; that is the whole of it. §25 item 20's definition-of-done asks only that a future conversation can explain *how the classes distinguish* rules — which the taxonomy satisfies — so the gap was never caught.
2. **§4.7's Invariant binds the System Constitution's own normative text.** §2 defines an Invariant as *"a rule every implementation must preserve"*; v0.3 contains no precedence provision permitting a **Decision** to narrow one. §4.7's narrow Decision governs where a class is *attached downstream*, not who is exempt.
3. **§23 mislabels §4.7.** It lists assurance classification under *"This constitution extends the Product Constitution by making explicit."* Only the **four-class taxonomy** is an extension. The principle already exists in PC — §1.5 (*"MUST NOT describe strong simulator performance as proven consulting competence"*) and §5.3 P10 (*"distinguish direct assessment from contestable professional judgment"*). One principle across three domains: **do not let a weaker epistemic warrant pass as a stronger one.**

**Confidence.** High for 1 and 2 — both are directly checkable against the text. High for 3, with the caveat that "P10 and §1.5 parent §4.7" is a reading of shared principle, not an explicit derivation either document states.

**Consequences accepted (#4).** PC v1.0 gains two non-overlapping clauses — one in §5.3 governing what the *system* asserts (System Constitution §8-class artifacts), one top-level governing how a *governing document's* rules can be known to be met (§6-class artifacts). PC states outcomes only; the taxonomy stays in the System Constitution as its own mechanism. §23 and §26.3 are corrected in the seal, and PC's own clauses enter the disposition surface.

**DecisionRecord.** Granularity now open. The map originally placed one DecisionRecord at a handoff covering the whole pass; [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10) made editing continuous rather than a single replacement at the end, so how many DecisionRecords the pass produces is undecided. System Constitution §5.5 still governs.

**How the correction lands (#9, settled).** **In-situ prose, not a class letter.** A clause is treated when its assurance class and responsible authority are not recoverable from the clause itself — silence counts, not only active overclaiming, because in a MUST-uniform document ambiguity resolves *upward*. Estimated ~10 of the 37 Invariants are self-identifying today and the rest are silent; that figure is an **unverified estimate over Invariants only, MUSTs unscanned**, and the trigger does not rest on it. The fix is words in the clause on the §11.4 model, naming how the rule is known, who judges it, and what is open; **no A/B/C/D letter is attached to any clause and no class is stored.** So §26.3's replacement text must not claim requirements are *classified* — the taxonomy stays descriptive in §4.7, and what v1.0 delivers is that each treated clause *states its own warrant*. §4.7 is itself amended to name that form, which its Invariant 1 has been silent about.

**Coverage settled (#10).** **Every** normative clause in both documents, not only important ones. The three *"important"* citations — §4.7's Decision, §6.2, §26.3 — govern downstream artifacts or are a falsified changelog line; §4.7 Invariant 1 and AT-24 carry no importance limiter. The unverified *"~10 of 37 self-identifying"* estimate above still stands as an estimate; #10 did not measure it, but did establish that the Invariant and MUST counts **overlap heavily** — nearly half the System Constitution's MUST-lines sit inside an Invariant or Decision wrapper — so any figure treating them as disjoint populations is inflated.

**PC's half has landed ([#15](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/15), 2026-08-03).** §5.3 **P15** *Claims carry their warrant* and new §6 *Governing documents* are in the document; **DR-0002** records them, and **DR-0004** records §6's later growth ([#17](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/17)). PC's word is `warrant`, the System Constitution keeps `assurance` for its four-class mechanism. The System Constitution-side amendments — §4.7's form, §23's *"extends"* line, §26.3 — have **not** landed and remain routed to the System Constitution pass.

**Still open.** [#11](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/11) whether the document set gets reorganized · [#13](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/13) where the semantic layer over `docs/` lives.

### The in-situ prose pattern was first written in #15, not in the first cluster

**Date:** 2026-08-03 · **Source:** GitHub [#15](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/15) · **Bears on:** [#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7), [#9](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/9)

**What happened.** [#9](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/9) decided the in-situ prose pattern **emerges from the first disposition cluster** ([#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7)), because writing one against zero real clauses is the abstract-artifact failure. #15 was then decided to sweep PC into compliance with P15 in the same pass rather than routing the non-compliant clauses forward. Complying with P15 *means* writing warrant prose into a clause, so #15 became the first place the pattern is written.

**Where it now exists.** PC **§13.3** (arrival classification — names the judge, the source record, and that scaffold-weight recoverability is unestablished) · **§26.7** and **§27.3**, the canonical examples (*"a reading of the route, not a measurement"*).

**Status: provisional, deliberately.** This is **not** a decision that the pattern is settled. #7 remains the cluster that sets it. **#9's revision rule applies without exception:** a revision to the pattern sweeps back over every treatment already written — which now includes these three.

**Confidence.** High that the sequencing changed; this is a record of what was done, not a judgment that the prose is right.

**Instruction to #7.** Read §13.3, §26.7 and §27.3 before writing any treatment. Either adopt their shape as the pattern or revise it and sweep these three.

**Outcome (#7, 2026-08-03): adopted, no sweep.** All three pass the pattern #7 set. §13.3 names its judge and its open question; the two canonical examples deny the firmer reading (*"a reading of the route, not a measurement"*). Nothing was swept back.

**Amended (#20, 2026-08-06): §13.3 no longer names a judge, and the naming was the defect.** The judge it named was the **Flight Controller**, which the System Constitution takes the judgment away from precisely because it ran the flight. §13.3 now names the evidence instead — *"from the flight's own record rather than by whatever conducted the flight (P22)"* — and the rest of #15's sentence stands, including the open question, which was always its strongest part. `disposition.md`'s *"Naming the judge"* rule gained a third limb for it. **This is #9's revision rule firing on the pattern's own first instance**, and the sweep it forced was one clause, not the three: §26.7 and §27.3 name no actor and are untouched. See `SC-D-03` and DR-0008.

**Amended again ([#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§1 + §13 + §14` cluster, 2026-08-07): the warrant prose in all three is unchanged; §13.3's label list collapsed from four to three.** The sentences #15 wrote and #20 amended stand verbatim — this cluster supplied the binds and placement verdicts #20 left owing, and found a defect one layer down: **no PC clause used §13.3's four labels**, while **§10.6 and AT-10 ran at MUST strength on `scaffolded arrival`, which PC defined nowhere** and the System Constitution does. §26.7 and §27.3 were swept off *light-to-moderate* and *moderate* — defined in neither document — onto `Scaffolded arrival`, with *"a reading of the route, not a measurement"* untouched in both. **The pattern itself was not revised, so #9's revision rule did not fire.**

**Two register items gained a citing clause in the same cluster.** PC's merged **§14.2** (former §14.1, whose bare imperative carried the unrecoverable criterion with no qualification) now states in PC's own voice that whether the scaffold chosen was the lowest that could have worked is not recoverable — citing **`BST-G-05` / `SC-OQ-15`**'s subject through P3, and **`PC-OQ-06`** (*how productive struggle is distinguished from diminishing returns*) by section rather than by ID, matching PC's house style. `PC-OQ-06` therefore now has a normative clause leaning on it, where before it was referenced only from §30's own table.

**Amended again ([#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§15 + §18 + §20` cluster, 2026-08-09): the pattern was not revised, and #9's rule did not fire — but a treatment *this pass wrote* was found asserting an allocation the clause does not make.** PC §15.5's warrant sentence read *"§15.1 places evaluation with the simulator"*, added one cluster earlier as a cold-read correction. `simulator` is PC's **product-level** word in all forty of its occurrences and never a component name, so the sentence answers *who judges* with *the product* — which is exactly the non-answer **DR-0008** chose on purpose two tickets before. Corrected in §15.5, and §15.1's own `Invariant` re-registered to the force its wrapper already claimed. **The lesson is about the instrument, not the pattern:** a cold reader's correction was applied without checking it against a decision already recorded, and the pass's own recurring failure — a claim about a clause written without opening it — has now appeared once in the *repair* direction as well as in the assertion direction.

**A defect this pass had recorded as closed was misdiagnosed and is now fixed.** `§12 + §16` logged that §16.9 enumerated **seven** feedback categories against PC §20.1's **eight**, and recorded that deleting §16 resolved it. It did not: **§16.9's seven were the System Constitution §16.6's seven**, merging difficulty and burden exactly as that clause does, so the drift was **PC against SC** and survived §16's deletion — `Relevance feedback` against `scenario relevance`, `Developmental observation` against `developmental self-observation`, eight against seven. Resolved by shedding PC §20.1: SC §16.6 already carries the taxonomy with five dispute types and their treatments, and PC §20.2 states the outcome the table was operationalizing — that feedback authority is domain-dependent.

**Amended again ([#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§8 + §17` cluster, 2026-08-10): both routed terms are resolved, in opposite directions — and the discriminator is whether the two uses are two *senses* or one sense over two *objects*.** **`Scenario World` was a real collision, and PC gave up the phrase** (Roi's ruling). PC used *"Scenario worlds"* as a heading over four scene **sources**, while the System Constitution §8.3 defines `Scenario World` as the per-flight **material fact set**, under its own Invariant that its facts may not be retrofitted to the pilot's performance. It was **three-way, not two**: PC stated the same four values again in §17.2's *Context source*, and a third time in §4.3. Resolved by shedding both lists — §4.3 keeps the labels and SC §6.6's `scenario source` dimension owns the taxonomy. **`provenance` retires on `grade`'s precedent** — §18.2's trail from a conclusion back to session evidence and §8.1's Collins source provenance are one sense (*the trail back to where this came from*) over two objects, and **the System Constitution carries both the same way** (§6.8's Collins-evidence provenance, §8.12's provenance-preserving store), so there is no drift to fix.

**Debt handed to [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23) by the same cluster, and it is the class of claim a cold read cannot test.** Shedding PC §17.2 rests on System Constitution §6.6 `Variation Policy` owning scenario variation. Checked dimension by dimension: **five of eight are carried by name** — *Context source*→`scenario source`, *Organizational surface*→`organizational form`/`industry or sector`/`organization size`, *The pilot's position*→`the pilot's advisory role`, *Pressure mechanism*→`pressure mechanism`, *Difficulty*→`concept visibility`/`transfer distance`. **Three are not dimensions of §6.6 at all:** *Strategic structure* (nearest: §7.2's attractive-failure inheritance, §8.1's `structural test conditions`, §6.3's stable developmental mechanism), *Information condition* (§8.3's fact classes are the per-flight instantiation, not a variation dimension), and *Required move* (largely PC §9's own capability set restated as scene requirements, with §8.5 and §8.6 below). §6.6's list reads *"Potential dimensions include"*, so this is an addition to make with that document open, not a defect in it.

**Routed onward from the `§15 + §18 + §20` cluster, now closed above:** **`provenance` carries two senses** — PC §18.2's trail from a conclusion back to session evidence, against §8.1's and §8.2's Collins **source** provenance. Fixing it fully reaches §8, so it belongs to `§8 + §17`. **`grade` is retired from the two-sense list** — §15.5 grades capabilities against §10's maturity stages, §13.3 denies that arrival labels are grades, §10.6 forbids a global score: one sense, three objects, a consistent position.

### The warrant pattern is the Product Constitution's, and the System Constitution's must be wider

**Date:** 2026-08-03 · **Source:** GitHub [#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7) · **Bears on:** the System Constitution pass, [#9](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/9)

**The pattern #7 set**, recorded in full in `disposition.md`: *read alone, does the clause say how compliance is known and who judges it? Where it doesn't, state it. Where the clause's language points to a firmer warrant than it has, say what it is not.* It is a **test, not a template** — System Constitution §4.7's Decision names three fields and DR-0002 records that PC §6 deliberately dropped that enumeration, so treatments run from zero sentences to two, by what is actually missing.

**What the System Constitution pass must not inherit.** That pattern is **one-directional**, because PC §6 forbids only overclaiming: *"A rule MUST NOT read as better warranted than it is."* System Constitution §4.7 Invariant 1 forbids something wider — *"The same normative language MUST NOT imply that every rule is assured in the same way"* — which catches **underclaiming** too.

**Consequence, and it falsifies a premise both #9 and #7 carried.** §11.4 is named by both as *the model* for in-situ prose. It is a model for the **System Constitution's** rule and **not** for PC's: *"Selective blindness MUST be testable by inspecting the assembled context or its manifest. It is not a behavioral promise made by the receiving LLM"* corrects a reader **upward**, toward a firmer warrant than the language suggests. A reader who takes selective blindness as an instruction the LLM is trusted to honour is *underrating* the rule. PC cannot adopt the wider version — `docs/README.md` records PC as *"highest product authority, with nothing above it"*, so no document's needs could license PC to state an obligation broader than §6.

**Why this is registered rather than left in the disposition header.** Per [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10), System Constitution sessions read that document in full **plus PC's rows** — not the disposition header and not #7's comments. A correction recorded only where that pass will not look is `SC-D-01`'s failure repeated.

**Three refinements to the pattern, each earned from a worked clause.** Fused clauses **split only where a separable firm half exists** (P3 split; P7 did not, because *"burden MUST remain light"* has no content without its qualifier; P4 fused on a **time-scale** seam and needed no split at all). **Name the judge where an actor exists**, otherwise name what the judgment rests on — §6 cannot name an actor without reaching into `method/`, which its own second paragraph disclaims. And **where a clause governs documents rather than the system, the `binds` test does not apply and the verdict is still `yes`** — the System Constitution has a far larger population of these.

**P3's rewrite was reached independently three times, and the other two were not consulted.** #7 rewrote P3 from the warrant test alone. A layer-3 and layer-5 reference search afterward found the same conclusion already sitting in two artifacts nobody opened during the work:

- **External Lens §83** uses P3 verbatim as its *example* of an **unenforceable exhortation** — *"written in the register of a hard rule, but not checkable by anyone who was not present… Nothing in the record settles whether a given scaffold restored struggle or resolved it."* That item is now actioned. **External Lens is not edited** — it is a provenance-stamped record of an outside read of v0.2, and correcting it would falsify the record.
- **Behavioural-Spec §21** uses P3 as its worked example of a spec that is *not testable*, and prescribes the exact fix taken: *"Re-type it into something structural. The unmeasurable version claims an effect on the pilot. A measurable version claims a property of the artefact."* §21 is kept as written, with a note that response 1 has since been taken; the worked example is about the discipline, not about P3.

Three routes, one answer, no cross-contamination. That is the strongest corroboration available for a judgment of this kind — and it is worth noting that the warrant test found in one pass what a testability test and an outside reader had each already found.

**No layer-3 break.** System Constitution §16's Coach responsibility (*"restore productive struggle after a specific limitation has been exposed"*) states the aim, which the rewrite preserves; §4.7's class-D illustration (*"a particular scaffold reliably restores productive struggle"*) is an illustration rather than a derivation — and its near-identity with the half P3 shed independently confirms that half was class D. PC §4.5 and §14.1 both carry the aim unchanged.

**Confidence.** High on the directional split — both rules are quoted directly. High on §11.4's direction, which is a reading of one sentence and was checked twice; the alternative reading is that the sentence names the *responsible authority* rather than the warrant's strength, and under either reading it is not an instance of PC's rule.

> **Correction to the record, 2026-08-14 ([#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23)'s cluster 1).** The paragraph above attributes the underclaiming rule to **§4.7 Invariant 1**. It is now **§4.7's second Invariant**: cluster 1 found the Invariant **fused across a provenance seam** — sentence 1 derives from PC §6, while the underclaiming limb has **no PC parent at all** — and split them, preserving both force and scope. **The argument is unaffected and is strengthened**, since the limb this finding calls the System Constitution's own rule turns out to be the only half of that Invariant the document originates. Every pre-split record naming `Invariant 1` for this rule means the clause that is now Invariant 2. **This finding is live guidance rather than a past argument** — it exists because System Constitution sessions read this register and not the disposition header — so the note is recorded here rather than left to a reader to reconcile.

### `SC-OQ-19` — the package↔capability link is scaffolding, not permanent architecture

**Date:** 2026-08-01 · **Source:** GitHub [#5](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/5) (map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3), sealing PC v1.0 and System Constitution v1.0)

**What was done.** Read System Constitution §6.2, §6.3, §7.1, §7.2, §8.1, §8.2, §8.6, §14, §14.1, §16.1 and PC §4.2, §4.6, §4.7, §9, §16 against CMDF §11, §13, §17 and Behavioural-Spec §22, to decide whether an MVP flight must target a defined capability.

**What was found.**

1. **Three of the four apparent couplings are already loose by design.** The capability appears to bind the whole flight; it does not. The **Evaluation Contract** (§8.6) is already the derived, scene-specific "achievement" object — its first field is `observable evidence of arrival`. **Arrival is a post-hoc classification, not a terminator** (§14.1: Runtime proposes, Run Harness ends, Evaluator classifies into one of five outcomes; productive stopping is wholly capability-independent). And the **Session Analyzer sits outside §7.1's inheritance chain**, which terminates at Evaluator. Only **package ← capability** is a live coupling.
2. **"A defined capability" already has three fidelities in the document set, and nothing demands the highest.** System Constitution §6.2's thirteen bullets say *"will **eventually** include"*; CMDF §11.1 specifies a ten-field provisional minimum and §11.2 defers the rest; PC §9's seven carry a definition, weak/developing/strong evidence, and non-evidence. PC §9 covers roughly three of §11.1's ten.
3. **PC §9 is sufficient to aim with.** Its weak-evidence bullets are canonical attractive failures (*"treats any repeated activity as a Flywheel"*), its strong-evidence bullets are arrival evidence, its *"does not count as evidence"* lines are disqualifiers.
4. **§6.3 already contemplated this stage and refused relief.** *"...does not need a Practice Family parent during the exploratory product stage, **but** it MUST target a defined capability."* The carve-out is granted and withheld in one sentence.

**Confidence.** High for 1, 2 and 4 — directly checkable against the text. High for 3 as a reading of sufficiency-for-aiming; it has not been tested against a real package.

**Consequences accepted (#5).** §6.2 and §6.3 both **bind for the seal**, satisfied at PC §9 fidelity, with the fidelity reading recorded as **temporary scaffolding**. No Invariant is deferred. **Stage A is not a precondition of the MVP**; the capability probe stays out of scope. The reasoning is *volatility*, not coupling — the capability model is core **and** unauthored — which is why this is a disposition rather than a System Constitution amendment. Standing rule until a Capability Definition exists: **aim by default, aim with PC §9 as-is, and do not tighten the downstream links that are loose by design.**

**DecisionRecord.** Granularity now open. The map originally placed one DecisionRecord at a handoff covering the whole pass; [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10) made editing continuous rather than a single replacement at the end, so how many DecisionRecords the pass produces is undecided. System Constitution §5.5 still governs.

**Raised, not settled.** The disposition schema has **no slot for `Decision`**, though §2 defines four statement types and §6.2's clause is one; and the Invariant and MUST counts are **not disjoint** — both §6.2 and §6.3 nest a MUST inside a Decision/Invariant wrapper, so the ~200-row estimate is unreliable in an unknown direction. Both raised on [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10). Separately, §6.2's `Decision` is **stricter** than §6.3's `Invariant` (*"at least one defined **primary** capability"* against *"a defined capability"*) — a flag for the System Constitution §6 cluster.

**The standing objection to this verdict, recorded because it was raised and not ruled on.** System Constitution §6.2's authorship Invariant holds that the initial Capability Model *"MUST NOT be authored from Roi's introspection or one LLM's theoretical synthesis alone."* If PC §9's seven were authored that way, then satisfying §6.2 and §6.3 at PC §9 fidelity borrows authority those capabilities have not yet earned — CMDF §14.2 keeps them **operative**, but operative-until-amended is a governance holding action, not an epistemic warrant. The register already carries this as live: `SC-OQ-03`, `CM-OQ-01`, and `CM-OQ-02` all hold PC §9's content as unvalidated. It was put to Roi during #5 and the conversation moved to the coupling question instead, so **it is open, not overruled.** It does not sink the verdict — a provisional construct used provisionally is coherent, and the fidelity reading is directional (`SC-OQ-19`) — but per #9's own logic, silence about a warrant is the failure mode, so the disposition rows for §6.2 and §6.3 must state that PC §9's validity is itself open rather than let "satisfied at PC §9 fidelity" read as settled.

**Addendum from [#8](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/8), intent recorded and still open.** Working the CMDF ride-along ticket, Roi: PC §9's seven are his initial mapping, not an authored set — the actual capability set (possibly fewer than seven) is his and Moshiko's joint job, and must not be shaped by Roi's own capability profile. This restates two principles already written — CMDF §7.1's *"no contributor is the sole authority"* and CMDF §2.2's person-independence Decision — rather than adding a new one, and states intent for when Stage A runs. **It does not settle the standing objection above:** PC §9's current seven remain unvalidated against §6.2 until that joint authorship actually happens.

**Addendum from [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§9 + §10` cluster, 2026-08-10: the standing objection now has textual evidence, and PC states its own provisionality for the first time.** Reading §9 against §1.2 and §2.1 found that **the nearest thing PC offers to a stated basis for the seven is §2.1's unmet-need list** — §9.1's definition is §2.1's first bullet almost verbatim — and `§2 + §8 + §17` had already scoped §2.1 to the **first pilot**. Written into §9 as **observation, not causation**: derivation is not recoverable from the text, and adjacency is the whole of the evidence, so the clause says *"the nearest thing here to a stated basis"* and no more. **This does not settle the objection** — authorship cannot be established by reading — but it is the first evidence bearing on it from inside the documents, and it points the same way: a set whose only visible basis is a need statement about one person is what SC §6.2's authorship Invariant was written against.

**The fit is partial, which is itself evidence.** §2.1's need and §1.2's transformation together account for **six of the seven**, with **§9.2 `Conceptual accuracy` named in neither** — a capability nothing else in PC calls for.

**PC recorded none of this before now.** Checked in all three places it could have been: §30's twelve open questions, §29.5's five stress-test gaps, and §9 itself. §9 asserted the seven flat, with no wrapper and no qualification, while `CM-OQ-01` and `CM-OQ-02` held their content open one layer down — which does not rescue PC, since §6 requires warrant knowable from PC alone.

**The flip condition for §9's placement verdict, registered here rather than as its own ID.** #22 ruled §9 `stays` on the reading that PC holds capability **content** while SC §6.2 holds a `CapabilityDefinition`'s **structure and authorship** and CMDF holds the **method** — three layers that do not overlap. **What would overturn it:** authoring one real Capability Definition against SC §6.2's thirteen fields — Investigation is the candidate — and finding that it cannot be written without either restating §9 verbatim or contradicting it. If so, §9 occupies the slot rather than layering above it, and the placement verdict changes. **Deliberately not a new ID:** this register's own note on `SC-D-03` records that splitting one question into two entries is how a cluster resolves one and misses the other, and §9's provisionality, #5's fidelity reading and the authorship objection are one question seen from three sides. The full experiment was **put to Roi and deferred** as larger than a disposition cluster and closer to Stage A.

**Two statuses this finding does *not* change.** `BST-G-01` (at least one Capability Definition) remains **Not met** — it gates Behavioural-Spec Part II, not flights, and #5 does not flip it. And the **PC parent** for §6.2/§6.3 is PC §4.2's definition of a Flight (*"a bounded deliberate-practice session in which the pilot performs a target strategic capability"*), with §10.2 (*"Each flight defines its target capability"*) and §15.1 (*"exercise defined capabilities"*) as descriptive echoes. So this is **not** a column-5 derivation failure — but the parent is a *definition* rather than a stated principle, which is a column-5 input for the System Constitution §6 cluster.

**Correction to the record.** The map's gist of #4 reads *"§2 lets no Decision narrow an Invariant."* §2 defines four statement types and three normative terms and states **no authority relation** between them; the Decision/Invariant difference is implied (*"a design choice currently adopted"* against *"a rule every implementation must preserve"*), not stated. #4's conclusion is unaffected — it argued from the absence of a precedence provision, which is correct — but the gist overstates what §2 says.

### `CM-D-01` — human blindness is procedural, in language borrowed from an architectural guarantee

**Date:** 2026-08-01 · **Source:** GitHub [#6](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/6) (map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3), sealing PC v1.0 and System Constitution v1.0)

**What was done.** Read System Constitution §6.9 against CMDF §13.1, §13.2, §5.3 and acceptance test 7, while deciding whether Moshiko can be a product co-lead, a flyer, and a Stage A blind reader at once.

**What was found.**

1. **The two standards are not the same, and the documents do not say so.** System Constitution §6.9 makes selective blindness **architectural** for LLM roles — *"It MUST NOT depend on an LLM being instructed to ignore information it has already received."* For the human reader there is no equivalent: CMDF §13.1 constrains what the **material** may name, and §13.2 **records** *"who saw what and in what order."* A constraint on artifacts plus an audit log is weaker than instruction-based blindness, not stronger — it depends on nobody handing the reader the wrong thing.
2. **The gap is probably not closable.** A person cannot be architecturally blinded. This is a defect in what the documents *claim*, not in what they *do*.
3. **The exposed surface is narrow, and #6 narrowed it further.** Moshiko's entire interface to the project is artifacts the team authors — questions, feedback forms, composed tasks. Two channels carry no authored artifact: **conversation**, and **live flight output**. The second was closed by #6's decision that Roi composes Moshiko's flight feedback rather than the system emitting it. The first is open and has already been used.

**Confidence.** High for 1 and 3 — both are directly checkable. Medium for 2, which is a judgment about what enforcement can reach, not a reading of the text.

**Consequence for the seal.** Per #9, the failure mode a governing document commits is a weaker warrant in stronger language, and silence is how it happens. Clauses that rely on human blindness — CMDF §13.1, §13.2, §5.3, acceptance test 7 — must **state** that their blindness is procedurally maintained and unenforceable, rather than sit adjacent to §6.9 and inherit its confidence. CMDF's disposition shape is already different from PC's and the System Constitution's (no Invariants, no MUSTs), and [#8](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/8) decides whether it is dispositioned in this pass at all.

**Also recorded.** Design-intent conversations with Moshiko about the product's idea and direction have already happened, off any log. §13.2 wants *"who saw what and in what order."* This belongs in the Stage A development record as a known weakening of that reader's coldness, alongside the pattern-recognition caveat already held there. Not resolved by the fix below — it's a fact about this deployment's history, not a defect in the document.

**Fix applied ([#16](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/16)).** The enumeration above (§13.1, §13.2, §5.3, AT7) came from #6, which was reading for Moshiko's role, not sweeping for blindness claims — so it was checked against a full re-read of CMDF rather than trusted as complete. Two more surfaced: §13.1's *"that rationale remains hidden from the readers"* (a second, separate claim from the "must not name" one already covered), and §17's *"sealed scenario-author intent"* bullet, which had no qualification anywhere near it. All six now carry the qualification in-situ. §13.2 gained the fullest statement — this blindness is procedural, held by the design team, provides a material constraint plus an audit trail, not architectural enforcement, and conversation is the channel it cannot close — modeled on System Constitution §11.4's *"MUST be testable... It is not a behavioral promise"* pattern. The other five each carry a short cross-reference back to it rather than repeating the full statement. Checked and clean: neither PC nor the System Constitution asserts human-reader blindness anywhere outside CMDF — their `blind`/`blindness` occurrences are all LLM-role selective blindness (§6.9, §11.3, §11.4, AT-18, AT-25), which correctly keep the architectural framing because that one actually is enforced.

**Noted, not fixed.** The new §13.2 sentence names "the design team" as the party responsible for holding this blindness. CMDF already uses three adjacent, not-clearly-distinguished terms for who does this work — §13.1's *"the scenario author,"* §13.2's own *"the design partner,"* and System Constitution §6.2's *"Roi and the design partner."* Which of these is accountable for CM-D-01's residual risk is not this defect's question, but the fix just made one of the three load-bearing for a governance claim without resolving which. Worth a line whenever CMDF's own vocabulary gets a pass, not worth blocking this fix on.

### `SC-OQ-20` — the approver seat is not filled, it is removed

**Date:** 2026-08-06 · **Source:** GitHub [#12](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/12) (map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3))

**What was done.** Read the System Constitution in full against PC's disposition rows and this register, to decide what a package approver may see and still fly that package.

**What was found.**

1. **§14's four seats are two kinds, and the ticket was about one of them.** Controller is foreclosed by §14's own first paragraph; self-classification by §14.1's authority flow. **`scaffold-permission` and `self-classification` appear in that one sentence and nowhere else in either document** — coined in a prohibition, defined nowhere. **Package-approval is not foreclosed at all**: §15.2 makes approval *manual* and names no one, requiring a human at exactly the point §14 bars the only human there is.
2. **The same 2/2 split holds on assurance.** The other seats are deniable by construction — the Runtime holds the controller seat, the Run Harness never offers the pilot the rest. Package-approval happens before the Context Assembler exists and its violation is *a person having read something*, so §6.9 cannot reach it. **§14 is therefore `CM-D-01`'s shape inside the System Constitution**, and [#16](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/16)'s clean sweep missed it because that sweep was keyed on the word `blind`, which §14 never uses.
3. **Approving is reading the answer key.** §8.2 plus §8.6 put the Scenario World, revealable and unavailable facts, valid perturbations, attractive-failure instantiations and *observable evidence of arrival* in front of the approver. §12.3's *"first response MUST be unassisted in substance"* then has no referent, and §8.15's Assistance Profile records only what the system supplied **during** the run — so the contamination is invisible in the record it contaminates.
4. **§15.2 was never a principle.** It opens *"Initially"*, its basis is `SC-OQ-07` (Open), and §19.3 files package approval policy among the **replaceable policies**.
5. **Generation locates the exposure rather than removing it.** Scenes are generated, so no one authors them — but §15.2 step 3 is where the generated instance is read.

**Confidence.** High for 1–4, all directly checkable. High for 5 as a reading of the flow (§15 → §18's diagram → Context Assembler).

**Consequences accepted (#12).** **DR-0005.** No human approves an instance pre-flight; the human read moves post-flight onto package and outcome together; a rejected package is regenerated, never hand-edited by someone who may fly it. **System Constitution §22's deferred *automatic package approval* is resolved.** Five clause edits — §15.2, §18's flow node, §15.5's list, §22, §14's sentence — are **handed to the `System Constitution §2–§17` cluster**, not made in #12.

**Raised, not settled.** **`SC-D-03`** — the arrival-judge divergence, found next to the self-classification seat, now [#20](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/20). And **§4.1 item 4 never states what *"manual governance during the initial product stage"* is for** — it was raised in #12 as the strongest objection to this decision and withdrawn on Roi's statement of intent (iterating on the MVP to understand whether the result is good, which is a post-flight judgment). A future session will re-raise it; the silence is a warrant row for the System Constitution cluster.

### `SC-D-02` — §6.2 offers assurance classification for *important* evidence rules and never states §4.7's floor

**Date:** 2026-08-01 · **Source:** GitHub [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10) (map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3))

**What was found.** §6.2's `CapabilityDefinition` content list carries one assurance item — *"assurance classification for **important** evidence rules"* — and it is the **only** assurance item in the list. §4.7 Invariant 1 sets a floor with no importance limiter: *"Requirements stated in a Constitution or a Role Contract, **and capability-evidence rules**, MUST state how their compliance can be known."* AT-24 says the same for *"a"* capability-evidence criterion. Read together, §6.2 describes an artifact in which non-important evidence rules carry no assurance statement at all.

**Not a contradiction — a silence about the floor.** §4.7's Decision (SHOULD, *important rules*, three structured fields) and Invariant 1 (all rules, state how known) are coherent as written: the Invariant is the floor, the Decision is a structured overlay on a narrower set. §6.2 implements the overlay and omits the floor. Per [#9](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/9), silence about a warrant is precisely the failure mode, because in a MUST-uniform document ambiguity resolves upward.

**Status.** **Closed — fixed in [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23)'s `§6 + §7` cluster, and the finding was wider than this entry recorded.** The floor is now stated in-clause at **§6.2**, **§6.3** and **§6.5**: §4.7's first Invariant binds every capability-evidence rule at `MUST`, whatever its importance, and §4.7's `Decision` is a second mechanism at `SHOULD` over *important* rules of authored artifacts. **§6.5 is the site this entry missed and the sharpest of the three** — §4.7 names Role Contracts by name and §6.5 never mentioned warrant. **§6.3 is the second** — its *"core evidence contract inherited from the capability"* carries capability-evidence rules. A stem-level fix reaching all of §6 was drafted and **refused as an overclaim**: §4.7's population reaches three of §6's eight members, verified member by member (§6.9's `RoleInputContract` is not a Role Contract under [DR-0006](../decisions/0006-the-rename-sweep.md)'s nesting ruling, and §6.7's *semantic standards* are not capability-evidence rules).

**Half the entry was already closed by a prior ruling and is recorded as such.** The `important` limiter is **not** a defect: [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10) ruled it governs downstream artifacts only, and §6.2's field matches §4.7's `Decision` on both the limiter and the verb (*attach*). Cluster 1's amendment to §4.7 is what makes this legible — it established the two mechanisms over two populations, so §6.2 was implementing one and silent about the other rather than contradicting either.

**The ID does not close.** `SC-D-02`'s **table row** is a different defect under the same number — the `DecisionRecord` / *"Decision Record"* naming split, still routed to clusters 8 and 9. This Findings entry is closed; the row is not.

**Confidence.** High. Directly checkable against §6.2, §6.3, §6.5, §4.7 and AT-24.

### Register coverage gap — Hypothesis statements are under-registered

**Date:** 2026-08-01 · **Source:** GitHub [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10)

The Product Constitution and the System Constitution carry **5 `**Hypothesis.**` statements between them** (PC 3, System Constitution 2). This register holds **one** — `SC-H-01` — and has no `PC-H` prefix at all.

**Where the count stands now.** `PC-H-01` was created for §2.3, and §21.2 was deleted as a duplicate of §11.1 and §11.2, so PC carries **two** body wrappers over one claim, both registered. The prefix exists; the gap that remains is the System Constitution's, which [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23) inherits.

#10 routed Hypothesis and Open question statements here rather than into the disposition table, on the grounds that §5.5 and §19.7 make this their home and that duplicating them into a worklist which dissolves at the end of the pass is governance bloat. That routing only works if coverage is real. **Each cluster session therefore cross-checks the Hypothesis and Open question statements in its cluster against this register and registers what is missing.** Whether the 12 `PC-OQ` and 20 `SC-OQ` entries fully cover the documents' Open questions is unverified.

**Status.** Open, worked incrementally by the cluster passes.

---

## `SC-D-04` — twelve System Constitution clauses were edited by the rename sweep

**Date:** 2026-08-06 · **Source:** GitHub [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18), [DR-0006](../decisions/0006-the-rename-sweep.md) (map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3))

**Why this is registered.** The `§2–§17` and `§18–§26` clusters will disposition these clauses. They must know the wording is **#18's, not the original**, or they will write warrant rows against prose composed for a different reason and read a repair as an authored choice.

**What happened.** Reserving `Constitution` to two documents ([#11](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/11)) narrowed every clause that used the word in its **generic** sense — *authored, governed and binding* — because that sense covered the six role artifacts. §5.4 proves it inside one section: *"All constitutions, prompts, domain definitions…"* immediately followed by a traceability list naming four of them by that word. The edits restate the pre-rename reach; **no clause gained or lost a rule.**

**The twelve, with what changed:**

| Clause | Change |
|---|---|
| §4.7 Invariant 1 | *"Constitutional requirements"* → *"Requirements stated in a Constitution or a Role Contract"*. Without this the assurance floor drops to §4.7's `SHOULD` Decision with its *"important rules"* limiter — the limiter [#10](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/10) ruled Invariant 1 does not carry |
| §5.4 | *"All constitutions"* → *"All Constitutions, Role Contracts"* |
| §5.5 Invariant | *"Always-loaded constitutions"* → *"Always-loaded Constitutions, Role Contracts"*. §17.3 names the always-loaded artifact as layer 1, the Role Contract itself |
| §5.5 prose | *"A constitution MAY summarize"* → *"A Constitution or Role Contract MAY summarize"* |
| §12.5 | *"system prompts or product constitutions"* → *"system prompts or Role Contracts"*. An intermediate draft added *"or the Constitutions"* and was **withdrawn** as a new prohibition — §17.3, §17.6 and AT-11 all scope this to the role layer |
| §17.4 / §17.6 | *"modify constitutional prompts"* → *"modify Role Contracts"* |
| §17.3 heading | *"Stable constitution…"* → *"Stable Role Contract…"*, matching its own layer-1 label |
| §19.1 heading | *"Constitutions and prompts"* → *"Constitutions, Contracts, and prompts"* |
| §19.7 | *"governing constitutions"* → *"governing Constitutions and Contracts"* |
| AT-11 | Heading *"No autonomous constitutional drift"* → *"No autonomous role-Contract drift"*, matching its body |
| AT-24 | *"a constitutional rule"* → *"a rule stated in a Constitution or a Role Contract"* |
| §25 q12 | *"overriding the product constitution"* → *"overriding the Role Contracts"*. Referent confirmed against §17.3's *"may not… override the first layer"* |

**Considered and left alone.** §5.2 — *"definitions, contracts, rubrics, policies, or constitutions"* — becomes **more** accurate after the rename. The System Constitution's ~14 self-references are untouched.

**Status.** Closed as an action; open as an input to the two Constitution clusters.

**Confidence.** High for the reach finding — directly checkable in §5.4. Medium for the wording, which is #18's and has had no cold read.

---

## `SC-D-05` — cold read of #18's twelve repairs

**Date:** 2026-08-06 · **Source:** [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18) cold read; [DR-0007](../decisions/0007-constitution-is-a-property.md) (map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3))

**Instrument.** Two fresh-context readers, neither having seen the work being built. Reader A: the System Constitution alone. Reader B: both Constitutions, CMDF, `docs/README.md`, `CLAUDE.md`. Both were given copies in an isolated directory with no `decisions/`, no `validation/` and no git — `SC-D-04` and DR-0006 both list the twelve repairs by name, so repo access would have destroyed the blindness. Neither was told a rename had happened or that any clause was under suspicion; the questions asked only about vocabulary consistency, in both directions.

**Pre-registered pass condition, and the result.** (1) no coined vocabulary in the repairs — **PASS**; (2) one concept, one name — **FAIL**, three items; (3) no scope drift in the repairs — **PASS**, with a finding routed to the clusters.

**Fixed on the finding.** `role Contract` was written 13 times lowercase against 6 capital, where §6.5 defines `Role Contracts` as a proper noun and §6.9's sibling `Role Input Contract` is always capitalised — corrected set-wide. The Product Constitution still called itself *"the definition"* in §29.1 and Appendix B, a remnant #18's sweep missed which also falsified a claim #18 wrote into `docs/README.md`.

**Fixed as `SC-D-05`'s main outcome.** `Constitution` was used as a class term no document defined — see DR-0007.

**Left for the clusters, deliberately.**

- **§19.1's heading names `Constitutions` over a list containing one.** The System Constitution is absent from its own inventory of source-controlled governing artifacts while §5.4 says *"All Constitutions."* Owner: the `§18–§26` cluster. Not fixed by adding the line, because [#11](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/11) found §19.1 conflates document identity with context assembly — under the first reading the System Constitution belongs in the list, under the second it does not, so adding it settles by accretion a question the cluster must decide.
- **§4.7's Invariant and its Decision now name different classes explicitly.** The Invariant obligates a Constitution or a Role Contract; the Decision — the only clause that says to *attach* a class — names Capability Definitions, Practice Families, Evaluation Contracts and Role Contracts, dropping Constitutions. So a Constitution must state how its rules are assured, and nothing tells one to carry an assurance class. Pre-existing; #18's repair made it legible rather than creating it. Owner: `§2–§17`.
- **`Contract` carries six senses across the set.** DR-0006's *"nesting, not collision"* ruling is marked contested in that record. Resolving it means renaming `Role Input Contract` — a vocabulary decision needing its own ticket.

**Logged, not chased** — pre-existing, surfaced by the same read, none belonging to #18: the Product Constitution's **Scenario Designer** is the System Constitution's **Package Designer** with no reconciliation in §23, and §16.9's **Feedback Interpreter**, §16.11's **Governance Layer** and §16.10's **Adaptation Policy** are likewise renamed or dispersed downstream while PC's principles still cite them as duty-holders · **`user` survives as a synonym for `pilot`** in normative clauses (PC §12.7, §16.2, §25; SC §14.1) · **§26.3 still asserts in the present tense that requirements *are* classified** while nothing carries a class, and AT-24 still requires the class be identifiable · **bare `AT-nn` is ambiguous across 15 numbers**, the collision `docs/README.md` solved for `OQ-nn` and never for `AT` · **§8.15 defines five assistance kinds and OQ-15 asks about four**, and `SC-OQ-15` is the project's headline next empirical question · CMDF's *"nineteen fields"* is unreachable from System Constitution §6.2, which lists 13, or 18 with its SHOULD list · **`Perturbation Instance`** is a named domain object referenced zero times after its definition · §13.3's Invariant reads **`MUST normally`**, already recorded as PC P4's defect in the System Constitution.

**Status.** Closed for the three fixed items; open as an input to both Constitution clusters for the three routed ones.

**Confidence.** High on the fixes — each was verified against the file before being applied. The routed items are the readers' findings, verified but not adjudicated.

---

## `CM-D-02` — CMDF restated four rules it does not own, each in weaker language

**What was done.** Full read of CMDF against PC §6, the disposition file's warrant pattern, and the parent clauses CMDF's prose tracks — System Constitution §5.1–§5.4, §6.9, §7.1, §4.7 and §12.2 — while deciding how CMDF satisfies PC §6 ([#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19)).

**What was found.**

1. **The ticket's surface was wrong, and so was #8's.** Both counted CMDF's four `Decision` wrappers. CMDF's own §15.1 indexed **ten** decisions, six stated in body prose with no wrapper, while §8.1's wrapper was missing from the ten — the two registers reconciled in neither direction. Applying [#11](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/11)'s ***states*, not *quotes*** discriminator — the qualifier that put this register and External Lens outside the governing class — sorts CMDF's interior instead of counting it.

2. **Four rules were restatements, and every one had drifted.** §3.5 and §10 narrowed System Constitution §7.1's *"MUST NOT weaken, remove, or contradict"* to *"may not redefine"* — **force and scope both**, so a CMDF-only reader concluded a downstream artifact may weaken a standard so long as it does not redefine it. §4.1 and §4.2 restated §5.1–§5.4's MUST Invariants as lowercase prose. §8.2 restated §6.9's *architectural property enforced by context assembly* as flat descriptive present tense.

3. **§8.2 is `CM-D-01`'s exact mirror** — same section pair, opposite direction. `CM-D-01` borrowed §6.9's confidence for blindness that is not enforced; §8.2 stated blindness that **is** enforced in language carrying none of the guarantee. [#16](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/16)'s sweep missed it for the reason [#12](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/12) found in System Constitution §14: the sweep keyed on the word `blind`, which §8.2 never uses.

4. **PC §6 is direction-neutral, and `disposition.md`'s "one-directional" line is PC-specific by position.** The header reads §6 as its second sentence alone (*"MUST NOT read as better warranted than it is"*). **Sentence 1 is neutral** — warrant must be *knowable*, and an unknowable warrant fails whichever way the gap runs. PC's treatments ran downward because nothing above PC can make a PC rule firmer than its language; CMDF sits below two documents that do exactly that. **Under the one-directional reading all four defects above are invisible.** System Constitution §4.7 Invariant 1's third limb (*"capability-evidence rules"*, scoped by rule-kind rather than by document) is an independent backstop and was deliberately not leaned on.

5. **CMDF had no Document conventions block and zero uppercase modals** — every rule stated in lowercase English, with `Decision`, `Hypothesis` and `Open question` borrowed from PC and System Constitution §2 and defined nowhere. Force was unregistered, which is a §6 failure of a shape neither pattern names: not misclaiming, but unstated.

**Fix applied.** CMDF v0.3. The four restatements now cite their sources. A conventions block declares three statement types, the three modals, and that the document states no `Invariant`s. Fifteen originated rules carry in-situ warrant prose and a considered modal. §1 (Executive conclusion), §15.1 and §15.2 shed as duplication — the Capability Model definition and the Model-level *"is not"* list relocated to §3 first, and the three unwrapped hypotheses to §5.1, §5.2 and §12. §18 (Definition of done for v0.2) shed as project history, on System Constitution §5.5's rule. **§15.3 was kept and became §15**: it is the sole statement of the seven open questions, and this register tracks status rather than sourcing them. §7.1's fused Decision split — the firm authoring obligation keeps the MUST, the scope fact returns to §7.3. Net **−15 lines** after all the additions.

**Verified, not assumed.** SC §6.2's field list holds **13** bullets (18 with its SHOULD list), so CMDF's *"nineteen"* — flagged in `SC-D-05` — was false; the number is gone rather than corrected, since neither count is stable. PC and SC contain **zero** occurrences of *"supersede"*, *"amendment"* or *"Decision Record"*, so **§14.2's procedure is fully originated** and its third item requires a Product Constitution amendment by a procedure PC does not define — now stated in the clause. §6.5 was checked against PC P17 and **kept**: P17 governs durable pilot-model conclusions from repeated evidence, §6.5 governs the Evaluator asserting a *trait*, so it binds something P17 does not.

**Logged, not fixed.**

- **The stronger rule is a candidate, not adopted.** PC §6 already catches all four defects — §3.5/§10 and §4.1/§4.2 by the subordination Invariant, §8.2 by the warrant Invariant. What is *not* in PC is *a governing document does not restate a rule it does not own even when the restatement is faithful*. The evidence for it is that all four started faithful and drifted. **Ruled: not enough evidence from one document.** If the `SC §2–§17` and PC clusters produce more instances, it becomes a PC §6 addition plus a DecisionRecord — and per [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18)'s own finding, a DecisionRecord alone would not bind it.
- **CMDF's vocabulary for who holds the work is now two terms, not four** — `design team` (the collective, accountable) and `scenario author` (a function within it, recorded per decision-point set because §13.2's audit trail depends on it), stated in §13. **System Constitution §6.2's *"Roi and the design partner"* was left alone** for the `SC §2–§17` cluster: one document per session.
- **The product has two names across the governing set.** PC §1.1 defines the **Collins Strategic Flight Simulator**; the System Constitution still titles itself *"Jim Collins Flight Simulator"*. CMDF's title was corrected here; **the System Constitution's is for its cluster.**
- **`SC-D-02`'s vocabulary split shrank by one.** CMDF §14.2 now writes `DecisionRecord`. The System Constitution's two *"Decision Record"* instances (§5.5, §24) are untouched.

**Status.** Fixed in CMDF. Three items routed to the `SC §2–§17` cluster; one rule logged as a candidate.

**Confidence.** High on the four restatements — each was read against its parent clause before being cut. Medium on the completeness of the sort: the states/quotes test was applied by reading, and a fifth restatement of a clause I did not think to check against would not have surfaced.

---

## `CM-D-03` — cold read of #19's shed: the citation names the clause nearest in topic, not the one carrying the force

**Instrument.** Two fresh-context readers, neither having seen the work being built, given copies in an isolated directory with no `decisions/`, no `validation/`, no map, no ticket and no git — `CM-D-02` names all four restatements, so repo access would have destroyed the blindness. Neither was told that anything had changed or that any clause was under suspicion. **Reader A: CMDF alone**, asked whether each rule states how compliance is known — which is PC §6's own test. **Reader B: CMDF plus both Constitutions**, asked to walk every outward pointer to the cited clause and check it.

**Pre-registered pass condition, and the result.** (1) No rule with unrecoverable warrant that the document has not already marked as a judgment — **failed**. (2) Every shed citation resolves — **failed**. (3) Nothing lost entirely in the shed — **failed**. **The read did not clear.**

**The finding, in Reader B's words:** *"When a rule exists above in more than one place at more than one strength, the pointer names the clause that is **nearest in topic** rather than the one that **carries the force."*** It hit four pointers identically, and it is PC §6's failure committed by the fix for PC §6's failure — a wrong pointer presents a SHOULD as an Invariant.

**What was wrong, all of it created by #19 and all now fixed.**

- **§8.2 → System Constitution §6.9.** §6.9 states *how* blindness is enforced; it names neither the Evaluator nor what any component receives. The Evaluator rule is **§12.3** at MUST (*"MUST NOT inherit Runtime context or private Runtime hypotheses"*); the generic form is **§11.3 at SHOULD**. Both verified against the text. The worst of the four: the shed replaced a weak restatement with a pointer that overclaimed.
- **§3.5 → §7.1.** The chain has six links; §7.1 governs four, and §7.2 — never cited — governs inherited attractive failures, the field §10 and §11.1 both assign. **Session Evidence Package and Pilot Model are in no inheritance rule anywhere**, now stated as a gap in the set.
- **§2.2 → §7.1**, for *"requires more than one source"*, which §7.1 does not say (*"Sources **may** include"*). **One defect with the next**, not two: §7.1 carried *"No contributor is the sole authority"* **verbatim from System Constitution §6.2 with its MUST dropped**, and §2.2 leaned on the weakened copy.
- **§6.5** restates **System Constitution §7.3** — *"The Evaluator MUST NOT assert as objective truth: … a stable pilot trait from one flight"* — with *"as objective truth"* dropped. **`CM-D-02` checked §6.5 against PC P17 and kept it on the difference; it never checked §7.3.**
- **§11.1's relaxation** was measured against §4.7's *Decision* (SHOULD) when §4.7's *Invariant* (MUST, *"capability-evidence rules"*) is what binds items 4, 5, 7 and 8. Resolved: the relaxation reaches the **catalogue**, not the per-rule warrant, which each evidence rule carries in-situ.
- **§13's *"only two terms"* was falsified by prose #19 wrote in the same pass** — *"the reviewing author"* (§2.2), *"whoever reviews the definition"* (§4.1, §11.2). Swept to `design team`.
- Smaller, each narrowed to what the source supports: §4.1 over-read §12.2's receipt list as a prohibition; §3.4 and §5.1's compliance notes were stricter than the rules they checked; §3.2's timing is §15.1's, not §15.4's; §2.4's §6.1 cite governs what counts as a capability, not what a definition admits as evidence; §1 asserted a drift claim unverifiable from the document set.

**So the restatement count was six, not four.** `CM-D-02`'s stated confidence — *"a fifth restatement of a clause I did not think to check against would not have surfaced"* — was the right risk, named before the read and realised by it.

**Ruled: the citation-quality rule stays local.** CMDF §1 now carries it — *a citation names the clause that carries the force, not the one nearest in topic, and says at what strength.* It is **not** promoted to PC §6 yet, and the *"do not restate even faithfully"* rule is **not** adopted. The reason is the asymmetry this read produced: a drifted restatement is visible in the document being read, while a wrong pointer sends a reader to a clause that looks authoritative and silently is not. Both failure modes are now evidenced in one document from one pass, so mandating citation without governing its quality would trade the visible failure for the invisible one. The Constitution clusters will generate far more citation traffic than CMDF did; that is the evidence to promote or drop it on.

**Not fixed, and out of #19's scope** — pre-existing in CMDF, surfaced by Reader A: §16's ten acceptance tests and §17's five gate criteria carry no judge and no timing, and they are the two sections a reader acts on · §13.1's reader questions supply the shape of the constructs §5.3 forbids showing · Moshiko is both an authoring source (§7.1, §13.4) and a Stage A blind reader (§13.1), so a distinction he produces can later be grounded by an episode from him · §7.1's confidentiality clause is a SHOULD over third-party client material · §4.2 contradicts itself on whether structure is decided · §11.2 defers *"final YAML representation"*, presuming the format §4.2 defers · `probe` carries two senses · `CM-H-04` does not exist and CMDF states no gap convention.

**Routed to the Constitution clusters, not touched:** **[#20](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/20) independently confirmed by a cold reader**, who added that **System Constitution §14.1's own Invariant forbids PC's answer** — *#20 checked this against the text and it holds for **productive stopping** only, §14.1's Invariant being stopping-scoped; see `SC-D-03`* · **PC §16.11's Governance Layer has no System Constitution component**, though P1's and P14's warrant notes both lean on it · **`Scenario World` names two concepts** — PC §8.2's provenance taxonomy against System Constitution §8.3's per-flight fact set · **arrival labels are four in PC §13.3 and five in System Constitution §14.1**, and PC's own §26.7 and §27.3 use two labels PC never defines · **PC §3.1's *"No rule elsewhere in this document depends on it"* is falsified by PC §11.3 and §29.1**, which defer a flight format on a fact about the current occupant · the System Constitution's title disagrees with **its own §1 opening line**.

**Status.** Fixed in CMDF. Six items routed; eight logged as pre-existing.

**Confidence.** High on the four citation repairs — every source clause was read and quoted before the edit. Medium on completeness of the pre-existing list, which is one reader's pass over a document neither reader had a stake in.

---

## `SC-D-03` — the arrival judge: PC assigned it to the role that ran the flight

**Resolved in PC** by [#20](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/20); **DR-0008**. The System Constitution's half stays open.

**The defect was not a wrong actor name.** PC fused two acts that the System Constitution separates: **ending a flight** (live, and necessarily the conducting side's — *"further interaction is no longer producing useful struggle"* is a judgment only the thing in the conversation can make) and **judging what the flight demonstrated** (post-hoc). PC §12.6 used the second as the criterion for the first, which is why naming the Flight Controller there read as unremarkable.

**PC originates no independence rule — verified across the whole document.** Every statement of performer/judge independence in this project is the System Constitution's: §11.1's Invariant, §11.2, §14.1's Invariant, AT-02, AT-20. PC §16's preamble goes the other way — *"These are behavioral responsibilities, not a requirement for separate software agents."* **That absence is what made §12.6 possible**, and PC's own anti-product states presuppose the missing rule: §23.6 *Flattering companion*, §23.7 *False grader* and §23.12 *Simulated-confidence inflation* each describe a system certifying its own work with nothing in §5 forbidding it. Same shape as the gap DR-0002 verified before writing P15.

**The governing constraint was DR-0002's, not §6's.** The ticket framed this as §6 specialize-versus-contradict, which asks *which document is wrong*. Ruled instead on **subsidiarity** — PC states outcomes, the System Constitution owns mechanism — which asks *whether PC should be naming a topology at all*. `docs/README.md` had already written the seam down: **arrival and evaluation authority route to PC; role authority routes to the System Constitution.** PC §12.6 was answering a role-authority question.

**The cold reader's sharper form is half right, and the correction matters.** [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19)'s reader found that System Constitution §14.1's own Invariant *forbids* PC's answer, so the lower document did not merely differ. Checked against every arrival-bearing clause: **§14.1's Invariant is scoped to productive stopping**, so it forbids the stopping half of PC §16.2 and **no MUST or MUST NOT in the System Constitution bars the conducting side from judging arrival**. §14.1 step 3 and §12.3's output list are indicative; §12.2's preamble (*"It does not perform final evaluation"*) carries no modal; §12.2's MUST NOTs are narrower; §16.5's Invariant governs what a classification must *consider*, not who makes it; AT-20's MUST names the Evaluator under a stopping-shaped Given.

**So the System Constitution's remaining half is a force defect, and it is the mirror of `CM-D-02`** — a rule restated in weaker language than its source, found this time **inside one document** rather than across two. The rule carrying the most weight in the design is the one whose force is unregistered, while its narrower sibling gets an Invariant.

**The method finding, kept separate from the clause.** The pass's integrity check, **layer 3, is scoped to a PC clause that is *removed or rewritten*.** [#15](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/15) **added** text — §13.3's *"made by the Flight Controller"* — and an addition asserting something checkable about another document clears all five layers untouched. That is how this defect was hardened rather than caught. **Layer 3 gains additions.** A broader rule — a cross-document check on every clause naming an actor — was considered and refused: it is wider than the evidence, and would have caught this one only by accident.

**Found by the integrity check, logged not fixed: PC's own acceptance tests already treat the evaluator as the judge.** **AT-07** — *"the evaluator MUST NOT treat eloquence as arrival"* — plus AT-05, AT-09 and AT-15 all give the (lowercase) evaluator judging language, while **§16.5 says it only *explains***. A pre-existing split inside PC, masked by §12.6 for as long as some other role was named as the judge. It is evidence the `§12 + §16` cluster needs when it takes the placement question, and it cuts toward the Evaluator: PC's tests already assume what §16.5 withholds. §24's tests belong to the `§22–§31` tail; neither was touched here.

**Confidence.** High on PC's side: every clause was read in the full document, and the four candidate sites were enumerated by search and checked individually (§29.3 Test J turned out not to be one — it rests on §16.2's target-evolution MUST, not the arrival bullet). High on the force finding, which is a modal count over named clauses. The judgment not carried by evidence is **whether PC should hold an independence rule at all** — ruled by Roi, against the map's *"PC ends shorter"* direction and knowingly.

> **Correction to the record, 2026-08-14 ([#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23)'s cluster draw).** The paragraph above reads *"AT-20's MUST names the Evaluator under a stopping-shaped Given."* **AT-20 carries no `MUST`.** Its text is *"**But** the independent Evaluator **must** classify the final outcome"* — lowercase, and §2's conventions define force on the uppercase keyword only. The argument is unaffected and is **strengthened**: the finding was that the arrival rule's force is unregistered everywhere it appears, and AT-20 turns out to be a fourth unregistered site rather than the one registered exception. **So no uppercase MUST anywhere in the System Constitution carries arrival authority.** The past argument above is left as written, per this register's standing rule; this note carries the correction. It also belongs to a larger finding the same draw produced — **§20's 31 acceptance tests carry 39 lowercase `must` and 3 lowercase `should`**, so almost the whole test section states unregistered force. That is `§20 + §21`'s to rule as one pattern.

---

## PC §16 is deleted — five routed items close, and one method question stops being open

**Date:** 2026-08-08 · **Source:** [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§12 + §16` cluster; [DR-0009](../decisions/0009-pc-names-no-components.md) (map [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3))

**What was done.** Read PC in full, then §12 and §16 against a governing constraint Roi set before any clause was judged: *a PC clause states an outcome; where it fixes the means, it spends a decision belonging to a lower document.* Row-level detail is in `disposition.md`.

**Items this closes, each previously routed here and each recorded as resolved rather than deleted:**

1. **`CM-D-03`'s *"PC §16.11's Governance Layer has no System Constitution component, though P1's and P14's warrant notes both lean on it."*** Resolved, and the finding was **understated**: §16.11 placed no duty at all — no `MUST`, no `MUST NOT`, only a `Purpose` and a `Responsibilities` list — so P1's and P14's warrants were leaning on a modal-less list inside their own document. Both rewritten; §16.11 deleted with the section.
2. **`SC-D-05`'s *"Scenario Designer is the System Constitution's Package Designer with no reconciliation,"*** together with §16.9, §16.10 and §16.11 being *"renamed or dispersed downstream while PC's principles still cite them as duty-holders."* Resolved by removing PC's side. `Scenario Designer`, `Feedback Interpreter` and `Governance Layer` occurred **nowhere in the repo but their own headings**; PC now names no component, so no reconciliation is owed.
3. **`SC-D-05`'s `user`/`pilot` synonym**, two of its four sites: PC §12.7's *"the user explicitly stops"* and §16.2's *"treat user fatigue as failure"*. **PC §25 and System Constitution §14.1 remain open.**
4. **`SC-D-03`'s *"PC's own acceptance tests already treat the evaluator as the judge"*** — raised there as evidence this cluster would need. It was needed, and the outcome is that **the split dissolved rather than being adjudicated**: the contradiction ran between §16.5's *explains* and AT-05/07/09/15's *judges*, and §16.5 is gone. What survives is an actor named in four acceptance tests and nowhere else in PC — **AT-07 at MUST, the other three at SHOULD** — which under #20's third limb is a placement question routed to `§22–§31`.
5. **[#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21)'s bearer inventory, one entry changed.** P19 was recorded as *"a candidate case, not a confirmed failure"* because §16.9 and §16.10 already carried part of its duty. Both are gone; the duty is now §19.3's, at MUST. The entry is not resolved — it is re-based on a different clause.

**A verified gap, and a second one held less firmly.** PC contained **no clause outside §16 forbidding the system from psychologizing the pilot** — P11 and §15.4 are both scoped to *a real client's* motives, §18.2's counter-example sits under a SHOULD. That is **P23**. And *praise instead of pressure* was uncovered at MUST strength, P5/§13.4/AT-07 all being arrival-scoped; **§23.6 *Flattering companion* was the one anti-product state with no §5 Invariant behind it**, which DR-0008 recorded and P22 only half-closed. That is **P24**, and its evidence is a pattern in PC's structure rather than a rule, recorded as the weaker of the two.

**Layer 3 corroborated the shed independently.** The System Constitution already states *infer personality, motives, pathology, or hidden emotional causes*, *infer pilot psychology*, *infer hidden psychology* and *reward incompleteness with praise*, at role scope. So four of the duties PC carried at component scope already existed one layer down, and P23 and P24 are now the principles those instances specialize.

**The method question that stops being open.** Both prior clusters logged *"a warrant sentence asserting something about a sibling must cite the text it checked"* as a candidate pattern limb, deferred because adopting it fires [#9](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/9)'s revision rule over every treatment written. **That framing was wrong.** `CLAUDE.md` already binds it — *"Verify what new text asserts… check it against that artifact"* — so complying is not a pattern revision and **no sweep is owed**. This cluster complied, and it found the **third instance** of the failure: §14.3's warrant claimed one-gap-at-a-time was *"a duty §12.4 and §16.4 also place"*, and §16.4 never placed it. §4.8's phantom *"no actor"* was the first; six of the previous cluster's nine cold-read corrections were the second.

**Confidence.** High on the inventory — every mapping from a §16 duty to its surviving carrier was checked against the carrier's text before the bullet was dropped, and the protected clauses (P6's floor, P12's floor, P17's and P20's binds verdicts) were re-verified before §16 was touched rather than at the gate. High on the three role names occurring nowhere else, which is a count. **Medium on completeness of the dies-list**: it is a mapping of ~26 bullets onto carriers, and a bullet whose carrier I misjudged would present as a silent loss of a rule rather than as a broken reference, which no layer of the integrity check catches.

**The cold read did not clear, and the cluster closes on fixes rather than on a passing read.** Two readers; **Reader A was deliberately given the pre-deletion text**, because a blind reader never sees deleted material and so cannot fail on this cluster's actual risk. All three pre-registered conditions failed: **four rules had been shed with no carrier** (scene variety fixed into §19.3; three logged as needing new rules rather than relocation) and **seventeen defects sat in lines written that session, nine of them claims about a clause the writer had not opened**. Full detail in `disposition.md`.

**This is the third consecutive cluster whose pre-registered condition did not clear** — [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18)'s rename cold read (`SC-D-05`), [#19](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/19)'s shed (`CM-D-03`), the `§1 + §13 + §14` cluster, and now this one — four, counting the CMDF pass. **Recorded as a standing fact about the pass rather than as a per-cluster note, and no method change is proposed on it.** What it establishes is that the pre-registered condition is doing its job: a cluster that cleared would be the anomaly, and the instrument has never yet been the thing that failed.

**Updated by [#22](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/22)'s `§9 + §10` cluster, 2026-08-10 — the last clause above is no longer true, and the count is now six.** `§2 + §8 + §17` and `§9 + §10` both failed their conditions, so **no cluster in this pass has yet cleared one.** Two changes to what this fact establishes:

**1. The instrument failed for the first time.** `§9 + §10` scoped its carrier reader to §9 and §10 alone, so when it reported *"nothing carries this"* for both sheds it was describing its own excerpt — the carriers (P17, AT-11, §4.12, P15, §18.2) were elsewhere **by construction**. Condition 1 could not be evaluated by the test built for it, and holds only on the second reader's whole-document pass. **This is failure one for the two-reader carrier instrument as scoped.** `working-with-roi.md`'s retire-after-two-failures rule is what [#21](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/21) used to retire the recoverability test; **if the next cluster scopes its carrier reader the same way and misses again, that rule fires.** The fix is not subtle — a carrier reader must hold the whole document, or be told which sections the carriers are claimed to sit in. Recorded here rather than only in `disposition.md` because [#23](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/23) and [#24](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/24) both run cold reads and neither reads this pass's cluster sections.

**2. The first genuine instrument improvement also landed in the same cluster**, and it is the counterweight. `§2 + §8 + §17` recorded that `CLAUDE.md` injection makes a reader *"systematically under-flag §9"* — and `§9 + §10` was the cluster whose whole subject was §9. Rather than disclosing the bias again, that cluster gave its reader a task the injection **cannot** bias: §9/§10 against SC §6.2's thirteen `CapabilityDefinition` fields as an unlabelled checklist, one mechanical question. It produced a usable result — *"every field describing what good and bad performance looks like is filled… every field describing who decides, on what authority, to what standard of proof… is empty or half-filled"* — which corroborated a placement verdict the reader did not know existed. **The general form is worth carrying forward: where injection has a known direction, replace the judgment question with a mechanical comparison that the injected belief does not answer.**

**And the recurring defect is now stable enough to state as a rule rather than a count.** Nine of seventeen, then nine, then five, now four. **The clauses a session quotes *from* get opened; the clauses it makes claims *about* do not.** In `§9 + §10` all nine directly-quoted clauses survived both readers intact, and all four defects were claims about clauses never opened — §3.1, §10, P15, §11.
