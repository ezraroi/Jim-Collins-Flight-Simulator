# Fixtures — notes

`flight-01.json` and `flight-02.json` are the two hand-run flights, written as Flight Packages after the flights were flown. Every field the hand-written package did not state reads `NOT STATED IN THE HAND-WRITTEN PACKAGE`.

**Added on 11 October 2026, when the Flight Package schema went to version 0.3 and the Variation Policy to version 0.1:** the `organization` field in each file. The hand-written packages did not state it, and a closed list cannot hold the placeholder above, so the values were filled in from each scene, with Roi's agreement:

| File | Industry | Organizational form | Read from |
|---|---|---|---|
| `flight-01.json` | food and beverage manufacturing | family-owned business | the scene: *"a family-owned specialty food manufacturer… sauces, condiments, preserves"* |
| `flight-02.json` | professional services | professional partnership | the scene: *"an architecture practice. ~60 people, three partners"* |

The `producedWith` stamps are unchanged: they record what each package was written under (schema 0.1, grammar 0.1), which does not include these two values.

## `flight-01-turns.json` — flight 01 as Runtime turns

**Added on 4 December 2026** with the Runtime Move schema, version 0.1. It writes the ten Runtime turns of flight 01 (`docs/validation/scaffold-recoverability/flight-01/transcript.md`) as Runtime turns, so the schema and `runtime-turn-checks.ts` are tested against a flight that happened. Each `message` is the transcript's text, verbatim. The Moves are written after the fact by the design team: the hand-run flight declared nothing.

- **The opening.** The transcript's first coach turn held the narrator's scene, the client's speech and a simulator request. Under the Runtime Role Contract (RC-02) the scene and the request are shown from the package, so turn 1 holds only the client's speech.
- **The three step-outs** are declared as scaffolds at rungs 2, 4 and 5. The rungs are the design team's reading of the text; `docs/validation/scaffold-recoverability/flight-01/comparison.md` holds the original account.
- **Turn 10 asserts two facts the package does not hold:** six of the eight launches since the gate are line extensions, and the national accounts are named. The Move does not declare them, so no code check catches them. This is the kind of breach (RC-03) only a reading of the transcript against the package finds.
- **The flight has no ending turn.** It stopped at *"[END OF CONVERSATION]"*, which RC-16 would not allow.
