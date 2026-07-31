# Collins Flight Simulator — External Lens on the High-Level Design

**Status:** One reader's analysis. Not a verdict, not governance. **Date:** 28 July 2026 **Inputs read:** Collins Strategic Flight Simulator — Product Definition v0.1; Jim Collins Flight Simulator — High-Level System Constitution v0.2. Both read in full. **Purpose:** To be thought about honestly in the design conversation that produced v0.2 — including being argued down.

---

## How this was produced (so you can weigh it)

Two sources feed this document.

**1\. A close reading of both design documents.** Concerns 1, 2, 5, 6, 7 and 8 come from reading the specification against itself.

**2\. Four independent agent reads of the author's *existing* governance corpus**, run without any knowledge that this simulator exists. They were asked a neutral question — *what do these documents actually govern, who is constrained, who checks, and could compliance be verified from the finished output alone?* — and were given no categories to sort into. Corpora:

- 162 Cursor coding-session transcripts from the Ground Control build (Jan–Feb 2026\)  
- 5 documents from two academic-paper projects (2 paper constitutions, 3 per-section writing protocols)  
- 8 operational governance documents (skills, kernels, agent definitions, constitutions)

Findings from these reads are marked **\[evidenced\]**. Everything else is marked **\[lens\]** — a reader's judgment, offered as something to argue with.

---

## What the design gets right (briefly, because it bears on what follows)

Several moves here are unusually disciplined and should not be traded away while fixing anything below:

- **Hypothesis-blind package generation** (v0.2 §8.1). Most adaptive-practice systems feed the learner model's prediction into the content generator and then count the confirmation as evidence. This closes that loop before it opens.  
- **Selective blindness** (§11.3) — recognising that a fresh context is not independence if the input carries the conclusion.  
- **The Evaluator / Session Analyzer split** — one faces the user, one faces the record, neither inherits the other's verdict.  
- **"Evidence map before strengths map"** (§9.4).  
- **Interaction Requirements replacing turn/time envelopes** (§8.5).  
- **The "does not count as evidence" clauses** (PD §8) — sharper than the positive criteria and harder to write.  
- **Productive-stopping authority split** (§14.1) — proposed by one party, ended by another, classified by a third.

---

## 1\. The Capability Model has to be authored by someone who is not yet fluent in the domain it measures

**What the design says.** Evaluation authority inherits: Capability Definition → Practice Family → Flight Package → Evaluator (v0.2 §7.1). Lower levels "MUST NOT weaken, remove, or contradict" what sits above. The Capability Model itself is deferred to the next design phase (§6.2, OQ-03). PD §3.1 states the user "is not yet fully fluent across the Jim Collins framework."

**The concern \[lens\].** The Capability Definition sits at the top of the authority chain, and nothing in the system can evaluate anything until it exists. Its author is, by the product's own description, the person whose fluency is under development. So the system's ceiling is the author's current articulation of what good advisory judgment looks like — which is precisely the thing the product exists to improve. Blind spots encoded at design time become arrival criteria, and the Evaluator will then certify performance against them.

This is not an argument against the sequencing, which is correct. It is an argument against authoring the Capability Model from introspection in a single design pass.

**Why it compounds.** Concern 3 below: until the Capability Model exists, there is no instrument that distinguishes a good flight from a flattering one — so the governance cannot check itself during the period when it is most likely to be wrong.

**Strongest counter.** The author does not have to supply the standard alone. Two external sources are already available and neither is introspective: (a) the 11 diagnostic Tools in the Collins graph are Collins-authored instruments that operationalise concepts — an external standard for the conceptual-accuracy and discrimination capabilities; (b) real advisory episodes already recorded through an existing high-friction elicitation process supply the advisory-craft half. If the Capability Model is *induced* from those rather than written from theory, this concern shrinks considerably.

**Status:** \[lens\]. Unresolved, and in this reader's view the hardest problem in the project.

---

## 2\. An earned arrival and a handed arrival can read identically in the transcript

**What the design says.** PD §5.1 P1 requires the user to perform the substantive work; P3 requires scaffolding to restore struggle rather than resolve the task; §12.3 classifies arrivals by scaffold level; §13.2 defines a ten-rung scaffold ladder; v0.2 §14 has the Flight Controller log scaffold history. The Evaluator then classifies the run from that record (§14.1).

