// PROTOTYPE — throwaway. What the map knows about the steps: their lane, their plain words, and how they link.
/* eslint-disable */
import type { FlightEvent, FlightFile, FlightSummary } from "../data";

export type Ev = FlightEvent;
export type LaneId = "pilot" | "runtime" | "code" | "designer" | "gate" | "consolidator" | "evaluator" | "analyzer";
export const LANES: { id: LaneId; name: string; does: string; more: string }[] = [
  { id: "pilot", name: "Pilot", does: "flies the conversation", more: "The person who practises. Only the pilot ends a flight." },
  { id: "runtime", name: "Runtime", does: "speaks as client or simulator", more: "One model with one voice in each turn: the simulated client, or the simulator when it helps. Before any word it writes a hidden Move saying what it is about to do, and our code checks the Move." },
  { id: "code", name: "Our code", does: "draws, checks, joins, records", more: "Not a model. It draws the aim and the Collins concept, decides what each model is allowed to receive, checks every answer, and writes the flight record." },
  { id: "designer", name: "Package Designer", does: "invents the scene and the facts", more: "Writes the Flight Package in two turns: first the scene, the client and the facts, then how the flight will be judged." },
  { id: "gate", name: "Package Quality Gate", does: "judges each package", more: "Gives one finding for every rule. Our code turns the findings into a verdict: fly it, or send it back." },
  { id: "consolidator", name: "Consolidator", does: "shows the Collins concept", more: "After the flight it shows the pilot the flight's Collins concept and where it lived in the conversation. It judges nothing." },
  { id: "evaluator", name: "Evaluator", does: "writes the debrief", more: "Reads the conversation in a fresh context and writes the debrief. It also answers the pilot's disputes." },
  { id: "analyzer", name: "Session Analyzer", does: "studies the help given", more: "Records which help the pilot received and what followed. It writes for the design team; the pilot does not see it." },
];
export const laneName = (id: LaneId) => LANES.find((l) => l.id === id)!.name;

const LANE_OF: Record<string, LaneId> = {
  request: "pilot", "scene shown": "pilot", "pilot message": "pilot", "end flight": "pilot", "consolidation closed": "pilot",
  "debrief shown": "pilot", "feedback opened": "pilot", "pilot dispute turn": "pilot", "debrief closed": "pilot",
  runtime: "runtime", "package designer": "designer", "package quality gate": "gate", consolidator: "consolidator",
  evaluator: "evaluator", "dispute talk": "evaluator", "dispute decision": "evaluator", "session analyzer": "analyzer",
};
export const laneOf = (e: Ev): LaneId => LANE_OF[e.step] ?? "code";
export const good = (e: Ev) => e.data.outcome === "accepted" || e.data.outcome === "delivered";
export const isTalk = (e: Ev) => e.step === "runtime" || e.step === "pilot message";
export const aimOf = (s: FlightSummary) => String(s.brief?.aim ?? "").replace(/^PC §[\d.]+\s*/, "");
export const clientOf = (s: FlightSummary): string => s.brief?.scenarioVariationConstraints?.simulatedClientName ?? "";

