# DR-0023 — The consolidation discloses; it does not judge

**Status:** Adopted
**Date:** 13 December 2026
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#121](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/121) · **Answers:** [#119](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/119)
**Changes:** `docs/governance/product-constitution.md` (v1.1) · `docs/governance/system-constitution.md` (v1.4) · `CLAUDE.md` · `docs/README.md` · `docs/validation/validation-register.md` · `GLOSSARY.md` (its quote of PC §4.14)

---

## Decision

**After every flight, whatever its ending, the pilot is shown the Collins concept the flight was built on, what Collins means by it, and where it lived in the conversation they just had: where a move of the pilot's followed its mechanism, where the conversation held it and the pilot passed it by, and where the conversation showed its limit.** This is the **consolidation** (Product Constitution §12.10). It discloses; it does not judge: it states no verdict on how well a response did and no claim about the pilot's capability, and each move of the pilot's it locates is quoted in the pilot's own words and stated as calibrated simulator inference. It speaks only of the scene as the pilot could meet it, discloses nothing of how the scene was built to test or tempt the pilot — what the flight is judged against, its attractive failures, a rival reading as designed — and asks the pilot for nothing.

**A role of its own writes it: the Consolidator** (System Constitution §12.6), in a fresh context. It receives the Flight Package without its Evaluation Contract and attractive-failure instantiations, the completed Flight Run, and the flight's Collins Evidence Bundle. It never receives the Evaluation Report or Runtime context, and neither the Evaluator nor the Session Analyzer receives the consolidation (System Constitution §12.3, §12.4, §12.6).

**The Collins distinctions leave the debrief** (Product Constitution §12.8). The consolidation and the debrief are one step of the loop (§1.4), and **the Product Constitution fixes no order between them**: which screen comes first is the interface specification's, and the first version puts the consolidation first.

## Rationale

### Why the flight needs it

**The debrief was built as evaluation.** Evidence, judgments, the route and a dispute; the Collins distinctions were one line in §12.8's list, and in flight `1e665f2e` the Evaluator left them out (#119). An external lens from Gemini, which flew that flight as the pilot, named the cost: after the struggle the pilot needs a moment where they see what they practised, or the insight stays inside one fictional scene and the pilot leaves feeling they practised generic consulting, not Collins.

