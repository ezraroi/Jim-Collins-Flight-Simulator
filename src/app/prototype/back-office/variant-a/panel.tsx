"use client";
// PROTOTYPE — throwaway. "Behind this turn": one step, what was sent, what came back.
/* eslint-disable */
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { FlightEvent, FlightFile } from "../data";
import { cap, clock, compare, componentOf, count, human, k, loadStep, notUsed, outcomeWords, partName, previousCall, remarksOn, rungOf, say, seconds, sentIn, span, startedAfter, triesOf, useLoaded, useShared, type Sent } from "./lib";
import { Fold, Raw, Readable } from "./readable";

export const Label = ({ children }: { children: ReactNode }) => <p className="mb-1 text-xs font-medium text-muted-foreground">{children}</p>;
const Tab = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" role="tab" aria-selected={on} onClick={onClick} className={`border-b-2 px-1 pb-2 text-sm font-medium ${on ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{children}</button>
);

export function Notes({ flightId, n }: { flightId: string; n: number | null }) {
  const { notes, addNote, dropNote } = useShared();
  const [text, setText] = useState<string | null>(null);
  const mine = notes.filter((x) => x.flightId === flightId && x.n === n);
  const save = () => { if (text?.trim()) addNote(flightId, n, text.trim()); setText(null); };
  return (
    <div className="space-y-2">
      {mine.map((x) => (
        <div key={x.id} className="flex items-start gap-3 rounded-md bg-hero/10 px-3 py-2 text-sm">
          <p dir="auto" className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{x.text}</p>
          <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => dropNote(x.id)}>Remove</button>
        </div>
      ))}
      {text === null
        ? <Button variant="ghost" className="-ms-2.5 text-muted-foreground" onClick={() => setText("")}>{n === null ? "Add a note to this flight" : "Add a note to this step"}</Button>
        : <div className="space-y-2">
            <textarea autoFocus dir="auto" aria-label="Note" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save(); if (e.key === "Escape") { e.stopPropagation(); setText(null); } }} className="block min-h-20 w-full rounded-md border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring" />
            <div className="flex gap-2"><Button onClick={save}>Save note</Button><Button variant="ghost" onClick={() => setText(null)}>Cancel</Button></div>
          </div>}
    </div>
  );
}

export function MoveView({ file, move }: { file: FlightFile; move: any }) {
  const pack = file.built.flownPackage, facts: any[] = pack?.scenarioWorld?.facts ?? [];
  const push = pack?.validPerturbations?.find((p: any) => p.id === move.perturbationId);
  const Row = ({ name, children }: { name: string; children: ReactNode }) => <div className="grid grid-cols-[8.5rem_1fr] gap-3 py-2 text-sm"><dt className="text-muted-foreground">{name}</dt><dd dir="auto" className="min-w-0 leading-relaxed [overflow-wrap:anywhere]">{children}</dd></div>;
  return (
    <dl className="divide-y divide-border rounded-lg bg-muted px-4 py-1">
      <Row name="Voice">{cap(move.voice)}</Row>
      <Row name="Behavior">{cap(move.behavior)}</Row>
      <Row name="Scaffold">{move.scaffold ? <><p className="font-medium">{cap(rungOf(move.scaffold.rung))}</p><p className="mt-1"><span className="text-muted-foreground">The gap: </span>{move.scaffold.gap}</p><p className="mt-1"><span className="text-muted-foreground">The reason: </span>{move.scaffold.reason}</p></> : <span className="text-muted-foreground">None</span>}</Row>
      <Row name="Facts revealed">{move.revealedFactIds?.length ? move.revealedFactIds.map((id: string) => <p key={id} className="mb-1 last:mb-0">{facts.find((f) => f.id === id)?.statement ?? id}</p>) : <span className="text-muted-foreground">None</span>}</Row>
      {move.perturbationId && <Row name="Perturbation">{push?.description ?? move.perturbationId}</Row>}
      {move.endProposal && <Row name="Proposed an end">{typeof move.endProposal === "string" ? move.endProposal : "Yes"}</Row>}
      {move.collinsResponses?.length > 0 && <Row name="Collins limits">{move.collinsResponses.map((c: any, i: number) => <p key={i}>{c.conceptNamed}: {c.response}. {c.where}</p>)}</Row>}
    </dl>
  );
}

