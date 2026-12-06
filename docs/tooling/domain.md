# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring it. This repo is **single-context**: one glossary for the whole application, and no `GLOSSARY-MAP.md`.

## Before exploring, read these

- **`CLAUDE.md`** and **`docs/README.md`**.
- **The glossary.** `GLOSSARY.md` at the repo root does not exist yet. Until it does, the vocabulary lives in **Product Constitution §4** (the glossary) and **System Constitution §6** and **§8** (the domain objects), and nothing creates `GLOSSARY.md` before its own ticket on the MVP map moves the definitions there.
- **`docs/adr/`** — the code's architecture decisions, recorded by `/domain-modeling` in the skill's own format. Read those that touch the area you're about to work in.
- **`docs/decisions/`** — the DecisionRecords (System Constitution §19.7): every change to governance or to a domain definition. Read those that touch the area too. They are decided jointly with Roi and never written by a skill; the index says what each one decided.

If a file named here doesn't exist, **proceed silently**. Don't flag its absence.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term exactly as the glossary defines it. Don't drift to synonyms.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag conflicts

If your output contradicts an ADR or a DecisionRecord, surface it explicitly rather than silently overriding:

> _Contradicts the DecisionRecord on evaluator disagreement (…) — but worth reopening because…_

The same applies, with more force, to the governing documents — the index carries their authority order. If your work requires contradicting a governing document, that is a DecisionRecord, not an edit.
