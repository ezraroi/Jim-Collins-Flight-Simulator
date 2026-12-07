/**
 * The interface specification's words, version 0.3: every word the pilot sees,
 * each once, under a stable ID.
 *
 * Part of the interface specification (interface-specification.md), which
 * states the rules (`IF-nn`) and cites these words by ID without repeating
 * them. The web service in `src/app/` imports them. The words carry the
 * specification's version; a change to any of them is a new version of the
 * specification (decided in #56, Q25).
 *
 * What is not here: the words the components write — the scene, the client's
 * and the Simulator's turns, the debrief, the Evaluator's dispute turns and
 * decisions. Those come from the flight record.
 */

import type { PILOT_OPTIONS } from "./feedback-record.schema";

export const INTERFACE_SPECIFICATION_VERSION = "0.3";

/** The words of every screen, by stable ID. */
export const WORDS = {
  // Signing in (IF-30)
  "sign-in": "Sign in with Google",
  "sign-in.refused": "This account can't sign in here.",

  // The entry screen (IF-01 to IF-04)
  "entry.start": "Start a flight",
  "entry.about": "A conversation with a simulated client, then a debrief. Roughly 5 to 10 minutes of conversation.",
  "entry.continue": "Continue your flight",
  "entry.ready": "Your flight is ready",

  // Preparing a flight (IF-05, IF-06)
  "wait.preparing": "Preparing your flight…",
  "wait.no-flight": "No flight could be prepared this time.",

  // The opening card (IF-07)
  "card.your-role": "Your role",
  "card.client": "You are speaking with",
  "card.requested": "What is asked of you",
  "card.constraint": "Constraint",
  "card.simulated": "A simulated scene",
  "card.step-in": "A Simulator voice may step in during the conversation.",

  // The conversation (IF-09 to IF-13)
  "voice.simulator": "Simulator",
  "chat.send": "Send",
  "chat.in-progress": "…",
  "chat.end-flight": "End flight",
  "failure.could-not-answer": "The Simulator couldn't answer just now.",
  "failure.try-again": "Try again",
  "failure.cannot-continue": "This conversation can't continue from here. End the flight to go to the debrief.",

  // Ending the flight (IF-14, IF-15)
  "end.confirm": "End the flight and go to the debrief?",
  "end.keep-going": "Keep going",
  "end.divider": "Flight ended",

  // The debrief (IF-16 to IF-19)
  "debrief.writing": "Writing your debrief…",
  "debrief.failed": "The debrief couldn't be written just now.",
  "debrief.cannot": "The debrief can't be written for this flight.",
  "judgment.direct": "From the transcript",
  "judgment.contestable": "A judgment call",
  "debrief.judged-against": "What this flight was judged against",
  "debrief.aim": "Aim",
  "debrief.evidence-of-arrival": "Evidence of arrival",
  "debrief.attractive-failures": "Attractive failures in this flight",
  "debrief.more-detail": "More detail",
  "debrief.corrected": "Corrected after your question",
  "debrief.see-original": "See the original",
  "debrief.done": "Done",

  // Talking about a judgment (IF-20 to IF-26)
  "dispute.talk-about-this": "Talk about this",
  "dispute.talk-about-missed": "Talk about something the debrief missed",
  "dispute.start": "Start",
  "dispute.collins-pick": "Which Collins idea do you mean? (optional)",
  "voice.evaluator": "Evaluator",
  "dispute.im-done": "I'm done",
  "dispute.deciding": "Deciding…",
  "dispute.decision": "Decision",
  "dispute.decision-failed": "The decision couldn't be made just now.",

  // Shared by talking about a judgment and saying something about the flight (IF-21, IF-27)
  "optional-sentence": "Add a sentence (optional)",

  // Experience feedback (IF-27, IF-28)
  "feedback.prompt": "Anything about this flight?",
  "feedback.acknowledgment": "Noted — thank you.",
} as const;

export type WordId = keyof typeof WORDS;

/** The words of each option the pilot picks (feedback-record.schema.ts), by the option's stable ID (IF-21, IF-27). */
export const PILOT_OPTION_WORDS = {
  factual: "That's not what happened",
  collins: "The Collins point doesn't hold",
  judgment: "I read it differently",
  criterion: "That standard doesn't fit this scene",
  "too-heavy": "Too heavy",
  "too-light": "Too light",
  useful: "Useful",
  "not-useful": "Not useful",
} as const satisfies Record<keyof typeof PILOT_OPTIONS, string>;
