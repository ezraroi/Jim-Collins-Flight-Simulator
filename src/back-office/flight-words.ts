import type { Step } from "@/authored/flight-record.schema";
import type { Flags, FlightStep, FlightStory, PreparedPackage } from "@/mechanics/back-office-reading";
import type { Stands } from "@/mechanics/flight-counts";
import type { Participant } from "@/mechanics/flight-participants";

export const flagsInWords = (flags: Flags): string[] => [
  ...flags.refusals.map((r) => `${r.component}: ${String(r.refused)} refused, ${String(r.failed)} failed`),
  ...(flags.sentBack > 0 ? [`Packages sent back by the Gate: ${String(flags.sentBack)}`] : []),
  ...(flags.missingDebrief ? ["No debrief shown"] : []),
  ...(flags.undeclaredHelp.length > 0 ? [`Help not declared: turns ${flags.undeclaredHelp.join(", ")}`] : []),
  ...(flags.packageProblem ? ["A package problem the Evaluator recorded"] : []),
  ...(flags.disputes > 0 ? [`Disputes: ${String(flags.disputes)}`] : []),
  ...(flags.feedback > 0 ? [`Feedback: ${String(flags.feedback)}`] : []),
];

export const startedInWords = (at: string) => `${at.slice(0, 16).replace("T", " ")} UTC`;

export const CLOSED_WHILE_ACTIVE = "closed while active";

const CLOSED_WHILE_WAITING = "closed while it waits for its pilot";

const WAITING: Stands = "waiting for its pilot";

export const closedInWords = (stands: Stands) => (stands === WAITING ? CLOSED_WHILE_WAITING : CLOSED_WHILE_ACTIVE);

export const closedBadge = (stands: Stands) => (stands === WAITING ? "Waiting" : "Active");

// #178; #165; MVP §1; DR-0026
export const OPEN_ANYWAY = {
  active: {
    title: "This flight is active",
    shows:
      "Its pilot is still in it: a flight stays active until its pilot leaves the debrief. Opening it now shows everything recorded so far, the Flight Package the pilot is flying included; what comes after the flight does not exist yet.",
    own: "Never open your own active flight: reading a Flight Package before flying it spoils the flight (SC §14, DR-0013).",
  },
  waiting: {
    title: "This flight waits for its pilot",
    shows:
      "Its pilot has not asked for it yet. Opening it now shows the Flight Package prepared for that pilot. Opening it changes nothing in the application: the pilot may still be given this package.",
    own: "Never open a flight that waits for you: reading a Flight Package before flying it spoils the flight (SC §14, DR-0013).",
  },
  notNow: "Not now",
  open: "Open anyway",
  opened: (stands: Stands) => `${closedBadge(stands)}, opened anyway`,
};

export const openAnywayWords = (stands: Stands) => (stands === WAITING ? OPEN_ANYWAY.waiting : OPEN_ANYWAY.active);

export const PARTICIPANT_WORDS: Record<Participant, { name: string; does: string }> = {
  pilot: { name: "Pilot", does: "flies the conversation" },
  Runtime: { name: "Runtime", does: "speaks as client or simulator" },
  "our code": { name: "Our code", does: "draws, checks, joins, records" },
  "Package Designer": { name: "Package Designer", does: "writes the Flight Package" },
  "Package Quality Gate": { name: "Package Quality Gate", does: "judges each package" },
  Consolidator: { name: "Consolidator", does: "shows the Collins concept" },
  Evaluator: { name: "Evaluator", does: "writes the debrief, answers disputes" },
  "Session Analyzer": { name: "Session Analyzer", does: "records the help given" },
};

export const packageInWords = (p: PreparedPackage) => `Package ${String(p.number)}: ${p.result}`;

const packageOf = (s: FlightStep) => String(s.packageNumber ?? s.attempt);

const tryWords = (s: FlightStep) => (s.retry > 0 ? `, try ${String(s.retry + 1)}` : "");

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const NAMES: Partial<Record<Step, (s: FlightStep) => string>> = {
  runtime: (s) => `Runtime, turn ${String(s.turnIndex)}${tryWords(s)}`,
  "pilot message": (s) => `Pilot, reply ${String(s.turnIndex)}`,
  "package designer": (s) => `Package Designer, package ${packageOf(s)}, turn ${String(s.turnIndex)}${tryWords(s)}`,
  "package quality gate": (s) => `Package Quality Gate, package ${packageOf(s)}${tryWords(s)}`,
  "quality gate report": (s) => `Verdict on package ${packageOf(s)}`,
  "code checks": (s) => `Code checks of package ${packageOf(s)}`,
};

export const stepName = (s: FlightStep): string =>
  NAMES[s.step]?.(s) ??
  `${capital(s.step)}${s.attempt === "" ? "" : `, ${s.attempt}`}${s.turnIndex > 0 ? `, turn ${String(s.turnIndex)}` : ""}${tryWords(s)}`;

const OUTCOME_WORDS = {
  accepted: "Our code accepted it.",
  delivered: "It reached the pilot.",
  refused: "Our code refused it.",
  failed: "The call failed.",
  stopped: "It was stopped.",
} as const;

