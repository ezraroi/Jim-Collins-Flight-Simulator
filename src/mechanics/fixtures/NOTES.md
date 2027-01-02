# Fixtures — notes

`flight-01.json` and `flight-02.json` are the two hand-run flights, written as Flight Packages after the flights were flown. Every field the hand-written package did not state reads `NOT STATED IN THE HAND-WRITTEN PACKAGE`.

**Added on 11 October 2026, when the Flight Package schema went to version 0.3 and the Variation Policy to version 0.1:** the `organization` field in each file. The hand-written packages did not state it, and a closed list cannot hold the placeholder above, so the values were filled in from each scene, with Roi's agreement:

| File | Industry | Organizational form | Read from |
|---|---|---|---|
| `flight-01.json` | food and beverage manufacturing | family-owned business | the scene: *"a family-owned specialty food manufacturer… sauces, condiments, preserves"* |
| `flight-02.json` | professional services | professional partnership | the scene: *"an architecture practice. ~60 people, three partners"* |

The packages carry no version stamp: no model writes its own, and code records a package with a stamp beside it (MVP §11). These two were written by hand, under schema 0.1 and grammar 0.1.

## `flight-01-turns.json` — flight 01 as Runtime turns

**Added on 4 December 2026** with the Runtime Move schema, version 0.1. It writes the ten Runtime turns of flight 01 (`docs/validation/scaffold-recoverability/flight-01/transcript.md`) as Runtime turns, so the schema and `runtime-turn-checks.ts` are tested against a flight that happened. Each `message` is the transcript's text, verbatim. The Moves are written after the fact by the design team: the hand-run flight declared nothing.

- **The opening.** The transcript's first coach turn held the narrator's scene, the client's speech and a simulator request. Under the Runtime Role Contract (RC-02) the scene and the request are shown from the package, so turn 1 holds only the client's speech.
- **The three step-outs** are declared as scaffolds at rungs 2, 4 and 5. The rungs are the design team's reading of the text; `docs/validation/scaffold-recoverability/flight-01/comparison.md` holds the original account.
- **Turn 10 asserts two facts the package does not hold:** six of the eight launches since the gate are line extensions, and the national accounts are named. The Move does not declare them, so no code check catches them. This is the kind of breach (RC-03) only a reading of the transcript against the package finds.
- **The flight has no ending turn.** It stopped at *"[END OF CONVERSATION]"*, which RC-16 would not allow.

## The Evaluator's fixtures

**Added on 4 December 2026** with the Evaluation Report schema and the Feedback Record schema, version 0.1. `contracts.test.ts` checks them (K20 to K22).

- **`flight-01-turns.json` gains `pilotMessages`:** the pilot's nine replies, verbatim from `docs/validation/scaffold-recoverability/flight-01/transcript.md`, typos included, so the quote check has the pilot's words to check against.
- **`flight-02-turns.json`** writes flight 02's six Runtime turns the same way: the client's speech from the opening, then Elena's five turns, verbatim, with the pilot's five replies. **Every Move is in the client's voice and declares no scaffold**, as the hand-run flight was conducted. Turn 4's *"If you could only ask me one thing about those four people — one — what would it be?"* is the in-role scaffold the flight-02 comparison identified; under the Runtime Role Contract it breaks RC-10, and no code check catches it, because the checks trust the Move. So code's declared route reads all five replies as independent. The revealed facts are the design team's reading of each turn against `flight-02.json`.
- **`flight-01-evaluation.json` and `flight-02-evaluation.json`** are Evaluation Reports **written by hand by the design team**, not by the Evaluator. They carry no stamp, since a report never does (MVP §11); the stamps on the Evaluator's parts in `flight-01-feedback.json` say *written by hand* in place of a model. Each classifies a scaffolded arrival, as each flight's comparison did. Flight 02's report records turn 4 as help no Move declared, which is how the Evaluator is to read past a declared route (EV-05). Each judgment quotes the transcript exactly; one judgment in flight 01 also quotes the package, to show that the pilot view leaves it out.
- **`flight-01-feedback.json`** is a Feedback Record for flight 01 with one dispute of each type, **invented by the design team** to exercise the shape: no pilot raised these disputes. The Collins dispute picks the node *Fire Bullets, Then Cannonballs*, and its decision cites the section that holds the text it paraphrases.

**Added on 5 December 2026** with the Session Analyzer Output schema and the Session Evidence Package schema, version 0.1. `contracts.test.ts` checks them (K26 to K28).

- **`flight-01-session-analyzer-output.json` and `flight-02-session-analyzer-output.json`** are Session Analyzer Outputs **written by hand by the design team**, not by the Session Analyzer. Each was written from what the Session Analyzer would be given: the transcript, the Moves view (with no scaffold reasons), the package and the ladder. It was not written from the Evaluation Reports, though their author had read them. Code joins each with its `-turns.json` into a Session Evidence Package, stamped *written by hand*.
- **Flight 01** weighs its three declared scaffolds. Turn 8 is declared as rung 5, *narrow the task*. Its words ask for a second explanation of the figures, so the output records a rung mismatch and judges the kind *discriminative support*. The flight-01 comparison had called it rung 7.
- **Flight 02** declares no scaffold, so it detects turn 4's request for precision as help no Move declared. It agrees with flight 02's Evaluation Report at turn 4. It reads the two concessions as earned by the pilot's questions, which is the misattribution flight 02's blind reader made, read the other way (MVP §4). It records that turn 3 gave part of `f05`, the exit interviews, before the pilot asked what they said on the way out. That record is the design team's reading. It also records turn 6's *"Same structure since 2021, uplifted with inflation"* as stated as fact and not in the package. No fact in `flight-02.json` holds it, so RC-03 bars it.

