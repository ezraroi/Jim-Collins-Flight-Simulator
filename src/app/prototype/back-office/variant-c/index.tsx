"use client";
// PROTOTYPE — throwaway. Variant C, "The map": the system is the spine.
/* eslint-disable */
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getFlight, getList, type FlightFile, type FlightSummary } from "../data";
import { FlightMap, Legend, MiniMap } from "./map";
import { aimOf, artifactOf, clientOf, day, flagsOf, fromStep, good, laneName, laneOf, LANES, lexiconOf, ms, nameOf, originKind, sentenceOf, span, undeclared, type Ev, type LaneId, type Note } from "./model";
import { Lexicon } from "./read";
import { StepDetail } from "./step";
import { Conversation, placeOf } from "./talk";

type View = { kind: "list" } | { kind: "counts" } | { kind: "notes" } | { kind: "flight"; id: string; n: number | null };

export function VariantC() {
  const [list, setList] = useState<FlightSummary[] | null>(null);
  const [files, setFiles] = useState<Record<string, FlightFile>>({});
  const [view, setView] = useState<View>({ kind: "list" });
  const [notes, setNotes] = useState<Note[]>([]);
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  useEffect(() => {
    getList().then((l) => {
      const sorted = [...l].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
      setList(sorted);
      (async () => { for (const s of sorted) { const f = await getFlight(s.flightId); setFiles((x) => ({ ...x, [s.flightId]: f })); } })();
    });
  }, []);
  const addNote = (flightId: string, n: number | null, text: string) => setNotes((x) => [...x, { id: Date.now(), flightId, n, text }]);
  const open = (id: string, n: number | null = null) => { setView({ kind: "flight", id, n }); window.scrollTo({ top: 0 }); };

  return <div className="min-h-screen bg-background pb-28 text-[14px] text-foreground">
    <div className="mx-auto max-w-[1400px] px-6 pt-5">
      <header className="mb-5 flex items-center gap-6 border-b pb-3">
        <button type="button" onClick={() => setView({ kind: "list" })} className="font-semibold">Back office</button>
        <nav className="flex gap-1">
          {([["list", "Flights"], ["counts", "Across flights"], ["notes", `Notes${notes.length ? ` (${notes.length})` : ""}`]] as const).map(([k, t]) =>
            <Button key={k} variant={view.kind === k ? "secondary" : "ghost"} onClick={() => setView({ kind: k } as View)}>{t}</Button>)}
        </nav>
        {view.kind === "flight" && list && <span className="text-muted-foreground">/ {clientOf(list.find((s) => s.flightId === view.id)!)}</span>}
      </header>
      {!list ? <p className="text-muted-foreground">Loading the flights…</p>
        : view.kind === "list" ? <Flights list={list} files={files} notes={notes} open={open} />
        : view.kind === "counts" ? <Counts list={list} files={files} open={open} />
        : view.kind === "notes" ? <AllNotes notes={notes} list={list} files={files} open={open} />
        : <FlightPage key={view.id} s={list.find((s) => s.flightId === view.id)!} f={files[view.id]} n={view.n} setN={(n) => setView({ kind: "flight", id: view.id, n })}
            notes={notes.filter((x) => x.flightId === view.id)} addNote={(n, t) => addNote(view.id, n, t)} unlocked={unlocked.has(view.id)} unlock={() => setUnlocked(new Set([...unlocked, view.id]))} back={() => setView({ kind: "list" })} />}
    </div>
  </div>;
}

