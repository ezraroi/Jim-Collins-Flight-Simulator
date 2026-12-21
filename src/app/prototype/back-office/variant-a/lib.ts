// PROTOTYPE — throwaway. What the record says, in plain words.
/* eslint-disable */
import { createContext, useContext, useEffect, useState } from "react";
import { getFlight, getStep, type FlightEvent, type FlightFile, type FlightSummary } from "../data";

const flights = new Map<string, Promise<FlightFile>>();
const steps = new Map<string, Promise<FlightEvent>>();
const once = <T>(m: Map<string, Promise<T>>, k: string, f: () => Promise<T>) => { if (!m.has(k)) m.set(k, f()); return m.get(k)!; };
export const loadFlight = (id: string) => once(flights, id, () => getFlight(id));
export const loadStep = (id: string, n: number) => once(steps, `${id}/${n}`, () => getStep(id, n));
export function useLoaded<T>(key: string, load: () => Promise<T>): T | null {
  const [got, setGot] = useState<{ key: string; value: T } | null>(null);
  useEffect(() => { let on = true; void load().then((value) => { if (on) setGot({ key, value }); }); return () => { on = false; }; }, [key]);
  return got?.key === key ? got.value : null;
}

export interface Note { id: number; flightId: string; n: number | null; text: string }
export interface Shared {
  notes: Note[]; addNote: (flightId: string, n: number | null, text: string) => void; dropNote: (id: number) => void;
  openFlight: (id: string, n?: number) => void;
}
export const SharedContext = createContext<Shared>(null as any);
export const useShared = () => useContext(SharedContext);

