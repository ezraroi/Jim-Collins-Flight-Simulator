"use client";
// PROTOTYPE — throwaway. One step opened: what went in, the step, what came out and who used it.
/* eslint-disable */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { getStep, type ContextPart, type FlightFile } from "../data";
import { artifactOf, clock, fromStep, good, laneName, laneOf, LANES, nameOf, num, originKind, previousCall, sentenceOf, sentTo, size, sources, TALK_PARTS, took, undeclared, WHOLE_TALK, span, ms, type Ev } from "./model";
import { Form, label, parsed, Plain, Value } from "./read";

const cache = new Map<string, Promise<Ev>>();
export function useStep(id: string, e: Ev | undefined): Ev | null {
  const [got, setGot] = useState<Ev | null>(null);
  useEffect(() => {
    setGot(null);
    if (!e?.isModelCall) return;
    let live = true;
    const k = `${id}/${e.n}`;
    if (!cache.has(k)) cache.set(k, getStep(id, e.n));
    cache.get(k)!.then((s) => live && setGot(s));
    return () => { live = false; };
  }, [id, e?.n]);
  return got && got.n === e?.n ? got : null;
}
const textOf = (p: ContextPart) => (typeof p.content === "string" ? p.content : JSON.stringify(p.content));
type Part = { artifact: string; version: string; characters: number; content?: unknown; state: "new" | "changed" | "same" | "first" };
type Reading = { title: string; sub?: string; body: ReactNode; sent?: string | undefined };

export function StepDetail({ f, e, go, notes }: { f: FlightFile; e: Ev; go: (n: number) => void; notes: ReactNode }) {
  const events = f.events;
  const prev = e.isModelCall ? previousCall(events, e) : undefined;
  const full = useStep(f.summary.flightId, e);
  const prevFull = useStep(f.summary.flightId, prev);
  const [reading, setReading] = useState<Reading | null>(null);
  const read = (r: Reading) => setReading(r);

  return <section className="space-y-5">
    <header className="flex items-start justify-between gap-6">
      <div>
        <p className="text-[13px] text-muted-foreground">{laneName(laneOf(e))} · {clock(e.at)}</p>
        <h2 className="text-xl font-semibold">{sentenceOf(e)}</h2>
      </div>
      <nav className="flex shrink-0 gap-2">
        {prev && <Button variant="outline" onClick={() => go(prev.n)}>Its previous call</Button>}
        <NextSame f={f} e={e} go={go} />
        <Button variant="outline" disabled={e.n === 1} onClick={() => go(e.n - 1)}>Step before</Button>
        <Button variant="outline" disabled={e.n === events.length} onClick={() => go(e.n + 1)}>Step after</Button>
      </nav>
    </header>
    {e.isModelCall ? <Call f={f} e={e} prev={prev} full={full} prevFull={prevFull} go={go} read={read} notes={notes} /> : <CodeOrPilot f={f} e={e} go={go} notes={notes} read={read} />}
    <Dialog open={reading !== null} onOpenChange={(o: boolean) => { if (!o) setReading(null); }}>
      <DialogContent className="max-h-[86vh] grid-rows-[auto_1fr] overflow-hidden p-0 sm:max-w-4xl">{reading && <Reader key={reading.title} r={reading} close={() => setReading(null)} />}</DialogContent>
    </Dialog>
  </section>;
}
function NextSame({ f, e, go }: { f: FlightFile; e: Ev; go: (n: number) => void }) {
  const next = e.isModelCall ? f.events.find((x) => x.n > e.n && x.step === e.step) : undefined;
  return next ? <Button variant="outline" onClick={() => go(next.n)}>Its next call</Button> : null;
}
function Reader({ r, close }: { r: Reading; close: () => void }) {
  const [raw, setRaw] = useState(false);
  return <>
    <div className="flex items-start justify-between gap-6 border-b px-6 py-4">
      <div><DialogTitle className="leading-snug">{r.title}</DialogTitle>{r.sub && <p className="mt-1 text-[13px] text-muted-foreground">{r.sub}</p>}</div>
      <div className="flex shrink-0 gap-2">{r.sent !== undefined && <Button variant="outline" onClick={() => setRaw(!raw)}>{raw ? "Easy to read" : "Exactly as recorded"}</Button>}<Button variant="ghost" onClick={close}>Close</Button></div>
    </div>
    <div className="overflow-y-auto px-6 pt-4 pb-8 leading-relaxed">{raw ? <Plain text={r.sent!} /> : r.body}</div>
  </>;
}