const standsWord = (s: FlightSummary) => (s.stands === "active" ? "Active" : s.stands === "finished" ? "Finished" : "No flight prepared");
function Flights({ list, files, notes, open }: { list: FlightSummary[]; files: Record<string, FlightFile>; notes: Note[]; open: (id: string) => void }) {
  return <section className="space-y-3">
    <div className="flex items-baseline justify-between"><h1 className="text-xl font-semibold">Flights</h1><p className="text-muted-foreground">{list.length} flights. Each strip is the flight's map in small: one line for each participant, one dot for each step.</p></div>
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="grid grid-cols-[150px_1.25fr_1fr_350px_1.3fr] gap-4 border-b px-4 py-2 text-[12.5px] text-muted-foreground"><span>Pilot, when</span><span>Aim and client</span><span>Where it stands</span><span>The flight in small</span><span>What went wrong, disputes</span></div>
      {list.map((s) => {
        const f = files[s.flightId], active = s.stands === "active";
        const flags = f && !active ? flagsOf(f) : [];
        const n = notes.filter((x) => x.flightId === s.flightId).length;
        return <button key={s.flightId} type="button" onClick={() => open(s.flightId)} className="grid w-full grid-cols-[150px_1.25fr_1fr_350px_1.3fr] items-center gap-4 border-b px-4 py-3 text-left last:border-0 hover:bg-muted/60">
          <span><span className="block font-medium">{s.pilot}</span><span className="text-[13px] text-muted-foreground">{day(s.startedAt)}</span></span>
          <span><span className="block">{aimOf(s)}</span><span dir="auto" className="text-[13px] text-muted-foreground">client: {clientOf(s)}</span></span>
          <span>{active ? <span className="rounded-full bg-primary px-2.5 py-1 text-[12.5px] font-semibold text-primary-foreground">Active</span> : <span>{standsWord(s)}</span>}
            <span className="block text-[13px] text-muted-foreground">{s.runtimeTurns} turn{s.runtimeTurns === 1 ? "" : "s"} · {s.modelCalls} model calls{n ? ` · ${n} note${n > 1 ? "s" : ""}` : ""}</span></span>
          <span>{active ? <span className="text-[13px] text-muted-foreground">Closed while the pilot is flying</span> : f ? <MiniMap f={f} /> : <span className="text-[13px] text-muted-foreground">loading…</span>}</span>
          <span className="space-y-0.5 text-[13px]">{active ? <span className="text-muted-foreground">Shown when the flight ends</span> : !f ? null : flags.length ? flags.slice(0, 3).map((x, i) => <span key={i} className={`block ${x.kind === "stop" ? "font-medium text-destructive" : ""}`}>{x.text}</span>) : <span className="text-muted-foreground">nothing refused or failed</span>}
            {flags.length > 3 && <span className="block text-muted-foreground">and {flags.length - 3} more</span>}</span>
        </button>;
      })}
    </div>
  </section>;
}