**The concern.** Consider a flight where the Runtime supplies a scaffold carrying, say, sixty per cent of the diagnosis, the user completes the remaining sentence, and the transcript shows the user producing a defensible advisory move. A second flight where the user produced the same move unaided. **The two transcripts can look the same.** The independent Evaluator reads a record, not the counterfactual.

The scaffold ladder plus the Controller's scaffold log are the design's attempt to instrument exactly this. Whether that instrumentation actually recovers scaffold *weight* — as opposed to scaffold *count* — is an open empirical question that the documents do not treat as one.

**Evidence \[evidenced\].** An independent reader, examining an unrelated governance document by the same author (a constitution for short public writing), was asked only whether each provision could be verified from the finished artefact. It reported, unprompted:

> "the document's whole rhetorical stance is empirical falsifiability … yet its most safety-critical rule … is precisely the one rule whose compliance **cannot** be verified by reading the finished \[artefact\] … **the text can read identically either way.** The document doesn't acknowledge this gap itself."

The same structure appears here, against PD §22.3 (answer generator) and §22.6 (flattering companion). It is a recurring shape in this author's governance, not a one-off.

**Strongest counter.** The scaffold log is not the only signal. A fresh-context Session Analyzer can compare the independent attempt against the post-scaffold attempt and ask what *new* content the user contributed. Repeated across flights and structurally similar scenarios, the pattern may separate the two cases even when any single transcript cannot. This is plausible — but it is a hypothesis, currently untested, and everything downstream (the learner model, adaptation, the whole evidence portfolio) rests on it.

**Suggested consequence.** The first flights should not be aimed at developing Collins fluency. They should be aimed at answering *whether scaffold weight is recoverable from the record at all.* This is answerable in a handful of manual sessions, requires no code, and if the answer is no, no amount of constitutional refinement repairs it.

**Status:** \[lens\] for the concern; \[evidenced\] for the recurring pattern.

---

## 3\. The invariants are not all the same kind of thing, and are listed as if they were

**What the design says.** PD §5 lists P1–P20 as a flat sequence of invariants and decisions. v0.2 carries comparable flat MUST / MUST NOT tables per role (§12).

**The concern.** Sorting these by *how compliance could be verified* produces three distinct kinds, currently indistinguishable in presentation:

1. **Architecturally enforceable** — compliance is decided by whatever assembles the context, not by any role's behaviour. Example: which artefacts the Evaluator receives (§12.3).  
2. **Artefact-checkable** — a binary test can be run against the transcript after the fact. Example: PD P15 (independent and scaffolded attempts remain distinguishable); AT-16 (clear session ending).  
3. **Unenforceable exhortation** — written in the register of a hard rule, but not checkable by anyone who was not present. Example: PD P3, *"Scaffolding MUST restore productive struggle rather than resolve the task."* Nothing in the record settles whether a given scaffold restored struggle or resolved it.

Kind 3 is not useless — it does real work as posture. But listed beside kinds 1 and 2 under the same "Invariant" label, it creates a false impression that the system is more constrained than it is.

**Evidence \[evidenced\].** An independent reader applying this same checkability test to four of the author's operational governance documents named the third kind on its own, without being given the category:

> "**aspirational/quality exhortation** … stated with the same imperative force as the hard rules but is not, on the document's own terms, checkable as a discrete provision — it reads as personality-priming rather than a governable rule."

**Suggested remedy.** Grade the constraints by weight and enforcement kind rather than listing them flat. This is a device the author has already invented for a different flat list, in an academic-paper constitution, with a stated rationale worth reproducing here:

> "a flat, equally-weighted list is the levelling of the grain enacted in the governance, the very failure this paper diagnoses."

Best applied *while* authoring the Capability Model, not as a cleanup pass on v0.1 — because "is this checkable, and by what?" is precisely how one writes an Evaluation Contract that is not an exhortation.

**Strongest counter.** Premature triage could push the design toward only what is mechanically checkable, hollowing out the product's actual purpose — a system optimising for measurable compliance is exactly PD §22.7 (false grader). The triage must classify constraints, never select which ones to keep.

