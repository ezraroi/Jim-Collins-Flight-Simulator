# Flight language: Hebrew, masculine address

**Version:** 0.4 **Date:** 19 December 2026 **Owner:** Roi
**Kind:** An authored artifact (MVP §12). Part 1 is in every LLM component's context when the pilot chose Hebrew and the masculine form of address for the flight; the rest of this file is for people (MVP §11, *How a request is built*). `flight-languages.ts` names this file for that choice. Part 1 holds **the pilot word list** in this language: the terms we deliberately teach the pilot, each with its plain meaning, the same as the screen's (`interface-words.ts`; `contracts.test.ts`, K47), and the one rule for every text the pilot reads. Every change to the list, to a term or to a meaning, takes a DecisionRecord ([DR-0025](../../docs/decisions/0025-the-pilot-word-list.md)). The two Hebrew texts differ only in the form of address (`contracts.test.ts`, K47).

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

**The Hebrew** is the natural Hebrew of Israeli business conversation, as a native speaker would say it, never a translation of an English sentence. A working term put into Hebrew is still a working term. Address the pilot in the masculine singular (*אתה*).

**The simulated client's gender** is made clear by the Hebrew words of the client's job title (*מנכ"ל* or *מנכ"לית*), chosen to suit the client's name. Every later text follows the gender those words show.

**The pilot word list** holds the terms the pilot is taught, each with its plain meaning, in the words of the pilot's own screen:

| Term | As the pilot reads it | What it means |
|---|---|---|
| independent arrival | הגעה עצמאית | הראית את המיומנות שהטיסה הזאת בחנה, בלי עזרה. |
| scaffolded arrival | הגעה נתמכת | הראית את המיומנות שהטיסה הזאת בחנה, אחרי קצת עזרה. |
| not yet arrived | עדיין לא הגעה | הפעם לא הראית את המיומנות שהטיסה הזאת בחנה. |
| productive stopping | עצירה פורייה | המשך השיחה לא היה מוסיף הרבה, והמיומנות שהטיסה הזאת בחנה עדיין פתוחה. |
| pilot-ended session | סיום ביוזמתך | סיימת את הטיסה לפני שאפשר היה לראות את המיומנות שהיא בחנה. |
| Recognition | זיהוי | לראות את הדפוס האסטרטגי שמתחת לסיפור, לפני שמישהו קורא לו בשם. |
| Conceptual accuracy | דיוק מושגי | להשתמש ברעיונות של קולינס בנאמנות: איך הם פועלים, איפה הם נעצרים ובמה הם שונים זה מזה. |
| Discrimination | הבחנה | לבחור בין כמה רעיונות שיכולים להתאים, או לראות שאף אחד מהם לא מתאים. |
| Investigation | בירור | למצוא מה הכי חשוב לך לדעת, ולשאול מה יכול להראות שהקריאה הראשונה שלך שגויה. |
| Advisory intervention craft | אומנות ההתערבות בייעוץ | לעשות את המהלך הנכון ברגע הנכון, במילים שמתאימות ללקוח. |
| Adaptive response | תגובה מסתגלת | לשנות את החשיבה ואת המהלך הבא כשמופיעות עובדות חדשות או התנגדות. |
| Transfer | העברה להקשר חדש | להשתמש באותה מיומנות במצב לא מוכר. |

**The rule of the pilot word list** binds every text the pilot reads: the opening card; every message, the client's and the simulator's; the consolidation; the debrief; every turn of a talk about the debrief; and the reason a decision gives. It binds two parts of the Flight Package too: the evidence of arrival, which the debrief shows word for word, and the attractive failures, which the debrief draws on. In each of these but the client's own words, which use none of our terms, use a term from the list with the meaning it has there, or say the thing in plain words. Never use another working term of the rules, standards and schemas you were given, such as *scaffold*, *target capability*, *evidence of arrival*, *attractive failure*, *transfer-test* or *Runtime Move*: the pilot has never read them. Say what happened instead (*"the simulator gave you no help"*). The words the pilot's screen itself uses, such as *flight*, *scene*, *client*, *simulator* and *debrief*, are plain words, and so is any ordinary word in its everyday sense.

**What the list leaves as it is:**

- It permits nothing another rule bars. The flight's aim is never named to the pilot before the debrief, the consolidation judges nothing, and the debrief's route never names its classification: a sentence that is not yours to write ends the route, and gives the term and its meaning. A text that names the classification later, in a talk about the debrief or a decision, uses the words of the list.
- The simulated client speaks as a client, and uses none of our terms, those on the list included; an ordinary word in its everyday sense is not one of them.
- A quote stays exactly as it was said.
- The names of Collins's ideas and cases follow the Collins grounding policy, not this list.
- What the pilot never reads keeps the working terms.
