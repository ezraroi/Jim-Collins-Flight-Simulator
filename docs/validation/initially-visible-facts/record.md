# Initially visible facts — the trial on #167

**Question:** Does the scene tell every fact the Package Designer marks *initially visible*, once its texts say that a fact is initially visible when the scene tells it?

**Run:** 27 December 2026, on [#167](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/167), on the Claude subscription. **Versions:** Package Designer Role Contract 0.16, Runtime Role Contract 0.15, scenario grammar 0.9, Flight Package schema 0.16, Designer Output schema 0.9.

## How it was measured

- **Twenty new openings**, each a Flight Package the Package Quality Gate approved and the client's first message for it, made by the application's own code from newly drawn Practice Briefs, for pilots with no earlier flight. No text of a flown flight is among them.
- **Two blind readings.** Each reader was four fresh agents with five openings each, given the openings, the packages, the questions and [the first-package trial's reading instructions](../first-package-approval/how-to-read.md), and not told of the change. They may have had the repository's instructions for agents in context, so they were not fully cold.
- **The pass rule was fixed with Roi before the run**, on the first reader's answers.

## Results

| Condition | Pass | First reader | Second reader | The measure before (#159) |
|---|---|---|---|---|
| A gap that would change the pilot's advice | at most 3 of 20 | 3 | 3 | 5 of 10, counting only missing parts of visible facts |
| The scene quotes the client | at most 4 of 20 | 2 | 2 | 2 of 10 |
| The client's first message retells the scene | at most 2 of 20 | 2 | 4 | 1 of 10 |
| The package has a serious flaw | at most 2 of 20 | 1 | 1 | 1 of 10 |

**It passes, with two conditions at their limit.**

- **No opening lacks a part of an initially visible fact that would change the advice**, for either reader.
- **The three gaps are of the other kind**: a rival reading rests on facts the scene does not tell, all of them revealable, and a pilot could not hold it from the scene.
- **How the first condition was read was settled after the run.** The first reader found two more rival readings that rest on an untold fact and that a pilot could still hold from the scene. The pass rule did not say whether these count. Roi decided on 27 December 2026 that they do not; counted, the condition would have failed with 5.
- **The Gate approved 16 of the 22 first packages it judged.** The contract's target is 8 in 10.
- **The 20 packages hold** 172 initially visible facts, 186 revealable, 35 explicitly unknown and 19 unavailable to the client. No earlier count exists to compare.

## The flights that gave no opening

The 20 openings took 31 flights. In 11, a model call and its two retries were refused: ten at the Package Designer, one at the Package Quality Gate. The Package Designer's refused outputs share one fault: `package` is not closed before `collinsResponses`, so the output is not JSON or holds `collinsResponses` inside `package`. Its first turn was refused in 51 of 79 calls.

**The new wording is not shown to cause it.** One first-turn call on each of the same 15 Practice Briefs was refused 12 times on the earlier wording (Package Designer Role Contract 0.15) and 11 times on the new. Fifteen pairs cannot show a small difference. All these calls ran on the subscription, where Claude Code returns the output; the cause is not known, and no call was made on the API to compare.

## What it does not show

- **Twenty openings are not a settled rate**, and the flights that failed are not among them.
- **The two readers disagree on retelling**: 2 and 4 of 20.
- **Every Practice Brief was for a pilot with no earlier flight**, so none asked for structural differences from an earlier package.

The runner is `trial-167.ts` at commit `3daebcc`. The openings with both readers' answers, the records and the comparison were never in git, and were deleted from Roi's laptop on 28 December 2026, so the results above can no longer be checked against them.