function FlightPage({ s, f, n, setN, notes, addNote, unlocked, unlock, back }: { back: () => void; s: FlightSummary; f: FlightFile | undefined; n: number | null; setN: (n: number | null) => void; notes: Note[]; addNote: (n: number | null, t: string) => void; unlocked: boolean; unlock: () => void }) {
  const [open, setOpen] = useState(false);
  const [lane, setLane] = useState<LaneId | null>(null);
  const [tab, setTab] = useState<"story" | "given" | "notes">("story");
  const [mode, setMode] = useState<"map" | "talk">("map");
  useEffect(() => {
    if (mode !== "talk" || n === null || !f) return;
    const e = f.events.find((x) => x.n === n);
    const t = setTimeout(() => document.getElementById(`c-${e ? placeOf(e) : ""}`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 60);
    return () => clearTimeout(t);
  }, [mode, n]);
  const words = useMemo(() => (f ? lexiconOf(f) : {}), [f]);
  const e = f?.events.find((x) => x.n === n);
  useEffect(() => { if (e && (e.step === "runtime" || e.step === "pilot message")) setOpen(true); }, [e?.n]);
  if (s.stands === "active" && !unlocked) return <div className="mx-auto mt-16 max-w-xl space-y-4 rounded-xl border bg-card p-8">
    <span className="rounded-full bg-primary px-2.5 py-1 text-[12.5px] font-semibold text-primary-foreground">Active</span>
    <h1 className="text-xl font-semibold">{s.pilot} is flying this flight now</h1>
    <p className="leading-relaxed text-muted-foreground">Its conversation is still going on. Reading it now can shape how you see the pilot before the flight is over, and nothing after the flight (the debrief, the help profile) exists yet. It started {day(s.startedAt)}; the last step was {day(s.lastAt)}.</p>
    <div className="flex gap-2"><Button variant="outline" onClick={back}>Not now</Button><Button onClick={unlock}>Open anyway</Button></div>
  </div>;
  if (!f) return <p className="text-muted-foreground">Loading the flight…</p>;
  const flags = flagsOf(f);
  const go = (m: number) => { setN(m); setLane(null); if (mode === "map") window.scrollTo({ top: 0, behavior: "smooth" }); };
  return <Lexicon.Provider value={words}><section className="space-y-4">
    <div className="flex items-start justify-between gap-8">
      <div>
        <h1 className="text-xl font-semibold"><span dir="auto">{clientOf(s)}</span> <span className="font-normal text-muted-foreground">· {aimOf(s)}</span></h1>
        <p className="text-muted-foreground">{s.pilot} · {day(s.startedAt)} · {s.stands === "active" ? <span className="font-semibold text-primary">Active, opened anyway</span> : standsWord(s)} · {s.runtimeTurns} turn{s.runtimeTurns === 1 ? "" : "s"} · {s.modelCalls} model calls</p>
      </div>
      <div className="flex shrink-0 gap-2">
        {n !== null && mode === "map" && <Button variant="outline" onClick={() => setN(null)}>Back to the whole flight</Button>}
        <div className="flex rounded-lg border bg-card p-0.5" role="tablist" aria-label="How to view the flight">
          {([["map", "The map"], ["talk", "The conversation"]] as const).map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={`rounded-md px-3 py-1 ${mode === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{t}</button>)}
        </div>
      </div>
    </div>
    {flags.length > 0 && <div className="flex flex-wrap gap-2">{flags.map((x, i) => <button key={i} type="button" onClick={() => go(x.n)} className={`rounded-full border px-3 py-1 text-[13px] hover:bg-muted ${x.kind === "stop" ? "border-destructive/50 text-destructive" : ""} ${n === x.n ? "bg-muted" : "bg-card"}`}>{x.text}</button>)}</div>}
    {mode === "talk" ? <Conversation f={f} n={n} go={(m) => setN(n === m ? null : m)} notes={notes} detail={e ? <StepDetail f={f} e={e} go={go} notes={<Notes notes={notes.filter((x) => x.n === e.n)} add={(t) => addNote(e.n, t)} what="this step" />} /> : null} /> : <>
    <div className="rounded-xl border bg-card px-4 pt-3 pb-2">
      <FlightMap f={f} selected={n} onSelect={go} open={open} setOpen={setOpen} notes={notes} compact={n !== null} onLane={(l) => { setN(null); setLane(lane === l ? null : l); }} lane={lane} />
      {n === null && <div className="flex items-center justify-between border-t pt-2"><Legend /><span className="text-[12.5px] text-muted-foreground">Steps run left to right in the order they were recorded. Point at a step to see what it was given and passed on.</span></div>}
    </div>
    {lane && n === null && <LanePanel f={f} lane={lane} go={go} close={() => setLane(null)} />}
    {e ? <StepDetail f={f} e={e} go={go} notes={<Notes notes={notes.filter((x) => x.n === e.n)} add={(t) => addNote(e.n, t)} what="this step" />} />
      : <div className="space-y-4">
        <nav className="flex gap-1 border-b">{([["story", "What happened"], ["given", "Who was given what"], ["notes", `Notes${notes.length ? ` (${notes.length})` : ""}`]] as const).map(([k, t]) =>
          <button key={k} type="button" onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 py-2 ${tab === k ? "border-foreground font-medium" : "border-transparent text-muted-foreground"}`}>{t}</button>)}</nav>
        {tab === "story" ? <Story f={f} go={go} /> : tab === "given" ? <Given f={f} go={go} /> : <div className="max-w-2xl space-y-4">
          <Notes notes={notes.filter((x) => x.n === null)} add={(t) => addNote(null, t)} what="the flight" />
          {notes.some((x) => x.n !== null) && <div className="space-y-2"><p className="font-medium">Notes on steps</p>{notes.filter((x) => x.n !== null).map((x) => <button key={x.id} type="button" onClick={() => go(x.n!)} className="block w-full rounded-lg border bg-card p-3 text-left hover:bg-muted"><span className="block text-[13px] text-primary">{nameOf(f.events.find((y) => y.n === x.n)!)}</span><span dir="auto">{x.text}</span></button>)}</div>}
        </div>}
      </div>}
    </>}
  </section></Lexicon.Provider>;
}

