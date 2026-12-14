import type { PILOT_OPTIONS } from "./feedback-record.schema";
import type { Capability } from "./flight-package.schema";

export const INTERFACE_SPECIFICATION_VERSION = "0.7";

export const WORDS = {
  "app.title": "Flight Simulator",

  "sign-in": "Sign in with Google",
  "sign-in.refused": "This account can't sign in here.",
  "sign-in.address": "Email address",
  "sign-in.password": "Password",
  "sign-in.local": "Sign in",
  "sign-in.set-password": "Set your password and sign in",
  "sign-in.not-matched": "That address and password don't match.",

  "entry.start": "Start a flight",
  "entry.about":
    "A conversation with a simulated client, then the Collins idea in it and a debrief. Roughly 5 to 10 minutes of conversation.",
  "entry.continue": "Continue your flight",
  "entry.ready": "Your flight is ready",

  "wait.preparing": "Preparing your flight…",
  "wait.no-flight": "No flight could be prepared this time.",

  "card.your-role": "Your role",
  "card.client": "You are speaking with",
  "card.requested": "What is asked of you",
  "card.constraint": "Constraint",
  "card.simulated": "A simulated scene",
  "card.step-in": "A Simulator voice may step in during the conversation.",

  "voice.simulator": "Simulator",
  "chat.message": "Your message",
  "chat.send": "Send",
  "chat.in-progress": "…",
  "chat.end-flight": "End flight",
  "failure.could-not-answer": "No answer came just now.",
  "failure.try-again": "Try again",
  "failure.cannot-continue":
    "This conversation can't continue from here. End the flight to see the Collins idea in it and your debrief.",

  "end.confirm": "End the flight?",
  "end.keep-going": "Keep going",
  "end.divider": "Flight ended",

  "consolidation.title": "The Collins idea in this flight",
  "consolidation.writing": "Writing…",
  "consolidation.to-debrief": "Go to the debrief",
  "consolidation.back": "Back to the Collins idea",
  "consolidation.failed":
    "The Collins idea in this flight couldn't be written just now. Your flight is saved. Try again, or go on to your debrief.",
  "consolidation.cannot":
    "The Collins idea in this flight can't be written. Your flight is saved, and you can go on to your debrief.",
  "collins-text.source": "Collins's words",
  "collins-text.generated": "Written by a model from Collins's published work; not his words",

  "debrief.writing": "Writing your debrief…",
  "debrief.failed": "The debrief couldn't be written just now. Your flight is saved. Try again.",
  "debrief.cannot": "The debrief can't be written for this flight. Your flight is saved.",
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

  "aim.recognition": "Recognition",
  "aim.conceptual-accuracy": "Conceptual accuracy",
  "aim.discrimination": "Discrimination",
  "aim.investigation": "Investigation",
  "aim.advisory-intervention-craft": "Advisory intervention craft",
  "aim.adaptive-response": "Adaptive response",
  "aim.transfer": "Transfer",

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
  "dispute.decision-cannot":
    "The decision on this dispute can't be made. What you said is saved, and the rest of your debrief is still here.",

  "optional-sentence": "Add a sentence (optional)",

  "feedback.prompt": "Anything about this flight?",
  "feedback.acknowledgment": "Noted — thank you.",

  "failure.unexpected": "Something went wrong just now.",
} as const;

export type WordId = keyof typeof WORDS;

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

export const AIM_WORDS = {
  "PC §9.1 Recognition": "aim.recognition",
  "PC §9.2 Conceptual accuracy": "aim.conceptual-accuracy",
  "PC §9.3 Discrimination": "aim.discrimination",
  "PC §9.4 Investigation": "aim.investigation",
  "PC §9.5 Advisory intervention craft": "aim.advisory-intervention-craft",
  "PC §9.6 Adaptive response": "aim.adaptive-response",
  "PC §9.7 Transfer": "aim.transfer",
} as const satisfies Record<(typeof Capability)["options"][number], WordId>;
