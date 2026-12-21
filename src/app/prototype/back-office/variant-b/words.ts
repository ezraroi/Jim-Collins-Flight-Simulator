// PROTOTYPE — throwaway. Plain words for the record, and everything worked out from it.
/* eslint-disable */
import type { FlightEvent, FlightFile, FlightSummary } from "../data";

export const COMPONENT: Record<string, string> = {
  "package designer": "Package Designer", "package quality gate": "Package Quality Gate", runtime: "Runtime",
  consolidator: "Consolidator", evaluator: "Evaluator", "session analyzer": "Session Analyzer",
  "dispute talk": "Evaluator (dispute talk)", "dispute decision": "Evaluator (dispute decision)",
};
export const aimOf = (s: FlightSummary) => String(s.brief?.aim ?? "").replace(/^PC §[\d.]+\s*/, "") || "No aim recorded";
export const clientOf = (s: FlightSummary) => s.brief?.scenarioVariationConstraints?.simulatedClientName ?? "No client";
export const STANDS = { active: "Active", finished: "Finished", "no flight prepared": "No flight prepared" };

const p2 = (n: number) => String(n).padStart(2, "0");
export const clock = (at: string, secs = false) => { const d = new Date(at); return `${p2(d.getHours())}:${p2(d.getMinutes())}${secs ? `:${p2(d.getSeconds())}` : ""}`; };
export const day = (at: string) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export const num = (n: number) => n.toLocaleString("en-US");
export const size = (chars: number) => (chars < 1000 ? `${chars} chars` : `${(chars / 1000).toFixed(chars < 10000 ? 1 : 0)}k chars`);
export const lasts = (s: number) => {
  if (s < 10) return `${s.toFixed(1)} s`;
  if (s < 90) return `${Math.round(s)} s`;
  const m = Math.round(s / 60);
  return m < 90 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const ORD = ["first", "second", "third", "fourth", "fifth", "sixth"];
export const ord = (n: number) => ORD[n] ?? `${n + 1}th`;

const spot = (e: FlightEvent) => `${e.step}|${e.attempt}|${e.turnIndex}`;
/** Every try of the same piece of work, in order. */
export const tries = (f: FlightFile, e: FlightEvent) => f.events.filter((x) => x.isModelCall && spot(x) === spot(e));
export const tryNumber = (f: FlightFile, e: FlightEvent) => tries(f, e).findIndex((x) => x.n === e.n);
export const previousCall = (f: FlightFile, e: FlightEvent) => f.events.filter((x) => x.step === e.step && x.n < e.n).at(-1);
export const bad = (e: FlightEvent) => e.data.outcome === "refused" || e.data.outcome === "failed";
export const isDispute = (e: FlightEvent) => e.step === "feedback opened" && e.data.disputeType !== "experience authority";

/** The moment the work could start. The record keeps only when a step ended. */
export function startOf(f: FlightFile, e: FlightEvent): FlightEvent | undefined {
  const before = f.events.filter((x) => x.n < e.n);
  const last = (test: (x: FlightEvent) => boolean) => before.filter(test).at(-1);
  const i = tryNumber(f, e);
  if (i > 0) return tries(f, e)[i - 1];
  if (e.step === "runtime") return last((x) => x.step === "pilot message" || x.step === "scene shown");
  if (["consolidator", "evaluator", "session analyzer"].includes(e.step)) return last((x) => x.step === "end flight");
  return last(() => true);
}
/** Seconds, or null when the record gives both steps one time. */
export function took(f: FlightFile, e: FlightEvent): number | null {
  const s = startOf(f, e);
  if (!s) return null;
  const secs = (+new Date(e.at) - +new Date(s.at)) / 1000;
  return secs < 0.05 ? null : secs;
}

export interface Line { who: string; what: string; words?: string }
/** One line of the steps list: who, what they did, and the first of their words. */
export function line(f: FlightFile, e: FlightEvent): Line {
  const d = e.data, out = d.output ?? {};
  const calls = (what: string, words?: string): Line => {
    const i = e.isModelCall ? tryNumber(f, e) : 0;
    const again = i > 0 ? `${ord(i)[0]!.toUpperCase()}${ord(i).slice(1)} try: ` : "";
    if (d.outcome === "refused") return { who: COMPONENT[e.step] ?? e.step, what: `${again}${again ? "its" : "Its"} output was refused`, words: d.reasons?.[0] };
    if (d.outcome === "failed") return { who: COMPONENT[e.step] ?? e.step, what: `${again}${again ? "the" : "The"} call failed`, words: d.error?.message };
    if (d.outcome === "stopped") return { who: COMPONENT[e.step] ?? e.step, what: `${again}${again ? "the" : "The"} call was stopped` };
    return { who: COMPONENT[e.step] ?? e.step, what: again ? again + what[0]!.toLowerCase() + what.slice(1) : what, words };
  };
  switch (e.step) {
    case "request": return { who: "Pilot", what: "Asked for a flight", words: d.language };
    case "practice brief": return { who: "Our code", what: "Drew the aim and the client", words: aimOf(f.summary) };
    case "bundle": return { who: "Our code", what: "Gathered the Collins material", words: d.entries?.[0]?.nodeName };
    case "package designer": return calls(e.turnIndex === 2 ? "Wrote the tests and the standard" : "Wrote the scene and its facts", e.turnIndex === 2 ? undefined : out.package?.initialScene);
    case "code checks": { const no = (d.checks ?? []).filter((c: any) => !c.passed); return { who: "Our code", what: no.length ? `${plural(no.length, "check")} did not pass` : "Checked the package: all passed", words: no[0]?.detail }; }
    case "package quality gate": { const no = (out.findings ?? []).filter((x: any) => x.result === "fail").length; return calls(no ? `Found ${plural(no, "broken rule")}` : "Found no broken rule", `of ${out.findings?.length ?? 0} judged`); }
    case "quality gate report": return { who: "Our code", what: d.verdict === "approve" ? "Approved the package" : "Sent the package back", words: d.blockingReasons?.[0]?.reason };
    case "package loop exhausted": return { who: "Our code", what: "Gave up: no package was approved" };
    case "preparation failed": return { who: "Our code", what: "Preparing the flight failed" };
    case "package flown": return { who: "Our code", what: `Chose package ${d.packageAttempt} to fly` };
    case "scene shown": return { who: "Pilot", what: "Saw the scene", words: f.built.flownPackage?.initialScene };
    case "pilot message": return { who: "Pilot", what: "", words: d.text };
    case "runtime": { const l = calls("", out.message); return bad(e) || d.outcome === "stopped" ? l : { ...l, who: out.move?.voice === "simulator" ? "Simulator" : "Client" }; }
    case "end flight": return { who: "Pilot", what: "Ended the flight" };
    case "consolidator": return calls("Wrote the consolidation", out.concept?.meaning);
    case "consolidation failed": return { who: "Our code", what: "No consolidation could be made" };
    case "consolidation closed": return { who: "Pilot", what: "Moved on from the consolidation" };
    case "evaluator": return calls("Wrote the debrief", out.classification?.label);
    case "debrief failed": return { who: "Our code", what: "No debrief could be made" };
    case "debrief shown": return { who: "Pilot", what: "Saw the debrief", words: debriefAt(f, e)?.debrief?.firstLayer };
    case "session analyzer": return calls("Judged the help given", plural(out.observations?.length ?? 0, "observation"));
    case "session analyzer failed": return { who: "Our code", what: "The Session Analyzer's work failed for good", words: d.reason };
    case "session analyzer reopened": return { who: "Our code", what: "The Session Analyzer was asked to run again" };
    case "session evidence package": return { who: "Our code", what: "Joined the analysis with the record" };
    case "undeclared-help comparison": { const n = new Set([...(d.both ?? []), ...(d.evaluatorOnly ?? []), ...(d.analyzerOnly ?? [])]).size; return { who: "Our code", what: "Compared undeclared help", words: n ? plural(n, "turn") : "none found" }; }
    case "dropped declarations": return { who: "Our code", what: "Looked for dropped declarations", words: d.dropped?.length ? plural(d.dropped.length, "found", "found") : "none found" };
    case "shared quotes": return { who: "Our code", what: "Listed quotes used twice", words: plural(d.shared?.length ?? 0, "quote") };
    case "feedback opened": return { who: "Pilot", what: isDispute(e) ? "Opened a dispute" : "Gave feedback", words: d.pilotText ?? String(d.option ?? "").replace(/-/g, " ") };
    case "pilot dispute turn": return { who: "Pilot", what: "Wrote in the dispute", words: d.text ?? d.pilotText };
    case "dispute talk": return calls("Answered the dispute", out.message ?? out.text);
    case "talk ended": return { who: "Pilot", what: "Ended the dispute talk" };
    case "dispute decision": return calls("Decided the dispute", out.outcome);
    case "decision failed": return { who: "Our code", what: "The dispute could not be decided" };
    case "acknowledgment": return { who: "Our code", what: "Thanked the pilot", words: d.text };
    case "debrief closed": return { who: "Pilot", what: "Closed the debrief" };
    case "design-team read": return { who: "Design team", what: "Read the flight", words: d.findings };
    default: return calls(e.step);
  }
}
export function title(f: FlightFile, e: FlightEvent): string {
  const l = line(f, e);
  if (e.step === "pilot message") return `The pilot wrote, after turn ${e.turnIndex}`;
  if (e.step === "runtime" && !l.what) return `The ${l.who.toLowerCase()} spoke, turn ${e.turnIndex}`;
  const who = l.who === "Our code" ? l.who : `The ${["Pilot", "Design team"].includes(l.who) ? l.who.toLowerCase() : l.who}`;
  const what = l.what[0]!.toLowerCase() + l.what.slice(1);
  return /^(its|the) |try: /.test(what) ? `${who}, ${what.startsWith("its") || what.startsWith("the") ? "first try: " : ""}${what}` : `${who} ${what}`;
}
export const debriefAt = (f: FlightFile, e: FlightEvent) => f.events.filter((x) => (x.step === "evaluator" || x.step === "dispute decision") && x.n < e.n && x.data.outcome === "accepted").at(-1)?.data.output;

export const pilotSaw = (e: FlightEvent) =>
  ["scene shown", "pilot message", "debrief shown", "feedback opened", "acknowledgment", "pilot dispute turn"].includes(e.step) ||
  (["runtime", "dispute talk"].includes(e.step) && !bad(e)) || (e.step === "consolidator" && e.data.outcome === "accepted");

export interface Flag { n: number; kind: string; text: string; big?: boolean }
/** What the record itself says went wrong or was pointed at, each tied to one step. */
export function flagsOf(f: FlightFile): Flag[] {
  const out: Flag[] = [];
  const turn = (t: number) => f.events.filter((x) => x.step === "runtime" && x.turnIndex === t && !bad(x)).at(-1)?.n;
  for (const e of f.events) {
    const d = e.data, who = COMPONENT[e.step] ?? "";
    if (e.isModelCall && bad(e)) {
      const t = tries(f, e);
      const gaveUp = t.at(-1)!.n === e.n && f.summary.stands !== "active";
      out.push({ n: e.n, kind: d.outcome === "failed" ? "Failed" : "Refused", big: gaveUp, text: gaveUp ? `${who}: ${t.length > 1 ? `all ${t.length} tries were refused or failed` : "its only try was refused or failed"}, and its work was never done` : `${who}: ${ord(tryNumber(f, e))} try` });
    }
    if (e.step === "code checks") for (const c of (d.checks ?? []).filter((c: any) => !c.passed)) out.push({ n: e.n, kind: "Check", text: `Package ${e.attempt} did not pass check ${c.check}` });
    if (e.step === "quality gate report" && d.verdict !== "approve") out.push({ n: e.n, kind: "Sent back", text: `Package ${e.attempt} was sent back for ${plural(d.blockingReasons?.length ?? 0, "reason")}` });
    if (["package loop exhausted", "preparation failed", "consolidation failed", "debrief failed", "decision failed", "session analyzer failed"].includes(e.step)) out.push({ n: e.n, kind: "Gave up", big: true, text: line(f, e).what });
    if (e.step === "evaluator" && d.outcome === "accepted") {
      for (const u of d.output.undeclaredHelp ?? []) out.push({ n: turn(u.turnIndex) ?? e.n, kind: "Undeclared help", text: `Turn ${u.turnIndex}: help the Runtime did not declare, named by the Evaluator` });
      for (const _ of d.output.packageProblems ?? []) out.push({ n: e.n, kind: "Package problem", text: "The Evaluator recorded a problem in the Flight Package" });
    }
    if (e.step === "undeclared-help comparison") for (const t of d.analyzerOnly ?? []) out.push({ n: turn(t) ?? e.n, kind: "Undeclared help", text: `Turn ${t}: help the Runtime did not declare, named by the Session Analyzer only` });
    if (e.step === "dropped declarations") for (const _ of d.dropped ?? []) out.push({ n: e.n, kind: "Dropped", text: "A Runtime declaration was dropped" });
    if (e.step === "feedback opened") out.push({ n: e.n, kind: isDispute(e) ? "Dispute" : "Feedback", text: isDispute(e) ? "The pilot disputed the debrief" : "The pilot gave feedback on the flight" });
  }
  return out.sort((a, b) => a.n - b.n);
}

export interface Group { name: string; note: string; events: FlightEvent[] }
export function groupsOf(f: FlightFile): Group[] {
  const groups: Group[] = [];
  const put = (name: string, e: FlightEvent) => { const g = groups.find((g) => g.name === name); if (g) g.events.push(e); else groups.push({ name, note: "", events: [e] }); };
  let phase = "Before the package";
  for (const e of f.events) {
    if (["package designer", "code checks", "package quality gate", "quality gate report"].includes(e.step)) { put(`Package ${e.attempt}`, e); continue; }
    if (["package flown", "scene shown"].includes(e.step)) phase = "The conversation";
    if (["consolidator", "evaluator", "session analyzer", "dropped declarations"].includes(e.step)) phase = "After the flight";
    if (["consolidation closed", "debrief shown", "feedback opened"].includes(e.step) && !f.events.some((x) => x.n > e.n && x.isModelCall && x.attempt === "")) phase = "Debrief and feedback";
    put(phase, e);
  }
  for (const g of groups) {
    const verdict = g.events.find((e) => e.step === "quality gate report")?.data.verdict;
    if (verdict) g.note = verdict === "approve" ? "approved" : "sent back";
    if (g.name === "The conversation") g.note = plural(g.events.filter((e) => e.step === "runtime" && !bad(e)).length, "turn");
  }
  return groups;
}

const strings = (v: any, key = ""): string[] =>
  ["stamp", "producedWith", "requestId", "usage", "outputSchema", "context"].includes(key) ? [] :
  typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap((x) => strings(x)) : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => strings(x, k)) : [];