/* ---------- small words ---------- */
export const day = (at: string) => new Date(at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
export const clock = (at: string) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export function span(seconds: number) {
  if (seconds < 1) return "under 1 s";
  if (seconds < 90) return `${Math.round(seconds)} s`;
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
export const k = (n: number) => (n < 1000 ? String(n) : n < 10000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n / 1000)}k`);
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const human = (key: string) => cap(key.replace(/[-_]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase());
export const aimOf = (s: FlightSummary) => String(s.brief?.aim ?? "").replace(/^PC §[\d.]+\s*/, "");
export const clientOf = (s: FlightSummary) => s.brief?.scenarioVariationConstraints?.simulatedClientName ?? "Unknown client";
export const rungOf = (rung: string) => String(rung ?? "").replace(/^\d+\s*/, "");
const nth = ["first", "second", "third", "fourth", "fifth"];
export const ordinal = (i: number) => nth[i] ?? `${i + 1}th`;

const COMPONENT: Record<string, string> = {
  "package designer": "Package Designer", "package quality gate": "Package Quality Gate", runtime: "Runtime", consolidator: "Consolidator",
  evaluator: "Evaluator", "dispute talk": "Evaluator", "dispute decision": "Evaluator", "session analyzer": "Session Analyzer",
};
export const componentOf = (e: FlightEvent) => e.data.stamp?.component ?? COMPONENT[e.step] ?? e.step;
export const notUsed = (e: FlightEvent) => e.isModelCall && !["accepted", "delivered"].includes(e.data.outcome ?? "");

/** One step as a sentence. */
export function say(e: FlightEvent): string {
  const d = e.data, p = `package ${e.attempt}`;
  const who = `The ${componentOf(e)}`;
  const did: Record<string, string> = {
    request: `The pilot asked for a flight${d.language ? ` in ${cap(String(d.language))}` : ""}`,
    "practice brief": "Code drew the aim and the client's name, and wrote the Practice Brief",
    bundle: `Code gathered the Collins material on “${d.entries?.[0]?.nodeName ?? "the concept"}”`,
    "package designer": `${who} wrote ${e.turnIndex === 2 ? "the second half" : "the first half"} of ${p}`,
    "code checks": `Code checked ${p}: ${d.checks?.every((c: any) => c.passed) ? "every check passed" : `${d.checks?.filter((c: any) => !c.passed).length} of ${d.checks?.length} checks did not pass`}`,
    "package quality gate": `${who} judged ${p}${d.output?.findings ? ` on ${d.output.findings.length} rules` : ""}`,
    "quality gate report": d.verdict === "approve" ? `${cap(p)} was approved` : `${cap(p)} was sent back, with ${count(d.blockingReasons?.length ?? 0, "reason")}`,
    "package loop exhausted": "No package was approved, so no flight was prepared",
    "preparation failed": "Preparing the flight failed",
    "package flown": `Package ${d.packageAttempt} was chosen to fly`,
    "scene shown": "The pilot was shown the scene",
    runtime: `${who} wrote turn ${e.turnIndex}${d.output?.move ? ` as the ${d.output.move.voice}` : ""}`,
    "pilot message": `The pilot answered turn ${e.turnIndex}`,
    "end flight": "The pilot ended the flight",
    consolidator: `${who} wrote the consolidation`,
    "consolidation failed": "No consolidation could be made",
    "consolidation closed": "The pilot closed the consolidation",
    evaluator: `${who} wrote the debrief`,
    "debrief failed": "No debrief could be made",
    "debrief shown": e.attempt ? "The pilot was shown the changed debrief" : "The pilot was shown the debrief",
    "feedback opened": "The pilot gave feedback on the flight",
    acknowledgment: "The pilot's feedback was acknowledged",
    "pilot dispute turn": "The pilot wrote in the dispute",
    "dispute talk": `${who} answered in the dispute`,
    "talk ended": "The dispute's conversation ended",
    "dispute decision": `${who} decided the dispute`,
    "decision failed": "The dispute could not be decided",
    "debrief closed": "The pilot closed the debrief",
    "session analyzer": `${who} wrote its analysis`,
    "session analyzer failed": "The Session Analyzer failed for good",
    "session analyzer reopened": "The Session Analyzer was asked to run again",
    "session evidence package": "Code joined the analysis with the flight record",
    "undeclared-help comparison": "Code compared what the Evaluator and the Session Analyzer found",
    "dropped declarations": d.dropped?.length ? `Code dropped ${count(d.dropped.length, "declaration")} the Runtime had made` : "Code checked the Runtime's declarations; none was dropped",
    "shared quotes": "Code listed the quotes the consolidation and the debrief share",
    "design-team read": "The design team read the flight",
  };
  return did[e.step] ?? human(e.step);
}
export const outcomeWords = (e: FlightEvent) =>
  ({ accepted: "accepted", delivered: "shown to the pilot", refused: "refused", failed: "failed", stopped: "stopped" })[e.data.outcome ?? "accepted"];

/** Every try at the same output. */
export const triesOf = (f: FlightFile, e: FlightEvent) => f.events.filter((x) => x.step === e.step && x.attempt === e.attempt && x.turnIndex === e.turnIndex);
export const previousCall = (f: FlightFile, e: FlightEvent) => f.events.filter((x) => x.isModelCall && componentOf(x) === componentOf(e) && x.n < e.n).at(-1);
/** The record has no start time for a call: what it waited for is the nearest thing. */
export function startedAfter(f: FlightFile, e: FlightEvent): FlightEvent | undefined {
  const before = f.events.filter((x) => x.n < e.n);
  const retry = triesOf(f, e).filter((x) => x.n < e.n).at(-1);
  if (retry) return retry;
  if (["consolidator", "evaluator", "session analyzer"].includes(e.step)) return before.filter((x) => x.step === "end flight").at(-1);
  if (e.step === "runtime") return before.filter((x) => x.step === "pilot message" || x.step === "scene shown").at(-1);
  return before.at(-1);
}
export const seconds = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 1000;

/* ---------- flags ---------- */
export interface Flag { n: number; text: string; detail?: string; turn?: number }
const said = (f: FlightFile, step: string) => f.events.filter((e) => e.step === step && e.data.outcome === "accepted").at(-1);
export const usedOutput = said;
export function flagsOf(f: FlightFile): Flag[] {
  const out: Flag[] = [], seen = new Set<string>();
  for (const e of f.events) {
    const d = e.data;
    if (notUsed(e)) {
      const tries = triesOf(f, e), bad = tries.filter(notUsed), key = `${e.step}/${e.attempt}/${e.turnIndex}`;
      if (!seen.has(key)) {
        seen.add(key);
        const what = e.step === "package quality gate" || e.step === "package designer" ? ` on package ${e.attempt}` : e.step === "runtime" ? `, turn ${e.turnIndex}` : "";
        const word = bad.every((b) => b.data.outcome === "refused") ? "refused" : bad.every((b) => b.data.outcome === "failed") ? "failed" : "not used";
        const then = bad.length < tries.length ? `, then one was ${tries.at(-1)!.data.outcome === "delivered" ? "delivered" : "accepted"}` : "; none was accepted";
        out.push({ n: e.n, text: `${componentOf(e)}${what}: ${count(bad.length, "output")} ${word}${then}`, detail: d.reasons?.[0] ?? d.error?.message ?? "", ...(e.step === "runtime" ? { turn: e.turnIndex } : {}) });
      }
    }
    if (d.checks) for (const c of d.checks as any[]) if (!c.passed) out.push({ n: e.n, text: `Package ${e.attempt} did not pass a code check (${c.check})`, detail: c.detail });
    if (e.step === "quality gate report" && d.verdict !== "approve") out.push({ n: e.n, text: `Package ${e.attempt} was sent back`, detail: d.blockingReasons?.[0]?.reason });
    if (["package loop exhausted", "preparation failed", "consolidation failed", "debrief failed", "decision failed", "session analyzer failed"].includes(e.step)) out.push({ n: e.n, text: say(e) });
    for (const x of d.dropped ?? []) out.push({ n: e.n, text: "Code dropped a declaration the Runtime made", turn: x.turnIndex, detail: x.reason ?? "" });
    if (e.step === "feedback opened") out.push({ n: e.n, text: `The pilot gave feedback: ${human(d.option ?? "")}`, detail: d.pilotText });
  }
  const ev = said(f, "evaluator"), sa = said(f, "session analyzer");
  const help = new Map<number, { by: string[]; n: number; detail: string }>();
  for (const [e, list, by] of [[ev, ev?.data.output.undeclaredHelp, "the Evaluator"], [sa, sa?.data.output.detectedHelp, "the Session Analyzer"]] as const)
    for (const h of list ?? []) { const at = help.get(h.turnIndex) ?? { by: [] as string[], n: e!.n, detail: h.what ?? h.supplied }; if (!at.by.includes(by)) at.by.push(by); help.set(h.turnIndex, at); }
  for (const [turn, h] of [...help].sort((a, b) => a[0] - b[0])) out.push({ n: h.n, turn, text: `Undeclared help in turn ${turn}, reported by ${h.by.join(" and ")}`, detail: h.detail });
  for (const x of sa?.data.output.factFindings ?? []) out.push({ n: sa!.n, turn: x.turnIndex, text: `Turn ${x.turnIndex}, a fact ${x.finding}`, detail: x.quote });
  for (const x of ev?.data.output.packageProblems ?? []) out.push({ n: ev!.n, text: "The Evaluator reported a problem in the package", detail: x.what });
  return out;
}

/** What was later said about one turn: every passage that quotes it or names it. */
export interface Remark { by: string; n: number; text: string; quote?: string }
export const same = (s: string) => s.replace(/\s+/g, " ").trim();
export function remarksOn(f: FlightFile, from: "pilot" | "runtime", turn: number, text: string): Remark[] {
  const out: Remark[] = [], hay = same(text);
  const hit = (evidence: any[] | undefined) => evidence?.find((q) => q.from === from && hay.includes(same(q.quote)))?.quote;
  const ev = said(f, "evaluator"), sa = said(f, "session analyzer"), co = said(f, "consolidator");
  const add = (e: FlightEvent | undefined, by: string, text: string, quote?: string) => { if (e) out.push({ by, n: e.n, text, ...(quote ? { quote } : {}) }); };
  for (const j of ev?.data.output.judgments ?? []) { const q = hit(j.evidence); if (q) add(ev, "Evaluator, in the debrief", j.claim, q); }
  for (const a of ev?.data.output.criteriaStated?.attractiveFailuresFallenInto ?? []) if (from === "pilot" && a.quote && hay.includes(same(a.quote))) add(ev, "Evaluator, in the debrief", a.statement, a.quote);
  for (const a of co?.data.output.appearances ?? []) { const q = hit(a.evidence); if (q) add(co, "Consolidator", a.statement, q); }
  for (const key of ["observations", "interpretations"]) for (const o of sa?.data.output[key] ?? []) { const q = hit(o.evidence); if (q) add(sa, "Session Analyzer", o.statement, q); }
  if (from === "runtime") {
    for (const h of ev?.data.output.undeclaredHelp ?? []) if (h.turnIndex === turn) add(ev, "Evaluator, undeclared help", h.what, h.quote);
    for (const h of sa?.data.output.detectedHelp ?? []) if (h.turnIndex === turn) add(sa, "Session Analyzer, undeclared help", h.supplied, h.quote);
    for (const s of sa?.data.output.declaredScaffolds ?? []) if (s.turnIndex === turn) add(sa, "Session Analyzer, on the scaffold", [s.supplied, s.rungMismatch].filter(Boolean).join(" "));
    for (const x of sa?.data.output.factFindings ?? []) if (x.turnIndex === turn) add(sa, "Session Analyzer, on a fact", `A fact ${x.finding}.`, x.quote);
  }
  return out;
}

/* ---------- what was sent ---------- */
export interface Sent { kind: "part" | "turn"; name: string; version: string; role: string; text: string; place: number; state: "same" | "changed" | "new"; before?: string }
export function sentIn(e: FlightEvent): Omit<Sent, "state">[] {
  const r = e.data.context!.request, out: Omit<Sent, "state">[] = [];
  const add = (x: Omit<Sent, "state" | "place">) => out.push({ ...x, place: out.length + 1 });
  for (const b of r.system ?? []) add({ kind: "part", name: "role-contract", version: e.data.stamp?.producedWith["role-contract"] ?? "", role: "system", text: b.text ?? "" });
  for (const m of r.messages) for (const b of m.content) {
    const text = b.type === "text" ? b.text : b.type === "thinking" ? b.thinking || "(The model's own thinking, returned to it sealed. The record holds no readable text of it.)" : JSON.stringify(b, null, 2);
    const a = /^\s*<artifact name="([^"]+)" version="([^"]*)">\n?([\s\S]*?)\n?<\/artifact>\s*$/.exec(text);
    if (a) add({ kind: "part", name: a[1]!, version: a[2]!, role: m.role, text: a[3]! });
    else add({ kind: "turn", name: b.type, version: "", role: m.role, text });
  }
  const schema = r["output_config"]?.format?.schema;
  if (schema) add({ kind: "part", name: "answer-shape", version: "", role: "setting", text: JSON.stringify(schema, null, 2) });
  return out;
}
export function compare(now: FlightEvent, before: FlightEvent | null): Sent[] {
  const b = before ? sentIn(before) : [];
  const used = new Set<number>();
  return sentIn(now).map((x) => {
    if (!before) return { ...x, state: "new" as const };
    const exact = b.findIndex((y, i) => !used.has(i) && y.role === x.role && y.name === x.name && y.text === x.text);
    if (exact >= 0) { used.add(exact); return { ...x, state: "same" as const }; }
    const old = x.kind === "part" ? b.find((y) => y.kind === "part" && y.name === x.name) : undefined;
    return old ? { ...x, state: "changed" as const, before: old.text } : { ...x, state: "new" as const };
  });
}
export const PART: Record<string, string> = {
  "role-contract": "Its Role Contract (its standing instructions)", "force-words": "What MUST and SHOULD mean", "scenario-grammar": "Scenario grammar (what a valid scenario is)",
  "variation-policy": "Variation Policy (how flights must differ)", "collins-grounding-policy": "Collins grounding policy", "designer-output-schema": "The package's shape, both halves",
  "flight-package-schema": "The Flight Package's shape", "capability-text": "The aim, as the Product Constitution states it", "flight-format-text": "The flight format",
  "practice-brief": "Practice Brief", "collins-evidence-bundle": "The Collins material for this flight", "designer-turn-1-schema": "The shape of the first half", "designer-turn-2-schema": "The shape of the second half",
  "package-quality-rubric": "Package Quality Rubric", "gate-findings-schema": "The shape of its findings", "designer-output": "The package it judges", "rejected-package": "The package that was sent back", "quality-gate-report": "Why that package was sent back",
  "flight-package": "The Flight Package", "scaffold-ladder-text": "The scaffold ladder", "runtime-move-schema": "The shape of a turn and its Move", "evaluation-authority-text": "What the Evaluator may judge",
  "flight-transcript": "The flight's conversation", "runtime-moves-view": "The Runtime's hidden Moves", "declared-route": "The help the Runtime declared", "evaluation-report-schema": "The shape of the debrief",
  "session-analyzer-output-schema": "The shape of the analysis", "consolidator-output-schema": "The shape of the consolidation", "answer-shape": "The shape the answer is held to",
};
export const partName = (name: string) => PART[name] ?? human(name);
