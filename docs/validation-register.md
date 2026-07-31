# Validation Register

**Status:** Live tracking artifact. Not governance — holds no authority over the Product Definition, the System Constitution, or the Capability Model Design Foundation. **Load:** On demand, when planning what to test next, when a flight or probe produces a finding, or when deciding what blocks what. Not always-loaded. **Required by:** Constitution §5.5 and §19.7.

---

## What this is

Constitution §5.5 separates the documentation system into four kinds: **governance** (current rules), **decision records** (why a governing decision changed), **validation register** (hypotheses, experiments, failures, findings, status), and **generated evidence** (packages, runs, evaluations, snapshots).

This is the third. §19.7 defines its contents as *"open hypotheses, experiments, test cases, results, failures, confidence, and next action."*

The governing documents deliberately mark claims as **Hypothesis** and **Open question** — things refused from theory and committed to being settled by real use. This register tracks their state so that settling one does not require editing a governing document.

## How it works

- **This register is authoritative for status.** The source documents remain authoritative for the question as authored. They keep their lists as written; this file tracks what has happened to them.
- **An item is permanent.** It moves between states; it is not deleted. Findings that failed are preserved — Constitution §4.6 requires the system to seek evidence that weakens its hypotheses, and a register that only retains successes cannot do that.
- **Issues are the active queue, not the record.** When an item becomes live work it gets a GitHub issue citing its ID; when the work resolves, the finding is written back here and the issue closes.
- **If a finding changes governance, it becomes a Decision Record** in `docs/adr/`, and the item here points at it. Register → issue → finding → ADR.
- **Never resolve an item silently.** An item moves to Settled only with a stated finding and a source.

**States:** `Open` · `Active` (has an issue) · `Settled` (finding recorded) · `Retired` (no longer meaningful; reason stated).

## ID scheme

IDs are prefixed by source document because the source documents collide: `OQ-03` is "Capability Model" in the Constitution and "Conversational simulations can remain useful within 5-10 active minutes" in the Product Definition.

| Prefix | Source |
|---|---|
| `PD-` | Product Definition v0.1 |
| `SC-` | High-Level System Constitution v0.3 |
| `CM-` | Capability Model Design Foundation v0.2 |
| `BST-` | Behavioural-Spec Testing (findings record, not governance) |

Numbers preserve each source's own numbering where the source has one. Cite the prefixed ID everywhere — issues, ADRs, commits.

---

## Dependency order

Sourced from the documents, not inferred:

- **`BST-G-05` / `SC-OQ-15` — scaffold-weight recoverability — sits upstream of most of the register.** Behavioural-Spec §22: *"Gate 5 is the one to answer first"*; *"Several of the most important specs are un-gradeable until this resolves."* Constitution §16.5 states the same hypothesis and requires it be *"validated empirically in early manual or prototype flights before longitudinal learner claims rely heavily on it."* External Lens reaches it independently as the first thing it would want to know. It needs no code and no harness — a handful of hand-run flights with a sealed self-report and an independent reader.
- **`BST-G-01` — at least one Capability Definition — is named "the upstream dependency for everything"** (Behavioural-Spec §22.1) for the behavioural-test suite specifically.
- **`CM-OQ-*` are gated behind Stage A**, the ontology-blind elicitation (CMDF §17), which has its own decision gate before any full probe.

---

## Product Definition v0.1 — §29

