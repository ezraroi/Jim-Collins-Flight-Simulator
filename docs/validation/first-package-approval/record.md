# First-package approval — the trial on #114

**Question:** Why does the Package Quality Gate send back most first packages, and what makes the Package Designer write one the Gate approves, with the package's quality kept?

**Run:** 18 December 2026, on [#114](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/114). **What was decided from it:** [DR-0024](../../decisions/0024-a-package-states-no-boundaries-of-its-own.md) and the Package Designer Role Contract, 0.12.

## How it was measured

- **The Gate's verdict on the first package** of each Practice Brief: the live Gate, except that the last four designs below had no runtime boundaries, so no RB-07, and quotes were compared without the spacing of JSON punctuation.
- **Serious flaws, by blind reading.** Fresh agent readers got [the reading instructions](how-to-read.md) and unlabelled packages, versions mixed. They had the repository's instructions for agents in context, so they were not fully cold.
- **Twenty Practice Briefs.** Ten for development, five of them from recorded flights. Ten held back, used once, on a design and a pass rule fixed before the run.

## Results

| Design | Practice Briefs | Approved first time | Packages with a serious flaw | Mean score, 1 to 5 |
|---|---|---|---|---|
| The live packages | 5 recorded | 0 of 5 (contract 0.11, five new flights) | 4 of 5 | 3.4 |
| Facts written first, and the think line | 10 development | 1 of 10 | 9 of 10 | 4.0 |
| Original order, and the think line | 10 development | 1 of 10 | 3 of 10 | 4.1 |
| The same, facts named by every perturbation, no boundaries (0.11.4) | 10 development | 8 of 10 | 0 of 10 | 3.9 |
| **The design adopted (0.11.7), `medium`** | **10 held back** | **8 of 10** | **3 of 10** | 3.4 |
| **The design adopted (0.11.7), `high`** | **9 of the 10 held back** | **7 of 9** | **1 of 9** | 3.9 |

The tenth at `high` gave no package: its first turn reached the maximum output length of 32,000 twice, and the trial's spending limit stopped a third try. The pass rule fixed beforehand, 9 of 10 approved and at most 1 of 10 with a serious flaw, **was not met**.

## What it shows, and what it does not

- **The Gate agrees with itself 7 times in 10.** Ten packages were judged again unchanged; seven got the same verdict. Its approval rate alone cannot say how good the Package Designer is, so the contract states two targets.
- **The Gate misses some flaws.** At `medium` it sent back two of the three packages readers found seriously flawed and approved the third. At `high` it sent back the one.
- **The think line works only as the last line.** With sentences after it, no first turn thought.
- **Writing the facts first made packages worse**, and was dropped.
- **Runtime boundaries.** A reading of 17 recorded boundaries found 4 that protected something, 3 distinct things, and nearly all the others in conflict with their own package.
- **Ten packages cannot tell 80% from 90%.** The development briefs shaped the design, so their results are no evidence for it.
- **High effort makes the wait longer.** The model calls of one preparation, the Gate's among them, took 2 to 3 minutes at `medium`, and 4.7 to 6.4 at `high`, where 7 of 9 passed 5 minutes.
- **What still fails** is mostly a sentence outside the facts that contradicts one, usually a date.
- **The design built differs from the one tried in two ways**: the maximum output length is 50,000, where the trial's was 32,000 and one package in ten did not fit, and the Runtime's RC-22, which stands in for the boundaries, was in no flight of the trial.

## Two trial packages in a real flight record

Two approved packages of the `high` run were loaded into the first pilot's flight record on the local stack, on 18 December 2026, as flights `7cfa276b` and `20da1202`, so that the pilot flies them instead of waiting for new ones (decided with Roi). Our own code wrote their events from the replies the trial kept, with no model call. Five things in those two records differ from a flight prepared as usual:

- **The Practice Briefs were drawn from the coding agent's flights.** Their patterns to avoid and their selection rationale count four flights met; the first pilot had met none. Neither brief asked for structural differences from an earlier package.
- **The model calls carry the time of the replay, and a sentence about the trial in place of a request ID.** Their usage is the trial's.
- **The Package Designer ran at `high`**, set by the trial's runner, while the header of the contract they are stamped with, 0.11.7, says `medium`. That version is only on the trial's branch.
- **A first Gate reply that code refused, one in each, is left out.** It is in the trial's raw results.
- **The wait before each flight is the replay's**, so it says nothing about how long preparation takes.

## The first flight the application prepared under this design

Flight `d14893dd`, on 19 December 2026, after the first pilot had flown the two above. The Package Designer Role Contract was 0.12, at `high`. The Gate approved the first package, with no call retried. The flight was ready 6 minutes 34 seconds after the request, past the 5 minutes the Package Designer Role Contract names. One flight is one sample: it adds no approval rate.

The trial's code and raw results are on the local branch `114-trial-whole-kinds`, which is not for merging.