const runtimeWords = (s: FlightStep) =>
  s.voice === "simulator"
    ? s.declaredHelp
      ? "The simulator stepped in to help"
      : "The simulator spoke"
    : s.voice === "client"
      ? "The client spoke"
      : "The Runtime was asked for a turn";

const again = (s: FlightStep) => (s.retry > 0 ? ` (try ${String(s.retry + 1)})` : "");

const SENTENCES: Partial<Record<Step, string | ((s: FlightStep) => string)>> = {
  request: "The pilot asked for a flight.",
  "practice brief": "Our code drew the aim, the Collins concept and the client's name.",
  "preparation opened": "Our code opened a new preparation in the package store.",
  bundle: "Our code composed the Collins Evidence Bundle.",
  "package designer": (s) =>
    `The Package Designer wrote ${s.turnIndex === 1 ? "the scene, the client and the facts" : "how the flight will be judged"} for package ${packageOf(s)}${again(s)}.`,
  "package quality gate": (s) => `The Package Quality Gate gave its findings on package ${packageOf(s)}${again(s)}.`,
  "package loop exhausted": "The Gate sent the third package back too, so no flight was prepared.",
  "preparation failed": "The preparation failed for good, so no flight was prepared.",
  "scene shown": "The pilot opened the flight and saw the scene.",
  runtime: (s) => `${runtimeWords(s)}, turn ${String(s.turnIndex)}${again(s)}.`,
  "pilot message": (s) => `The pilot replied to turn ${String(s.turnIndex)}.`,
  "end flight": "The pilot ended the flight.",
  consolidator: (s) => `The Consolidator showed where the concept lived in the conversation${again(s)}.`,
  evaluator: (s) => `The Evaluator wrote the debrief${again(s)}.`,
  "session analyzer": (s) => `The Session Analyzer recorded the help the pilot received${again(s)}.`,
  "dispute talk": (s) => `The Evaluator talked a dispute through${again(s)}.`,
  "dispute decision": (s) => `The Evaluator decided a dispute${again(s)}.`,
  "debrief shown": "The pilot was shown the debrief.",
  "debrief closed": "The pilot left the debrief.",
  "feedback opened": "The pilot opened a dispute or sent feedback.",
};

function eventSentence(s: FlightStep): string | undefined {
  const e = s.event;
  if (e.step === "code checks") {
    const failed = e.data.checks.filter((c) => !c.passed).length;
    return `Our code checked package ${packageOf(s)}: ${failed === 0 ? "every check passed" : `${String(failed)} failed`}.`;
  }
  if (e.step === "quality gate report") {
    const reasons = e.data.blockingReasons.length;
    return e.data.verdict === "approve"
      ? `Package ${packageOf(s)} was approved.`
      : `Package ${packageOf(s)} was sent back, for ${String(reasons)} reason${reasons === 1 ? "" : "s"}.`;
  }
  if (e.step === "practice brief" && e.preparationId !== undefined)
    return "The Practice Brief the package was made for.";
  if (e.step === "preparation chosen")
    return e.data.from === "generation"
      ? "No stored package met the need, so our code had one generated."
      : "A package in the package store met the need, so nothing was generated.";
  if (e.step === "package flown") return `Package ${e.data.packageAttempt} became the flight.`;
  return undefined;
}

export function stepSentence(s: FlightStep): string {
  const sentence = SENTENCES[s.step];
  const said =
    eventSentence(s) ??
    (typeof sentence === "function" ? sentence(s) : sentence) ??
    `${stepName(s)}.${s.codeOutcome === null ? "" : ` It ${s.codeOutcome === "sent back" ? "sent a package back" : "failed for good"}.`}`;
  return s.outcome === null ? said : `${said} ${OUTCOME_WORDS[s.outcome]}`;
}

function spanInWords(seconds: number): string {
  if (seconds < 1) return "under 1 s";
  if (seconds < 60) return `${String(Math.round(seconds))} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${String(minutes)} min ${String(Math.round(seconds % 60))} s`;
  return `${String(Math.floor(minutes / 60))} h ${String(minutes % 60)} min`;
}

export const sizeInWords = (characters: number) =>
  characters < 1000 ? `${String(characters)} characters` : `${(characters / 1000).toFixed(1)}k characters`;

const dash = (value: string | number | null) => (value === null ? "—" : String(value));

// #178
export const storyInWords = (story: FlightStory): string[] => [
  `Pilot: ${story.pilot}`,
  `Aim: ${dash(story.aim)}`,
  `Client: ${dash(story.clientName)}`,
  `Turns: ${dash(story.turns)}`,
  `Ended: ${story.ended === null ? "not yet" : story.ended.onTheRuntimesProposal ? "by the pilot, on the Runtime's proposal to end" : "by the pilot"}`,
  `Debrief: ${story.debriefCame ? "came" : "none"}`,
  `Classification: ${dash(story.classification)}`,
  `Waits: ${story.waits.length === 0 ? "none recorded" : story.waits.map((w) => `${w.from} to ${w.to}, ${spanInWords(w.seconds)}`).join("; ")}`,
];
