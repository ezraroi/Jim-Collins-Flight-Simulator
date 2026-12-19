import type { PILOT_OPTIONS } from "./feedback-record.schema";
import type { Capability } from "./flight-package.schema";

export const INTERFACE_SPECIFICATION_VERSION = "0.11";

export const ENGLISH_WORDS = {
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
  "entry.preparation": "The flight first takes about 5 to 10 minutes to prepare. You can leave and come back.",
  "entry.continue": "Continue your flight",
  "entry.ready": "Your flight is ready",

  "language.prompt": "The language of this flight",
  "language.english": "English",
  "language.hebrew": "עברית",
  "language.form-of-address": "Form of address",
  "language.masculine": "Masculine",
  "language.feminine": "Feminine",

  "wait.preparing": "Preparing your flight…",
  "wait.how-long": "This usually takes about 5 to 10 minutes. You can leave this page and come back.",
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
  "collins-text.note": "Written by a model from Collins's published work. It may include excerpts in his own words.",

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

export type WordId = keyof typeof ENGLISH_WORDS;
export type Words = Readonly<Record<WordId, string>>;

export const ENGLISH_PILOT_OPTION_WORDS = {
  factual: "That's not what happened",
  collins: "The Collins point doesn't hold",
  judgment: "I read it differently",
  criterion: "That standard doesn't fit this scene",
  "too-heavy": "Too heavy",
  "too-light": "Too light",
  useful: "Useful",
  "not-useful": "Not useful",
} as const satisfies Record<keyof typeof PILOT_OPTIONS, string>;

export type PilotOptionWords = Readonly<Record<keyof typeof PILOT_OPTIONS, string>>;

export const HEBREW_WORDS: Words = {
  "app.title": "סימולטור טיסה",

  "sign-in": "כניסה עם Google",
  "sign-in.refused": "אי אפשר להיכנס לכאן עם החשבון הזה.",
  "sign-in.address": "כתובת אימייל",
  "sign-in.password": "סיסמה",
  "sign-in.local": "כניסה",
  "sign-in.set-password": "קביעת סיסמה וכניסה",
  "sign-in.not-matched": "הכתובת והסיסמה לא תואמות.",

  "entry.start": "התחלת טיסה",
  "entry.about": "שיחת ייעוץ מדומה, ואחריה הרעיון של קולינס שבה ותחקיר. השיחה נמשכת בערך 5 עד 10 דקות.",
  "entry.preparation": "קודם כול מכינים את הטיסה, וזה נמשך בערך 5 עד 10 דקות. אפשר לצאת ולחזור.",
  "entry.continue": "המשך הטיסה",
  "entry.ready": "הטיסה מוכנה",

  "language.prompt": "השפה של הטיסה הזאת",
  "language.english": "English",
  "language.hebrew": "עברית",
  "language.form-of-address": "לשון הפנייה",
  "language.masculine": "זכר",
  "language.feminine": "נקבה",

  "wait.preparing": "הטיסה בהכנה…",
  "wait.how-long": "ההכנה נמשכת בדרך כלל בערך 5 עד 10 דקות. אפשר לצאת מהדף הזה ולחזור.",
  "wait.no-flight": "הפעם לא הצלחנו להכין טיסה.",

  "card.your-role": "התפקיד שלך",
  "card.client": "השיחה שלך עם",
  "card.requested": "מה מבקשים ממך",
  "card.constraint": "מגבלה",
  "card.simulated": "סצנה מדומה",
  "card.step-in": "ייתכן שבמהלך השיחה ישתלב קול של הסימולטור.",

  "voice.simulator": "סימולטור",
  "chat.message": "ההודעה שלך",
  "chat.send": "שליחה",
  "chat.in-progress": "…",
  "chat.end-flight": "סיום הטיסה",
  "failure.could-not-answer": "לא הגיעה תשובה כרגע.",
  "failure.try-again": "ניסיון נוסף",
  "failure.cannot-continue": "אי אפשר להמשיך את השיחה מכאן. אחרי סיום הטיסה יופיעו הרעיון של קולינס שבה והתחקיר שלך.",

  "end.confirm": "לסיים את הטיסה?",
  "end.keep-going": "להמשיך",
  "end.divider": "הטיסה הסתיימה",

  "consolidation.title": "הרעיון של קולינס בטיסה הזאת",
  "consolidation.writing": "בכתיבה…",
  "consolidation.to-debrief": "מעבר לתחקיר",
  "consolidation.back": "חזרה לרעיון של קולינס",
  "consolidation.failed":
    "לא הצלחנו לכתוב כרגע את הרעיון של קולינס בטיסה הזאת. הטיסה שלך שמורה. אפשר לנסות שוב או לעבור לתחקיר.",
  "consolidation.cannot": "אי אפשר לכתוב את הרעיון של קולינס בטיסה הזאת. הטיסה שלך שמורה, ואפשר לעבור לתחקיר.",
  "collins-text.note": "נכתב על ידי מודל מתוך מה שקולינס פרסם. ייתכן שיש בו גם קטעים במילים שלו.",

  "debrief.writing": "התחקיר שלך בכתיבה…",
  "debrief.failed": "לא הצלחנו לכתוב את התחקיר כרגע. הטיסה שלך שמורה. אפשר לנסות שוב.",
  "debrief.cannot": "אי אפשר לכתוב תחקיר לטיסה הזאת. הטיסה שלך שמורה.",
  "judgment.direct": "מתוך השיחה",
  "judgment.contestable": "עניין של שיקול דעת",
  "debrief.judged-against": "מול מה נבחנה הטיסה הזאת",
  "debrief.aim": "מטרה",
  "debrief.evidence-of-arrival": "מה מראה על הגעה",
  "debrief.attractive-failures": "כשלים מפתים בטיסה הזאת",
  "debrief.more-detail": "פירוט נוסף",
  "debrief.corrected": "תוקן בעקבות השאלה שלך",
  "debrief.see-original": "הצגת הגרסה המקורית",
  "debrief.done": "סיום",

  "aim.recognition": "זיהוי",
  "aim.conceptual-accuracy": "דיוק מושגי",
  "aim.discrimination": "הבחנה",
  "aim.investigation": "בירור",
  "aim.advisory-intervention-craft": "אומנות ההתערבות בייעוץ",
  "aim.adaptive-response": "תגובה מסתגלת",
  "aim.transfer": "העברה להקשר חדש",

  "dispute.talk-about-this": "לדבר על זה",
  "dispute.talk-about-missed": "לדבר על משהו שחסר בתחקיר",
  "dispute.start": "התחלה",
  "dispute.collins-pick": "לאיזה רעיון של קולינס הכוונה? (לא חובה)",
  "voice.evaluator": "הערכה",
  "dispute.im-done": "סיימתי",
  "dispute.cannot-continue": "אי אפשר להמשיך את השיחה מכאן.",
  "dispute.deciding": "בשלבי החלטה…",
  "dispute.decision": "החלטה",
  "dispute.decision-failed": "לא הצלחנו להגיע להחלטה כרגע.",
  "dispute.decision-cannot": "אי אפשר להגיע להחלטה בעניין הזה. מה שאמרת שמור, ושאר התחקיר עדיין כאן.",

  "optional-sentence": "הוספת משפט (לא חובה)",

  "feedback.prompt": "יש לך משהו לומר על הטיסה הזאת?",
  "feedback.acknowledgment": "רשמנו, תודה.",

  "failure.unexpected": "משהו השתבש כרגע.",
};

export const HEBREW_PILOT_OPTION_WORDS: PilotOptionWords = {
  factual: "זה לא מה שקרה",
  collins: "הטענה בשם קולינס לא מחזיקה",
  judgment: "אני רואה את זה אחרת",
  criterion: "אמת המידה הזאת לא מתאימה לסצנה",
  "too-heavy": "כבד מדי",
  "too-light": "קל מדי",
  useful: "מועיל",
  "not-useful": "לא מועיל",
};

export const AIM_WORDS = {
  "PC §9.1 Recognition": "aim.recognition",
  "PC §9.2 Conceptual accuracy": "aim.conceptual-accuracy",
  "PC §9.3 Discrimination": "aim.discrimination",
  "PC §9.4 Investigation": "aim.investigation",
  "PC §9.5 Advisory intervention craft": "aim.advisory-intervention-craft",
  "PC §9.6 Adaptive response": "aim.adaptive-response",
  "PC §9.7 Transfer": "aim.transfer",
} as const satisfies Record<(typeof Capability)["options"][number], WordId>;
