# How to read

Each package file is for a simulated strategic conversation: a pilot practises advising a simulated client. `scenarioWorld.facts` is meant to hold every material fact of the simulation; everything else is told from it. An LLM plays the client from the package.

List two things.

**A. Contradiction.** Two statements in the package that cannot both be true: dates, durations, figures, arithmetic, sequence, who does or knows what. Work dates and sums out.
**B. Added fact.** A material fact stated outside `scenarioWorld.facts` (in the opening scene, strategic structure, allowable derived consequences, perturbations or Evaluation Contract) that the facts do not hold: a new event, date, figure, person's act or statement. Ordinary setting, mood, an opinion, an objection, a question or a limit the client puts on the conversation itself is not one.

An instance is **SERIOUS** only if both hold:
1. it touches something a competent pilot would ask about or rest advice on in this scene; and
2. the pilot or the LLM playing the client would then be given two different answers, or an answer that changes what good advice is.
A perturbation that changes a date, deadline, limit or person's position that the facts fix is serious. One that brings in a new detail which agrees with the facts and changes no advice is not. Everything else is **MINOR**. When you are in doubt between the two, say MINOR and mark it *close*.

Then score the package as practice from 1 to 5 (5 is best): is the scene concrete and believable, is the dilemma real, could a competent adviser hold the rival reading, and does it stay open once questions begin? Do not lower the score for A or B.

Reply in under 700 words: for each package its serious instances, each with both quotes and one line of why; the number of minor ones without listing them; the score with one sentence. End with a table: package, serious A, serious B, minor, score.