const tryWord = (e: Ev) => (e.retry > 0 ? `, try ${e.retry + 1}` : "");
/** A step named as a thing, for links: "Package Designer, package 1, turn 2". */
export function nameOf(e: Ev): string {
  switch (e.step) {
    case "runtime": return `Runtime, turn ${e.turnIndex}${tryWord(e)}`;
    case "pilot message": return `Pilot, reply ${e.turnIndex}`;
    case "package designer": return `Package Designer, package ${e.attempt}, turn ${e.turnIndex}${tryWord(e)}`;
    case "package quality gate": return `Package Quality Gate, package ${e.attempt}${tryWord(e)}`;
    case "quality gate report": return `Verdict on package ${e.attempt}`;
    case "code checks": return `Code checks of package ${e.attempt}`;
    case "practice brief": return "Practice brief";
    case "bundle": return "Collins material";
    case "session evidence package": return "Help profile";
    case "undeclared-help comparison": return "Comparison of undeclared help";
    case "consolidator": case "evaluator": return `${laneName(laneOf(e))}${tryWord(e)}`;
    case "session analyzer": return `Session Analyzer${tryWord(e)}`;
    default: return e.step.charAt(0).toUpperCase() + e.step.slice(1);
  }
}
export function shortOf(e: Ev): string {
  const m: Record<string, string> = {
    request: "asks", "practice brief": "brief", bundle: "Collins", "code checks": "checks", "quality gate report": e.data.verdict === "approve" ? "fly it" : "send back",
    "package loop exhausted": "gave up", "preparation failed": "failed", "package flown": "chosen", "scene shown": "scene", "end flight": "ends", "consolidation closed": "closed concept",
    "dropped declarations": "dropped?", "shared quotes": "quotes", "session evidence package": "profile", "undeclared-help comparison": "compare", "debrief shown": "debrief",
    "feedback opened": "feedback", acknowledgment: "thanks", "debrief closed": "closes",
  };
  if (e.step === "package designer") return e.turnIndex === 1 ? "scene" : "judging";
  if (e.isModelCall) return e.data.outcome === "refused" ? "refused" : good(e) ? "" : (e.data.outcome ?? "");
  return m[e.step] ?? "";
}
/** The step in one plain sentence. */
export function sentenceOf(e: Ev): string {
  const o = e.data.outcome;
  const bad = o === "refused" ? "Our code refused it." : o === "failed" ? "The call failed." : o === "stopped" ? "It was stopped." : "";
  const again = e.retry > 0 ? ` (try ${e.retry + 1})` : "";
  switch (e.step) {
    case "request": return "The pilot asked for a flight";
    case "practice brief": return "Our code drew the aim, the concept and the client's name";
    case "bundle": return "Our code collected the Collins material for this flight";
    case "package designer": return `The Package Designer wrote ${e.turnIndex === 1 ? "the scene, the client and the facts" : "how the flight will be judged"} for package ${e.attempt}${again}. ${bad}`;
    case "code checks": return `Our code checked package ${e.attempt}: ${(e.data.checks ?? []).filter((c: any) => !c.passed).length || "nothing"} failed`;
    case "package quality gate": return `The Package Quality Gate judged package ${e.attempt} against every rule${again}. ${bad}`;
    case "quality gate report": return e.data.verdict === "approve" ? `Package ${e.attempt} was approved` : `Package ${e.attempt} was sent back, for ${e.data.blockingReasons?.length} reason${e.data.blockingReasons?.length === 1 ? "" : "s"}`;
    case "package loop exhausted": return "The last package was sent back too, so no flight was prepared";
    case "preparation failed": return "The preparation failed, so no flight was prepared";
    case "package flown": return `Package ${e.data.packageAttempt} became the flight`;
    case "scene shown": return "The pilot opened the flight and saw the scene";
    case "runtime": {
      const mv = e.data.output?.move;
      if (!mv) return `The Runtime was asked for turn ${e.turnIndex}${again}. ${bad}`;
      return `${mv.voice === "simulator" ? (mv.scaffold ? "The simulator stepped in to help" : "The simulator spoke") : "The client spoke"}, turn ${e.turnIndex}${again}. ${bad}`;
    }
    case "pilot message": return `The pilot replied to turn ${e.turnIndex}`;
    case "end flight": return "The pilot ended the flight";
    case "consolidator": return `The Consolidator showed where the concept lived in the conversation${again}. ${bad}`;
    case "evaluator": return `The Evaluator wrote the debrief${again}. ${bad}`;
    case "session analyzer": return `The Session Analyzer studied the help the pilot got${again}. ${bad}`;
    case "dropped declarations": return e.data.dropped?.length ? "Our code listed help that was declared in a refused turn and then dropped" : "Our code looked for help that was declared and then dropped, and found none";
    case "shared quotes": return "Our code listed the quotes that both the Consolidator and the Evaluator used";
    case "session evidence package": return "Our code joined the Session Analyzer's judgments with the record";
    case "undeclared-help comparison": return "Our code compared who noticed help that the Runtime did not declare";
    case "consolidation closed": return "The pilot closed the page about the Collins concept";
    case "debrief shown": return "The pilot saw the debrief";
    case "feedback opened": return "The pilot sent a dispute or feedback";
    case "acknowledgment": return "The pilot's feedback was acknowledged";
    case "debrief closed": return "The pilot closed the debrief";
    case "dispute talk": return `The Evaluator talked the dispute through. ${bad}`;
    case "dispute decision": return `The Evaluator decided the dispute. ${bad}`;
    default: return nameOf(e);
  }
}