function CameBack({ file, e }: { file: FlightFile; e: FlightEvent }) {
  const o = e.data.output;
  return (
    <div className="space-y-5">
      {notUsed(e) && <div className="rounded-lg border border-border px-4 py-3"><p className="text-sm font-medium">Why this output was {e.data.outcome}</p>{(e.data.reasons ?? [e.data.error?.message ?? "No reason is recorded."]).map((r, i) => <p key={i} dir="auto" className="mt-1 text-sm leading-relaxed [overflow-wrap:anywhere]">{r}</p>)}</div>}
      {e.step === "runtime" && o?.move
        ? <div className="space-y-5"><div><Label>The hidden Move, written before the words</Label><MoveView file={file} move={o.move} /></div><div><Label>{notUsed(e) ? "The words, which were not used" : "The words the pilot saw"}</Label><p dir="auto" className="text-sm leading-relaxed whitespace-pre-wrap">{o.message}</p></div></div>
        : e.step === "package quality gate" && o?.findings ? <Findings list={o.findings} />
        : o === undefined ? <p className="text-sm text-muted-foreground">Nothing came back.</p> : <Readable value={o} />}
      <Fold title={<span className="text-muted-foreground">As recorded (JSON)</span>}><Raw value={o} /></Fold>
    </div>
  );
}
function Findings({ list }: { list: any[] }) {
  const groups = [...new Set(list.map((f) => f.result as string))].sort((a, b) => Number(a === "pass") - Number(b === "pass"));
  return <div>{groups.map((g) => { const of = list.filter((f) => f.result === g); return <Fold key={g} title={<span className="font-medium">{human(g)}</span>} side={count(of.length, "rule")} open={g === "fail"}><div className="divide-y divide-border">{of.map((f, i) => <Fold key={i} title={`${f.ruleId}${f.reason ? `: ${f.reason}` : ""}`}><Readable value={f.evidence} /></Fold>)}</div></Fold>; })}</div>;
}