| ID | Type | Question or hypothesis | Current position | Validation path | Status |
|---|---|---|---|---|---|
| PD-OQ-01 | Open question | What rhythm creates sustainable repetition without notification fatigue? | Do not assume daily | Test scheduled, on-demand, and mixed use | Open |
| PD-OQ-02 | Hypothesis | Micro-flights can usually remain within 3-5 active minutes | Supported by first mock flight | Measure subjective burden across more flights | Open |
| PD-OQ-03 | Hypothesis | Conversational simulations can remain useful within 5-10 active minutes | Supported by second mock flight | Run varied scenarios and detect avoidance | Open |
| PD-OQ-04 | Open question | How much routine debrief detail should be immediately visible? | Detailed analysis is valuable; layering may help | Compare full versus layered debriefs | Open |
| PD-OQ-05 | Open question | How should evaluator disagreement be resolved? | Evidence and rationale must be exposed | Design and test disagreement flights | Open |
| PD-OQ-06 | Open question | How is productive struggle distinguished from diminishing returns? | Use burden and attempt quality, not turns | Define operational signals during implementation discovery | Open |
| PD-OQ-07 | Hypothesis | Medison-shaped scenarios increase relevance without harming transfer when clearly labeled and limited | Not yet validated | Compare engagement and transfer across scenario mixes | Open |
| PD-OQ-08 | Open question | How are generated scenarios quality-checked before delivery? | Must be constrained and evaluable | Derive technical quality gates | Open |
| PD-OQ-09 | Hypothesis | Detailed session analysis can remain mostly behind the active interaction without making the learner model opaque | Plausible | Test inspectability and trust | Open |
| PD-OQ-10 | Open question | When should Flight 3 become active? | When real cases emerge naturally | Revisit after recurring advisory work begins | Open |
| PD-OQ-11 | Open question | How frequently should uncued transfer assessments occur? | Periodically, not every session | Test learning and frustration trade-offs | Open |
| PD-OQ-12 | Hypothesis | Scenario targets should be concept neighborhoods, not one hidden label | Supported by both mock flights | Validate across complex cases | Open |

> **Note on PD-OQ-10.** External Lens §7 argues the stated premise for deferring Flight 3 — too few real advisory episodes — may have expired, and that Flight 3 is the only format with an external forcing function. Not governance; recorded here as a challenge to the current position.

---

## High-Level System Constitution v0.3 — §21

§21's stated validation path for all of these: *"The following remain open and must be learned through actual flights."* Where the Constitution states a current position, it is recorded; where it does not, the cell is `—` rather than invented.

| ID | Type | Question or hypothesis | Current position | Status |
|---|---|---|---|---|
| SC-OQ-01 | Open question | Productive-struggle detection — how reliably can the Runtime determine whether another challenge or scaffold will remain productive? | — | Open |
| SC-OQ-02 | Open question | Session duration and modality — how long do useful flights naturally take, and how do voice and text change the experience? | No architectural timing limit is adopted yet | Open |
| SC-OQ-03 | Open question | Capability Model — what are the correct primary capabilities, sub-capabilities, boundaries, maturity descriptions, canonical attractive failures, evaluator authority, and evidence standards? | Deferred to dedicated design; CMDF v0.2 authorizes one probe | Open |
| SC-OQ-04 | Open question | Repeated-evidence sufficiency — what pattern of repeated evidence, under what variation and support conditions, justifies increasingly confident capability hypotheses without false precision? | Avoid false precision such as one universal repetition count | Open |
| SC-OQ-05 | Open question | Practice Family grammar — which deliberate-practice mechanisms are reusable enough to become predefined families? | Promotion is manual (§6.3) | Open |
| SC-OQ-06 | Open question | Variation dimensions — which dimensions create genuine transfer and which create only cosmetic novelty? | — | Open |
| SC-OQ-07 | Open question | Package generation reliability — how much manual review or repair will generated packages require? | Manual approval initially (§15.2) | Open |
| SC-OQ-08 | Open question | Evaluator and Analyzer disagreement — how should the system present and use disagreement between independent post-flight judgments? | — | Open |
| SC-OQ-09 | Open question | Learner Model update cadence — when is enough related evidence available to justify a new Learner Model Snapshot? | — | Open |
| SC-OQ-10 | Open question | Adaptation authority — which Learner Adaptation Overlay fields may eventually be applied automatically? | Initially advisory and inspectable only (§17.5) | Open |
| SC-OQ-11 | Open question | Selection-strategy transition — what evidence should trigger movement from broad exploration toward more learner-informed selection? | — | Open |
| SC-OQ-12 | Open question | Evidence Extractor separation — can one Session Analyzer reliably separate direct observation from interpretation, or will future evidence justify two independent stages? | One Analyzer initially | Open |
| SC-OQ-13 | Open question | Quality Gate reliability — how should false approvals, false rejections, and missed package failure modes change the gate prompt and rubric? | No separate calibration agent initially (§15.5) | Open |
| SC-OQ-14 | Open question | Interface and persistence implementation — which technical tools best support the defined responsibilities without adding unnecessary complexity? | Intentionally not decided (§22) | Open |
| SC-OQ-15 | Open question | Assistance-profile recoverability — can independent Evaluator and Session Analyzer contexts reliably distinguish procedural, discriminative, conceptual, and solution-bearing support from the complete event record? | §16.5 states it as a Hypothesis and requires empirical validation in early manual or prototype flights before longitudinal claims rely on it | **Open — upstream of much of this register.** See `BST-G-05` |
| SC-OQ-16 | Open question | Runtime constitution reliability — can one Runtime Constitution reliably preserve productive friction, avoid overhelping, ground Collins claims, and stop honestly across varied packages and learner responses? | Behavioural-Spec Part II is the method for answering this, gated behind its readiness gates | Open |
| SC-OQ-17 | Open question | Evaluator relationship drift — what pattern of disputes, corrections, deference, or disengagement would justify explicit product-health intervention? | Signals logged, not interpreted; no drift-detection agent initially (§16.7) | Open |
| SC-OQ-18 | Open question | Field evidence use — how should uncontrolled real-world episodes influence Capability Model revision and learner synthesis without being overread? | Ingestion begins now; Flight 3 remains deferred (§16.8) | Open |
| SC-H-01 | Hypothesis | Initial practice selection should use simple coverage-aware random exploration — not pure random selection, not a rigid one-pass round robin (§9.2) | Stated as an initial strategy, not a permanent product law | Open |

