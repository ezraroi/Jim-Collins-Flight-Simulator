# Practice Selection Strategy

**Version:** 0.6 **Date:** 9 December 2026 **Owner:** Roi
**Status:** First version, written before any generated flight. Revised from real flights; every revision is a new version, and each Practice Brief records the version it was written under.
**Kind:** An authored artifact (MVP §12). It is the strategy behind SC §9.1's replaceable `PracticeSelectionPolicy` boundary — SC §9.1's *replaceable strategy*, §9.2's *initial strategy* — implemented as code (MVP §7). The **Practice Selection Policy** is the component behind that boundary (MVP §3); this file states the rules of the strategy it runs, and `select-practice.ts` is the strategy's code.

**What this file is.** Under this strategy, what the Practice Selection Policy reads of a pilot, and how it draws a flight's aim, Collins concept and simulated client's name and fills the Practice Brief. The weights and numbers are in the *Parameters* table below, as SC §22 asks (*exact selection percentages*).

**Who receives it.** `select-practice.ts` implements it. `practice-brief.schema.ts` holds the shape of what it writes. `select-practice.test.ts` checks the code against these rules.

**What it leaves to other artifacts.**

- The **shape** of a Practice Brief is the Practice Brief schema's.
- How a flight's Collins concept becomes a bundle is the Collins grounding policy's (CG-01 to CG-11).
- What a pilot's last industry, form and structure must differ from is the Variation Policy's (`variation-policy.md`).
- Who receives the Brief, and which of its fields they receive, is for the Role Input Contracts (SC §6.9).

**Citation convention.** `PC` is the Product Constitution, `SC` the System Constitution, `MVP` the MVP Definition. **Force** is the force the source clause carries; *own* marks a rule no source clause states, at the force this strategy gives it.

---

## Part 1. The rules

| ID | Rule | Force | Read from |
|---|---|---|---|
| PS-01 | Practice selection is code, behind a replaceable boundary. Changing how it selects leaves the Package Designer's and the Runtime's contracts unchanged. | MUST (SC §9.1; MVP §7) | `select-practice.ts` |
| PS-02 | The policy reads which aims, Collins concepts, industries and organizational forms a pilot has met, and nothing about how the pilot performed. | MUST NOT read performance (MVP §3; SC §9.2: *avoid acting on presumed pilot weaknesses before evidence exists*) | `FlightHistoryEntry`, which has no field for it |
| PS-03 | A flight counts as met once it reached the Runtime. A package that was generated and rejected, or generated and never flown, counts for nothing. | own, MUST | the caller's history |
| PS-04 | Every flight is a conversational simulation. | own, MUST (MVP §7; PC §11.2) | `flightFormat` |
| PS-05 | The aim is one of five: Conceptual accuracy, Discrimination, Investigation, Advisory intervention craft, Adaptive response. These are the five PC §11.2 lists for a conversational simulation. Recognition and Transfer are never drawn. | own, MUST | `aim` |
| PS-06 | The aim is drawn by weighted random draw. A candidate met *n* times has weight 1 / (1 + *n*). Every candidate has a positive weight: an aim met less is more likely, no aim is certain, and none is excluded. | SHOULD (SC §9.2: coverage-aware random exploration, not pure random); supports SC §9.3 | `selectionRationale` |
| PS-07 | One Collins concept is drawn for each flight, by the same rule as PS-06, over the concepts the copy does not mark `Output` (CG-02). | own, MUST (CG-01) | `collinsRetrievalDirection.conceptId` |
| PS-08 | The same history, seed and copy give the same Brief. The seed is recorded in the Brief and is the one the case draw runs on (CG-06). | own, MUST (SC §11.4's determinism, applied here) | `collinsRetrievalDirection.seed` |
| PS-09 | The Brief's patterns to avoid are the industries, and separately the organizational forms, of the pilot's last 5 flights met. | MUST NOT reuse the same organizational pattern repeatedly (PC §19.3), applied to each of the two (VP-02) | `patternsToAvoid` |
| PS-10 | The Brief's minimum number of structural differences is 2 where the pilot has met the drawn aim before, and 0 where they have not. | own, MUST (VP-03) | `scenarioVariationConstraints` |
| PS-11 | The Brief holds the aim, the flight format, the Collins retrieval direction, the patterns to avoid, the scenario variation constraints (the simulated client's name among them) and the selection rationale. It holds no prediction of how the pilot will fail and no pilot-model hypothesis. | MUST NOT (SC §8.1) | the Brief schema, which has no such field |
| PS-12 | The selection rationale is kept in the Brief, which is the flight record's first row (MVP §5), and is not something the Package Designer depends on. | MUST NOT depend on how a Brief was selected (SC §9.1) | the Package Designer's Role Input Contract (`package-designer-input-contract.ts`) |
| PS-13 | The simulated client's name is drawn from the Variation Policy's name lists (its Part 1.3): a culture, then a first name and a family name of that culture, each by a uniform draw on the flight's seed. Nothing of the pilot's history is read for it, so the same seed gives the same name. Code writes the name into the Flight Package. | own, MUST (SC §8.1: a Brief carries scenario variation constraints) | `scenarioVariationConstraints.simulatedClientName` |

**Sources.** PS-01 is SC §9.1's Invariant. PS-02 is MVP §3, which binds the MVP's selection to read counts and never performance, and SC §9.2's last bullet. PS-05 narrows MVP §7's earlier two-step draw (format, then aim) to one format, as decided on 11 October 2026. PS-06's formula is this strategy's own; SC §9.2 states the strategy and fixes no formula. PS-08 is the determinism the Collins grounding policy requires of the bundle (CG-11), applied to the Brief. PS-09's window of 5 and PS-10's 2 are this strategy's own and have no flight behind them.

**Why the weighting is kept though history could be ignored.** PC §19.3 already requires the history input, since only past flights show which organizational patterns the pilot met. Weighting the aim and concept draws by the same history costs one count for each candidate. `select-practice.test.ts` (C9) simulates 200 pilots over 20 flights each, before any real flight, and compares the weighted draw with a uniform one: on average 3.24 of the 17 concepts are never met against 5.04, and 0.00 of the 5 aims against 0.06.

---

## Parameters

| Parameter | Value | Used by |
|---|---|---|
| Weight of a candidate met *n* times | 1 / (1 + *n*) | PS-06, PS-07 |
| Window of recent flights for patterns to avoid | 5 | PS-09 |
| Minimum structural differences, where the aim was met | 2 (`MINIMUM_STRUCTURAL_DIFFERENCES` in `variation-policy.ts`) | PS-10 |

All three are first guesses, with no flight behind them.

---

## What this version does not hold

- **Recognition (PC §9.1) as an aim.** PC §11.2 does not list it for a conversational simulation, and no flight has shown that a conversation can exercise it. Recognition evidence is absent from the MVP's flights until a second format or a changed list exists. **Transfer (PC §9.7)** is never aimed, as in MVP §9.
- **Micro-flights.** MVP §7 no longer draws a format. PC §11 keeps them as a flight family.
- **Pilot identity.** The caller supplies each pilot's history. How a pilot identifies themself is held (MVP §11).
- **Selection informed by a Pilot Model LLM.** The MVP has none (MVP §3).
- **A choice of the drawn aim's weight by performance.** PS-02 forbids it.
- **How long a flight runs.** It is not selection's: a flight ends only when the pilot ends it, and there is no turn cap (MVP §11).
