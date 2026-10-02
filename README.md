# Jim Collins Flight Simulator

A design repository for the **Collins Strategic Flight Simulator** — a deliberate-practice system for developing Collins-informed strategic advisory capability through simulated "flights": bounded sessions where the pilot must personally recognize, investigate, discriminate, translate, and act on strategic situations, rather than receive answers.

It is deliberately not a Collins chatbot, course, quiz, or summarizer. Those deliver resolved content; this creates situations that require the work to be done.

## Status

**Design phase. No code.** The artifacts here are documents, and the governing ones are implementation-neutral by design — no language, model, framework, database, interface, or deployment topology has been selected, and none should be chosen as a side effect of other work.

## The documents

**[`docs/README.md`](docs/README.md) is the index** — every document here, what it is for, when to load it, and what governs what.

## Where the work stands

**The MVP is defined, and nothing is built.** [`docs/mvp.md`](docs/mvp.md) records it: an internal phase in which the pilots fly real generated flights and the system records them, built as a learning instrument for the design team — so the record is what is built, and every failed flight must be traceable to the component that failed. What it holds open, including the technology choice, is listed in its §9.

The first empirical question — **is scaffold weight, not merely scaffold count, recoverable from a flight record?** — has a conditional answer from two hand-run flights: yes when the scaffold is visibly marked, by nobody when it is delivered inside the simulated conversation. Stage A, the ontology-blind distinction elicitation, is parked and is not an MVP precondition.

## For agents

`CLAUDE.md` carries the operating context and the rules that bind every session. `AGENTS.md` is a symlink to it.