function Notes({ notes, add, what }: { notes: Note[]; add: (t: string) => void; what: string }) {
  const [t, setT] = useState("");
  return <div className="space-y-2 border-t pt-3">
    <p className="text-[13px] font-medium">Notes on {what}</p>
    {notes.map((x) => <p key={x.id} dir="auto" className="rounded-md bg-muted px-3 py-2 text-[13px]">{x.text}</p>)}
    <form className="flex gap-2" onSubmit={(ev) => { ev.preventDefault(); if (t.trim()) { add(t.trim()); setT(""); } }}>
      <Input dir="auto" value={t} onChange={(ev) => setT(ev.target.value)} placeholder="Add a note" aria-label={`Note on ${what}`} />
      <Button type="submit" variant="outline">Add</Button>
    </form>
  </div>;
}

function LanePanel({ f, lane, go, close }: { f: FlightFile; lane: LaneId; go: (n: number) => void; close: () => void }) {
  const l = LANES.find((x) => x.id === lane)!;
  const mine = f.events.filter((e) => laneOf(e) === lane);
  const calls = mine.filter((e) => e.isModelCall);
  const got = new Set(calls.flatMap((e) => (e.contextParts ?? []).map((p) => p.artifact)));
  const others = new Set(f.events.filter((e) => e.isModelCall && laneOf(e) !== lane).flatMap((e) => (e.contextParts ?? []).map((p) => p.artifact)));
  const never = [...others].filter((a) => !got.has(a));
  return <div className="grid grid-cols-[1fr_1fr_1fr] gap-8 rounded-xl border bg-card p-5">
    <div className="space-y-2"><p className="font-semibold">{l.name}</p><p className="leading-relaxed text-muted-foreground">{l.more}</p><Button variant="ghost" className="px-0" onClick={close}>Close</Button></div>
    <div className="space-y-1.5"><p className="font-medium">In this flight: {mine.length} step{mine.length === 1 ? "" : "s"}</p>
      <div className="max-h-56 space-y-1 overflow-y-auto">{mine.map((e) => <button key={e.n} type="button" onClick={() => go(e.n)} className={`block text-left hover:underline ${e.isModelCall && !good(e) ? "text-destructive" : "text-primary"}`}>{nameOf(e)}{e.isModelCall && !good(e) ? `, ${e.data.outcome}` : ""}</button>)}</div></div>
    <div className="space-y-1.5">{calls.length > 0 ? <><p className="font-medium">Was given</p><p className="text-muted-foreground">{[...got].map((a) => artifactOf(a).name).join(" · ")}</p>
      <p className="pt-2 font-medium">Never given, though others were</p><p className="text-muted-foreground">{never.length ? never.map((a) => artifactOf(a).name).join(" · ") : "nothing"}</p></> : <p className="text-muted-foreground">Not a model, so it is given no context.</p>}</div>
  </div>;
}

