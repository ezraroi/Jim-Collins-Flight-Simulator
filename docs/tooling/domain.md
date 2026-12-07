# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring it. This repo is **single-context**: one glossary for the whole application, and no `GLOSSARY-MAP.md`.

## Before exploring, read these

- **`CLAUDE.md`** and **`docs/README.md`**.
- **`GLOSSARY.md`** at the repo root: each term the governing documents, the authored artifacts and the code use, once — a document's own definition quoted with its source, or the glossary's own definition where no document defines it.
- **`docs/adr/`** and **`docs/decisions/`** — the code's architecture decisions and the DecisionRecords. Read those that touch the area you're about to work in; `docs/adr/README.md` says which kind of decision goes where, and the index says what each DecisionRecord decided.

If a file named here doesn't exist, **proceed silently**. Don't flag its absence.

## Use the project's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term exactly as it is defined. Don't drift to synonyms.

If the concept you need isn't defined yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

A definition the glossary quotes is changed only in the document that states it, under that document's own rules, and the quote follows. A change to what one of the glossary's own terms means, where a governing document, the MVP Definition or an authored artifact uses that term, takes a DecisionRecord decided with Roi; adding a term, or rewording one of its own without changing its meaning, a skill may do in session. (`docs/adr/README.md`)

## Flag conflicts

If your output contradicts an ADR or a DecisionRecord, surface it explicitly rather than silently overriding:

> _Contradicts the DecisionRecord on evaluator disagreement (…) — but worth reopening because…_

The same applies, with more force, to the governing documents — the index carries their authority order. If your work requires contradicting a governing document, that is a DecisionRecord, not an edit.
