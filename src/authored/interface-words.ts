/** interface-specification.md; #56, Q25 */
import type { PILOT_OPTIONS } from "./feedback-record.schema";
import type { Capability } from "./flight-package.schema";

export const INTERFACE_SPECIFICATION_VERSION = "0.4";

export const WORDS = {
  // IF-32
  "app.title": "Flight Simulator",

  // IF-30
  "sign-in": "Sign in with Google",
  "sign-in.refused": "This account can't sign in here.",
  "sign-in.address": "Email address",
  "sign-in.password": "Password",
  "sign-in.local": "Sign in",
  "sign-in.set-password": "Set your password and sign in",
  "sign-in.not-matched": "That address and password don't match.",

  // IF-01 to IF-04
  "entry.start": "Start a flight",
  "entry.about": "A conversation with a simulated client, then a debrief. Roughly 5 to 10 minutes of conversation.",
  "entry.continue": "Continue your flight",
  "entry.ready": "Your flight is ready",

  // IF-05, IF-06
  "wait.preparing": "Preparing your flight…",
  "wait.no-flight": "No flight could be prepared this time.",

  // IF-07
  "card.your-role": "Your role",
  "card.client": "You are speaking with",
  "card.requested": "What is asked of you",
  "card.constraint": "Constraint",
  "card.simulated": "A simulated scene",
  "card.step-in": "A Simulator voice may step in during the conversation.",

  // IF-09 to IF-13
  "voice.simulator": "Simulator",
  "chat.message": "Your message",
  "chat.send": "Send",
  "chat.in-progress": "…",
  "chat.end-flight": "End flight",
  "failure.could-not-answer": "No answer came just now.",
  "failure.try-again": "Try again",
  "failure.cannot-continue": "This conversation can't continue from here. End the flight to go to the debrief.",

  // IF-14, IF-15
  "end.confirm": "End the flight and go to the debrief?",
  "end.keep-going": "Keep going",
  "end.divider": "Flight ended",

  // IF-16 to IF-19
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

  // IF-18: the aim under `debrief.aim`, one word for each of PC §9's seven
  "aim.recognition": "Recognition",
  "aim.conceptual-accuracy": "Conceptual accuracy",
  "aim.discrimination": "Discrimination",
  "aim.investigation": "Investigation",
  "aim.advisory-intervention-craft": "Advisory intervention craft",
  "aim.adaptive-response": "Adaptive response",
  "aim.transfer": "Transfer",

  // IF-20 to IF-26
  "dispute.talk-about-this": "Talk about this",
  "dispute.talk-about-missed": "Talk about something the debrief missed",
  "dispute.start": "Start",
  "dispute.collins-pick": "Which Collins idea do you mean? (optional)",
  "voice.evaluator": "Evaluator",
  "dispute.im-done": "I'm done",
  "dispute.cannot-continue": "This conversation can't continue from here.",
  "dispute.deciding": "Deciding…",
  "dispute.decision": "Decision",
  "dispute.decision-failed": "The decision couldn't be made just now.",

  // IF-21, IF-27
  "optional-sentence": "Add a sentence (optional)",

  // IF-27, IF-28
  "feedback.prompt": "Anything about this flight?",
  "feedback.acknowledgment": "Noted — thank you.",

  // IF-31
  "failure.unexpected": "Something went wrong just now.",
} as const;

export type WordId = keyof typeof WORDS;

/** feedback-record.schema.ts; IF-21, IF-27 */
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

/** flight-package.schema.ts, `Capability`; IF-18 */
export const AIM_WORDS = {
  "PC §9.1 Recognition": "aim.recognition",
  "PC §9.2 Conceptual accuracy": "aim.conceptual-accuracy",
  "PC §9.3 Discrimination": "aim.discrimination",
  "PC §9.4 Investigation": "aim.investigation",
  "PC §9.5 Advisory intervention craft": "aim.advisory-intervention-craft",
  "PC §9.6 Adaptive response": "aim.adaptive-response",
  "PC §9.7 Transfer": "aim.transfer",
} as const satisfies Record<(typeof Capability)["options"][number], WordId>;