function Story({ f, go }: { f: FlightFile; go: (n: number) => void }) {
  const ev = f.events, b = f.built ?? {};
  const first = (s: string) => ev.find((e) => e.step === s);
  const pkgs = ev.filter((e) => e.step === "quality gate report");
  const runtime = ev.filter((e) => e.step === "runtime" && good(e));
  const helped = runtime.filter((e) => e.data.output?.move?.scaffold);
  const facts = new Set(runtime.flatMap((e) => e.data.output?.move?.revealedFactIds ?? []));
  const evalOk = ev.findLast((e) => e.step === "evaluator" && good(e));
  const un = undeclared(f);
  const end = first("end flight"), shown = first("debrief shown");
  const L = ({ e, children }: { e?: Ev; children: ReactNode }) => e ? <button type="button" onClick={() => go(e.n)} className="text-left text-primary hover:underline">{children}</button> : <span>{children}</span>;
  const prep = ms(ev[0]!.at, (first("package flown") ?? first("package loop exhausted") ?? ev[0]!).at);
  return <div className="grid grid-cols-3 gap-5">
    <Col title="Preparing the flight" sub={prep < 1000 ? "times not recorded for these steps" : span(prep)}>
      <p><L e={first("practice brief")}>Our code drew the aim and the concept</L>, and <L e={first("bundle")}>collected {first("bundle")?.data.entries?.length ?? 0} pieces of Collins material</L>.</p>
      {pkgs.map((p) => <p key={p.n}><L e={ev.find((e) => e.step === "package designer" && e.attempt === p.attempt)}>Package {p.attempt}</L> was written; the Gate <L e={p}>{p.data.verdict === "approve" ? "approved it" : `sent it back for ${p.data.blockingReasons?.length} reason${p.data.blockingReasons?.length === 1 ? "" : "s"}`}</L>.</p>)}
      {first("package loop exhausted") && <p className="font-medium text-destructive">After three packages no flight was prepared.</p>}
      {b.flownPackage && <p className="text-muted-foreground"><span dir="auto">{b.flownPackage.organization?.industry}</span>, {b.flownPackage.organization?.organizationalForm}. {b.flownPackage.scenarioWorld?.facts?.length} facts in the world.</p>}
    </Col>
    <Col title="The conversation" sub={end && first("scene shown") ? span(ms(first("scene shown")!.at, end.at)) : ""}>
      {runtime.length ? <>
        <p><L e={first("scene shown")}>The pilot saw the scene</L>, then {runtime.length} Runtime turn{runtime.length > 1 ? "s" : ""} and {ev.filter((e) => e.step === "pilot message").length} pilot replies.</p>
        <p>The simulator stepped in {helped.length ? <>at {helped.map((h, i) => <span key={h.n}>{i ? ", " : ""}<L e={h}>turn {h.turnIndex}</L></span>)}</> : "at no turn"}. {facts.size} facts were revealed.</p>
        {un.length > 0 && <p>Help that was not declared was found after the flight at {un.map((t, i) => <span key={t}>{i ? ", " : ""}<L e={runtime.find((r) => r.turnIndex === t)}>turn {t}</L></span>)}.</p>}
        {end && <p><L e={end}>The pilot ended the flight</L>.</p>}
      </> : <p className="text-muted-foreground">No conversation took place.</p>}
    </Col>
    <Col title="After the flight" sub={end && shown ? `the debrief came ${span(ms(end.at, shown.at))} after the end` : ""}>
      {!end && <p className="text-muted-foreground">Nothing yet: the flight has not ended.</p>}
      {first("consolidator") && <p><L e={ev.findLast((e) => e.step === "consolidator")}>The Consolidator</L> showed the concept.</p>}
      {evalOk ? <p><L e={evalOk}>The Evaluator</L> wrote the debrief and classed the flight as “{evalOk.data.output?.classification?.label}”.</p> : end && <p className="font-medium text-destructive">The Evaluator's answers were all refused, so the pilot got no debrief.</p>}
      {first("session analyzer") && <p><L e={ev.findLast((e) => e.step === "session analyzer")}>The Session Analyzer</L> {ev.some((e) => e.step === "session analyzer" && good(e)) ? "studied the help" : "never had an answer accepted"}.</p>}
      {ev.filter((e) => e.step === "feedback opened").map((x) => <p key={x.n}><L e={x}>The pilot sent feedback</L>: {x.data.category}{x.data.pilotText ? <>, in their own words: <span dir="auto" className="text-muted-foreground">“{x.data.pilotText}”</span></> : ""}</p>)}
    </Col>
  </div>;
}
const Col = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) => <div className="space-y-2.5 rounded-xl border bg-card p-5 leading-relaxed"><p className="font-semibold">{title} {sub && <span className="font-normal text-muted-foreground">· {sub}</span>}</p>{children}</div>;

