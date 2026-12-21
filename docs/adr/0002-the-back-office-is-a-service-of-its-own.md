# The back office is a service of its own, and shares only the mechanics with the pilots' service

Decided jointly with Roi on 20 December 2026 ([#102](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/102)). Not yet built.

The back office is where the design team reads flights: each flight's events, what each model call was sent and answered, and the notes written on them. Nearly all of that must never reach a pilot (MVP §8). So the back office is a web service of its own, at its own address, open only on the laptop, and the pilots' web service holds none of its pages. Its screens live in `src/back-office/`, which neither imports `src/app/` or `src/worker/` nor is imported by them. Everything both web services need, such as reading the flight record, building its views, counting and writing a note, lives once in `src/mechanics/`.

## Considered Options

- **Pages in the pilots' web service, behind a list of who may open them.** One service fewer to run, but only a permission check would stand between a pilot and the hidden material, and one mistake in it would expose everything. We enforce blindness by how the system is built, not by a check that must work every time.
- **A separate tool with its own code for reading the record.** It would repeat the upgrades of older events (ADR 0001) and the building of each artifact from its events, and the two copies would come to disagree about what a flight holds.

## Consequences

- The MVP gains a fourth service beside the web service, the worker and PostgreSQL, started with the same `npm run stack` command. The back office is not part of the application, which keeps its meaning: the routes, the worker, the mechanics and the authored artifacts (MVP §11).
- `src/back-office/` joins MVP §11's table of folders with its import rule, which `layout.test.ts` enforces, before any file lands in it.
- Logic that only a screen of the pilots' service holds today moves to `src/mechanics/` when the back office needs it; it is never copied.
- The back office writes to the flight record only through `src/mechanics/`, and only a note or a request to run the Session Analyzer again.
- How the design team reaches the back office once the product is hosted is decided with the platform ([#69](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/69)).
