# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring it.

## Before exploring, read these

- **`CLAUDE.md`** at the repo root — authority order, system spine, invariants, live tensions.
- **The governing documents** in `docs/`, loaded per the authority table in `CLAUDE.md`. Load what the concern needs, not all of them.
- **`docs/adr/`** — read ADRs that touch the area you're about to work in.

If any of these don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## Where this repo's vocabulary lives

There is no `CONTEXT.md`. This repo's vocabulary is already governed, and lives in:

- **Product Definition §4** (`docs/product-definition.md`) — glossary: Flight, Scene, Cold/independent attempt, Scaffold, Arrival, Productive stopping, Conversational grounding, Advisory move, Transfer, Medison-shaped simulation, Learner-model hypothesis.
- **System Constitution §6** (`docs/system-constitution.md`) — stable domain foundations, and **§8** — generated and runtime domain objects.

Use those terms exactly. Vocabulary is architecture here: never leave two names for one concept alive. If the concept you need isn't in the governing documents yet, that's a signal — either you're inventing language the project doesn't use (reconsider) or there's a real gap (say so; don't quietly coin a term).

## ADRs are this repo's DecisionRecords

Constitution §19.7 requires a **`DecisionRecord`** — "concise rationale and consequences for a change to governance or domain definitions." In this repo, `docs/adr/` **is** where DecisionRecords live. One concept, one name, one place.

This matters beyond filing: Constitution §5.5 and Capability Model Design Foundation §14.2 both route change *through* a Decision Record. Amending the Product Definition, combining or splitting one of its seven capabilities, or changing a governing decision requires one. An ADR here is not documentation of a change — it is part of how the change is authorized.

Constitution §19.7 also requires a **`ValidationRegister`** — open hypotheses, experiments, test cases, results, failures, confidence, and next action. That is a different artifact and lives in **`docs/validation-register.md`**. It tracks what is *not yet settled*; `docs/adr/` records what *changed*. An item that resolves in a way that changes governance produces an ADR, and the register entry points at it.

Cite register items by their prefixed ID (`PD-OQ-10`, `SC-OQ-15`, `CM-H-03`, `BST-G-05`) in issues, ADRs, and commits — the source documents collide on bare `OQ-nn`.

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (…) — but worth reopening because…_

The same applies, with more force, to the governing documents: a lower artifact may specialize what sits above it, never weaken or contradict it (Constitution §7.1). If your work requires contradicting a governing document, that is a Decision Record, not an edit.

## File structure

Single-context repo:

```
/
├── CLAUDE.md
├── docs/
│   ├── adr/
│   │   └── 0001-….md
│   ├── agents/
│   └── <governing documents>
```