/** Which part each component was given in this flight. */
function Given({ f, go }: { f: FlightFile; go: (n: number) => void }) {
  const calls = f.events.filter((e) => e.isModelCall);
  const lanes = LANES.filter((l) => calls.some((e) => laneOf(e) === l.id));
  const arts = [...new Set(calls.flatMap((e) => (e.contextParts ?? []).map((p) => p.artifact)))];
  const kind = (a: string) => { const p = calls.flatMap((e) => e.contextParts ?? []).find((x) => x.artifact === a)!; return originKind(f.events, p); };
  const order = ["flight", "other", "text", "form"];
  arts.sort((a, b) => order.indexOf(kind(a)) - order.indexOf(kind(b)));
  const heads: Record<string, string> = { flight: "From this flight", other: "From earlier flights", text: "Written by the design team", form: "Forms the answer must fit" };
  return <div className="overflow-hidden rounded-xl border bg-card">
    <p className="border-b px-4 py-3 text-muted-foreground">Each row is a part of a context; a dot means that component was given it, at least once. Click a dot to open the first call that got it. An empty cell is something it was never shown.</p>
    <table className="w-full text-left"><thead><tr className="border-b text-[13px]"><th className="px-4 py-2 font-medium">Part</th>{lanes.map((l) => <th key={l.id} className="px-2 py-2 text-center font-medium">{l.name}</th>)}</tr></thead>
      <tbody>{arts.map((a, i) => <Fragment key={a}>
        {(i === 0 || kind(arts[i - 1]!) !== kind(a)) && <tr key={`h${a}`}><td colSpan={lanes.length + 1} className="bg-muted/60 px-4 py-1.5 text-[12.5px] font-medium text-muted-foreground">{heads[kind(a)]}</td></tr>}
        <tr key={a} className="border-b last:border-0"><td className="px-4 py-1.5"><span className="font-medium">{artifactOf(a).name}</span> <span className="text-[12.5px] text-muted-foreground">{artifactOf(a).what}</span></td>
          {lanes.map((l) => { const c = calls.find((e) => laneOf(e) === l.id && e.contextParts?.some((p) => p.artifact === a)); const p = c?.contextParts?.find((x) => x.artifact === a); const src = p && fromStep(f.events, p.version);
            return <td key={l.id} className="px-2 py-1.5 text-center">{c ? <button type="button" title={src ? `from ${nameOf(src)}` : p?.version} aria-label={`${l.name} was given ${artifactOf(a).name}`} onClick={() => go(c.n)} className="inline-block size-3 rounded-full bg-primary hover:ring-4 hover:ring-primary/20" /> : <span className="inline-block size-1.5 rounded-full bg-border" />}</td>; })}</tr>
      </Fragment>)}</tbody></table>
  </div>;
}

function AllNotes({ notes, list, files, open }: { notes: Note[]; list: FlightSummary[]; files: Record<string, FlightFile>; open: (id: string, n?: number | null) => void }) {
  if (!notes.length) return <p className="text-muted-foreground">No notes yet. Add one to a flight, or to any step of it.</p>;
  return <div className="max-w-3xl space-y-2">{notes.map((x) => { const s = list.find((y) => y.flightId === x.flightId)!; const e = files[x.flightId]?.events.find((y) => y.n === x.n);
    return <button key={x.id} type="button" onClick={() => open(x.flightId, x.n)} className="block w-full rounded-lg border bg-card p-3 text-left hover:bg-muted"><span className="block text-[13px] text-primary">{clientOf(s)} · {s.pilot} · {e ? nameOf(e) : "the flight"}</span><span dir="auto">{x.text}</span></button>; })}</div>;
}