**Status:** \[lens\] for the application here; \[evidenced\] for the third kind being a real and recognisable category in this author's writing.

---

## 4\. Selective blindness is currently specified as behaviour; it has to be architecture

**What the design says.** §11.2–11.3 require components that inspect another component's work to run in fresh contexts with controlled inputs, and note that a fresh context is insufficient if the input itself carries anchoring conclusions. AT-02 and AT-03 test for it.

**The concern.** As written, this reads partly as an instruction a role is expected to follow. It cannot be. Whether the Evaluator sees the Runtime's private hypothesis is determined entirely by what the prompt assembler passes in — it is not a choice the Evaluator makes and not something it can violate. v0.2 §5.3 already draws the right line ("code owns mechanics… context creation"). Blindness belongs unambiguously on the code side, and the specification should say so in terms that make it impossible to implement as a prompt instruction.

**Evidence \[evidenced\].** An independent reader examining one of the author's existing agent definitions — which carries an explicit list of things the agent "does NOT have access to" — flagged this exact ambiguity without prompting:

> "it's arguably an architectural fact (what the orchestrator chooses to pass in) rather than something the agent could choose to violate — the document doesn't distinguish these."

If that distinction is already blurred in a document where the stakes are low, it will blur here, where the whole independence claim rests on it.

**Strongest counter.** v0.2 is deliberately technology-neutral and may be right to leave enforcement mechanism to technical design. The counter to the counter: this is not a technology choice, it is an authority allocation — which is exactly what a system constitution decides.

**Status:** \[lens\], with \[evidenced\] support for the failure mode being live in this author's practice.

---

## 5\. The Flight Controller's seat cannot be occupied by the user

> **Read with concern 2\.** On the strongest reading of the counter-argument below, this concern collapses into concern 2 — the question is not whether an impartial party can be present during the flight, but whether the record it reads afterwards carries enough signal. If only one of these two gets argued in the design conversation, argue 2\.

**What the design says.** §14 gives the deterministic Flight Controller mechanical state, attempt classification, Scenario World immutability and stopping mechanics. §14.1 splits stopping authority three ways.

**The concern.** The Controller's job includes preventing the Runtime from going easy on the user and classifying independent-versus-scaffolded honestly. In any manual or semi-manual early implementation, the obvious operator is the user — and the user is simultaneously the subject being measured. Those two seats cannot be occupied at once.

**Consequence for early versions \[lens\].** Do not attempt live enforcement. Write run state and an event log as the flight proceeds, and let a fresh-context Evaluator perform attempt classification post hoc from that record. This preserves the separation the design requires without requiring an impartial party to exist in the room.

**Evidence, offered as background \[evidenced\].** Two independent readers, examining eight of the author's governance documents across two disjoint sets, converged on the same observation:

> "None names a third-party auditor distinct from the acting agent and the human — enforcement in all four is either self-check-in-the-moment or a human gate. No document describes a scheduled or independent compliance review."

That mechanism has worked well everywhere it has been used. It is unavailable here for one reason only: in every prior case the author is the *reader* of the AI's output, whereas in this product the output is a *verdict on the author*. PD §19.2 already anticipates this — "Roi is not the sole authority on whether a given response demonstrated the target capability" — but the system has to supply the impartial party that clause presupposes.