## `flight-01-record.json` and `flight-02-record.json` — the hand-run flights as flight records

**Added on 5 December 2026** with the flight-record schema, version 0.1 ("The flight record", #55). Each writes one hand-run flight as the events of its flight record (`flight-record.schema.ts`), built from the other fixture files here, so that `contracts.test.ts` can rebuild every view from a log and compare it with the artifact it replaces. What each holds, and what is not true of the flight it records:

- **No package production ran.** The hand-run packages were written by hand and never reached a Package Quality Gate, so each record holds the Package Designer's event, *written by hand*, and no Gate events. A Quality Gate Report is rebuilt from a constructed case in `contracts.test.ts` instead.
- **The Practice Brief and the bundle are constructed.** The Brief is drawn for the flight and then given the package's aim and no patterns to avoid; the bundle is the one the Evaluator's checks use (seed `k20`, a bundle that does not hold the node the Collins dispute picks). Neither was used when the flights were flown.
- **No assembled context was kept**, so each model-call event's `context` says *NOT RECORDED*, and its stamp says *written by hand*.
- **The times are placeholders**, ten seconds apart from 09:00 on 4 December 2026, except the Feedback Record's, which keep `flight-01-feedback.json`'s times. In `flight-01-feedback.json` the Evaluator's ending of dispute `fb1` now carries the time of its last turn (10:01:00, not 10:01:05): the Evaluator ends a talk in its turn's own output (`endsTalk`), so the two share one event.
- **An *end flight* event is written for each flight.** Neither hand-run flight ended with a control: flight 01 stopped at *"[END OF CONVERSATION]"*.
- **The pilot is `pilot-1`** in both, as in `flight-01-feedback.json`.

`flight-01.json`, `flight-02.json`, the `-turns`, `-evaluation`, `-feedback` and `-session-analyzer-output` files remain as the artifacts the views are compared with. The hand-given IDs in them (`hand-run-flight-01`, `r-flight-01`) differ from the IDs code gives an artifact from its event's key; the comparison maps one to the other and says so. Inside `flight-01-record.json` itself, each dispute about a judgment or the debrief names the debrief by its key (`flight-01 | evaluator |  | 0 | 0`), as code would.

**`flight-01-session-analyzer-output.json` and `flight-02-session-analyzer-output.json`** no longer carry `flightId`: no LLM output holds an identifier code already knows.

**Changed on 5 December 2026** ("The flight record", #55): the Moves in `flight-01-turns.json` and `flight-02-turns.json` no longer carry `turnIndex`. A turn's number is the key of the event code records it on, and `turns[k - 1]` is Runtime turn k. The comparison and dropped-declarations events in the record fixtures carry the versions they were made under.

**Changed on 6 December 2026** ("The stack and the deployment", #57): with the Runtime Move schema at version 0.4, every Runtime turn in `flight-01-turns.json`, `flight-02-turns.json` and the two records holds its `move` before its `message`, the order the model writes them in. The records' Runtime calls name `RuntimeTurn` 0.4, and their join and dropped-declarations events name the Runtime Move schema version they are made under, 0.4. Every delivered Runtime turn and accepted dispute-talk turn in the two records carries `firstWordAt`, the time its first word reached the pilot; the hand-run flights did not stream, so it is the event's own placeholder time.

**Changed on 8 December 2026** (#106): the Package Designer writes in two turns of one conversation, so each record's Package Designer event is now two, at turn indexes 1 and 2, the package split at the seam: turn 1 holds the scene, its strategic structure and its Scenario World with the package's Collins responses, and turn 2 the perturbations, the Interaction Requirements, the Evaluation Contract and the runtime boundaries. Turn 1 keeps its reply whole, as a text block alone: the hand-run flight had no thinking to keep. Every model-call event carries a usage of zero tokens and the request ID *none: written by hand*, since no API answered.

**Changed on 18 December 2026** (#114): with the Flight Package schema at version 0.13, the two packages hold no runtime boundaries (DR-0024), and every perturbation names the facts it introduces, none for the kinds that named none before.

**Changed on 19 December 2026** (#163): with the flight-record schema at version 0.9, each record's request names its language, English, since a request holds one. The events carry no `schemaVersion`: the store writes it, and no store wrote these.

**Changed on 19 December 2026** (#157): with the Flight Package schema at version 0.15, the client's role in each package and record is split into a job title and the organization's name: *CEO* and *Brookline Provisions* in flight 01, *Managing partner* and *Merrow & Vance* in flight 02. Both names were in the role's own words and in the scene; *second-generation* is left to flight 01's scene, which also says it.

**Changed on 19 December 2026** (#161): with the Evaluation Report schema at version 0.9, the routes of the two reports, in the `-evaluation` files and in the two records, no longer name their label, since code writes the sentence that does (EV-07).

**Changed on 27 December 2026** (#153): with the Session Analyzer Output schema at version 0.5, the `factFindings` of the two `-session-analyzer-output` files and the two records became `givenFacts`, carried across as `flight-record-upgrades.ts` carries an older output. They therefore hold only what was a finding before, and not every fact each flight's Runtime gave, which SA-07 now asks for.

**Changed on 2 January 2027** (#205): with the Session Analyzer Output schema at version 0.6, each declared scaffold's judgment, each detected help and each given fact in the two `-session-analyzer-output` files and the two records carries a `judgmentReason`. **These reasons were written by the design team**, like the judgments they explain, and not by the Session Analyzer: none is evidence of how it reasons. The records' joins name the Session Analyzer Output and Session Evidence Package schemas at 0.6.