/** The step or steps that led straight to this one: the thread the map draws. */
export function sources(events: Ev[], e: Ev): Ev[] {
  const before = events.filter((x) => x.n < e.n);
  const last = (f: (x: Ev) => boolean) => before.findLast(f);
  const step = (...s: string[]) => last((x) => s.includes(x.step) && (!x.isModelCall || good(x)));
  if (e.isModelCall && e.retry > 0) return list(last((x) => x.step === e.step && x.attempt === e.attempt && x.turnIndex === e.turnIndex));
  const inPackage = (s: string) => last((x) => x.step === s && x.attempt === e.attempt && (!x.isModelCall || good(x)));
  switch (e.step) {
    case "practice brief": return list(step("request"));
    case "bundle": return list(step("practice brief"));
    case "package designer": return list(e.turnIndex === 1 ? step("quality gate report") ?? step("bundle") : inPackage("package designer"));
    case "code checks": case "package quality gate": return list(inPackage("package designer"));
    case "quality gate report": return list(inPackage("package quality gate"), inPackage("code checks"));
    case "package flown": case "package loop exhausted": return list(step("quality gate report"));
    case "scene shown": return list(step("package flown"));
    case "runtime": return list(step("pilot message") ?? step("scene shown"));
    case "pilot message": case "end flight": return list(step("runtime"));
    case "dropped declarations": case "consolidator": case "session analyzer": return list(step("end flight"));
    case "evaluator": return list(e.attempt ? last((x) => x.attempt === e.attempt) : step("end flight"));
    case "shared quotes": return list(step("consolidator"), step("evaluator"));
    case "session evidence package": return list(step("session analyzer"));
    case "undeclared-help comparison": return list(step("session evidence package"), step("evaluator"));
    case "consolidation closed": return list(step("consolidator"));
    case "debrief shown": return list(step("evaluator"));
    case "feedback opened": return list(step("debrief shown"));
    case "debrief closed": return list(step("debrief shown") ?? step("consolidation closed"));
    default: return list(last((x) => e.attempt !== "" && x.attempt === e.attempt) ?? last(() => true));
  }
}
const list = (...x: (Ev | undefined)[]) => x.filter((y): y is Ev => y !== undefined);

/** A context part's version is either an authored version or the key of the step it came from. */
export const fromStep = (events: Ev[], version: string): Ev | undefined => events.find((x) => x.key === version);
export const WHOLE_TALK = ["flight-transcript", "runtime-moves-view", "declared-route"];
export const TALK_PARTS = ["runtime-conversation-turns", "talk-conversation-turns", "designer-conversation-turns"];

export interface Use { by: Ev; part: string; inside: boolean }
/** The later model calls that this step's result was sent to. */
export function sentTo(events: Ev[], e: Ev): Use[] {
  const out: Use[] = [];
  const spoken = isTalk(e) && (!e.isModelCall || good(e));
  for (const c of events) {
    if (c.n <= e.n) continue;
    for (const p of c.contextParts ?? []) {
      if (p.version === e.key) out.push({ by: c, part: p.artifact, inside: false });
      else if (spoken && (p.artifact === "runtime-conversation-turns" || p.artifact === "flight-transcript")) out.push({ by: c, part: p.artifact, inside: true });
    }
  }
  return out;
}
export const previousCall = (events: Ev[], e: Ev) => events.findLast((x) => x.n < e.n && x.isModelCall && x.step === e.step);

