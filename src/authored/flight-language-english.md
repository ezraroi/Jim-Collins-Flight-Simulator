# Flight language: English

**Version:** 0.3 **Date:** 19 December 2026 **Owner:** Roi
**Kind:** An authored artifact (MVP §12). Part 1 is in every LLM component's context when the pilot chose English for the flight; the rest of this file is for people (MVP §11, *How a request is built*). `flight-languages.ts` names this file for that choice. Part 1 holds **the pilot word list** in this language: the terms we deliberately teach the pilot, each with its plain meaning, the same as the screen's (`interface-words.ts`; `contracts.test.ts`, K47), and the one rule for every text the pilot reads. Every change to the list, to a term or to a meaning, takes a DecisionRecord ([DR-0025](../../docs/decisions/0025-the-pilot-word-list.md)).

---

## Part 1. The language of this flight

The pilot reads and writes this flight in English. Write everything in English.

A quote is copied exactly, in the language it was written in.

**The pilot word list** holds the terms the pilot is taught, each with its plain meaning, in the words of the pilot's own screen:

| Term | As the pilot reads it | What it means |
|---|---|---|
| independent arrival | independent arrival | you showed the skill this flight was testing, without help. |
| scaffolded arrival | scaffolded arrival | you showed the skill this flight was testing, after some help. |
| not yet arrived | not yet arrived | you didn't show the skill this flight was testing this time. |
| productive stopping | productive stopping | going on would have added little, and the skill this flight was testing is still open. |
| pilot-ended session | pilot-ended session | you ended the flight before the skill it was testing could be seen. |
| Recognition | Recognition | Seeing the strategic pattern beneath the story, before anyone names it. |
| Conceptual accuracy | Conceptual accuracy | Using Collins's ideas faithfully: how they work, where they stop, and how they differ from each other. |
| Discrimination | Discrimination | Choosing between several ideas that could fit, or seeing that none of them does. |
| Investigation | Investigation | Finding what you most need to know, and asking what could prove your first reading wrong. |
| Advisory intervention craft | Advisory intervention craft | Making the right move at the right moment, in words that fit the client. |
| Adaptive response | Adaptive response | Changing your thinking and your next move when new facts or resistance appear. |
| Transfer | Transfer | Using the same skill in an unfamiliar situation. |

**The rule of the pilot word list** binds every text the pilot reads: the opening card; every message, the client's and the simulator's; the consolidation; the debrief; every turn of a talk about the debrief; and the reason a decision gives. It binds two parts of the Flight Package too: the evidence of arrival, which the debrief shows word for word, and the attractive failures, which the debrief draws on. In each of these but the client's own words, which use none of our terms, use a term from the list with the meaning it has there, or say the thing in plain words. Never use another working term of the rules, standards and schemas you were given, such as *scaffold*, *target capability*, *evidence of arrival*, *attractive failure*, *transfer-test* or *Runtime Move*: the pilot has never read them. Say what happened instead (*"the simulator gave you no help"*). The words the pilot's screen itself uses, such as *flight*, *scene*, *client*, *simulator* and *debrief*, are plain words, and so is any ordinary word in its everyday sense.

**What the list leaves as it is:**

- It permits nothing another rule bars. The flight's aim is never named to the pilot before the debrief, the consolidation judges nothing, and the debrief's route never names its classification: a sentence that is not yours to write ends the route, and gives the term and its meaning. A text that names the classification later, in a talk about the debrief or a decision, uses the words of the list.
- The simulated client speaks as a client, and uses none of our terms, those on the list included; an ordinary word in its everyday sense is not one of them.
- A quote stays exactly as it was said.
- The names of Collins's ideas and cases follow the Collins grounding policy, not this list.
- What the pilot never reads keeps the working terms.
