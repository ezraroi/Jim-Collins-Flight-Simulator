# What the prototype settled

Throwaway: never merged. Decided jointly with Roi on 2 January 2027. `python3 build.py <out.html>` builds the page.

**The question.** How should the back office show what the Session Analyzer said about a finished flight, why, and on what basis?

**Decided**

1. The reading has one purpose: understanding how the product works, learning from the flight, and checking the analysis, together.
2. The analysis is a third view of a flight, beside the map and the conversation. A flight that has ended and has an analysis opens on it; any other flight opens on the map.
3. Layout B: the analysis on the left, the whole conversation on the right. Picking an entry moves the conversation to the quote it rests on.
4. The left side has two levels. **The whole flight** comes first: counts made by code, whether the Session Analyzer and the Evaluator agree on undeclared help, the interpretations, the observations, and, folded, what the flight cannot show and the tests for a later flight. **Single turns** come second, each closed until picked, with the findings about the Runtime first: undeclared help, help that went past or fell short of its rung, and the fact findings. Code orders them by kind, so the back office still judges nothing.
5. Beside a judgment on one turn stand what the Runtime declared, its reason included, and whether the Evaluator found undeclared help there. The rest of the Evaluation Report stays out of this view.
6. The Session Analyzer writes a short reason for the three judgments that have none today: the weighing and kind of a declared scaffold, a detected help, and whether a given fact's reveal condition was met. This changes its Role Contract and its output schema. An older analysis shows "No reason recorded". The view calls it the Session Analyzer's stated reason, never proof of how it got there.
7. A note can be written on one judgment, which extends what a note may be on in the flight record.
8. The Session Analyzer writes no summary of the flight for now.

**Not decided here:** the wording of the new rule in the Role Contract, and the shape of the key that names one judgment in a note.
