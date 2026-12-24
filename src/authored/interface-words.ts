import type { OutcomeLabel } from "./evaluation-report.schema";
import type { PILOT_OPTIONS } from "./feedback-record.schema";
import type { Capability } from "./flight-package.schema";

export const INTERFACE_SPECIFICATION_VERSION = "0.16";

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
  "entry.paid-by-subscription": "Running on: Claude subscription",
  "entry.paid-by-api": "Running on: API credit",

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
  "classification.independent-arrival":
    "This counts as an independent arrival: you showed the skill this flight was testing, without help.",
  "classification.scaffolded-arrival":
    "This counts as a scaffolded arrival: you showed the skill this flight was testing, after some help.",
  "classification.not-yet-arrived":
    "This counts as not yet arrived: you didn't show the skill this flight was testing this time.",
  "classification.productive-stopping":
    "This counts as productive stopping: going on would have added little, and the skill this flight was testing is still open.",
  "classification.pilot-ended-session":
    "This counts as a pilot-ended session: you ended the flight before the skill it was testing could be seen.",
  "debrief.judged-against": "What this flight was judged against",
  "debrief.aim": "Aim",
  "debrief.evidence-of-arrival": "What would show it",
  "debrief.attractive-failures": "Tempting mistakes you made",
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
  "aim-meaning.recognition": "Seeing the strategic pattern beneath the story, before anyone names it.",
  "aim-meaning.conceptual-accuracy":
    "Using Collins's ideas faithfully: how they work, where they stop, and how they differ from each other.",
  "aim-meaning.discrimination": "Choosing between several ideas that could fit, or seeing that none of them does.",
  "aim-meaning.investigation":
    "Finding what you most need to know, and asking what could prove your first reading wrong.",
  "aim-meaning.advisory-intervention-craft": "Making the right move at the right moment, in words that fit the client.",
  "aim-meaning.adaptive-response": "Changing your thinking and your next move when new facts or resistance appear.",
  "aim-meaning.transfer": "Using the same skill in an unfamiliar situation.",

  "dispute.talk-about-this": "Talk about this",
  "dispute.talk-about-missed": "Talk about something the debrief missed",
  "dispute.start": "Start",
  "dispute.collins-pick": "Which Collins idea do you mean? (optional)",
  "voice.evaluator": "Evaluator",
  "dispute.im-done": "I'm done",
  "dispute.ended-by-pilot": "You ended this conversation",
  "dispute.ended-by-evaluator": "This conversation has ended",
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
  "too-heavy": "The conversation was too demanding",
  "too-light": "The conversation was too easy",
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
  "entry.paid-by-subscription": "פועל על: מנוי Claude",
  "entry.paid-by-api": "פועל על: קרדיט API",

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
  "classification.independent-arrival": "זו הגעה עצמאית: הראית את המיומנות שהטיסה הזאת בחנה, בלי עזרה.",
  "classification.scaffolded-arrival": "זו הגעה נתמכת: הראית את המיומנות שהטיסה הזאת בחנה, אחרי קצת עזרה.",
  "classification.not-yet-arrived": "זו עדיין לא הגעה: הפעם לא הראית את המיומנות שהטיסה הזאת בחנה.",
  "classification.productive-stopping":
    "זו עצירה פורייה: המשך השיחה לא היה מוסיף הרבה, והמיומנות שהטיסה הזאת בחנה עדיין פתוחה.",
  "classification.pilot-ended-session": "זה סיום ביוזמתך: סיימת את הטיסה לפני שאפשר היה לראות את המיומנות שהיא בחנה.",
  "debrief.judged-against": "מול מה נבחנה הטיסה הזאת",
  "debrief.aim": "מטרה",
  "debrief.evidence-of-arrival": "מה היה מראה את זה",
  "debrief.attractive-failures": "טעויות מפתות שעשית",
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
  "aim-meaning.recognition": "לראות את הדפוס האסטרטגי שמתחת לסיפור, לפני שמישהו קורא לו בשם.",
  "aim-meaning.conceptual-accuracy":
    "להשתמש ברעיונות של קולינס בנאמנות: איך הם פועלים, איפה הם נעצרים ובמה הם שונים זה מזה.",
  "aim-meaning.discrimination": "לבחור בין כמה רעיונות שיכולים להתאים, או לראות שאף אחד מהם לא מתאים.",
  "aim-meaning.investigation": "למצוא מה הכי חשוב לך לדעת, ולשאול מה יכול להראות שהקריאה הראשונה שלך שגויה.",
  "aim-meaning.advisory-intervention-craft": "לעשות את המהלך הנכון ברגע הנכון, במילים שמתאימות ללקוח.",
  "aim-meaning.adaptive-response": "לשנות את החשיבה ואת המהלך הבא כשמופיעות עובדות חדשות או התנגדות.",
  "aim-meaning.transfer": "להשתמש באותה מיומנות במצב לא מוכר.",

  "dispute.talk-about-this": "לדבר על זה",
  "dispute.talk-about-missed": "לדבר על משהו שחסר בתחקיר",
  "dispute.start": "התחלה",
  "dispute.collins-pick": "לאיזה רעיון של קולינס הכוונה? (לא חובה)",
  "voice.evaluator": "הערכה",
  "dispute.im-done": "סיימתי",
  "dispute.ended-by-pilot": "סיימת את השיחה",
  "dispute.ended-by-evaluator": "השיחה הסתיימה",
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
  "too-heavy": "השיחה הייתה תובענית מדי",
  "too-light": "השיחה הייתה קלה מדי",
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

type AimWord = (typeof AIM_WORDS)[keyof typeof AIM_WORDS];

export const AIM_MEANING_WORDS = {
  "aim.recognition": "aim-meaning.recognition",
  "aim.conceptual-accuracy": "aim-meaning.conceptual-accuracy",
  "aim.discrimination": "aim-meaning.discrimination",
  "aim.investigation": "aim-meaning.investigation",
  "aim.advisory-intervention-craft": "aim-meaning.advisory-intervention-craft",
  "aim.adaptive-response": "aim-meaning.adaptive-response",
  "aim.transfer": "aim-meaning.transfer",
} as const satisfies Record<AimWord, WordId>;

/** IF-18 */
export const CLASSIFICATION_WORDS = {
  "independent arrival": "classification.independent-arrival",
  "scaffolded arrival": "classification.scaffolded-arrival",
  "not yet arrived": "classification.not-yet-arrived",
  "productive stopping": "classification.productive-stopping",
  "pilot-ended session": "classification.pilot-ended-session",
} as const satisfies Record<OutcomeLabel, WordId>;
