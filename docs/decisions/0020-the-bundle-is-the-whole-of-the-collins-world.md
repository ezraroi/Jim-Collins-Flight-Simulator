# DR-0020 — The bundle is the whole of the Collins world

**Status:** Adopted
**Date:** 10 October 2026
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#33](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/33) · **Map:** [#31](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/31)
**Changes:** `src/authored/collins-grounding-policy.md` · `src/authored/collins/` · `src/authored/collins.schema.ts` · `src/authored/collins-evidence-bundle.schema.ts` · `src/authored/scenario-grammar.md` · `src/authored/flight-package.schema.ts` · `docs/governance/system-constitution.md` §6.8, §8.7 · `docs/mvp.md`

---

## Decision

**For each LLM component, the Collins Evidence Bundle it received is the whole of the Collins world, and that bundle is fixed before the component runs.** Five decisions follow from it, and the Collins grounding policy states them as rules.

1. **Code composes the bundle.** The Practice Selection Policy draws one concept for each flight, from the concepts the copy does not mark `Output`, and code builds the bundle from that concept's links. A flight has one bundle, and every LLM component that receives Collins evidence receives it unchanged.
2. **Any text in the bundle can ground a claim, stated plainly.** The kind of a section — *source text* or *generated report* — changes one thing: exact words are attributed to Collins only from source text.
3. **A bundle holds a concept only when the concept has its own entry, and is silent on any other.** A silent bundle has three responses, each with a stated meaning and each recorded: withhold, defer, qualify.
4. **A Collins dispute about a concept the bundle lacks is read by hand**, by the design team against the copy. A dispute that shows the copy to be wrong is corrected in the graph.
5. **No scene depicts a real organization.** A scene may be modelled on a case, and then names it.

**The Package Quality Gate is bound by the policy**, though System Constitution §6.8 does not name it.

## Rationale

### Why code, and why a drawn concept

**Nothing in the copy connects a capability to a node, and the bundle must exist before the scene does.** Four ways to choose the nodes were weighed. A new LLM component was refused under System Constitution §4.1: code can carry the responsibility. The Package Designer choosing from the Atlas in a first pass was refused because the Atlas is a map of mostly generated text, and because one role's failure would then have two places to hide (MVP §2). A hand-written pairing of capabilities with concepts was refused because it makes the concept predictable from the aim, and no evidence supports any pairing.

**A draw fits what the set already says.** *Collins concept neighborhood* is a dimension of variation (System Constitution §6.6), and the Practice Selection Policy already makes a coverage-aware draw (§9.2).

### Why a generated report grounds a plainly stated claim

**A rule in two levels was proposed and refused.** It would have had every claim resting on a generated report qualified as the graph's account. Roi's objection decided it: no component speaks as Collins, a flight is practice and not scholarship, and every case in the copy is a generated report — so the rule would have hedged every sentence about a case.

**The risk is accuracy, not attribution, and it sits in three places**: an invented quotation, a judgment against a pilot that rests on a wrong passage, and a figure about a real company carried into a scene. The first is met by the one thing kind still changes. The second is met by the Evaluator naming the entry it relied on, so a dispute has something to check. The third is met by decision 5.

**Product Constitution P13's difference between the kinds is kept in the record rather than in the sentence.** Each bundle entry states the kind of every section, and the flight record holds the full context each component received.

**The copy is corrected at its source.** A cold read of three nodes found four errors in generated text. Telling a component to compensate for errors it cannot see would be a rule nothing could check.

### Why a concept is held by its entry

**A cold read could not tell whether a bundle was silent on a concept that a tool in it states in one sentence.** Counting any mention would leave each component to judge whether a passing mention is enough, and nothing could check that judgment. An entry is something code can check. A component may still state such a mention as what that tool or case says.

### Why by hand

Building a bundle for a disputed concept needs something that turns the pilot's words into a node: a keyword match, which Product Constitution §8.1 bars as proof, or a new LLM step. Manual governance is one of System Constitution §4.1's four alternatives.

### Why the Package Quality Gate

§15.4 has the Gate's LLM judge a Flight Package's Collins grounding, and it cannot judge that without the evidence the package was grounded in.

### Why *drawn concept*

No governed term names the concept a flight's bundle is built from. The System Constitution's *Collins retrieval direction* (§8.1) names the field of the Practice Brief that carries it, not the concept. The word says how the concept was chosen and nothing about what the flight expects of the pilot.

## Consequences

**Two edits to the System Constitution, both to warrant prose.** §6.8 and §8.7 each said the grounding policy does not yet exist. Each now says what the policy states. No rule changed, and no statement type or normative term was added or removed.

**The policy is stricter than §6.8 in three places, which a lower artifact may be** (Product Constitution §6): it binds the Package Quality Gate, it has a component able to name the entry and section a claim rests on, and it bars a claim from going further than its text. It also counts an inference about what the Collins world holds as a substantive Collins claim, however it is labelled.

**No Product Constitution edit is implied.**

**Known costs, recorded in the MVP Definition and in the policy.** Every flight starts from a drawn concept, so whether Collins can be secondary across many flights (Product Constitution P14) is unanswered. A pilot does not see whether a claim rested on source text or on a generated report, a gap against Product Constitution §8.4's `SHOULD`. The bundle's cases are drawn, not chosen.

**The copy is version 2, and its schema 0.2.** A link between two cases is called a matched pair only where one case names the other on its matched-pair line. Until this change every such link carried the role, and five of the 50 were not matched pairs, so a bundle would have labelled a related case as a contrast.

**The scenario grammar and the Flight Package schema are version 0.2.** The grammar gains SG-25, and a simulated scene gains a field naming the case it is modelled on.

**The System Constitution is v1.2.**