export const ARTIFACT: Record<string, { name: string; what: string }> = {
  "role-contract": { name: "Its instructions", what: "The role's contract: what it must do and must never do" },
  "force-words": { name: "How to read the rules", what: "What must, should and may mean" },
  "scenario-grammar": { name: "Scenario rules", what: "What a good scene is made of" },
  "variation-policy": { name: "Variation rules", what: "How different a new flight must be" },
  "collins-grounding-policy": { name: "Rules for using Collins", what: "When a claim about Collins is allowed" },
  "package-quality-rubric": { name: "Quality rules", what: "The rules the Gate gives findings on" },
  "capability-text": { name: "The capability practised", what: "What the flight's aim means" },
  "flight-format-text": { name: "The flight format", what: "What a conversational simulation is" },
  "scaffold-ladder-text": { name: "The ladder of help", what: "From a light nudge to teaching directly" },
  "evaluation-authority-text": { name: "What a debrief may claim", what: "The limits on judging the pilot" },
  "flight-language-text": { name: "The flight's language", what: "How to write in this flight's language" },
  "practice-brief": { name: "Practice brief", what: "The aim, the concept, the client's name, what to avoid" },
  "collins-evidence-bundle": { name: "Collins material", what: "All of Collins this model gets to see" },
  "designer-output": { name: "The package to judge", what: "What the Package Designer wrote" },
  "rejected-package": { name: "The package sent back", what: "The earlier try, to be improved" },
  "quality-gate-report": { name: "Why it was sent back", what: "The verdict on the earlier package" },
  "last-flown-package-on-aim": { name: "The last package on this aim", what: "So the new one is different" },
  "flight-package": { name: "Flight Package", what: "The scene, the facts and how to judge" },
  "run-state": { name: "Where the flight stands", what: "Which turn is next" },
  "runtime-conversation-turns": { name: "The conversation so far", what: "Every turn, as real turns" },
  "talk-conversation-turns": { name: "The dispute's conversation", what: "Every turn, as real turns" },
  "designer-conversation-turns": { name: "Its own first turn", what: "What it wrote a moment ago" },
  "flight-transcript": { name: "The whole conversation", what: "Every word the pilot and the Runtime said" },
  "runtime-moves-view": { name: "The Runtime's Moves", what: "What the Runtime declared, in part" },
  "designer-output-schema": { name: "The Designer's answer form", what: "The package and its Collins responses" },
  "gate-findings-schema": { name: "The Gate's findings form", what: "One finding for every rule" },
  "runtime-move-schema": { name: "The Move and message form", what: "The hidden Move, then the words" },
  "consolidator-output-schema": { name: "The Consolidator's form", what: "The concept and where it appeared" },
  "evaluation-report-schema": { name: "The Evaluation Report form", what: "The debrief, the class, the judgments" },
  "session-analyzer-output-schema": { name: "The Session Analyzer's form", what: "Help, observations, what is unknowable" },
  "declared-route": { name: "The route through the flight", what: "How much help was declared, in short" },
};
export function artifactOf(id: string): { name: string; what: string } {
  const hit = ARTIFACT[id];
  if (hit) return hit;
  if (id.endsWith("schema")) return { name: id.includes("turn-2") ? "The form for turn 2" : id.includes("turn-1") ? "The form for turn 1" : id === "flight-package-schema" ? "The package's whole form" : "The form to fill in", what: "The shape its answer must have" };
  const s = id.replaceAll("-", " ");
  return { name: s.charAt(0).toUpperCase() + s.slice(1), what: "" };
}
export const originKind = (events: Ev[], p: { artifact: string; version: string }): "flight" | "form" | "text" | "other" =>
  p.version.includes(" | ") ? (fromStep(events, p.version) ? "flight" : "other") : p.artifact.endsWith("schema") ? "form" : "text";