export const textOf = (f: FlightFile, e: FlightEvent) =>
  (e.step === "scene shown" ? [f.built.flownPackage?.initialScene ?? ""] : e.step === "debrief shown" ? strings(debriefAt(f, e)?.debrief) : strings(e.data)).join(" · ");

/** What one model call was sent, piece by piece, in the order the model received it. */
export interface Piece { role: "system" | "user" | "assistant"; message: number; text: string; name: string | null; body: string; thinking?: boolean; isNew?: boolean; before?: string }
export function piecesOf(e: FlightEvent): Piece[] {
  const r = e.data.context!.request;
  const piece = (role: Piece["role"], message: number, b: any): Piece => {
    const text = b.text ?? (b.type === "thinking" ? b.thinking || "(The model's own thinking, sent back to it. The record holds it sealed, so it cannot be read.)" : JSON.stringify(b, null, 2));
    const m = /^<artifact name="([^"]+)"[^>]*>\n?([\s\S]*?)\n?<\/artifact>\s*$/.exec(text);
    return { role, message, text, name: role === "system" ? "role-contract" : (m?.[1] ?? null), body: m?.[2] ?? text, thinking: b.type === "thinking" };
  };
  return [...r.system.map((b) => piece("system", 0, b)), ...r.messages.flatMap((m, i) => m.content.map((b) => piece(m.role, i + 1, b)))];
}
export function compare(now: Piece[], was: Piece[] | null): Piece[] {
  if (!was) return now;
  return now.map((p) => {
    if (was.some((w) => w.role === p.role && w.text === p.text)) return { ...p, isNew: false };
    return { ...p, isNew: true, before: p.name ? was.find((w) => w.name === p.name)?.body : undefined };
  });
}
export const sentence = (s: string) => { const t = s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ").toLowerCase(); return t[0] ? t[0].toUpperCase() + t.slice(1) : t; };
const PART: Record<string, string> = { "role-contract": "Role Contract (its instructions)", "collins-evidence-bundle": "Collins material for this flight", "flight-package": "Flight Package", "run-state": "Where the flight stands", "practice-brief": "Practice Brief", "designer-output": "The package to judge", "rejected-package": "The package that was sent back", "quality-gate-report": "Why it was sent back", "flight-transcript": "The conversation, as the pilot saw it", "runtime-moves-view": "The Runtime's hidden Moves", "declared-route": "The help the Runtime declared" };
export const partName = (n: string) => PART[n] ?? sentence(n).replace(/collins/i, "Collins");

export type Diff = { sign: "+" | "-" | " "; text: string }[];
export function lineDiff(a: string, b: string): Diff | null {
  const x = a.split("\n"), y = b.split("\n");
  if (x.length * y.length > 4e6) return null;
  const L = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i]![j] = x[i] === y[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const out: Diff = [];
  let i = 0, j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { out.push({ sign: " ", text: x[i]! }); i++; j++; }
    else if (i < x.length && (j >= y.length || L[i + 1]![j]! >= L[i]![j + 1]!)) out.push({ sign: "-", text: x[i++]! });
    else out.push({ sign: "+", text: y[j++]! });
  }
  return out;
}

