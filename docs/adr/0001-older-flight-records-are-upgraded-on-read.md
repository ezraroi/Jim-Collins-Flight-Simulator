# Older flight records are upgraded as they are read, and stored flights are never rewritten

Decided jointly with Roi on 19 December 2026 ([#163](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/163)).

A schema changes, and the flights already recorded keep the shape they were written in. The flight record is evidence, its database refuses any change to it, and an open flight goes on across a release (MVP §5; MVP §11, L8), so we do not migrate stored events. Instead, every event records the version of the flight-record schema it was written under, and the store, as it reads an event, puts it through one ordered list of upgrades, each from an older shape to the next. The rest of the code knows only the present shape.

## Considered Options

- **Rewrite the stored flights with each change**, as a database migration does. The record would no longer hold what was written, so nobody could later check what a flight really recorded, or undo a wrong rewrite.
- **A patch where each older field is read**, as #114 and #154 each had. Every reader must know of every older shape, and nothing shows when one is missed.
- **Order the upgrades by the versions already recorded** — a model call's `outputSchema`, and `producedWith`. Some events carry neither, and they name several schemas with no order between them.

## Consequences

- The flight-record schema's version covers the shape of everything an event holds, model outputs included. A test fails when that shape changes and the version does not. It compares JSON Schemas, so it cannot see a rule written in code, such as one fact naming another, or the contents of a call's recorded context and reply, which the flight-record schema leaves open; a reviewer holds that part of the rule (`CODING_STANDARDS.md`).
- A published upgrade is never edited, as an applied database migration is not.
- An event written before version 0.9 names no version and goes through every upgrade. Some already hold the newer shape, so the upgrades to 0.9 leave such data unchanged.
- Only an output the product used is upgraded. A refused output can have any shape, and a call's context and reply are the evidence of what was sent and returned, so all three stay as recorded.
- A change that no upgrade can carry older data across goes to Roi before it is made.
