# DR-0027 — A note can be on one entry of the analysis

**Status:** Adopted
**Date:** 2 January 2027
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#206](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/206), of [#202](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/202)
**Changes:** `GLOSSARY.md` · `docs/mvp.md` · `src/authored/flight-record.schema.ts` · `docs/README.md`

---

## Decision

**A note can be on one entry of a flight's Session Analyzer Output**, beside the whole flight and one step of it. The glossary's definition of a note is now: *"What the design team writes in the flight record about a flight, about one step of it, or about one entry of its Session Analyzer Output, from the design-team read. It is written once and never edited."*

**Every other rule of a note stays**, its being written once and never edited among them.

## Rationale

**A disagreement with one judgment is the material the Session Analyzer's Role Contract is revised from, so it has to stay attached to that judgment.** The whole analysis is one step of a flight, so a note on the step does not say which judgment it is about.

## Consequences

- **A turn where only the Evaluator found undeclared help cannot carry such a note**, since it is not in the Session Analyzer Output. A note on that turn's step still serves.
- **DR-0026 names the two things a note could be on when it was adopted.** This record adds the third and changes nothing else in it.
- **An upgrade of an older Session Analyzer Output keeps its entries and their order**, since a note names most entries by their place in the output.