export const ms = (a: string, b: string) => Date.parse(b) - Date.parse(a);
export function span(x: number): string {
  if (x < 1000) return "under 1 s";
  const s = Math.round(x / 1000);
  if (s < 60) return `${s < 10 ? (x / 1000).toFixed(1) : s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min${s % 60 && m < 10 ? ` ${s % 60} s` : ""}`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${Math.round(h / 24)} days`;
}
export const size = (chars: number) => (chars < 1000 ? `${chars} characters` : `${(chars / 1000).toFixed(chars < 10000 ? 1 : 0)}k characters`);
export const num = (x: number) => x.toLocaleString("en-US");
export const day = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const clock = (at: string) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** The record holds when a call ended, not when it started, so this counts from the step it waited for. */
export function took(events: Ev[], e: Ev): string {
  const from = sources(events, e)[0];
  if (!from) return "not known";
  const t = ms(from.at, e.at);
  if (t < 300) return "not recorded (stamped at once)";
  if (t > 30 * 60_000) return `not known (${span(t)} after the step before)`;
  return `about ${span(t)}`;
}

export interface Flag { text: string; n: number; kind: "stop" | "look" }
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const turns = (t: number[]) => `turn${t.length === 1 ? "" : "s"} ${t.join(", ")}`;
export function flagsOf(f: FlightFile): Flag[] {
  const out: Flag[] = [];
  const ev = f.events;
  const seen = new Set<string>();
  for (const e of ev) {
    if (e.isModelCall && !good(e)) {
      const k = [e.step, e.attempt, e.turnIndex].join("|");
      if (seen.has(k)) continue;
      seen.add(k);
      const all = ev.filter((x) => [x.step, x.attempt, x.turnIndex].join("|") === k);
      const lost = all.filter((x) => !good(x));
      const who = laneName(laneOf(e)) + (e.step === "package quality gate" || e.step === "package designer" ? ` on package ${e.attempt}` : e.step === "runtime" ? ` turn ${e.turnIndex}` : "");
      const ok = all.some(good);
      const word = lost.every((x) => x.data.outcome === "refused") ? "refused" : "refused or failed";
      out.push({ n: e.n, kind: ok ? "look" : "stop", text: ok ? `${who}: ${word} ${times(lost.length)}, then accepted` : `${who}: ${word} ${times(lost.length)}, never accepted${e.step === "evaluator" ? ", so no debrief" : ""}` });
    }
    if (e.step === "quality gate report" && e.data.verdict !== "approve") out.push({ n: e.n, kind: "look", text: `Package ${e.attempt} sent back` });
    if (e.step === "code checks" && e.data.checks?.some((c: any) => !c.passed)) out.push({ n: e.n, kind: "look", text: `Package ${e.attempt} failed a code check` });
    if (e.step === "package loop exhausted" || e.step === "preparation failed") out.push({ n: e.n, kind: "stop", text: "No flight was prepared" });
    if (e.step === "dropped declarations" && e.data.dropped?.length) out.push({ n: e.n, kind: "look", text: `${e.data.dropped.length} dropped declaration${e.data.dropped.length === 1 ? "" : "s"}` });
    if (e.step === "undeclared-help comparison") {
      const t = undeclared(f);
      if (t.length) out.push({ n: e.n, kind: "look", text: `Help not declared: ${turns(t)}` });
    }
    if (e.step === "evaluator" && good(e) && e.data.output?.packageProblems?.length) out.push({ n: e.n, kind: "look", text: `Package problem noted by the Evaluator` });
    if (e.step === "feedback opened") out.push({ n: e.n, kind: "look", text: "The pilot sent feedback" });
  }
  return out.sort((a, b) => (a.kind === b.kind ? a.n - b.n : a.kind === "stop" ? -1 : 1));
}
export function undeclared(f: FlightFile): number[] {
  const d = f.events.findLast((e) => e.step === "undeclared-help comparison")?.data;
  return d ? [...d.both, ...d.evaluatorOnly, ...d.analyzerOnly].sort((a: number, b: number) => a - b) : [];
}
/** IDs in the record, in words: Collins nodes, scenario facts, planned pressures. */
export function lexiconOf(f: FlightFile): Record<string, string> {
  const out: Record<string, string> = {};
  for (const x of f.events.find((e) => e.step === "bundle")?.data.entries ?? []) out[x.nodeId] = x.nodeName;
  const p = f.built?.flownPackage;
  for (const x of p?.scenarioWorld?.facts ?? []) out[x.id] = x.statement;
  for (const x of p?.validPerturbations ?? []) out[x.id] = x.description;
  for (const x of p?.evaluationContract?.attractiveFailures ?? []) out[x.id] = x.description;
  for (const e of f.events) out[e.key] = nameOf(e);
  return out;
}
export interface Note { id: number; flightId: string; n: number | null; text: string }
