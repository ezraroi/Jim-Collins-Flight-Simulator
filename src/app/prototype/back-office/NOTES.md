# PROTOTYPE — throwaway (#102)

Question: how does the design team get from the list of flights, to one flight, to exactly what was sent to whom, without feeling buried?

Three variants on `/prototype/back-office`, switched by `?variant=A|B|C`. Run: `npm run prototype` (port 3100).
Data: `prototype-data/`, exported by `prototype-export.ts` from a copy of the local database. Git ignores it and it must never be committed: the repository is public.

## Brief shared by the three variants

**Who uses it.** Roi, who designs the product and does not read code, and who wants to learn how the system behaves from real flights: "see how the system did, what was sent to who exactly". He asked for something very easy to use and light, although there is a lot of metadata. Detail opens only when he wants it.

**Words.** Pilot (who flies), flight, client (the simulated person), simulator, Runtime (the model that speaks as both), Package Designer, Package Quality Gate, Consolidator, Evaluator, Session Analyzer, Flight Package, debrief, note. Show a step in plain words ("The Evaluator wrote the debrief"), never as a raw key or raw JSON by default; raw JSON may be one click deeper.

**A flight's life.** request → practice brief → bundle (Collins material) → Package Designer (2 turns) → code checks → Package Quality Gate → verdict → (sent back: the next package) → package flown → scene shown → Runtime turns and pilot messages → end flight → Consolidator, Evaluator, Session Analyzer → debrief shown → disputes and feedback → debrief closed. A model call that is refused is tried again: same attempt and turn, next `retry`.

**Every variant must let him do all of these:**
1. See the list of flights: pilot, when, aim, the simulated client, where it stands, what went wrong (refused, failed), disputes. An active flight is clearly marked "Active".
2. An active flight's contents stay closed behind a short explanation and a deliberate "Open anyway".
3. Open a finished flight and understand within seconds what happened and where it went wrong.
4. From any model call, see who was called, on which model and effort, the outcome, how long and how many tokens, **exactly what was sent** (each context part with its size, readable, and the conversation as real turns) and what came back. Contexts run to 300 KB, mostly the same from one Runtime turn to the next: make it easy to see what is new in this call against the previous call of the same component, and keep the repeated parts folded.
5. For a Runtime turn, see its hidden Move (voice, behavior, scaffold and its reason, revealed facts) beside the words the pilot saw.
6. See flags: refused outputs with their reasons, undeclared help, dropped declarations, package problems, disputes.
7. Add a note to the flight or to one step (kept in React state only), and see where notes are.
8. See simple counts across flights: each component's outputs refused at the first attempt, and waits, each linking to the flights behind it. Work them out from the list and the flights' files. Never say whether a number is good or bad.

The back office shows what the record holds and makes no judgment of its own: no scores, no AI summaries, no red/green grading of the pilot.

**Rules for building.** Touch only your own `variant-x/` folder. Import from `../data` and `@/components/ui/*` (button, dialog, input), and Tailwind with the tokens in `src/app/globals.css`. Use only the Tailwind colours, shadows and radii that file defines. Install nothing. No tests, no commits, no database. Never copy text from `prototype-data/` into a source file: the repository is public. Look at the real shapes in `prototype-data/` with small scripts that print structure, since the files are 5 MB. Type loosely (`any` is fine). Text may be Hebrew or English: use `dir="auto"` on recorded text. Leave room at the bottom for the floating switcher, and do not use the left and right arrow keys. Keep which flight and step is open in React state. Desktop only, about 1440 px wide, and it must not scroll sideways.

**The dev server already runs** at http://localhost:3100/prototype/back-office?variant=X and reloads as you save. Do not start or stop it, and do not run `next build`. Check your work with `npx tsc --noEmit -p . | grep variant-x` and with a headless Playwright script kept outside the repository (`@playwright/test` is installed; take screenshots and look at them). Walk the eight things above on a flight of Roi's and on one of the coding agent's, and fix what is confusing.