/** Counts across flights. */
export interface Count { id: string; group: "refused" | "waits"; name: string; value: string; note: string; explain: string; items: { f: FlightFile; n: number; text: string; order: number }[]; of?: number }
export function countsOf(files: FlightFile[]): Count[] {
  const out: Count[] = [];
  for (const step of Object.keys(COMPONENT)) {
    const first = files.flatMap((f) => f.events.filter((e) => e.step === step && tryNumber(f, e) === 0).map((e) => ({ f, e })));
    if (!first.length) continue;
    const no = first.filter(({ e }) => bad(e));
    out.push({ id: step, group: "refused", name: COMPONENT[step]!, value: `${no.length} of ${first.length}`, note: "", of: first.length,
      explain: `The ${COMPONENT[step]} was asked for ${plural(first.length, "piece")} of work. This is how many times its first output was refused or failed.`,
      items: no.map(({ f, e }) => { const t = tries(f, e); const ok = t.findIndex((x) => !bad(x)); return { f, n: e.n, order: 0, text: `${e.data.reasons?.[0] ?? e.data.error?.message ?? ""} — ${ok > 0 ? `the ${ord(ok)} try was accepted` : `no try was accepted (${t.length} made)`}` }; }) });
  }
  const wait = (id: string, name: string, explain: string, find: (f: FlightFile) => { n: number; s: number; text: string }[]) => {
    const items = files.flatMap((f) => find(f).map((x) => ({ f, n: x.n, order: x.s, text: `${lasts(x.s)} · ${x.text}` }))).sort((a, b) => b.order - a.order);
    if (items.length) out.push({ id, group: "waits", name, explain, value: lasts(items[Math.floor(items.length / 2)]!.order), note: `longest ${lasts(items[0]!.order)}`, items });
  };
  const secs = (a: string, b: string) => (+new Date(b) - +new Date(a)) / 1000;
  const one = (f: FlightFile, from: string, test: (e: FlightEvent) => boolean, text: string) => { const a = f.events.find((e) => e.step === from), b = a && f.events.find((e) => e.n > a.n && test(e)); return a && b && secs(a.at, b.at) > 0.05 ? [{ n: b.n, s: secs(a.at, b.at), text }] : []; };
  wait("prepare", "Asking for a flight → package ready", "From the pilot's request until a package was chosen to fly, or until the system gave up. Flights whose record gives all these steps one time are left out.", (f) => one(f, "request", (e) => e.step === "package flown" || e.step === "package loop exhausted", "to a package, or to giving up"));
  const replies = (f: FlightFile, word: boolean) => f.events.filter((e) => e.step === "runtime" && !bad(e)).flatMap((e) => { const s = startOf(f, e), end = word ? e.data.firstWordAt : e.at; return s && end ? [{ n: e.n, s: secs(s.at, end), text: `turn ${e.turnIndex}` }] : []; });
  wait("first word", "Pilot's message → first word", "From the pilot's message, or the scene, until the first word of the answer was on the way.", (f) => replies(f, true));
  wait("reply", "Pilot's message → whole reply", "From the pilot's message, or the scene, until the whole answer was written.", (f) => replies(f, false));
  wait("consolidation", "Ending the flight → consolidation ready", "From the pilot ending the flight until the Consolidator's output was accepted.", (f) => one(f, "end flight", (e) => e.step === "consolidator" && e.data.outcome === "accepted", "to the consolidation"));
  wait("debrief", "Ending the flight → debrief ready", "From the pilot ending the flight until the Evaluator's output was accepted. Flights with no accepted debrief are left out.", (f) => one(f, "end flight", (e) => e.step === "evaluator" && e.data.outcome === "accepted", "to the debrief"));
  return out;
}