**Strongest counter.** The gap may be smaller than it looks. Most constraints are fully determined at design time (Scenario World immutability, revealable-versus-unavailable facts, blindness boundaries, the Evaluation Contract's binary tests) and need no live adjudication at all. The genuinely live judgments — is this still productive struggle? — do not require the user *during* the flight; they require an independent reader *after* it. The Evaluator already is that reader. On this reading, the concern reduces to concern 2: whether the record it reads carries enough signal.

**Status:** \[lens\].

---

## 6\. Nothing watches for drift in the user's relationship to the Evaluator

**What the design says.** PD §14 sets three authority levels and requires Level-2 judgments to be inspectable and contestable. §19.2 and v0.2 §16.5 type the disagreements and preserve both rationales.

**The concern \[lens\].** These handle individual disputes well. Over months, two drifts are available and neither is detected:

- **Toward distrust** — the user stops taking Level-2 judgments seriously, and the product silently degrades into a scenario generator with an ignored commentary track. It would still feel like it is working.  
- **Toward deference** — the user accepts Level-2 judgments as settled. This is a subtler version of the bypass the design guards against everywhere else: not outsourcing the *answer*, outsourcing the *standard*.

The typed-disagreement machinery records instances. Nothing aggregates them into a trend, and the trend is the signal.

**Strongest counter.** This may be premature. With no flights flown, a drift-detection mechanism is a solution to a hypothesised problem, and v0.2 §4.1 explicitly requires complexity to be earned by evidence. A reasonable response is to log dispute frequency and type from day one and revisit later — which costs nothing now.

**Status:** \[lens\].

---

## 7\. The Flight 3 deferral rests on a premise that appears to have expired

**What the design says.** PD §3.2–3.3 defer the real-world debrief format because the user "does not yet have a substantial history of advisory or consulting engagements," and §10.3 states the corpus of real episodes is too small to make the format reliable.

**The concern.** That premise looks out of date. There are multiple live advisory relationships with a single client organisation, a consulting proposal in play with a second stakeholder there, a separate prior engagement, and — most relevantly — an already-built and twice-validated high-friction elicitation ritual that turns real client meetings into metabolised written notes. The substrate for Flight 3 exists and is already being produced for other reasons.

**Why it matters structurally \[lens\].** PD §21.1 makes voluntary return a success criterion, and PD §2.2 warns against formats heavy enough to be skipped. The two formats retained for v0.1 both depend on the user choosing to practise. The deferred format is the only one with an *external* forcing function — the meetings happen regardless. The design has deferred the format that does not require willpower and shipped the two that do.

**Strongest counter.** Flight 3's deferral is also justified on developmental grounds, not only volume: real episodes are unrepeatable, uncontrolled, and cannot be varied to test transfer (PD §17, §18.2). A curriculum built on them would overfit to whatever happened to occur. That is a good reason to keep Flight 3 secondary — but it is a different reason than the one given, and it argues for a smaller role rather than deferral.

**Status:** \[lens\] on the structural point; the staleness of the stated premise is checkable against the record.

---

## 8\. Both of this author's prior constitutions violate their own stated economy principle

**Evidence \[evidenced\].** An independent reader of two academic-paper constitutions found, in both, independently:

> "Structure of Relief's constitution says it 'doesn't repeat' the Metabolization Document's WHY-content, yet its \~150-row inline Decisions Log frequently restates WHY reasoning verbatim… \[the other\] declares provenance belongs in a separate Conversation Record ('history, not governance'), yet its own Identity section embeds a dense multi-paragraph version history directly in the always-loaded document. The same tension recurs independently in both sibling constitutions."

**The concern \[lens\].** Minor now, compounding later. These two documents already total roughly 4,300 lines of governance for a product whose default unit is a three-to-five-minute exercise. A decisions log will want to live in them. Worth deciding *now* where provenance goes, given that the same drift has already happened twice.

**Status:** \[evidenced\] for the pattern; \[lens\] for the projection.

---

## What this reader would want to know first

Ordered by how much depends on the answer:

1. **Is scaffold weight recoverable from a flight record?** (Concern 2.) Answerable in a handful of manually run flights. If no, the evidence model needs rethinking before anything is built.  
2. **Can the Runtime's behavioural patterns actually be held by a constitution?** Answerable by running the same scenario against several role constitutions and evaluating what the AI did — a specification-and-test problem, not an engineering one.  
3. **Can the Capability Model be induced from external material** (the Collins diagnostic Tools; real advisory episodes) rather than written from introspection? (Concern 1.)

None of these requires selecting a framework, a model, a database or an interface. All three are consistent with the instruction in PD Appendix A that technical discovery should not begin from tooling.

---

## What this document is not

It is not a review of whether the product should be built — the purpose is sound and the design is more disciplined than most systems of this type. It is not a governance artefact and holds no authority over either document. Every item above is offered with its strongest counter-argument attached, because the concerns are worth exactly as much as they survive being argued with.  
