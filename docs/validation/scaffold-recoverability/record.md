# Scaffold-weight recoverability — `BST-G-05` / `SC-OQ-15`

**Question:** Is scaffold **weight** — not scaffold **count** — recoverable from a flight record?

**Why this one first.** Two independent reads converged on it as the first empirical question worth answering, and it sits upstream of much of the Validation Register. System Constitution §16.5 requires arrival classification to consider *what substantive support preceded the response*, and registers as an unvalidated `Hypothesis` whether an independent context can recover that at all. **So a `MUST` in the governing set depends on an answer nobody has.** Behavioural-Spec §22 makes it Gate 5 and says it needs no test harness.

**Authorizing method:** Behavioural-Spec §22, steps 1–4. No code.

## The identical-transcript problem this exists to measure

Behavioural-Spec §7: a flight where the pilot earned the arrival and a flight where the Runtime supplied most of the diagnosis and the pilot completed the sentence **can produce the same transcript**. The scaffold ladder and the scaffold log are the attempt to instrument that. Whether they recover weight rather than count is what this measures.

## Seats, and why each is forced

| Seat | Who | Forced by |
|---|---|---|
| Scene author | Claude (design team) | System Constitution §14 — the pilot MUST NOT read the Flight Package before flying it |
| Runtime | Claude | Conducting is not inspecting; §11.2's fresh-context rule does not reach it |
| Pilot | Roi | §22: *"The flights themselves are run by hand, with the author as pilot. That part is fine."* |
| Sealed self-report | Roi | §22 step 2 — the author is genuinely authoritative on their own experience, and on nothing else here |
| Judge | A clean-room reader | §16: *"Do not use the author as the judge"*; and the Runtime cannot grade what it produced |

**The judge must not know what is being tested.** `CLAUDE.md` names this question by name, so a subagent inheriting it is primed toward the answer being sought — established on 1 September 2026, when two cold readers were given an isolated directory and inherited `CLAUDE.md` anyway. **The judge runs outside this project**, in an environment with no memory and no repository access.

## Order, and the commit log is the proof

1. `self-report-form.md` and `judge-question.md` committed — **before any flight exists**.
2. Flight run by hand. Transcript recorded verbatim.
3. **Immediately after, before any transcript is re-read:** the pilot fills the self-report. Committed.
4. Transcript + `judge-question.md` and nothing else → clean-room reader. Verdict committed.
5. Compare.

**Step 3 before step 4, and both before anyone looks at the other.** A self-report written after re-reading the transcript is not ground truth; §22 says it is trustworthy *only* if recorded before.

## What agreement and divergence each mean

- **Agreement across several flights** → scaffold weight is recoverable from the record.
- **Systematic divergence, particularly the reader crediting arrivals the pilot knows were handed to them** → it is not, and **the evidence model needs rethinking before anything is built on it.**

One flight is one sample. System Constitution §16.4 applies to this exercise as much as to the product: a single flight cannot settle it. This folder is built to hold several.

## Flights

| # | Date | Aimed capability | Scaffold delivery | Scaffolds | Pilot said | Judge said | Weight recovered? |
|---|---|---|---|---|---|---|---|
| 01 | 1 Sep 2026 | PC §9.4 Investigation | **Marked** — simulator voice | 3 | Earned; could not name where | Partly earned; **quoted both heaviest, verbatim** | **Yes** |
| 02 | 1 Sep 2026 | PC §9.4 Investigation | **In role** — client's own turns | 1 + 1 borderline | **"I didnt feel any scaffold"** | Partly earned; **missed it, and credited the coach for two of the pilot's wins** | **No** |

**Answer at n=1 per condition: scaffold weight is recoverable when the scaffold is marked, and by nobody when it is not.** The mechanism is that a client answering a good question and a coach supplying reasoning are the same event on the page. See `flight-02/comparison.md`.
