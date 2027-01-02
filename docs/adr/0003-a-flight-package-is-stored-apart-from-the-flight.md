# A Flight Package is stored apart from the flight, and a flight refers to it

Decided jointly with Roi on 2 January 2027 ([#165](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/165)).

A Flight Package holds nothing of the pilot it was made for, yet the flight record kept each one inside one pilot's flight, so a package prepared and not flown was lost and another pilot could never fly it. Each run of the package loop, a **preparation**, now has an ID and a place of its own in the **package store**: the language, the Practice Brief the Package Designer received, the Collins Evidence Bundle, every attempt with the Package Quality Gate's verdict, and every stamp. It carries no pilot's ID and no event of a flight (MVP §5 names the two traces that remain). A flight records the preparation it uses in one event, *preparation chosen*, and the flight record joins the preparation's events to the flight's as it is read, so every reader of a flight still sees one record.

**The package store never decides what a pilot needs.** When a flight ends, a job draws the pilot's next Practice Brief from that pilot's flights alone and writes it in the next flight's record. Only then does code look in the package store for a package that meets the whole of that Brief. Where none does, the package loop generates one, in the background.

## Considered Options

- **Generate the next package ahead, inside the pilot's own next flight.** The smallest change, and it removes the wait. But it keeps a package coupled to one pilot for no reason in the package, and a package set aside, because the pilot changed the language for instance, would be lost.
- **Choose from what the package store holds, then fill the rest of the need.** More packages would be reused. But the stock would then shape what a pilot practises, so a need nobody had met before would be met last.
- **Mark a package as retired when an authored text changes.** A mark is a second statement of what the stamps already say, and it goes wrong when a release is rolled back. Whether a package is retired is worked out from its stamps on each read.
- **Copy the package's events into each flight that uses it.** Every reader stays as it is, but a fact is then stored twice, against the rule that each is stored once (MVP §5).

## Consequences

- A flight's Practice Brief, which says what the pilot needed, and its package's Practice Brief, which says what the Package Designer was asked for, are two facts and can differ. Both are in the flight's record as read.
- A package's ID, and a Quality Gate Report's, name the preparation and not the flight, so they are the same in every flight on that package. That is how code knows that the Gate compared a stored package with this pilot's last flown one (VP-03).
- The Practice Brief's seed is an ID of its own and no longer the flight's, since a Brief in the package store would otherwise name a pilot's flight.
- Only the flight that opened a preparation writes its events. A flight that finds its package in the package store writes only that it chose it.
- A flight recorded before this decision keeps its package inside its own record and is read as it was written. Its package is not offered to another flight: its Practice Brief and its IDs name that pilot's flight, and a stored flight is never rewritten (MVP §5).
- Nothing in the back office affects the package store or what a pilot is given: reading a package, or writing a note on it, changes nothing about its use.
