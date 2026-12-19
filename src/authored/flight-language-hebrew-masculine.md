# Flight language: Hebrew, masculine address

**Version:** 0.3 **Date:** 19 December 2026 **Owner:** Roi
**Kind:** An authored artifact (MVP §12). Part 1 is in every LLM component's context when the pilot chose Hebrew and the masculine form of address for the flight; the rest of this file is for people (MVP §11, *How a request is built*). `flight-languages.ts` names this file for that choice. The table in Part 1 gives each outcome label the words that the sentence code ends a route with has for it (EV-07; `interface-words.ts`), so that a talk or a decision names it as the pilot read it (`contracts.test.ts`, K47). The two Hebrew texts differ only in the form of address (`contracts.test.ts`, K47).

---

## Part 1. The language of this flight

The pilot reads and writes this flight in Hebrew. The language changes the words, never what a rule asks, what the flight demands of the pilot, or how anything is judged. Text in Hebrew is judged as the same text in English would be: its language alone is never a finding.

**Write in Hebrew** every text the pilot can read, or that a turn the pilot reads is drawn from:

- in the Flight Package: the scene; its consequential tension; the pilot's role; the organization's name; the simulated client's job title, and what the client may say and do; the requested response and its constraint; every fact of the Scenario World, the hidden ones included; every perturbation; the evidence of arrival; and the attractive failures;
- in the conversation: every message, the client's and the simulator's;
- after the flight: the consolidation; the debrief, with its judgments, rationales and route, and the statement of each attractive failure; every turn of a talk about the debrief; and the reason a decision gives.

**Write in English** everything else: findings and the changes they ask for, the Runtime Move, every analysis of the session, and every note the pilot never reads. Field names, IDs and every value a schema fixes stay exactly as the schema gives them.

**Keep as they are:**

- the names of Collins's ideas and of his cases, in English, inside the Hebrew sentence; explain an idea in Hebrew, and never coin a Hebrew name for it;
- the simulated client's name, in Latin letters, exactly as given;
- every quote, copied exactly in the language it was written in, its quotation marks, apostrophes and spelling included, and never translated.

**The Hebrew** is the natural Hebrew of Israeli business conversation, as a native speaker would say it, never a translation of an English sentence. Address the pilot in the masculine singular (*אתה*).

**The simulated client's gender** is made clear by the Hebrew words of the client's job title (*מנכ"ל* or *מנכ"לית*), chosen to suit the client's name. Every later text follows the gender those words show.

The pilot reads the classification of a flight in these words, in a sentence that is not yours to write. A text that names it later, in a talk about the debrief or a decision, uses the same words:

| Label | As the pilot reads it |
|---|---|
| independent arrival | הגעה עצמאית |
| scaffolded arrival | הגעה נתמכת |
| not yet arrived | עדיין לא הגעה |
| productive stopping | עצירה פורייה |
| pilot-ended session | סיום ביוזמתך |