function Counts({ list, files, open }: { list: FlightSummary[]; files: Record<string, FlightFile>; open: (id: string, n?: number | null) => void }) {
  const done = list.filter((s) => s.stands !== "active" && files[s.flightId]);
  const left = list.length - done.length;
  const comps = LANES.filter((l) => !["pilot", "code"].includes(l.id));
  const rows = comps.map((l) => {
    const firsts = done.flatMap((s) => files[s.flightId]!.events.filter((e) => e.isModelCall && laneOf(e) === l.id && e.retry === 0).map((e) => ({ s, e })));
    return { l, firsts, refused: firsts.filter((x) => !good(x.e)) };
  });
  const waits = done.flatMap((s) => (files[s.flightId]!.built?.waits ?? []).map((w: any) => ({ s, ...w, kind: w.from.startsWith("pilot message") ? "From a pilot's reply to the Runtime's first word" : `From ${w.from} to ${w.to}` })));
  const kinds = [...new Set(waits.map((w) => w.kind))];
  const scale = (x: number) => Math.log10(Math.max(1, x));
  const maxW = Math.max(...waits.map((w) => scale(w.seconds)), 1);
  return <section className="space-y-6">
    <div><h1 className="text-xl font-semibold">Across flights</h1><p className="text-muted-foreground">Counted from {done.length} flights{left ? `; ${left} active flight is left out until it ends` : ""}. Each square is one model call, each dot one wait; click either to open the flight.</p></div>
    <div className="rounded-xl border bg-card p-5">
      <p className="mb-3 font-semibold">Outputs refused at the first attempt</p>
      <div className="space-y-3">{rows.map(({ l, firsts, refused }) => <div key={l.id} className="grid grid-cols-[210px_120px_1fr] items-center gap-4">
        <span className="font-medium">{l.name}</span><span className="text-muted-foreground">{refused.length} of {firsts.length}</span>
        <span className="flex flex-wrap gap-1">{firsts.map(({ s, e }) => <button key={s.flightId + e.n} type="button" title={`${clientOf(s)} · ${nameOf(e)}`} aria-label={`${clientOf(s)}, ${nameOf(e)}`} onClick={() => open(s.flightId, e.n)} className={`size-3.5 rounded-[3px] ${good(e) ? "bg-primary/70" : "border-2 border-destructive bg-card"} hover:ring-4 hover:ring-ring/30`} />)}</span>
      </div>)}</div>
    </div>
    <div className="rounded-xl border bg-card p-5">
      <p className="mb-1 font-semibold">Waits</p><p className="mb-4 text-[13px] text-muted-foreground">On a log scale: 1 s, 10 s, 1 min, 1 h. “From request to scene shown” includes the time before the pilot opened the flight.</p>
      <div className="space-y-4">{kinds.map((k) => { const ws = waits.filter((w) => w.kind === k); return <div key={k} className="grid grid-cols-[330px_1fr] items-center gap-4">
        <span><span className="block">{k}</span><span className="text-[12.5px] text-muted-foreground">{ws.length} wait{ws.length > 1 ? "s" : ""}, from {span(Math.min(...ws.map((w) => w.seconds)) * 1000)} to {span(Math.max(...ws.map((w) => w.seconds)) * 1000)}</span></span>
        <span className="relative block h-6 border-b">{[1, 10, 60, 600, 3600].map((t) => <span key={t} className="absolute top-0 h-full border-s border-dashed text-[10.5px] text-muted-foreground" style={{ left: `${(scale(t) / maxW) * 100}%` }}><span className="ps-1">{span(t * 1000)}</span></span>)}
          {ws.map((w, i) => <button key={i} type="button" title={`${clientOf(w.s)}: ${span(w.seconds * 1000)}`} aria-label={`${clientOf(w.s)}, ${span(w.seconds * 1000)}`} onClick={() => open(w.s.flightId)} className="absolute bottom-0 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-hero hover:ring-4 hover:ring-ring/30" style={{ left: `${(scale(w.seconds) / maxW) * 100}%` }} />)}</span>
      </div>; })}</div>
    </div>
  </section>;
}
