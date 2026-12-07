# Interface specification

**Version:** 0.4 **Date:** 7 December 2026 **Owner:** Roi
**Status:** First version, written before any flight was flown through an interface. Revised from real flights; every revision is a new version.
**Kind:** An authored artifact (MVP §12): the web service in `src/app/` is built to it. It carries what MVP §10 assigns it — the aim hidden, on-demand generation, what a pilot sees, the pilot choosing nothing (MVP §7, §8) — and how a pilot identifies themself (MVP §11). Decided jointly with Roi on 5 December 2026, in "The pilot's interface" ([#56](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/56)); IF-10 to IF-12, IF-14, IF-24, IF-29 and IF-30, and the restart in §1.1, follow the stack decided on 6 December 2026, in "The stack and the deployment" ([#57](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/57)); IF-29's lost reply and IF-30's local sign-in follow the build spec, decided on 7 December 2026 ([#79](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/79)); the debrief's panel in IF-15 and IF-16 follows Roi's pick of look E ([#85](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/85)), and IF-18's aim words his decision in the debrief's ticket ([#94](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/94)).

**What this file is.** What each screen shows the pilot, and what each act of the pilot does. Part 1 states the constraint every rule is decided against and the pilot's path through the screens. Part 2 states the rules (`IF-nn`).

**Part of this specification:** [`interface-words.ts`](interface-words.ts), which holds the specification's version and every word the pilot sees, each once, under a stable ID. A rule here cites a word by its ID (`entry.start`) and never repeats it, so the words have one source. A change to any word is a new version of this specification. The words the components write — the scene, the client's and the simulator's turns, the debrief, the Evaluator's turns and decisions — are not there; they come from the flight record.

**Who builds to it.** The web service, in `src/app/` (MVP §11), builds every screen to these rules and imports the words. Code checks that every word ID cited here exists, and that every option the pilot picks has its words (`contracts.test.ts`, K37).

**What it leaves to other artifacts.**

- **What the debrief says** is the Evaluator's (its Role Contract, EV-07 to EV-09); **what of it the pilot sees** is code's pilot view (`pilotView` in `evaluation-report-checks.ts`). This specification places that view on the screen.
- **What a dispute conversation and its decision say** is the Evaluator's (EV-15 to EV-18).
- **What each pilot act records** is the flight-record schema's (`flight-record.schema.ts`). Two acts write no event: `failure.try-again` (IF-12, IF-17) and a return (IF-29).
- **Which options the pilot picks from, and what each maps to,** is the Feedback Record schema's (`PILOT_OPTIONS`); their words are here.
- **Where the application runs** is MVP §11's (#57). The sign-in's callback address is chosen with the managed platform, which is its own later ticket (MVP §11).

**Citation convention.** `PC` is the Product Constitution, `SC` the System Constitution, `MVP` the MVP Definition. **Force** is the force a governing clause carries, where one states the rule; *own* marks a rule no governing clause states, at the force this specification gives it, with what it carries in parentheses — an MVP decision, a Role Contract rule, or *#56, Qn*, the decision in "The pilot's interface" that set it. **Known by** says how compliance can be known (SC §4.7): *inspected* in the shell, *tested* by the stated act on the built shell, *checked* by code, *the record* (read from the flight record), or *read* by the design team or the pilot.

---

## Part 1. The constraint, and the pilot's path

### 1.1 Nothing of the machinery reaches the pilot's screen

**The pilot meets a native chat and a debrief.** Limits, retries, waits, refusals, failures, the Runtime Move, the Flight Package and the Collins Evidence Bundle stay in the flight record. The one trace of them the pilot sees is a streamed turn that restarts: its words are replaced by the next attempt's, and nothing on the screen names the retry (IF-11; MVP §11, "The stack and the deployment", #57). Whatever must reach the screen is said in plain words, as what happened, never as the system talking about itself (MVP §8; RC-13; the floor agreed in "The pilot's interface", #56). Every open question about the interface was decided against this constraint, and a later version is too.

### 1.2 The path

A pilot signs in (IF-30), starts a flight (IF-01), waits while it is prepared (IF-05), reads the opening card (IF-07), converses with the client and the simulator (IF-09, IF-10), ends the flight (IF-14), reads the debrief (IF-18), may talk about a judgment (IF-20 to IF-26) or say something about the flight (IF-27), and leaves the debrief with `debrief.done` (IF-19). **From the request until the pilot leaves the debrief, that flight is the pilot's current flight** (IF-04), and the screen at any moment is rebuilt from its record (IF-29).

---

## Part 2. The rules

### The entry screen

| ID | Rule | Force | Known by |
|---|---|---|---|
| IF-01 | The pilot starts each flight, when they choose, with `entry.start`. The entry offers no choice about the flight: no aim, concept, format or content. | own, MUST NOT (MVP §7: the aim hidden before the debrief, and the pilot chooses nothing; PC P19 permits preferences to shape form and does not require offering a choice) | inspected |
| IF-02 | Above `entry.start`, the entry states the flight's format and approximate burden in `entry.about`. | own, MUST (PC §21.1: a typical entry may state its burden and format; MVP §8). The figure is PC §11.2's hypothesis, stated as approximate (PC P15) | inspected; the figure is read against recorded flight lengths |
| IF-03 | No screen shows a streak, a count of flights, a history, the time since a flight, a reminder or a missed-session prompt, and the MVP has no view of past flights. | MUST NOT for streaks and missed-session pressure (PC P9); own, MUST NOT for the rest (MVP §8; #56, Q11) | inspected |
| IF-04 | A pilot has at most one current flight: from its request until *debrief closed*, or until no flight could be prepared — the package loop ran out, or the preparation failed. While it lasts, the entry offers only that flight — `entry.continue`, or `entry.ready` when the pilot left while it was prepared — and never a new one. | own, MUST (#56, Q11, Q13, Q23; a failure never locks the pilot out, #79) | the record: the current flight is worked out from the events, *package loop exhausted* and *preparation failed* among them |

### Preparing a flight

| ID | Rule | Force | Known by |
|---|---|---|---|
| IF-05 | While a Flight Package is prepared, the screen shows `wait.preparing`: no progress bar, since the length cannot be known, no cancel, and no delay added. The pilot may leave (IF-29). | own, MUST (#56, Q13) | inspected; the wait is read from the events' times (MVP §8) |
| IF-06 | When the package loop runs out, or the preparation fails after its last attempt, the screen shows `wait.no-flight` with `entry.start`, and gives no reason. The request is over. | own, MUST (MVP §11: the pilot is told no flight could be prepared and may ask again; a failure never locks the pilot out, #79); own, MUST NOT give a reason (§1.1; #56, Q14) | inspected; the record (*package loop exhausted*, *preparation failed*) |

### The opening card

| ID | Rule | Force | Known by |
|---|---|---|---|
| IF-07 | The conversation opens with a card that shows, from the Flight Package: the scene (`initialScene`); under `card.your-role`, the pilot's role (`pilotRole`); under `card.client`, the client's name and role (`scenarioWorld.simulatedClient`); under `card.requested`, the requested response (`requestedResponse.request`) and, under `card.constraint`, its constraint where it has one; `card.simulated`; and `card.step-in`. The client's first turn follows it. | MUST for the requested response and its constraint, and for the scene being simulated (PC §12.2; SG-07, SG-08); own, MUST for the card (MVP §8; RC-02) and the rest (#56, Q4) | inspected; the record (*scene shown*) |
| IF-08 | The card shows nothing else of the Flight Package: not the Collins case the scene is modelled on, the aim, the Collins concept, the strategic structure, any fact beyond the scene, or the Evaluation Contract. The case is retained in the record (`sceneSource.modelledOn`). | MUST NOT read the Flight Package before flying it (SC §14); own, MUST NOT for the case (MVP §7; #56, Q4); SG-19's *retains* is met by `sceneSource`, and PC §8.4's is a recorded gap | inspected |

### The conversation

| ID | Rule | Force | Known by |
|---|---|---|---|
| IF-09 | The client's turns are chat bubbles labelled with the client's name and role. The simulator's turns are a full-width note across the conversation labelled `voice.simulator`. The pilot's own messages are the pilot's bubbles. Form and label carry the difference between the voices; colour may support it and never carries it alone. | own, MUST (MVP §8: always clear who is speaking, and the two voices look different; #56, Q1, Q2; WCAG 1.4.1) | inspected |
| IF-10 | After the pilot sends a message, `chat.in-progress` shows in the conversation until the first words of the next turn arrive, naming no speaker, since which voice speaks is known only when the turn's Move has passed its checks (MVP §4). A reply streams once its Move has passed: its words appear as they come, under its voice's label, and no delay is added. The pilot may draft at any time, in the message box named `chat.message`; `chat.send` works only on the pilot's turn, and stays disabled until the turn that is streaming ends. No timer runs on the pilot's turn. | own, MUST (MVP §8: always clear whose turn it is; MVP §11: conversation turns stream, the Move first; #56, Q5; #57) | inspected; the record (each pilot message answers one Runtime turn) |
| IF-11 | The pilot never sees a Runtime Move, a turn refused on its Move, or any word about the system's own material — the bundle, what the evidence covers, the package, the model. A turn refused on its Move is never shown, since the Move is checked before any word of the turn streams. A streamed turn that fails, or is refused when it ends, restarts from the beginning, and the pilot sees its words replaced; the words of a failed one are not kept (MVP §9). | own, MUST NOT (MVP §4, §8; RC-13; §1.1); own, MUST for the restart (MVP §11; #57) | inspected for the screen's own parts; read for what a model wrote; the record keeps all of them, and when a failed turn's first word reached the pilot |
| IF-12 | When a Runtime turn has no usable output after MVP §11's two retries — whether its calls failed, its turns were refused, or both — the conversation shows `failure.could-not-answer` with `failure.try-again`. `failure.try-again` writes no event of its own: the next Runtime attempt, continuing the retry count at the same step and turn under a new key, is its trace. `chat.send` stays disabled until a turn has streamed and ended (IF-10). | own, MUST (MVP §11: the pilot is told the simulator could not answer, and may try again or end the flight; #56, Q8; #57 for the stream) | inspected; the record (retry 3 and above) |
| IF-13 | When the conversation is too long for the model's context window, the conversation shows `failure.cannot-continue`. `failure.try-again` is not offered, since the request cannot succeed; `chat.end-flight` is the only control. | own, MUST (MVP §9, §11: a failed call, recorded, and not an ending; #56, Q9) | inspected; the record (a failed call that is not retryable) |

### Ending the flight

| ID | Rule | Force | Known by |
|---|---|---|---|
| IF-14 | `chat.end-flight` is available at all times during the flight, while a turn is prepared or streams and after a failure included. It asks `end.confirm`, with `chat.end-flight` and `end.keep-going`; only `chat.end-flight` in that dialog ends the flight. Ending the flight while a turn streams stops the stream and ends the flight — it is the only act that stops a stream, and closing the page does not (IF-29); the stopped turn is kept as *stopped*, with when its first word reached the pilot, and the words it showed are not kept (MVP §9, §11). A Runtime turn proposing an end is an ordinary simulator turn, never a control. A Runtime turn that arrives after the flight ended is kept as *refused*, its reason that it arrived after the flight ended, and is never shown (MVP §11: *refuse* is the Run Harness's word for an output it will not use). | MUST end explicitly (PC §12.9); own, MUST (MVP §8, §11 and RC-16: only the pilot ends a flight; #56, Q6; #57 for a stream) | inspected; the record (*end flight*, and a *stopped* Runtime call) |
| IF-15 | When the flight ends, the message box is removed and `end.divider` marks the end. The conversation stays above it, read-only, and the debrief opens over it: a panel on its own surface, over the conversation blurred behind it, headed by `end.divider`, which scrolls on its own and is left through `debrief.done` (IF-19). Nothing launches: no exercise, no further prompt, no next flight. `feedback.prompt` (IF-27) is not a follow-up prompt: it is the way to give feedback at the debrief that MVP §8 requires, about this flight only, optional, and asked once. | MUST NOT require optional deeper exploration, SHOULD NOT append unrelated exercises or generic follow-up prompts (PC §12.9); own, MUST NOT launch anything (MVP §8) and MUST for the divider (#56, Q7); own, MUST for the panel (Roi's pick of look E, #85) | inspected |

### The debrief

| ID | Rule | Force | Known by |
|---|---|---|---|
| IF-16 | While the Evaluator writes the debrief, the debrief's panel (IF-15) shows `debrief.writing`; the debrief then appears in the same panel, over the same conversation. The pilot does not wait for the Session Analyzer. | own, MUST (MVP §8; #56, Q7, Q16; the panel, #85) | inspected |
| IF-17 | When the Evaluator's calls give no usable report after its retries — each call failed, or its report was refused — the screen shows `debrief.failed` with `failure.try-again` and `debrief.done`; `failure.try-again` writes no event of its own and continues the retry count at the same step under a new key. When the debrief's job fails for good — the queue retries it no more, or it expires, or its context cannot be assembled — the record holds *debrief failed*, and the screen shows the same, until a call of a job that `failure.try-again` queues is written. *Debrief failed* is written once, and never once a report was accepted or the debrief shown. When the failure cannot succeed on a retry, such as a context too long for the model, the screen shows `debrief.cannot` with `debrief.done` only. Either way the pilot can leave, and a pilot who leaves has no debrief for that flight. | own, MUST (#56, Q16; the cold read's B1; refused reports, decided jointly with Roi on 7 December 2026, #97; a job that fails for good, decided jointly with Roi on 7 December 2026), as IF-12 | inspected; the record (failed or refused Evaluator calls, or *debrief failed*, then *debrief closed*) |
| IF-18 | The debrief shows the pilot view of the Evaluation Report (`pilotView`) and nothing else, in this order: the first layer; the judgments, each opening with its kind in plain words (`judgment.direct` or `judgment.contestable`, as part of the sentence, never a badge), then its claim, its rationale under the claim, and the transcript words it rests on — the quotations `pilotView` returns, the pilot's own among them; the route in plain words; under `debrief.judged-against`, the aim (`debrief.aim`) in its own word — `aim.recognition`, `aim.conceptual-accuracy`, `aim.discrimination`, `aim.investigation`, `aim.advisory-intervention-craft`, `aim.adaptive-response` or `aim.transfer`, never the value the report stores, which cites PC §9 (§1.1) — the evidence of arrival (`debrief.evidence-of-arrival`) and any attractive failure the pilot's response fell into (`debrief.attractive-failures`); and the detail, behind `debrief.more-detail` on the same screen. The classification appears only inside the route's sentence: never a badge, a colour, an icon, a score or a label set apart. When a dispute corrects the report, the corrected report is shown in its place with `debrief.corrected` and `debrief.see-original`. | MUST classify (PC §13.3); SHOULD for a first layer (PC §21.3); own, MUST NOT for a badge, colour or label set apart (PC §10.6's false precision; EV-07), and MUST for the order, the kind's words and the corrected report (MVP §5, §8; #56, Q15, Q22; the cold read's B4); own, MUST for the aim's word (§1.1, IF-11; decided by Roi on 7 December 2026, #94) | inspected: the screen shows what `pilotView` returns, and nothing else of the report; checked: every aim has its word (`AIM_WORDS` in `interface-words.ts`) |
| IF-19 | The debrief ends with `debrief.done`, which records *debrief closed* and returns the pilot to the entry screen. After it, the pilot opens no dispute and gives no feedback on that flight. If a dispute conversation is open, `debrief.done` first ends it and shows its decision; a second `debrief.done` leaves. When there is no debrief to show (IF-17) or a decision cannot be made (IF-25), `debrief.done` leaves all the same. Closing the page is not leaving (IF-29). | own, MUST (MVP §9: no dispute after leaving the debrief; #56, Q23; the cold read's B1) | checked: the flight-record schema refuses an act of the pilot's at the debrief after *debrief closed*, and *debrief closed* before a debrief was shown unless, with no report accepted, Evaluator calls gave no usable report or the record holds *debrief failed* |

### Talking about a judgment

The record calls this a dispute (MVP §5); the screen never does.

| ID | Rule | Force | Known by |
|---|---|---|---|
| IF-20 | Each judgment carries `dispute.talk-about-this`, which opens a conversation about that judgment. The route and the `debrief.judged-against` block each carry `dispute.talk-about-this` too, which opens one about the debrief as a whole — the classification, or the standard it was judged against. Below the judgments, `dispute.talk-about-missed` opens one about what the debrief left out, also about the debrief as a whole. The word *dispute* never appears on screen. | own, MUST (MVP §5: opened from the one judgment it concerns, or from the debrief as a whole; #56, Q17; the cold read's B5) | inspected |
| IF-21 | Opening one shows the four dispute options (`PILOT_OPTION_WORDS`: `factual`, `collins`, `judgment`, `criterion`), none preselected; the pilot picks one with one tap. Then `optional-sentence` and `dispute.start`. | own, MUST (MVP §5: the pilot picks the type in plain words; MVP §8: about one tap and an optional sentence, and options that neither lead the pilot nor frame feedback as a complaint; #56, Q18) | inspected; the record (*feedback opened*) |
| IF-22 | Picking `collins` also shows `dispute.collins-pick`: an optional type-ahead over the names of every node in the product's copy of the Collins graph. It matches the names the pilot types and nothing else; it never judges that a concept applies. A pick is the pilot's statement of which entry they meant: code loads it only when the bundle does not hold it, and a pick the bundle holds is recorded and loads nothing. | own, MUST (DR-0021; CG-27; #56, Q19; the cold read's B2), within PC §8.1: a keyword match is not proof a concept applies | inspected; checked: `feedback-record-checks.ts` refuses a pick on any dispute but a Collins one |
| IF-23 | The interface gives each *open* action one feedback ID, so that a second click builds the same key and is refused. | own, MUST (input from "The flight record", #55) | tested: a double click opens one conversation |
| IF-24 | The conversation opens as a thread under what it is about, with the debrief still visible. One thread is open at a time: while one is open, every other `dispute.talk-about-this` and `dispute.talk-about-missed` is disabled. The Evaluator's turns are labelled `voice.evaluator`, and stream as they are written, as the Runtime's do (IF-10, IF-11; MVP §11). | own, MUST (#56, Q21, Q22), making PC P22's separation visible; #57 for the stream | inspected |
| IF-25 | The pilot ends the conversation with `dispute.im-done`, or the Evaluator ends it in its turn; either one starts the decision. Closing the page changes nothing (IF-29), and the pilot may leave the debrief at any point (IF-19). Then `dispute.deciding` shows in the thread until the decision arrives under `dispute.decision`. The pilot sees the decision's explanation, never its outcome label. When the decision's call fails after its retries, the thread shows `dispute.decision-failed` with `failure.try-again`, and `debrief.done` still leaves; the dispute then stays undecided in the record. | own, MUST (EV-15: the talk ends explicitly and the pilot may leave at any point; EV-17; #56, Q22; the cold read's B1) | inspected; the record (*talk ended*, *dispute decision*) |
| IF-26 | Until `debrief.done`, the pilot may open another conversation: about another judgment, or about the same one, or the debrief as a whole, with a different option. At most one conversation of each type is opened about one judgment, and one about the debrief as a whole; an option already used there is disabled. | own, MUST (EV-16: the pilot may open a new dispute of the other type; MVP §5: no pilot settles their own score; #56, Q22, Q23; the cold read's B3) | checked: `feedback-record-checks.ts` refuses a second dispute of one type about one target |

### Saying something about the flight

| ID | Rule | Force | Known by |
|---|---|---|---|
| IF-27 | Below the debrief, `feedback.prompt` offers the four experience options (`PILOT_OPTION_WORDS`: `too-heavy`, `too-light`, `useful`, `not-useful`), each one tap with `optional-sentence`, and each its own feedback event. It is not a rating, and nothing asks for it again; it is not a follow-up prompt (IF-15). | own, MUST (PC §20.2: the pilot is the final authority on sustainability, relevance and usefulness; SC §16.6; MVP §8; #56, Q20) | inspected; the record (*feedback opened*, target *flight*) |
| IF-28 | Each experience option is answered with `feedback.acknowledgment`, from code, and is not argued. The taps are read as the pilot's experience of a flight, never as evidence that its friction was productive, and nothing is tuned towards more favourable taps. | own, MUST (PC §20.2 and MVP §5: experience authority taken as final, acknowledged by code); own, MUST NOT read the taps as productivity (PC §1.3) | the record (*acknowledgment*); read, by the design team |

### Throughout

| ID | Rule | Force | Known by |
|---|---|---|---|
| IF-29 | Every screen is rebuilt from the flight record. A pilot who leaves at any point and returns finds the flight where it stood, and nothing the record holds is lost or repeated. What the record does not hold is not kept: an unsent draft, an option picked before `dispute.start`, an open dialog. A background wait — package preparation, the debrief, a dispute decision — continues, since that work runs as a job in the worker; a reply streaming when the pilot closes the page is not stopped: the server finishes the turn and records it, and the pilot finds it on return (MVP §11). A reply lost in a crash is never started again by code: once nothing of the turn that answers the pilot's message has been written for longer than the model call's timeout, the conversation shows `failure.could-not-answer` with `failure.try-again`, and `failure.try-again` runs the reply as it does after retries run out (IF-12). A return writes nothing. | own, MUST (#56, Q10; "The flight record", #55: returning is not an event; #57; the lost reply, #79) | tested: leave and return at each screen; the record (a pilot message with no reply, then the next Runtime attempt) |
| IF-30 | A pilot signs in with `sign-in`, a Google account, or, when the release's configuration turns local sign-in on, with an address and a password: `sign-in.address` and `sign-in.password`, then `sign-in.local`, or `sign-in.set-password` the first time. Only the two pilots' addresses are let in, by either method: an address not on the allow-list is turned away before any account is made for it, and the allow-list is checked again on every sign-in. Any other account sees `sign-in.refused` and nothing else; an address and password that match no account see `sign-in.not-matched`. The addresses are held in the release's configuration, never in the repository. A pilot's `pilotId` comes from the pilot directory: our own opaque ID, which our code finds from the pilot's address on every sign-in and links to each of the pilot's sign-in identities, never a name, and every event carries it (MVP §11). No screen shows anything of another pilot. | own, MUST (SC §16.8: each pilot's records stay separate; PC §4.1: the pilot is a seat; MVP §1: one kind of pilot; #56, Q24; #57; local sign-in, #79) | tested: a third address is refused, and an allowed pilot signs in; checked: the flight-record schema has one pilot per flight; inspected for the rest |
| IF-31 | When an act of the pilot meets a failure that no other rule gives words for, the screen shows `failure.unexpected` and gives no reason. | own, MUST (MVP §11, *Errors, retries and logs*: the route handler's wrapper answers with this specification's words; §1.1) | checked: the route handler's wrapper answers with these words |
| IF-32 | Every screen carries `app.title` as its title and, for assistive technology only, as its first heading; the page states its language. | own, MUST (WCAG 2.4.2, 3.1.1) | tested: the axe scan of each screen |

---

## Recorded gaps

- **Status labels.** PC §8.4 asks, at `SHOULD`, that a scene and a debrief make visible the status of what they say. The two voices (IF-09) and `card.simulated` (IF-07) carry part of it; no sentence carries its own label (#56, Q3).
- **Source text and generated report.** The pilot does not see whether a Collins claim rested on source text or on a generated report (MVP §9).
- **What feedback changed.** Nothing tells the pilot what their feedback changed, though saying so is the one lever research found for making feedback worth giving (research #50, 3.5).
- **The scene's source on screen.** PC §8.4 asks, at `SHOULD`, that a scene derived from a Collins case retain it visibly, on the scene or the debrief; the card does not name it (IF-08), and the debrief is not asked to.
- **No dispute after leaving the debrief.** A dispute that occurs to a pilot later has no path in the product (MVP §9).
- **Leaving without a debrief or a decision.** A pilot may leave when the debrief or a decision cannot be made (IF-17, IF-25); that flight then has no debrief, or that dispute no decision (MVP §9).

## Revise when

- **A pilot reads the route as a grade** (IF-18): move it, or reword it (research #49, 5.1; #50, open question 2).
- **A pilot reports that the simulator's step-outs broke the flight** (IF-09, IF-07's `card.step-in`), with RC-02 and RC-10.
- **Recorded flight lengths fall outside `entry.about`** (IF-02).
- **The Evaluator often reads a dispute as another type than the one picked** (EV-16's type readings): the words of IF-21 may lead the pilot.
- **The experience taps fall on one side only** (IF-27): the options may lead.
- **Waiting for a package hurts whether a pilot begins** (IF-05; PC P7): the evidence for generating ahead (MVP §8).

## What this version does not hold

- **Layout and visual design** beyond what a rule states: sizes, typefaces, colours, the shape of a screen on a phone.
- **Accessibility beyond IF-09 and IF-32.** Research #50 (1.4) suggests a chat log announced politely and status messages that reach assistive technology; neither is decided.
- **The debrief naming the modelled-on case.** IF-08 keeps the case off the card only. The Evaluator receives the whole Flight Package, `modelledOn` included, and nothing in its Role Contract asks it to name the case.
