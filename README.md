# Jim Collins Flight Simulator

A design repository for the **Collins Strategic Flight Simulator** — a deliberate-practice system for developing Collins-informed strategic advisory capability through simulated "flights": bounded sessions where the pilot must personally recognize, investigate, discriminate, translate, and act on strategic situations, rather than receive answers.

It is deliberately not a Collins chatbot, course, quiz, or summarizer. Those deliver resolved content; this creates situations that require the work to be done.

## Status

**Design phase; the application's walking skeleton runs.** The artifacts here are documents, the first authored artifacts in [`src/authored/`](src/authored/), the code that runs and checks them in [`src/mechanics/`](src/mechanics/), and the application's first screen in [`src/app/`](src/app/) with its worker in [`src/worker/`](src/worker/), run on the laptop by `npm run stack -- up` (MVP §11, *The local stack*). The governing documents are implementation-neutral by design; the MVP's technology choices are recorded in [`docs/mvp.md`](docs/mvp.md) §11, and none should be made as a side effect of other work.

## The documents

**[`docs/README.md`](docs/README.md) is the index** — every document here, what it is for, when to load it, and what governs what.

## Where the work stands

**The MVP is defined, and its application is being built** (build spec [#79](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/79)): the walking skeleton runs, and no pilot can fly yet. [`docs/mvp.md`](docs/mvp.md) records it: an internal phase in which the pilots fly real generated flights and the system records them, built as a learning instrument for the design team — so the record is what is built, and every failed flight must be traceable to the component that failed. What it holds open is listed in its §9 and §11.

The first empirical question — **is scaffold weight, not merely scaffold count, recoverable from a flight record?** — has a conditional answer from two hand-run flights: yes when the scaffold is visibly marked, by nobody when it is delivered inside the simulated conversation. Stage A, the ontology-blind distinction elicitation, is parked and is not an MVP precondition.

## For agents

`CLAUDE.md` carries the operating context and the rules that bind every session. `AGENTS.md` is a symlink to it.