**The research supports part of this, and only part.** A background research agent, given a neutral question and no product material, read the work on problem solving followed by instruction (its report is on #121, 13 December 2026). The largest meta-analysis (Sinha & Kapur 2021) finds an advantage for conceptual knowledge and transfer, g = 0.36, and none for procedural knowledge. The effect is conditional, and the feature with the most support is a phase after the struggle that builds on the learners' own attempts and sets them beside the canonical idea (0.56 against 0.20, correlational). That feature is the consolidation's second item. **The evidence is thin, null or absent for this product's case** — adults, a non-STEM domain, open problems with no canonical answer — so nothing here claims the consolidation builds capability; §12.10 says so and rests it on §2.3's Hypothesis.

### Why it does not judge, and why it has a screen of its own

**The governing constraint is that the consolidation discloses and does not judge.** The debrief judges, and the pilot may dispute it. A moment meant for seeing the concept cannot also be a verdict on how the pilot used it, so it is a screen apart from the debrief, and it says nothing about the pilot's capability. **Locating a move is still a reading of the pilot's line**, and a cold read of the first draft showed that calling it *no evaluation* would have taken it outside Product Constitution P10 and §15.3; so *does not judge* means no verdict, and each located move is held to the pilot's own words and stated as inference. Naming the concept in it is not evidence of capability, which keeps Product Constitution §9.1's *"does not count as evidence"* and §13.4's bar on arrival by naming intact.

**The first version puts it before the debrief.** Reading a judgment first plausibly puts the pilot in a worse state to learn — a lean recalled from feedback research (Kluger & DeNisi 1996; Butler 1988) and not checked. Roi's own flights are the test, and no condition for moving the screen was set in advance. Because the order is a first version, it lives in the interface specification, where a flight can move it, and the Product Constitution writes the two as one step.

### Why it is only read

**It asks nothing and has no dispute and no talk**, its Collins claims included. A wrong Collins claim in it reaches the design team through the pilot's feedback on the flight and the design-team read. **It adds no correction path of its own**: Product Constitution §19.3 and §20.2 apply as they stand, and the flight's existing feedback is what meets them. **The research leans the other way on this point**: effects were larger where the phase after the struggle was a dialogue (0.55 against 0.24, correlational, p < .1). That is recorded as a risk, and the decision stands.

### Why it speaks only of the scene as the pilot could meet it

**The rules that looked like obstacles were traced to what they protect, and none bars naming the concept.** The Evaluator Role Contract's EV-09 and EV-12 and the interface specification's §1.1 read, on their words, against a moment that discloses. Traced to #37 (Q7, Q8), #36 and #56, they protect the design that makes later flights tempting, keep package defects internal, and bar evidence disclaimers; #56 already let the debrief name the case a scene was modelled on. What they protect is kept: the consolidation discloses no attractive failure, no rival reading as designed and nothing of how the scene was meant to tempt. It may name a fact the pilot never reached, as a fact of the scene a question would have opened.

**Three clauses of the Product Constitution were read against it the same way.** P4's first sentence protects that an explanation inside a flight is followed by another attempt, and its second that the flight does not end in teaching in place of the pilot's performance — System Constitution §13.3 carries it as a rule on coaching. The consolidation comes after a flight that has already ended on arrival or productive stopping, so it is neither a coaching explanation nor the flight's final activity, and it takes the place of no attempt; P4's prose now says so. P1 and §4.1, which keep the work the pilot's own, are read the same way: the consolidation comes after the pilot's work is complete in the record. §12.9 and AT-16 protect that nothing is required of the pilot after a flight and no exercise is launched; the consolidation requires nothing. §7.3 bars a design primarily to teach Collins as a linear course; the consolidation covers the one concept the flight drew, after the pilot's own attempt.

### Why a role of its own — System Constitution §4.1's showing

§4.1 admits a new intelligent component only where an existing LLM role, deterministic code, a declarative definition or manual governance cannot carry the responsibility.

- **An existing role.** Three roles read the package, the conversation and the bundle. The Evaluator's purpose is judgment (System Constitution §12.3); the consolidation's is defined as not judging, so one role would carry two purposes in one context, and the judgment would anchor the disclosure. The Runtime conducted the flight, and §11.2 requires whatever inspects its work to run in a fresh context. The Session Analyzer's audience is the longitudinal system, not the pilot (§16.1), and it must stay unanchored by post-flight conclusions about the pilot.
- **Deterministic code** cannot read the pilot's lines against a concept's mechanism; doing so by name would be the keyword match Product Constitution §8.1 bars as proof.
- **A declarative definition** can state the concept, not where it lived in one conversation.
- **Manual governance** does not fit a moment the pilot waits for after every flight.

### Why its inputs are cut

**The disclosure prohibition should not rest on the role ignoring what it holds** (System Constitution §6.9). The Consolidator needs the scene, the Scenario World and its reveal conditions to read the conversation; it does not need the Evaluation Contract or the attractive-failure instantiations, which state what the flight is judged against and how it tempts. Those are withheld by assembly, at `MUST NOT` (System Constitution §12.6), and so is Runtime context. What it still holds of the design — the strategic structure and its rival reading, the valid perturbations, the Interaction Requirements, the runtime boundaries and the reference to the Practice Brief — the prohibition covers by promise, read from its output; its Role Input Contract may deny more.

## Risks accepted

- **Two readers of the pilot's lines.** The consolidation and the debrief both read them and both reach the pilot, and they could contradict each other on the aims about the concept itself: Recognition, Conceptual accuracy, Discrimination. The claims are split by kind — the consolidation locates a move beside the concept and never says how well; the Evaluator weighs — and code flags any pilot quote both cite, for the design-team read. The split is worded aim by aim in the two Role Contracts, not in the System Constitution, because §7.3 lets the Evaluator assess whether Collins ideas were represented faithfully, and judging Recognition means saying the pilot found the structure.
- **A read-only moment where the research favoured dialogue** (above).
- **A pilot on an open task may not notice they failed** (Nachtigall et al. 2020). Whether the consolidation's *passed it by* is enough feedback against that is for real flights to show.

## Consequences

- **The authored artifacts follow in a second pass**: the Consolidator's Role Contract and Role Input Contract, the consolidation's output schema, the interface specification's rules for its screen and their words, its flight-record events, the Evaluator Role Contract (the debrief's detail no longer holds the Collins distinctions), the MVP Definition, and the glossary (*consolidation*, *Consolidator*). Then the code.
- **`src/authored/constitution-texts.md` keeps its copy of Product Constitution v1.0** — its §11.2 and its §12.8 with *relevant Collins distinctions* — until the second pass, so the running debrief keeps its Collins distinctions until a consolidation exists to carry them. The copy states the version it was copied from. It changes with EV-08, which counts §12.8's items.
- **#119 is answered**: the Collins distinctions leave the debrief for a screen of their own. It closes when the work lands.
