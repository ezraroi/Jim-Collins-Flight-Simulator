# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring it.

## Before exploring

Read `CLAUDE.md` and `docs/README.md`.

If a document named in the index doesn't exist yet, **proceed silently**. Don't flag its absence; don't suggest creating it upfront. The `/domain-modeling` skill creates them lazily when terms or decisions actually get resolved.

## Where this repo's vocabulary lives

There is no `CONTEXT.md`. This repo's vocabulary is already governed, and lives in specific sections:

- **Product Constitution §4** — the glossary: Pilot, Flight, Scene, Cold/independent attempt, Scaffold, Arrival, Productive stopping, Conversational grounding, Advisory move, Transfer, Pilot-model hypothesis, Pilot model, Simulator.
- **System Constitution §6** — stable domain foundations, and **§8** — generated and runtime domain objects.

Product Constitution §4 is the source. Any list of terms elsewhere in this repository is a pointer to it, never a replacement.

## Flag conflicts

If your output contradicts an existing DecisionRecord, surface it explicitly rather than silently overriding:

> _Contradicts the DecisionRecord on evaluator disagreement (…) — but worth reopening because…_

The same applies, with more force, to the governing documents — the index carries their authority order. If your work requires contradicting a governing document, that is a DecisionRecord, not an edit.