/* ---------- what was sent ---------- */
function Part({ x, open = false }: { x: Sent; open?: boolean }) {
  const [whole, setWhole] = useState(false);
  const old = new Set((x.before ?? "").split("\n").map((l) => l.trim()));
  const lines = x.state === "changed" ? x.text.split("\n").filter((l) => l.trim() && !old.has(l.trim())) : [];
  return (
    <Fold open={open} title={partName(x.name)} side={`${k(x.text.length)} characters`}>
      <p className="mb-2 text-xs text-muted-foreground">No. {x.place} in the request{x.version && !x.version.includes("|") ? `, version ${x.version}` : ""}{x.role === "system" ? ", sent as the system text" : x.role === "setting" ? ", sent as a setting" : ""}</p>
      {x.state === "changed" && !whole
        ? <><p className="mb-1 text-xs text-muted-foreground">Only the {count(lines.length, "line")} that the call before did not have. <button type="button" className="text-primary underline" onClick={() => setWhole(true)}>Show all of it</button></p><Raw value={lines.join("\n")} /></>
        : <><Readable value={x.text} /><Fold className="mt-2" title={<span className="text-muted-foreground">Word for word</span>}><Raw value={x.text} /></Fold></>}
    </Fold>
  );
}
function Turn({ x, e, isNew }: { x: Sent; e: FlightEvent; isNew: boolean }) {
  let body: any = null;
  if (x.role === "assistant") try { body = JSON.parse(x.text); } catch { /* words */ }
  const message = typeof body?.message === "string" ? body.message : null;
  const mv = body?.move;
  return (
    <div className={`rounded-lg px-4 py-2.5 ${x.role === "user" ? "ms-10 bg-primary/10" : "me-10 bg-muted"}`}>
      <p className="mb-1 flex justify-between text-xs text-muted-foreground"><span>{x.role === "user" ? (e.step === "runtime" ? "Pilot" : "Our code") : `${componentOf(e)}, earlier`}</span>{isNew && <span className="font-medium text-primary">New</span>}</p>
      {message !== null ? <><p dir="auto" className="text-sm leading-relaxed whitespace-pre-wrap">{message}</p>{mv && <p className="mt-1.5 text-xs text-muted-foreground">With its Move: {[mv.voice, mv.behavior, mv.scaffold && "a scaffold", mv.revealedFactIds?.length && count(mv.revealedFactIds.length, "fact revealed", "facts revealed"), mv.perturbationId && "a perturbation"].filter(Boolean).join(", ")}</p>}</>
        : body ? <Fold title="Its earlier answer" side={`${k(x.text.length)} characters`}><Readable value={body} /></Fold>
        : <p dir="auto" className="text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{x.text}</p>}
    </div>
  );
}
function WasSent({ file, e }: { file: FlightFile; e: FlightEvent }) {
  const id = file.summary.flightId, prev = previousCall(file, e);
  const got = useLoaded(`${id}/${e.n}/${prev?.n}`, () => Promise.all([loadStep(id, e.n), prev ? loadStep(id, prev.n) : Promise.resolve(null)]));
  if (!got) return <p className="text-sm text-muted-foreground">Loading what was sent…</p>;
  const sent = compare(got[0], got[1]), total = sent.reduce((s, x) => s + x.text.length, 0);
  const parts = sent.filter((x) => x.kind === "part"), turns = sent.filter((x) => x.kind === "turn");
  const fresh = parts.filter((x) => x.state !== "same"), old = parts.filter((x) => x.state === "same");
  const freshTurns = turns.filter((x) => x.state !== "same"), oldTurns = turns.filter((x) => x.state === "same");
  const freshSize = sent.filter((x) => x.state !== "same").reduce((s, x) => s + x.text.length, 0);
  const names = new Set(sentIn(got[0]).map((x) => x.name));
  const unsent = got[0].data.context!.parts.filter((p) => !names.has(p.artifact) && !/conversation-turns/.test(p.artifact));
  const prevName = prev && (e.step === "runtime" ? (prev.turnIndex === e.turnIndex ? "its call before, for this same turn" : `its call for turn ${prev.turnIndex}`) : triesOf(file, e).includes(prev) ? "the try before this one" : `its call before (${say(prev).replace(/^The /, "the ")})`);
  return (
    <div className="space-y-6">
      <div className="rounded-lg bg-muted px-4 py-3 text-sm leading-relaxed">
        {!prev ? <p>The {componentOf(e)}'s first call in this flight: {k(total)} characters, in {count(parts.length, "part")}. There is no earlier call to compare it with.</p>
          : freshSize === 0 ? <p><span className="font-medium">Nothing is new.</span> This call was sent exactly the same {k(total)} characters as {prevName}. Nothing in it says that an earlier output was refused.</p>
          : <p><span className="font-medium">{k(freshSize)} of {k(total)} characters are new</span> against {prevName}. The rest is the same, word for word.</p>}
      </div>
      {prev && (fresh.length > 0 || freshTurns.length > 0) && <section><Label>New in this call</Label><div className="space-y-2">{fresh.map((x) => <Part key={x.place} x={x} open={fresh.length === 1 && !freshTurns.length} />)}{freshTurns.map((x) => <Turn key={x.place} x={x} e={e} isNew />)}</div></section>}
      {!prev && <section><Label>Every part, in the order it was sent</Label><div className="divide-y divide-border">{parts.map((x) => <Part key={x.place} x={x} />)}</div>{freshTurns.map((x) => <Turn key={x.place} x={x} e={e} isNew={false} />)}</section>}
      {prev && <section>
        <Label>The same as before</Label>
        <div className="divide-y divide-border">
          {oldTurns.length > 0 && <Fold title="The conversation so far" side={count(oldTurns.length, "message")}><div className="space-y-2">{turns.map((x) => <Turn key={x.place} x={x} e={e} isNew={x.state !== "same"} />)}</div></Fold>}
          {old.length > 0 && <Fold title={`${count(old.length, "part")} the model gets again`} side={`${k(old.reduce((s, x) => s + x.text.length, 0))} characters`}><div className="divide-y divide-border">{old.map((x) => <Part key={x.place} x={x} />)}</div></Fold>}
        </div>
      </section>}
      <section className="divide-y divide-border">
        {unsent.length > 0 && <Fold title={<span className="text-muted-foreground">Recorded with this call, and not found in the text sent</span>} side={count(unsent.length, "part")}><div>{unsent.map((p) => <Fold key={p.artifact} title={partName(p.artifact)}><Readable value={p.content} /></Fold>)}</div></Fold>}
        <Fold title={<span className="text-muted-foreground">The request as recorded (JSON)</span>}><Raw value={got[0].data.context!.request} /></Fold>
      </section>
    </div>
  );
}

/* ---------- the slide-over ---------- */
const HIDE = new Set(["stamp", "outcome", "usage", "stopReason", "requestId", "firstWordAt", "outputSchema", "context"]);
export function Panel({ file, n, go, close }: { file: FlightFile; n: number; go: (n: number, jump?: boolean) => void; close: () => void }) {
  const [tab, setTab] = useState<"back" | "sent">("back");
  useEffect(() => { const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") close(); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [close]);
  const e = file.events.find((x) => x.n === n)!, d = e.data;
  const from = startedAfter(file, e), tries = triesOf(file, e), u = d.usage;
  const turn = file.built.transcript?.find((t: any) => t.from === (e.step === "runtime" ? "runtime" : "pilot") && t.turnIndex === e.turnIndex);
  const remarks = (e.step === "pilot message" || (e.step === "runtime" && !notUsed(e))) ? remarksOn(file, e.step === "runtime" ? "runtime" : "pilot", e.turnIndex, d.text ?? d.output?.message ?? turn?.text ?? "") : [];
  const plain = Object.fromEntries(Object.entries(d).filter(([key]) => !HIDE.has(key)));
  const last = file.events.at(-1)!.n;
  return (
    <aside aria-label="Behind this step" className="fixed inset-y-0 end-0 z-40 flex w-[43rem] flex-col border-s border-border bg-card shadow-lg duration-200 animate-in fade-in-0 slide-in-from-right-8">
      <div className="flex items-center gap-1 px-6 pt-4 text-sm text-muted-foreground">
        <span className="flex-1">Step {n} of {last}, {clock(e.at)}</span>
        <Button variant="ghost" disabled={n === 1} onClick={() => go(n - 1, true)}>Step before</Button>
        <Button variant="ghost" disabled={n === last} onClick={() => go(n + 1, true)}>Step after</Button>
        <Button variant="ghost" onClick={close}>Close</Button>
      </div>
      <div className="px-6 pt-1 pb-4">
        <h2 className="text-lg font-semibold text-balance">{say(e)}</h2>
        {e.isModelCall && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {d.stamp?.model}, {d.stamp?.effort} effort. {cap(outcomeWords(e) ?? "")}.{from && ` ${d.firstWordAt ? `First word after ${span(seconds(from.at, d.firstWordAt))}, done` : "Done"} ${span(seconds(from.at, e.at))} after ${tries.includes(from) ? "the try before" : from.step === "end flight" ? "the flight ended" : from.step === "scene shown" ? "the scene was shown" : from.step === "pilot message" ? "the pilot's message" : "the step before it"}.`}
          {u && ` Read ${k(u.input + u.cacheRead + u.cacheWrite)} tokens${u.cacheRead ? ` (${k(u.cacheRead)} from the cache)` : ""}, wrote ${k(u.output)}.`}
        </p>}
        {tries.length > 1 && e.isModelCall && <div className="mt-3 flex flex-wrap gap-1.5">{tries.map((t, i) => <button key={t.n} type="button" aria-pressed={t.n === n} onClick={() => go(t.n)} className={`rounded-full border px-3 py-1 text-xs ${t.n === n ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}>Try {i + 1}, {t.data.outcome}</button>)}</div>}
      </div>
      {e.isModelCall && <div role="tablist" className="flex gap-5 border-b border-border px-6"><Tab on={tab === "back"} onClick={() => setTab("back")}>What came back</Tab><Tab on={tab === "sent"} onClick={() => setTab("sent")}>What was sent</Tab></div>}
      <div key={`${n}${tab}`} className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-6 pt-5 pb-24">
        {e.isModelCall ? (tab === "back" ? <CameBack file={file} e={e} /> : <WasSent file={file} e={e} />)
          : e.step === "pilot message" ? <p dir="auto" className="rounded-lg bg-primary/10 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">{d.text}</p>
          : Object.keys(plain).length ? <div><Readable value={plain} /><Fold className="mt-4" title={<span className="text-muted-foreground">As recorded (JSON)</span>}><Raw value={plain} /></Fold></div>
          : <p className="text-sm text-muted-foreground">The record holds only that this happened, and when.</p>}
        {tab === "back" && remarks.length > 0 && <section><Label>Said about this turn after the flight</Label><div className="divide-y divide-border">{remarks.map((r, i) => <div key={i} className="py-2.5 text-sm leading-relaxed"><button type="button" className="text-xs text-primary hover:underline" onClick={() => go(r.n)}>{r.by}</button><p dir="auto">{r.text}</p>{r.quote && <p dir="auto" className="mt-1 text-muted-foreground">“{r.quote}”</p>}</div>)}</div></section>}
        <Notes key={`note${n}`} flightId={file.summary.flightId} n={n} />
      </div>
    </aside>
  );
}
