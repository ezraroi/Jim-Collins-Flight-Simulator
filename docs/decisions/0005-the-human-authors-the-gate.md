# DR-0005 — The human authors the gate, not the approval

**Status:** Adopted
**Date:** 6 August 2026
**Decided by:** Roi (Architect-Director)
**Ticket:** [#12](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/12) · **Register:** `SC-OQ-20` · **Map:** [#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)
**Changes:** none executed here. Resolves System Constitution §22's deferred *automatic package approval*; five clause edits are handed to the `System Constitution §2–§17` cluster.

---

## Decision

**No human approves a Flight Package instance before flying it.** Approval is §15.3's deterministic schema validation plus §15.4's fresh Quality Gate LLM, applying standards the team authored — the Package Quality Rubric (§6.7), the Capability Definition, the Variation Policy, the Practice Brief.

**Human judgment about package quality moves after the flight**, onto the package and its outcome together, feeding §15.5's calibration loop and `SC-OQ-07`.

**A rejected package is regenerated, never hand-edited by someone who may fly it.** Revision is the one remaining point where a person reads a scene.

**This resolves System Constitution §22's deferred *automatic package approval***, explicitly rather than as a side effect.

**Consequently §14's package-approval seat is empty by architecture**, as the controller seat is empty by definition.

## Rationale

### The seat framing was the thing blocking the question

[#12](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/12) asked *"what may a package approver see and still fly the package — and who approves Roi's?"* The second half has no answer: Roi is the only person in the repo and [#6](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/6) settled that Moshiko never operates the system.

§14 governs four seats with one sentence, and they are not one kind. Applied to each, using this pass's own deletion test — *is the rule protected by a definition, or only by a spec?*:

- **Controller** — §14's own first paragraph puts the Runtime LLM in the semantic Flight Controller seat. A human occupying it does not breach the rule; it makes the term incoherent. **Foreclosed by definition.**
- **Self-classification** — §14.1's authority flow places classification with *"the independent Evaluator"*. **Foreclosed**, though the seat name is coined in §14 and used nowhere else.
- **Scaffold-permission** — coined in §14, used nowhere else, and **no clause in either document says who permits a scaffold**. Not foreclosed; not defined.
- **Package-approval** — §15.2 makes approval **manual**, and names no one. Not foreclosed. The opposite: §15.2 requires a human at exactly the point §14 bars the only human there is.

**Two seats fall to their own definitions; two do not, and for opposite reasons.** Only one carried the ticket's question.

The four also split the same way on assurance. In the designed system the Runtime holds the controller seat and the Run Harness simply never offers the pilot the other two. Package-approval cannot be denied that way in any system: it happens before the Context Assembler exists, and its violation is *a person having read something*. §6.9's architectural guarantee does not reach it — which makes §14 an instance of `CM-D-01` inside the System Constitution, a human-blindness rule in the register of an architectural one. [#16](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/16) swept for exactly this and reported PC and the System Constitution clean; that sweep was keyed on the word `blind`, which §14 never uses.

### What approval disclosed

§8.2 puts the fixed Scenario World, revealable and unavailable information, valid perturbations, attractive-failure instantiations and the Evaluation Contract in the package; §8.6 makes the Evaluation Contract *observable evidence of arrival* plus *scene-specific attractive failures*. Approving is reading what will be revealed, what is withheld, what pressure is coming, what counts as arriving, and which trap the scene was built to bait.

§12.3's *"The first response MUST be unassisted in substance"* then describes a first attempt that no longer exists — and §8.15's Assistance Profile records only what the **system supplied during the run**, so prior exposure is invisible in the record it contaminates.

**§8.1 carries none of this load.** Hypothesis-blind generation keeps the *Package Designer* blind to the *predicted pilot failure*. A different direction entirely.

### Generation locates the problem rather than dissolving it

Roi's objection: the simulator's whole idea is that scenarios are **generated** from rules, context and prompts — so the humans author the machinery, not the scene.

Correct, and it is the ticket's own framing (*"the question is not who authors the package"*). What generation does not reach is §15.2 step 3: **manual approval of the generated instance**. The scene is unknown right up until it is approved; approval is the moment it is learned. Generation moves the exposure from authorship to the approval read — and points at the fix, because if the instance is generated, the human's approval can attach to the generative inputs and never to the scene.

### §15.2 was never a principle

Its basis is `SC-OQ-07` — *"how much manual review or repair will generated packages require?"*, status **Open**. It opens with *"Initially"*. §19.3 files *package approval policy* among the **replaceable policies**. Nothing is overturned by moving it.

And it is what §5.3 already says: *declarative artifacts own meaning, code owns mechanics, LLMs own semantic judgment.* Package quality standards are a declarative artifact (§6.7). The judgment is the Quality Gate LLM's. A human clicking approve per-instance is none of the three — a design-time crutch written into a runtime flow.

### §4.1's manual-governance licence, on the author's reading

*"Manual governance during the initial product stage"* was raised in the ticket as the strongest argument for keeping a human approval step, and **withdrawn on Roi's statement of what it was written to mean**: iterating on the MVP in order to understand whether the result is good.

That is a learning function, and a package's quality is only legible against the flight it produced. So §4.1 item 4 is not an argument for pre-flight approval; it is an argument for the post-flight read. **§4.1 item 4 never states this purpose**, which is why the objection was available to be raised at all — logged as a warrant row.

### The counterargument, and why it loses

`SC-OQ-07` and `SC-OQ-13` are both Open: the gate is untested, early packages will be weak, and a *systematically* weak gate produces flights that look fine to a pilot who cannot see the package. In an MVP of a handful of flights that could degrade the whole evidence base before anyone notices. §15.5's preserved list also names *"manual approval, rejection, or revision"* as one of its calibration inputs.

It loses on two counts. The post-flight read supplies that input **better** — §15.5 wants *"later classification of false approval, false rejection, or missed failure mode"*, which is inherently post-hoc, and a reader seeing package and outcome together judges more than a pre-flight click could. And the cost is bounded: a weak package wastes a flight, and §15.5 already names six defect sources so the read has a defined job. The alternative costs the validity of every flight.

### One mechanism the ticket proposed, refused

**Batch approval with blind selection at flight time.** If twenty packages are approved, every one that might be flown is one already read. Blind selection hides only *which* — which is compartmentalization, and [#6](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/6) already ruled that is not the answer. The clause does not ask whether the pilot is disciplined enough; it asks whether the record is still evidence.

## Consequences

**Five clause edits, handed to the `System Constitution §2–§17` cluster rather than made here:** §15.2's step 3 · §18's `Manual Approval Initially` flow node · §15.5's *"manual approval, rejection, or revision"* line · §22's deferred item · §14's sentence, which now has no live seat in it.

**§15.1 survives untouched** — *"must not proceed directly to Runtime without quality review"* is satisfied by §15.3 and §15.4. The quality review was never the human.

**§26 item 6 is not re-litigated; it is delivered more strongly.** *"The pilot may not occupy the controller or gate seat during their own run"* stands. A gate seat that contains no human at all is a stronger guarantee than a bar on one human occupying it.

**[#6](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/6) is strengthened, not strained.** Moshiko's entire channel is authored artifacts; authoring the Package Quality Rubric and capability content is exactly that, and it never puts him in front of an instance.

**Two seat names in §14 are defined nowhere** — `scaffold-permission` and `self-classification` appear in that one sentence and nowhere else in either document. A MUST NOT over undefined vocabulary. Routed to the System Constitution cluster.

**Sequencing.** [#18](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/18)'s rename and this decision's handover **both edit §18's flow diagram**. #18 goes first — it changes no meaning — so the cluster edits renamed text once.

## Open, not decided here

- **Who decides arrival — PC and the System Constitution disagree.** PC §12.6, §13.3 and §16.2 give it to the **Flight Controller**; System Constitution §14.1 gives it to the **independent Evaluator**. Found next to the self-classification seat, too large to ride inside this record. [#20](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/20).
- **Whether §14's sentence survives at all.** With no live seat left, that is a placement verdict and belongs to the System Constitution cluster, not to this ticket. The bar itself is not in question.
- **`SC-OQ-07` and `SC-OQ-13` stay Open**, and this decision raises their stakes: the gate's reliability is now the only thing standing between generation and a flight.
- **§4.1 item 4's silence about its own purpose** — a warrant row for the System Constitution cluster.