/** Curves between the boxes, measured from where the boxes really are. */
function Wires({ host, deps }: { host: React.RefObject<HTMLDivElement | null>; deps: unknown[] }) {
  const [w, setW] = useState<{ d: string; kind: string }[]>([]);
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const draw = () => {
      const o = el.getBoundingClientRect();
      const mid = el.querySelector("[data-wire=call]")?.getBoundingClientRect();
      if (!mid) return;
      const out: { d: string; kind: string }[] = [];
      const ins = [...el.querySelectorAll<HTMLElement>("[data-wire=in]")], outs = [...el.querySelectorAll<HTMLElement>("[data-wire=out]")];
      const line = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`;
      const reach = Math.max(40, mid.height - 48);
      ins.forEach((b, i) => { const r = b.getBoundingClientRect(); out.push({ kind: b.dataset.tone ?? "", d: line(r.right - o.left, r.top - o.top + Math.min(r.height / 2, 24), mid.left - o.left, mid.top - o.top + 22 + (reach * (i + 0.5)) / ins.length) }); });
      outs.forEach((b, i) => { const r = b.getBoundingClientRect(); out.push({ kind: "out", d: line(mid.right - o.left, mid.top - o.top + 22 + (reach * (i + 0.5)) / outs.length, r.left - o.left, r.top - o.top + Math.min(r.height / 2, 24)) }); });
      setW(out);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    el.querySelectorAll("[data-wire]").forEach((x) => ro.observe(x));
    return () => ro.disconnect();
  }, deps);
  return <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>{w.map((p, i) => <path key={i} d={p.d} fill="none" stroke={p.kind === "out" ? "var(--hero)" : p.kind === "quiet" ? "var(--muted-foreground)" : "var(--primary)"} strokeWidth={p.kind === "quiet" ? 1 : 1.75} opacity={p.kind === "quiet" ? 0.35 : 0.65} strokeDasharray={p.kind === "out" ? "5 3" : undefined} />)}</svg>;
}

function Call({ f, e, prev, full, prevFull, go, read, notes }: { f: FlightFile; e: Ev; prev: Ev | undefined; full: Ev | null; prevFull: Ev | null; go: (n: number) => void; read: (r: Reading) => void; notes: ReactNode }) {
  const events = f.events;
  const host = useRef<HTMLDivElement>(null);
  const [showSame, setShowSame] = useState(false);
  const ready = !!full && (!prev || !!prevFull);
  const parts: Part[] = useMemo(() => {
    const was = new Map((prevFull?.data.context?.parts ?? []).map((p) => [p.artifact, textOf(p)]));
    const now = new Map((full?.data.context?.parts ?? []).map((p) => [p.artifact, p]));
    return (e.contextParts ?? []).map((p) => {
      const c = now.get(p.artifact);
      const state = !prev ? "first" : !ready ? "same" : !was.has(p.artifact) ? "new" : was.get(p.artifact) === textOf(c!) ? "same" : "changed";
      return { ...p, content: c?.content, state };
    });
  }, [e, full, prevFull, prev]);
  const request = full?.data.context?.request;
  const asSent = (p: Part): string | undefined => {
    if (!request) return undefined;
    if (p.artifact === "role-contract") return request.system.map((s: any) => s.text).join("\n\n");
    if (TALK_PARTS.includes(p.artifact)) return JSON.stringify(request.messages.slice(1), null, 2);
    return request.messages.flatMap((m) => m.content).find((c: any) => c.text?.startsWith(`<artifact name="${p.artifact}"`))?.text;
  };
  const openPart = (p: Part) => read({
    title: artifactOf(p.artifact).name, sub: `${artifactOf(p.artifact).what}. ${size(p.characters)}. Recorded as “${p.artifact}”, ${originText(events, p)}.`, sent: asSent(p),
    body: p.content === undefined ? "Loading…" : TALK_PARTS.includes(p.artifact) ? <Turns turns={(p.content as any).turns} fresh={freshTurns(p, prevFull)} client={f.built?.flownPackage?.scenarioWorld?.simulatedClient?.name} /> : p.artifact === "flight-transcript" ? <Transcript v={p.content} /> : p.artifact.endsWith("schema") ? <Form s={p.content} /> : <Value v={p.content} />,
  });
  const fresh = parts.filter((p) => p.state !== "same"), same = parts.filter((p) => p.state === "same");
  const sum = (ps: Part[]) => ps.reduce((a, p) => a + p.characters, 0);
  const groups: [string, Part[]][] = [["From this flight", []], ["Written by the design team", []], ["The form its answer must fit", []], ["From earlier flights", []]];
  const put = (ps: Part[]) => { const g = groups.map(([t]) => [t, [] as Part[]] as [string, Part[]]); for (const p of ps) g[{ flight: 0, text: 1, form: 2, other: 3 }[originKind(events, p)]]![1].push(p); return g.filter(([, x]) => x.length); };
  const reasons = e.data.reasons ?? [];
  const u = e.data.usage;
  const next = events.find((x) => x.n > e.n && x.step === e.step && x.attempt === e.attempt && x.turnIndex === e.turnIndex);
  const prevReasons: string[] = e.retry > 0 ? prev?.data.reasons ?? [] : [];
  const told = prevReasons.length && request ? prevReasons.some((r) => JSON.stringify(request).includes(JSON.stringify(r).slice(1, -1))) : null;
  const uses = sentTo(events, e);
  const after = events.filter((x) => !x.isModelCall && sources(events, x).includes(e));
  const byLane = LANES.map((l) => ({ l, us: uses.filter((x) => laneOf(x.by) === l.id) })).filter((x) => x.us.length);
  const max = Math.max(...parts.map((p) => p.characters), 1);
  const box = (p: Part, tone: string) => <PartBox key={p.artifact} p={p} events={events} max={max} tone={tone} open={() => openPart(p)} go={go} extra={p.state !== "first" && TALK_PARTS.includes(p.artifact) ? <FreshWords p={p} prevFull={prevFull} /> : null} />;

  return <div ref={host} className="relative grid grid-cols-[minmax(0,1fr)_270px_minmax(0,1.2fr)] gap-x-16">
    <Wires host={host} deps={[e.n, ready, showSame, parts]} />
    <div className="relative space-y-4">
      <h3 className="font-semibold">What went in <span className="font-normal text-muted-foreground">{parts.length} parts, {size(sum(parts))}</span></h3>
      {prev && !ready && <p className="text-muted-foreground">Comparing with its previous call…</p>}
      {prev && ready && <div className="space-y-2">
        <p className="text-[13px] font-medium">{fresh.length ? `New since ${nameOf(prev)}` : "Nothing new. Every part is the same as in its previous call."}</p>
        {told !== null && <p className="text-[13px] text-muted-foreground">{told ? "It was told why the last answer was refused." : "It was not told why its last answer was refused: the reason is nowhere in what was sent."}</p>}
        {fresh.map((p) => box(p, "new"))}
      </div>}
      {!prev && put(parts).map(([t, ps]) => <div key={t} className="space-y-2"><p className="text-[13px] font-medium">{t}</p>{ps.map((p) => box(p, originKind(events, p) === "flight" ? "new" : "quiet"))}</div>)}
      {prev && ready && same.length > 0 && <div className="space-y-2">
        <button type="button" data-wire="in" data-tone="quiet" onClick={() => setShowSame(!showSame)} className="relative w-full rounded-lg border border-dashed bg-background px-3 py-2.5 text-left hover:bg-muted">
          <span className="font-medium">{same.length} parts sent again, unchanged</span> <span className="text-muted-foreground">{size(sum(same))}. {showSame ? "Fold" : "Show them"}</span>
        </button>
        {showSame && put(same).map(([t, ps]) => <div key={t} className="space-y-2 ps-4"><p className="text-[13px] font-medium">{t}</p>{ps.map((p) => box(p, "quiet"))}</div>)}
      </div>}
      {request && <Button variant="link" className="px-0" onClick={() => read({ title: "The whole request, in the order it was sent", sub: `${laneName(laneOf(e))} at ${clock(e.at)}. Open a block to read it.`, body: <Request r={request} />, sent: JSON.stringify(request, null, 2) })}>Read the whole request in order</Button>}
    </div>

    <div className="relative">
      <div data-wire="call" className="sticky top-4 space-y-4 rounded-xl border bg-card p-4 shadow-sm">
        <div>
          <p className="font-semibold">{laneName(laneOf(e))}</p>
          <p className={good(e) ? "text-muted-foreground" : "font-medium text-destructive"}>{{ accepted: "Answer accepted", delivered: "Delivered to the pilot", refused: "Answer refused by our code", failed: "Call failed", stopped: "Stopped" }[e.data.outcome ?? "accepted"]}</p>
        </div>
        <dl className="space-y-2 text-[13px]">
          <Fact k="Model">{e.data.stamp?.model}</Fact>
          <Fact k="Effort">{e.data.stamp?.effort}</Fact>
          <Fact k="Time">{took(events, e)}</Fact>
          {e.data.firstWordAt && sources(events, e)[0] && <Fact k="First word">after {span(ms(sources(events, e)[0]!.at, e.data.firstWordAt))}</Fact>}
          {u && <><Fact k="Tokens in">{num(u.input + u.cacheRead + u.cacheWrite)}{u.cacheRead > 0 && <span className="block text-muted-foreground">{num(u.cacheRead)} reused from before</span>}</Fact><Fact k="Tokens out">{num(u.output)}</Fact></>}
          {e.data.stopReason && e.data.stopReason !== "end_turn" && <Fact k="Stopped by">{e.data.stopReason}</Fact>}
        </dl>
        {e.data.stamp && <button type="button" className="text-[13px] text-primary hover:underline" onClick={() => read({ title: "Versions behind this call", body: <Value v={Object.fromEntries(Object.entries(e.data.stamp!.producedWith).map(([k, v]) => [artifactOf(k).name + ` (${k})`, v]))} /> })}>Versions</button>}
        {notes}
      </div>
    </div>

    <div className="relative space-y-4">
      <h3 className="font-semibold">What came out</h3>
      {(reasons.length > 0 || e.data.error) && <div data-wire="out" className="rounded-xl border border-destructive/40 bg-card p-4">
        <p className="mb-2 font-medium text-destructive">{e.data.error ? "The call failed" : `Why our code refused it${reasons.length > 1 ? ` (${reasons.length} reasons)` : ""}`}</p>
        <ul className="space-y-2">{(e.data.error ? [e.data.error.message] : reasons).map((r, i) => <li key={i} dir="auto" className="[overflow-wrap:anywhere]">{r}</li>)}</ul>
        {next && <button type="button" className="mt-3 text-primary hover:underline" onClick={() => go(next.n)}>It was asked again: {good(next) ? "accepted" : next.data.outcome}</button>}
        {!next && <p className="mt-3 text-muted-foreground">It was not asked again.</p>}
      </div>}
      <Output f={f} e={e} full={full} read={read} />
      {byLane.length > 0 && <div className="space-y-2"><h3 className="pt-2 font-semibold">Who was sent it next</h3>
        {byLane.map(({ l, us }) => { const calls = [...new Map(us.map((x) => [x.by.n, x])).values()]; return <button key={l.id} type="button" data-wire="out" onClick={() => go(calls[0]!.by.n)} className="relative flex w-full items-baseline justify-between gap-3 rounded-lg border bg-card px-3 py-2 text-left hover:bg-muted">
          <span><span className="font-medium">{l.name}</span> <span className="text-muted-foreground">as “{artifactOf(us[0]!.part).name.toLowerCase()}”</span></span><span className="shrink-0 text-muted-foreground">{calls.length === 1 ? nameOf(calls[0]!.by).replace(/^[^,]*,? ?/, "") || "open" : `${calls.length} calls`}</span></button>; })}
      </div>}
      {after.length > 0 && <div className="space-y-2"><h3 className="pt-2 font-semibold">What followed</h3>{after.map((a) => <button key={a.n} type="button" onClick={() => go(a.n)} className="block text-left text-primary hover:underline">{sentenceOf(a)}</button>)}</div>}
      {!byLane.length && !after.length && good(e) && <p className="text-muted-foreground">The record shows no later step that used it.</p>}
    </div>
  </div>;
}
const Fact = ({ k, children }: { k: string; children: ReactNode }) => <div className="flex justify-between gap-3"><dt className="whitespace-nowrap text-muted-foreground">{k}</dt><dd className="text-right">{children}</dd></div>;
const originText = (events: Ev[], p: { artifact: string; version: string }) => { const s = fromStep(events, p.version); return s ? (WHOLE_TALK.includes(p.artifact) ? "built by our code when the flight ended" : `from: ${nameOf(s)}`) : `version ${p.version}`; };

function PartBox({ p, events, max, tone, open, go, extra }: { p: Part; events: Ev[]; max: number; tone: string; open: () => void; go: (n: number) => void; extra: ReactNode }) {
  const a = artifactOf(p.artifact), src = fromStep(events, p.version);
  return <div data-wire="in" data-tone={tone} className="relative overflow-hidden rounded-lg border bg-card">
    <button type="button" onClick={open} className="block w-full px-3 pt-2.5 pb-1 text-left hover:bg-muted">
      <span className="flex items-baseline justify-between gap-3"><span className="font-medium">{a.name}{p.state === "changed" && <span className="ms-2 text-[12px] font-normal text-primary">changed</span>}</span><span className="shrink-0 text-[12px] text-muted-foreground">{size(p.characters)}</span></span>
      <span className="block text-[13px] text-muted-foreground">{a.what}</span>
      {extra}
    </button>
    <div className="px-3 pb-2 text-[12px]">{src ? <button type="button" onClick={() => go(src.n)} className="text-primary hover:underline">{originText(events, p)}</button> : <span className="text-muted-foreground">{p.version.includes(" | ") ? "from an earlier flight" : originText(events, p)}</span>}</div>
    <span className="absolute bottom-0 left-0 h-0.5 bg-primary/40" style={{ width: `${Math.max(1, (p.characters / max) * 100)}%` }} />
  </div>;
}

const freshTurns = (p: Part, prevFull: Ev | null) => ((prevFull?.data.context?.parts.find((x) => x.artifact === p.artifact)?.content as any)?.turns?.length ?? 0) as number;
function wordsOf(t: any): { who: string; words: string; move?: any; whole?: any } {
  const blocks = t.texts ?? (t.blocks ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text) ?? [];
  const text = blocks.join("\n\n");
  const j = t.role === "assistant" ? parsed(text) : null;
  if (j?.message !== undefined) return { who: j.move?.voice === "simulator" ? "Simulator" : "Client", words: j.message, move: j.move };
  return { who: t.role === "assistant" ? "The model itself" : "Pilot", words: text, whole: j };
}
function FreshWords({ p, prevFull }: { p: Part; prevFull: Ev | null }) {
  const turns: any[] = (p.content as any)?.turns ?? [];
  const add = turns.slice(freshTurns(p, prevFull));
  return <span className="mt-2 block space-y-1.5 border-s-2 border-primary/40 ps-3">
    <span className="block text-[12px] text-muted-foreground">{turns.length} turns, the last {add.length} new</span>
    {add.map((t, i) => { const w = wordsOf(t); return <span key={i} className="block text-[13px]"><span className="font-medium">{w.who}: </span><span dir="auto" className="line-clamp-2">{w.whole ? "its whole answer" : w.words}</span></span>; })}
  </span>;
}
function Turns({ turns, fresh, client }: { turns: any[]; fresh: number; client?: string }) {
  const [all, setAll] = useState(fresh === 0 || fresh >= turns.length);
  const one = (t: any, i: number) => { const w = wordsOf(t); const sealed = (t.blocks ?? []).filter((b: any) => b.type !== "text"); return <div key={i} className={`rounded-lg p-4 ${t.role === "user" ? "ms-16 bg-muted" : "me-16 border"}`}>
    <p className="mb-1 text-[13px] font-medium">{w.who === "Client" && client ? `${client}, the client` : w.who}<span className="font-normal text-muted-foreground"> · sent as “{t.role}”{fresh > 0 && i >= fresh ? " · new in this call" : ""}</span></p>
    {sealed.length > 0 && <p className="mb-2 text-muted-foreground">{sealed.length} thinking block{sealed.length > 1 ? "s" : ""}, sent back with the answer{sealed.some((b: any) => b.thinking) ? "" : " (its words are sealed)"}</p>}
    {w.whole ? <Value v={w.whole} /> : <p dir="auto" className="whitespace-pre-wrap">{w.words}</p>}
    {w.move && <details className="mt-2 text-[13px]"><summary className="cursor-pointer text-muted-foreground">Its own hidden Move was sent back too</summary><div className="pt-2"><Value v={w.move} depth={1} /></div></details>}
  </div>; };
  return <div className="space-y-3">
    {!all && <Button variant="outline" onClick={() => setAll(true)}>Show the {fresh} earlier turns, already sent in its previous call</Button>}
    {turns.map((t, i) => (all || i >= fresh ? one(t, i) : null))}
  </div>;
}
function Transcript({ v }: { v: any }) {
  const xs: any[] = Array.isArray(v) ? v : v?.turns ?? v?.transcript ?? [];
  if (!xs.length || typeof xs[0] !== "object") return <Value v={v} />;
  return <div className="space-y-3">{xs.map((x, i) => <div key={i} className="rounded-lg border p-4"><Value v={x} depth={1} /></div>)}</div>;
}
function Request({ r }: { r: any }) {
  const { system, messages, output_config, ...rest } = r;
  const title = (t: string) => { const m = /^<artifact name="([^"]+)"/.exec(t); return m ? artifactOf(m[1]!).name : parsed(t)?.message !== undefined ? "The Runtime's own turn" : t.length > 70 ? t.slice(0, 70) + "…" : t; };
  const Block = ({ name, text }: { name: string; text: string }) => <details className="rounded-lg border px-3 py-2"><summary className="cursor-pointer"><span dir="auto">{name}</span> <span className="text-[12px] text-muted-foreground">{size(text.length)}</span></summary><div className="pt-3"><Plain text={text} /></div></details>;
  return <div className="space-y-5">
    <div className="space-y-2"><p className="font-semibold">Settings</p><Value v={{ ...rest, effort: output_config?.effort }} depth={1} />{output_config?.format && <Block name="The form the answer is held to" text={JSON.stringify(output_config.format, null, 2)} />}</div>
    <div className="space-y-2"><p className="font-semibold">System: its instructions</p>{system.map((s: any, i: number) => <Block key={i} name="Its instructions" text={s.text} />)}</div>
    {messages.map((m: any, i: number) => <div key={i} className="space-y-2"><p className="font-semibold">{m.role === "user" ? "Said to the model" : "The model's own words, sent back to it"} <span className="font-normal text-muted-foreground">message {i + 1}, role “{m.role}”</span></p>
      {m.content.map((c: any, j: number) => <Block key={j} name={c.type === "text" ? title(c.text) : "Thinking, sealed"} text={c.text ?? JSON.stringify(c)} />)}</div>)}
  </div>;
}

const Card = ({ title, sub, children, raw, tone }: { title: string; sub?: string; children: ReactNode; raw?: () => void; tone?: string }) => <div data-wire="out" className={`relative rounded-xl border bg-card p-4 ${tone ?? ""}`}>
  <div className="mb-3 flex items-baseline justify-between gap-3"><p className="font-medium">{title}{sub && <span className="font-normal text-muted-foreground"> {sub}</span>}</p>{raw && <button type="button" onClick={raw} className="shrink-0 text-[12px] text-primary hover:underline">As recorded</button>}</div>{children}</div>;

function ruleText(full: Ev | null, id: string): string | null {
  for (const p of full?.data.context?.parts ?? []) {
    const m = new RegExp(`\\|\\s*\\**${id}\\**\\s*\\|\\s*([^|]+)\\|`).exec(textOf(p as ContextPart));
    if (m) return m[1]!.replaceAll("\\n", " ").replaceAll("\\\"", "\"").trim();
  }
  return null;
}
function Output({ f, e, full, read }: { f: FlightFile; e: Ev; full: Ev | null; read: (r: Reading) => void }) {
  const o = e.data.output;
  const raw = () => read({ title: "The answer, as recorded", body: <Plain text={JSON.stringify(o, null, 2)} /> });
  if (o === undefined || o === null) return <p className="text-muted-foreground">No answer is recorded.</p>;
  if (o.move) {
    const { voice, behavior, scaffold, ...more } = o.move;
    const un = undeclared(f).includes(e.turnIndex);
    const why = undeclaredWords(f, e.turnIndex);
    return <>
      <Card title="The hidden Move" sub="the pilot never sees it" raw={raw} tone="border-dashed">
        <dl className="space-y-2 text-[13px]">
          <Row k="Voice">{voice === "simulator" ? "the simulator" : "the client"}</Row>
          <Row k="Behavior">{behavior}</Row>
          <Row k="Help">{scaffold ? scaffold.rung.replace(/^\d+ /, (x: string) => `step ${x.trim()} of the ladder: `) : "none declared"}</Row>
          {scaffold && <><Row k="The gap it saw">{scaffold.gap}</Row><Row k="Why now">{scaffold.reason}</Row></>}
          <Row k="Facts revealed"><Value v={more.revealedFactIds} depth={1} /></Row>
          {more.perturbationId && <Row k="Pressure added"><Value v={more.perturbationId} /></Row>}
          {more.endProposal && <Row k="Proposed to end"><Value v={more.endProposal} depth={1} /></Row>}
          {more.collinsResponses?.length > 0 && <Row k="Where Collins is silent"><Value v={more.collinsResponses} depth={1} /></Row>}
        </dl>
      </Card>
      {un && <Card title="Help the Runtime did not declare" sub="found after the flight"><div className="space-y-3 text-[13px]">{why.map((w, i) => <div key={i}><p className="font-medium">{w.who}</p><p dir="auto">{w.what}</p></div>)}</div></Card>}
      <Card title="What the pilot saw" sub={voice === "simulator" ? "from the simulator" : "from the client"}><p dir="auto" className="whitespace-pre-wrap text-[15px] leading-relaxed">{o.message}</p></Card>
    </>;
  }
  if (o.findings) {
    const bad = o.findings.filter((x: any) => x.result === "fail"), rest = o.findings.filter((x: any) => x.result !== "fail");
    const one = (x: any, i: number) => <li key={i} className="space-y-1 border-t py-2.5 first:border-0"><p><span className="font-medium">{x.ruleId}</span> <span className="text-muted-foreground">{x.result}</span></p><p dir="auto" className="text-muted-foreground">{ruleText(full, x.ruleId)}</p>{x.reason && <p dir="auto">{x.reason}</p>}<Value v={Object.fromEntries(Object.entries(x).filter(([k]) => !["ruleId", "result", "reason"].includes(k)))} depth={1} /></li>;
    return <Card title={`${o.findings.length} findings, one for every rule`} raw={raw}>
      <p>{bad.length ? `${bad.length} rule${bad.length > 1 ? "s" : ""} not met` : "No rule was found broken"}; {rest.filter((x: any) => x.result === "pass").length} met; {rest.filter((x: any) => x.result !== "pass").length} did not apply.</p>
      <ul>{bad.map(one)}</ul>
      <details className="mt-2"><summary className="cursor-pointer text-primary">The other {rest.length}</summary><ul>{rest.map(one)}</ul></details>
    </Card>;
  }
  const first = o.debrief ? ["debrief", "classification"] : o.concept ? ["concept"] : o.package ? ["package"] : ["detectedHelp", "declaredScaffolds", "observations"];
  const keys = [...first.filter((k) => k in o), ...Object.keys(o).filter((k) => !first.includes(k))];
  const inner = o.package ? Object.entries(o.package) : keys.map((k) => [k, o[k]] as [string, any]);
  return <Card title={good(e) ? "Its answer" : "The refused answer"} raw={raw}>
    <div className="divide-y">{inner.map(([k, v], i) => <details key={k} open={i === 0} className="py-2"><summary className="cursor-pointer font-medium">{label(k)}{Array.isArray(v) && <span className="font-normal text-muted-foreground"> {v.length || "none"}</span>}</summary><div className="pt-2 text-[14px]"><Value v={v} depth={1} /></div></details>)}</div>
  </Card>;
}
const Row = ({ k, children }: { k: string; children: ReactNode }) => <div className="grid grid-cols-[120px_1fr] gap-3"><dt className="whitespace-nowrap text-muted-foreground">{k}</dt><dd dir="auto" className="min-w-0">{children}</dd></div>;
export function undeclaredWords(f: FlightFile, turn: number): { who: string; what: string }[] {
  const ok = (s: string) => f.events.findLast((x) => x.step === s && x.data.outcome === "accepted")?.data.output;
  return [...(ok("evaluator")?.undeclaredHelp ?? []).filter((h: any) => h.turnIndex === turn).map((h: any) => ({ who: "The Evaluator noticed", what: h.what })),
    ...(ok("session analyzer")?.detectedHelp ?? []).filter((h: any) => h.turnIndex === turn).map((h: any) => ({ who: `The Session Analyzer noticed: ${h.kind}`, what: h.supplied }))];
}

function CodeOrPilot({ f, e, go, notes, read }: { f: FlightFile; e: Ev; go: (n: number) => void; notes: ReactNode; read: (r: Reading) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const events = f.events, src = sources(events, e);
  const uses = sentTo(events, e), b = f.built ?? {};
  const after = events.filter((x) => !x.isModelCall && sources(events, x).includes(e));
  const byLane = LANES.map((l) => ({ l, us: [...new Map(uses.filter((x) => laneOf(x.by) === l.id).map((x) => [x.by.n, x])).values()] })).filter((x) => x.us.length);
  const evalOut = events.findLast((x) => x.step === "evaluator" && good(x) && x.n < e.n)?.data.output;
  const shown: any = e.step === "scene shown" ? { initialScene: b.flownPackage?.initialScene, requestedResponse: b.flownPackage?.requestedResponse }
    : e.step === "package flown" ? b.flownPackage : e.step === "debrief shown" ? { ...evalOut?.debrief, classification: evalOut?.classification }
    : e.step === "session evidence package" ? b.sessionEvidencePackage : e.step === "pilot message" ? e.data.text
    : e.step === "quality gate report" ? { verdict: e.data.verdict === "approve" ? "fly it" : "send it back", reasonsItWasSentBack: e.data.blockingReasons, otherChangesAdvised: (e.data.recommendedChanges ?? []).filter((c: any) => !c.blocking) }
    : e.step === "code checks" ? e.data.checks?.map((c: any) => ({ check: c.check, result: c.passed ? "passed" : "did not pass", ...(c.detail ? { detail: c.detail } : {}) }))
    : Object.keys(e.data).filter((k) => k !== "producedWith").length ? e.data : null;
  return <div ref={host} className="relative grid grid-cols-[250px_minmax(0,1fr)_300px] gap-x-16">
    <Wires host={host} deps={[e.n]} />
    <div className="relative space-y-2"><h3 className="font-semibold">What led here</h3>{src.length ? src.map((s) => <button key={s.n} type="button" data-wire="in" onClick={() => go(s.n)} className="w-full rounded-lg border bg-card px-3 py-2 text-left hover:bg-muted">{nameOf(s)}</button>) : <p className="text-muted-foreground">The flight starts here.</p>}</div>
    <div data-wire="call" className="relative space-y-4 rounded-xl border bg-card p-5 shadow-sm">
      <div className="max-h-[560px] overflow-y-auto"><div className="max-w-[70ch]">{shown ? <Value v={shown} /> : <p className="text-muted-foreground">Nothing more is recorded: only that it happened, at {clock(e.at)}.</p>}</div></div>
      {e.step === "undeclared-help comparison" && <div className="space-y-2 border-t pt-3">{undeclared(f).map((t) => { const r = events.find((x) => x.step === "runtime" && x.turnIndex === t && good(x)); return <button key={t} type="button" className="block text-left text-primary hover:underline" onClick={() => r && go(r.n)}>Turn {t}: see the words and the Move</button>; })}</div>}
      <button type="button" className="text-[13px] text-primary hover:underline" onClick={() => read({ title: nameOf(e) + ", as recorded", body: <Plain text={JSON.stringify(e.data, null, 2)} /> })}>As recorded</button>
    </div>
    <div className="relative space-y-4">
      {byLane.length > 0 && <div className="space-y-2"><h3 className="font-semibold">Who was sent it next</h3>{byLane.map(({ l, us }) => <button key={l.id} type="button" data-wire="out" onClick={() => go(us[0]!.by.n)} className="w-full rounded-lg border bg-card px-3 py-2 text-left hover:bg-muted"><span className="font-medium">{l.name}</span> <span className="text-muted-foreground">{us.length === 1 ? "1 call" : `${us.length} calls`}, as “{artifactOf(us[0]!.part).name.toLowerCase()}”</span></button>)}</div>}
      {after.length > 0 && <div className="space-y-2"><h3 className="font-semibold">What followed</h3>{after.map((a) => <button key={a.n} type="button" onClick={() => go(a.n)} className="block text-left text-primary hover:underline">{sentenceOf(a)}</button>)}</div>}
      {notes}
    </div>
  </div>;
}
