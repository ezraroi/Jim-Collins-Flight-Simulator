# Jim Collins Flight Simulator

A design repository for the **Collins Strategic Flight Simulator** — a deliberate-practice system for developing Collins-informed strategic advisory capability through simulated "flights": bounded sessions where the pilot must personally recognize, investigate, discriminate, translate, and act on strategic situations, rather than receive answers.

It is deliberately not a Collins chatbot, course, quiz, or summarizer. Those deliver resolved content; this creates situations that require the work to be done.

## Status

**Design phase. No code.** The artifacts here are documents, and the governing ones are implementation-neutral by design — no language, model, framework, database, interface, or deployment topology has been selected, and none should be chosen as a side effect of other work.

## The documents

**[`docs/README.md`](docs/README.md) is the index** — every document here, what it is for, when to load it, and what governs what.

## Where the work stands

The next step is **Stage A: ontology-blind distinction elicitation** — eliciting what materially separates a stronger strategic response from a weaker one, from readers who have not been shown the design team's capability labels, before any construct is named. A decision gate follows before any full capability probe.

Two independent reviews converge on the first empirical question worth answering: **is scaffold weight — not merely scaffold count — recoverable from a flight record?** If an arrival the pilot earned and an arrival the system handed them read identically in the transcript, the evidence model needs rethinking before anything is built on it. It is answerable by hand, in a handful of sessions, with no code.

## For agents

`CLAUDE.md` carries the operating context and the rules that bind every session. `AGENTS.md` is a symlink to it.
