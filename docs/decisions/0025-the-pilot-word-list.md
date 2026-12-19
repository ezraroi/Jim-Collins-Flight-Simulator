# DR-0025 — The pilot word list

**Status:** Adopted
**Date:** 19 December 2026
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#170](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/170), split from [#161](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/161)
**Changes:** the three flight language texts · the Role Contracts and Role Input Contracts of the Package Designer, the Runtime, the Consolidator and the Evaluator · `src/authored/evaluation-report.schema.ts` · `src/authored/feedback-record.schema.ts` · `src/authored/interface-specification.md` · `docs/mvp.md` · `docs/README.md` · `GLOSSARY.md`

---

## Decision

**The pilot word list holds the terms we deliberately teach the pilot, each with its plain meaning.** It holds twelve:

- the five classification names: independent arrival, scaffolded arrival, not yet arrived, productive stopping, pilot-ended session;
- the seven aims: Recognition, Conceptual accuracy, Discrimination, Investigation, Advisory intervention craft, Adaptive response, Transfer.

**One rule binds every LLM component that writes for the pilot**: use a term from the list with its meaning there, or say it in plain words, and never use another of our working terms. It covers everything the pilot reads, the package's evidence of arrival included, which the debrief shows word for word.

**Every change to the list takes a DecisionRecord**: a term added, a term removed, or a meaning changed, in any language.

## Rationale

**Our working terms reached the pilot unexplained.** Debriefs written on 18 December 2026 say *"No scaffold was given"*, *"the target capability"*, *"Transfer-test later"* and *"no Runtime move"*. The Role Contracts barred IDs, the system's own material, or both, each in its own words, and none covered our terms.

**The twelve are the terms the screen already explains.** The debrief names the flight's classification and its aim, each with one sentence that says what it means (#161). The list uses those sentences, so the pilot meets one meaning for each term.

**The list lives in the flight language texts**, which already reach every LLM component, in the flight's language. A file of its own would have to hold the same words for each language a second time. A test holds each meaning there to the one on the screen.

## What the list does not change

- It permits nothing another rule bars: the aim stays hidden until the debrief, the consolidation judges nothing, and the route never names its classification.
- The simulated client speaks as a client and uses none of our terms.
- Quotes stay as they were said, and the names of Collins's concepts are the Collins grounding policy's.
- Fields the pilot never reads, the governing documents and the flight record keep our terms.

## Consequences

- **No code looks for a working term in what a model writes**, since some of these words are also ordinary English. The pass condition is a reader who has never seen our documents, reading everything the pilot sees in three full flights, debriefs included, and finding no working term from outside the list. No flight had been read this way when this was adopted.
- **Limit of the evidence:** the debriefs quoted above all come from flights where the pilot sent no message.
- **No screen lists the terms.** Such a screen would show the seven aims before a flight, while the aim is hidden until the debrief. It is revisited if pilots still get lost.
