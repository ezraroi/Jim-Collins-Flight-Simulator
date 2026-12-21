# DR-0026 — The design-team read is routine, and reads a flight's whole record

**Status:** Adopted
**Date:** 20 and 21 December 2026
**Decided by:** Roi (Architect-Director), jointly in session
**Ticket:** [#102](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/102)
**Changes:** `docs/mvp.md` · `docs/adr/0002-the-back-office-is-a-service-of-its-own.md` · `src/authored/interface-specification.md` · `GLOSSARY.md` · `docs/README.md`

---

## Decision

**The design-team read is the design team's reading of a flight's record, the Flight Package against its outcome among it.** It covers every step of the flight, what each model call was sent and returned, and counts across flights. It is made in the back office, or by the coding agent through its command.

**It is routine.** It is no longer kept for a flight that visibly goes wrong or a criterion dispute. Nothing makes sure every flight is read.

**What it finds is written as notes** in the flight record, on a flight or on one step of it, each written once and never edited. "Design-team read" stays the name of the act; a note is what the act leaves behind.

**An active flight stays closed to the read** until its pilot leaves the debrief, for every pilot's flights, unless the reader chooses to open it anyway, which a stuck flight may need. A reader never opens their own active flight.

## Rationale

**The read is how the design team learns from flights, and learning the system needs all of it.** The MVP's three purposes are learning about the product (MVP §1). A reading kept for flights that visibly went wrong saw neither the flights that went well nor the ones that went wrong quietly.

**The Role Contracts' change criteria count across flights.** Many of them count across flights, in more than 1 flight or over the first 5, such as the Evaluator's *"The package-problems field is filled in more than 1 flight"*. A reading of one flight at a time, made only when one goes wrong, cannot supply such a count.

**The term is widened rather than replaced.** The act is the same: the design team reading what a flight left, outside the product. Its object grew from the Flight Package to the whole record, and its frequency changed from occasional to routine. A second name would leave two names for one act.

## Consequences

- **Two costs recorded in MVP §9 are narrowed, and neither is closed:** the Runtime's rules that only this read checks, and weak Flight Packages that look fine, still go unseen in a flight nobody read.
- **The contamination of Roi's flights as evidence grows.** He reads Flight Packages routinely, his own flights' included, and learns how temptations are built (MVP §9).
- **The read stays after the flight.** It approves no instance before a flight, so DR-0005 and SC §15.1 are untouched.
- **A reader opening their own active flight is barred by procedure only.** An active flight stays closed, but a reader may open one anyway, and the back office has no sign-in, so it cannot tell a pilot reading their own flight from anyone else. SC §14's bar on a pilot reading the Flight Package before flying it (DR-0013) was already procedural, and stays so here (MVP §9).
- **A database query by the coding agent keeps an active flight closed only by procedure.** The back office and the agent's command enforce it in code.