> `SC-H-01` is not in §21's list. It is a standalone **Hypothesis** in §9.2, surfaced by sweeping the document for hypothesis statements.

---

## Capability Model Design Foundation v0.2 — §15

Validation path for all of these: Stage A ontology-blind elicitation, then the first end-to-end capability probe (§13, §17). CMDF §13.4 requires that *"the probe must be allowed to revise the capability, the admission logic, or this foundation."*

| ID | Type | Question or hypothesis | Status |
|---|---|---|---|
| CM-H-01 | Hypothesis | A capability is best treated as a portable capacity rather than a prescribed behavior | Open |
| CM-H-02 | Hypothesis | Evidence distinguishability is the most load-bearing admission criterion | Open |
| CM-H-03 | Hypothesis | Transfer and assistance are likely evidence qualifications rather than peer capabilities | Open — PD §8 treats Transfer and Adaptive Response as capabilities; CMDF §14.2 says test, do not delete by assertion |
| CM-H-04 | Hypothesis | A shared cross-role core may be possible, but has not been established | Open — explicitly not an acceptance condition for probe 1 |
| CM-H-05 | Hypothesis | A shallow or compositional structure may fit better than a deep hierarchy, but this has not been demonstrated | Open |
| CM-OQ-01 | Open question | What is the correct first set of primary capabilities? | Open |
| CM-OQ-02 | Open question | Which of Product Definition §8's seven survive, change level, combine, or split? | Open — any change requires a PD amendment and a Decision Record (§14.2) |
| CM-OQ-03 | Open question | How should conceptual Collins fluency and practical strategic judgment divide or compose? | Open |
| CM-OQ-04 | Open question | What repeated evidence pattern strengthens a hypothesis for each capability? | Open |
| CM-OQ-05 | Open question | Which assistance kinds preserve which types of evidence? | Open |
| CM-OQ-06 | Open question | When does role context merely change manifestation, and when does it require different capability structure? | Open |
| CM-OQ-07 | Open question | Which first capability best tests both authoring legitimacy and practice-system usefulness? | Open — the selection question Stage A exists to inform |

---

## Behavioural-Spec Testing — §22 readiness gates

These are preconditions, not questions. Each is settled by existing, not by being answered. Behavioural-Spec Part II should not be run until they hold.

| ID | Type | Gate | Status |
|---|---|---|---|
| BST-G-01 | Readiness gate | At least one Capability Definition — *"the upstream dependency for everything"* | Not met |
| BST-G-02 | Readiness gate | At least one complete Flight Package with a fixed Scenario World — the external referent that makes the cleanest specs judgeable | Not met |
| BST-G-03 | Readiness gate | A written role constitution — the actual thing under test, not a sketch | Not met |
| BST-G-04 | Readiness gate | A handful of real flight transcripts, to harvest realistic provocations. Can be run entirely by hand | Not met |
| BST-G-05 | Readiness gate | An answer to the scaffold-recoverability question — whether scaffold *weight*, not merely scaffold *count*, is visible in a flight record | **Not met — answer this first.** Method in §22: hand-run flight → sealed self-report before any grading → fresh-context reader on the transcript alone → compare |

---

## Findings

Nothing settled yet. Each entry records the item ID, what was done, what was found, confidence, and any resulting Decision Record.
