"use client";
// PROTOTYPE — throwaway. Variant B, "Three panes": flights, the chosen flight's steps, the chosen step.
/* eslint-disable */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getFlight, getList, getStep, type FlightEvent, type FlightFile, type FlightSummary } from "../data";
import { aimOf, bad, clientOf, clock, countsOf, day, flagsOf, groupsOf, line, pilotSaw, piecesOf, partName, plural, COMPONENT, STANDS, textOf, type Count } from "./words";
import { Reader, T } from "./reading";
import { Overview, StepPane, type Note } from "./right";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const steps = new Map<string, FlightEvent>();
const asking = new Map<string, Promise<FlightEvent>>();

export function VariantB() {
  const [list, setList] = useState<FlightSummary[]>([]);
  const [files, setFiles] = useState<Record<string, FlightFile>>({});
  const [flightId, setFlightId] = useState<string | null>(null); // null: the counts
  const [at, setAt] = useState<Record<string, number>>({}); // the chosen step of each flight; 0 is the flight as a whole
  const [countId, setCountId] = useState("package quality gate");
  const [opened, setOpened] = useState<string[]>([]); // active flights opened on purpose
  const [tab, setTab] = useState("back");
  const [notes, setNotes] = useState<Note[]>([]);
  const [component, setComponent] = useState("");
  const [only, setOnly] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const [deep, setDeep] = useState(false);
  const [unfolded, setUnfolded] = useState<string[]>([]); // sent parts left open stay open from step to step
  const [, redraw] = useState(0);
  useEffect(() => { setFind(""); setComponent(""); setOnly([]); }, [flightId]);
  const search = useRef<HTMLInputElement>(null);

  const load = useCallback((id: string) => getFlight(id).then((f) => setFiles((a) => ({ ...a, [id]: f }))), []);
  useEffect(() => {
    void getList().then((l) => {
      const sorted = [...l].sort((a, b) => Number(b.stands === "active") - Number(a.stands === "active") || b.startedAt.localeCompare(a.startedAt));
      setList(sorted);
      setFlightId((now) => now ?? sorted.find((f) => f.stands !== "active")?.flightId ?? null);
      for (const f of sorted) if (f.stands !== "active") void load(f.flightId);
    });
  }, [load]);

  /** One whole step, kept once fetched, so that hopping back is instant. */
  const step = useCallback((id: string, n: number): FlightEvent | undefined => {
    const key = `${id}/${n}`;
    if (!steps.has(key) && !asking.has(key)) asking.set(key, getStep(id, n).then((e) => { steps.set(key, e); redraw((x) => x + 1); return e; }));
    return steps.get(key);
  }, []);

  const summary = list.find((f) => f.flightId === flightId);
  const closed = summary?.stands === "active" && !opened.includes(summary.flightId);
  const file = flightId && !closed ? files[flightId] : undefined;
  const flags = useMemo(() => (file ? flagsOf(file) : []), [file]);
  const groups = useMemo(() => (file ? groupsOf(file) : []), [file]);
  const counts = useMemo(() => countsOf(Object.values(files).filter((f) => f.summary.stands !== "active")), [files]);
  const noted = new Set(notes.filter((x) => x.flightId === flightId).map((x) => x.n));
  const q = find.trim().toLowerCase();

  if (file && deep && q.length > 1) for (const e of file.events) if (e.isModelCall) step(file.summary.flightId, e.n);
  const waiting = file && deep && q.length > 1 ? file.events.filter((e) => e.isModelCall && !steps.has(`${flightId}/${e.n}`)).length : 0;

  /** Where the searched words are in a step: around the match, or in which sent parts. */
  const hit = (e: FlightEvent): { words: string; sent: boolean } | null => {
    const text = textOf(file!, e), i = text.toLowerCase().indexOf(q);
    if (i >= 0) return { words: `${i > 24 ? "…" : ""}${text.slice(Math.max(0, i - 24), i + 160)}`, sent: false };
    const whole = deep && e.isModelCall ? steps.get(`${flightId}/${e.n}`) : undefined;
    const parts = whole ? piecesOf(whole).filter((p) => p.body.toLowerCase().includes(q)) : [];
    return parts.length ? { words: `sent in: ${[...new Set(parts.map((p) => (p.name ? partName(p.name) : "the conversation")))].join(", ")}`, sent: true } : null;
  };
  const filtering = component !== "" || only.length > 0 || q.length > 1;
  const visible = groups.map((g) => ({
    ...g,
    rows: g.events.flatMap((e) => {
      if (component && e.step !== component) return [];
      if (only.includes("problems") && !flags.some((x) => x.n === e.n)) return [];
      if (only.includes("saw") && !pilotSaw(e)) return [];
      if (only.includes("notes") && !noted.has(e.n)) return [];
      const h = q.length > 1 ? hit(e) : null;
      return q.length > 1 && !h ? [] : [{ e, h }];
    }),
  })).filter((g) => g.rows.length);
  const order = [...(filtering ? [] : [0]), ...visible.flatMap((g) => g.rows.map((r) => r.e.n))];
  const wanted = (flightId && at[flightId]) || 0;
  const chosen = order.includes(wanted) ? wanted : (order.find((n) => n > wanted) ?? order.at(-1) ?? 0);
  const go = (n: number, id = flightId) => id && setAt((a) => ({ ...a, [id]: n }));
  /** Goes to a step wherever it is, dropping the filters that would hide it. */
  const jump = (n: number, id = flightId, to?: string) => {
    if (id !== flightId || !order.includes(n)) { setComponent(""); setOnly([]); setFind(""); }
    if (to) setTab(to);
    setFlightId(id);
    go(n, id);
  };
  const chosenEvent = file?.events.find((e) => e.n === chosen);

  useEffect(() => { document.querySelector(`[data-row="${chosen}"]`)?.scrollIntoView({ block: "nearest" }); }, [chosen, flightId, file]);
  useEffect(() => { document.getElementById("step-pane")?.scrollTo(0, 0); }, [chosen, flightId, tab, countId]);
  // The neighbours are fetched before they are asked for.
  useEffect(() => {
    if (!file || !chosenEvent) return;
    const id = file.summary.flightId, i = order.indexOf(chosen);
    for (const n of [order[i + 1], order[i + 2], order[i - 1]]) if (file.events.find((e) => e.n === n)?.isModelCall) step(id, n!);
  }, [chosen, file]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement, typing = !!el.closest("input,textarea,select,[contenteditable]");
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape" && !el.closest("textarea")) { setFind(""); search.current?.blur(); return; }
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !el.closest("textarea,select")) {
        e.preventDefault();
        const by = e.key === "ArrowDown" ? 1 : -1;
        if (e.shiftKey) { const i = list.findIndex((f) => f.flightId === flightId); const next = list[i + by]; if (next) setFlightId(next.flightId); return; }
        if (flightId === null) { const i = counts.findIndex((c) => c.id === countId); const next = counts[i + by]; if (next) setCountId(next.id); return; }
        const next = order[order.indexOf(chosen) + by];
        if (next !== undefined) go(next);
        return;
      }
      if (typing) return;
      if (e.key === "/") { e.preventDefault(); search.current?.focus(); }
      const t = ["back", "sent", "new", "details", "notes"][Number(e.key) - 1];
      if (t) setTab(t);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const names = useMemo(() => {
    const m = new Map<string, string>(), w = file?.built.flownPackage;
    for (const p of file?.built.packages ?? []) for (const x of p.package?.scenarioWorld?.facts ?? []) m.set(x.id, x.statement);
    for (const x of w?.scenarioWorld?.facts ?? []) m.set(x.id, x.statement);
    for (const x of w?.validPerturbations ?? []) m.set(x.id, x.description);
    for (const x of file?.events.find((e) => e.step === "bundle")?.data.entries ?? []) m.set(x.nodeId, x.nodeName);
    return m;
  }, [file]);
  const toTurn = (t: number) => { const e = file?.events.filter((x) => x.step === "runtime" && x.turnIndex === t && !bad(x)).at(-1); if (e) jump(e.n, flightId, "back"); };
  const addNote = (n: number, text: string) => setNotes((a) => [...a, { id: Date.now(), flightId: flightId!, n, text, at: new Date().toISOString() }]);
  const dropNote = (id: number) => setNotes((a) => a.filter((x) => x.id !== id));
  const toggle = (k: string) => setOnly((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]));

  return (
    <Reader value={{ find: q, names, toTurn }}>
      <div className="grid h-dvh grid-cols-[248px_448px_minmax(0,1fr)] overflow-hidden text-[13px]">
        {/* 1. Flights */}
        <nav aria-label="Flights" className="flex min-h-0 flex-col border-e">
          <button type="button" aria-current={flightId === null} onClick={() => setFlightId(null)} className={`m-2 mb-0 rounded-sm px-3 py-2 text-start font-medium ${flightId === null ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>Counts across flights</button>
          <div className="px-5 pt-4 pb-1 text-xs font-medium text-muted-foreground">{plural(list.length, "flight")}</div>
          <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-20">
            {list.map((f) => <FlightRow key={f.flightId} f={f} file={files[f.flightId]} on={f.flightId === flightId} notes={notes.filter((x) => x.flightId === f.flightId).length} open={() => setFlightId(f.flightId)} />)}
          </div>
        </nav>

        {flightId === null ? <Counts counts={counts} id={countId} choose={setCountId} go={(id, n) => jump(n, id, "back")} left={list.filter((f) => f.stands === "active").length} /> : closed ? (
          <div className="col-span-2 flex items-center justify-center bg-card pb-24">
            <div className="max-w-md space-y-4 text-sm leading-relaxed">
              <h1 className="text-lg font-semibold">This flight is active</h1>
              <p>{summary!.pilot} has not finished it. Its contents hold what the pilot must not see before the end: the aim, the facts still hidden, and the Runtime’s hidden Moves.</p>
              <p className="text-muted-foreground">Started {day(summary!.startedAt)} at {clock(summary!.startedAt)} · {plural(summary!.runtimeTurns, "turn")} so far · last step {day(summary!.lastAt)} at {clock(summary!.lastAt)}</p>
              <Button variant="outline" onClick={() => { setOpened((a) => [...a, flightId]); void load(flightId); }}>Open anyway</Button>
            </div>
          </div>
        ) : !file ? <div className="col-span-2 bg-card p-8 text-muted-foreground">Opening the flight…</div> : (
          <>
            {/* 2. Steps */}
            <section aria-label="Steps" className="flex min-h-0 flex-col border-e bg-card">
              <div className="space-y-2 border-b px-3 pt-3 pb-2.5">
                <div className="flex items-baseline gap-2 px-1">
                  <h1 className="truncate text-sm font-semibold">{clientOf(file.summary)}</h1><span className="truncate text-muted-foreground">{aimOf(file.summary)}</span>
                  {file.summary.stands === "active" && <button type="button" className="ms-auto shrink-0 text-xs text-primary underline" onClick={() => setOpened((a) => a.filter((x) => x !== flightId))}>Active — close again</button>}
                </div>
                <div className="relative">
                  <Input ref={search} aria-label="Find in this flight" placeholder="Find in this flight" value={find} onChange={(e) => setFind(e.target.value)} className="h-8 rounded-sm text-[13px]" />
                  {!find && <span className="pointer-events-none absolute end-3 top-1.5 text-muted-foreground">/</span>}
                </div>
                {q.length > 1 && <label className="flex items-center gap-2 px-1 text-xs text-muted-foreground"><input type="checkbox" checked={deep} onChange={(e) => setDeep(e.target.checked)} className="accent-primary" />Also look in everything the models were sent{waiting > 0 && ` — reading ${waiting} more calls…`}</label>}
                <div className="flex items-center gap-1 text-xs">
                  <select aria-label="Component" value={component} onChange={(e) => { setComponent(e.target.value); e.target.blur(); }} className={`h-7 w-[132px] rounded-sm border bg-card px-1.5 ${component ? "border-primary text-primary" : ""}`}>
                    <option value="">Every component</option>
                    {Object.entries(COMPONENT).filter(([k]) => file.events.some((e) => e.step === k)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  {([["problems", `Problems ${new Set(flags.map((x) => x.n)).size}`], ["saw", "What the pilot saw"], ["notes", `Notes ${[...noted].filter((n) => n > 0).length}`]] as const).map(([k, v]) => (
                    <button key={k} type="button" aria-pressed={only.includes(k)} onClick={() => toggle(k)} className={`h-7 rounded-sm border px-2 whitespace-nowrap ${only.includes(k) ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"}`}>{v}</button>
                  ))}
                </div>
                {filtering && <div className="flex px-1 text-xs text-muted-foreground"><span>{order.length} of {file.events.length} steps</span><button type="button" className="ms-auto text-primary underline" onClick={() => { setComponent(""); setOnly([]); setFind(""); }}>Show all</button></div>}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto pb-20">
                {!filtering && (
                  <button type="button" data-row={0} aria-current={chosen === 0} onClick={() => go(0)} className={`flex h-8 w-full items-center gap-2 px-4 text-start font-medium ${chosen === 0 ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>The flight at a glance{noted.has(0) && <NoteMark on={chosen === 0} />}</button>
                )}
                {filtering && !order.length && <p className="p-4 text-muted-foreground">No step matches. {only.includes("notes") ? "Notes are added from a step’s Notes tab." : ""}</p>}
                {visible.map((g) => (
                  <div key={g.name}>
                    <div className="sticky top-0 z-10 flex h-7 items-center gap-2 bg-muted px-4 text-xs"><span className="font-semibold">{g.name}</span><span className="text-muted-foreground">{g.note}</span><span className="ms-auto text-muted-foreground">{clock(g.events[0]!.at)}–{clock(g.events.at(-1)!.at)}</span></div>
                    {g.rows.map(({ e, h }) => <StepRow key={e.n} file={file} e={e} on={e.n === chosen} kinds={[...new Set(flags.filter((x) => x.n === e.n).map((x) => x.kind))]} noted={noted.has(e.n)} found={h?.words} choose={() => { go(e.n); if (h) setTab(h.sent ? "sent" : "back"); }} />)}
                  </div>
                ))}
              </div>
            </section>

            {/* 3. The chosen step */}
            <main id="step-pane" className="min-h-0 overflow-y-auto bg-card">
              {chosenEvent ? (
                <StepPane key={flightId} file={file} e={chosenEvent} tab={tab} setTab={setTab} step={step} jump={(n) => jump(n)} flags={flags.filter((x) => x.n === chosen)} unfolded={unfolded} unfold={setUnfolded} openHits={deep}
                  notes={notes.filter((x) => x.flightId === flightId && x.n === chosen)} addNote={(t) => addNote(chosen, t)} dropNote={dropNote} />
              ) : <Overview file={file} flags={flags} jump={(n, t) => jump(n, flightId, t)} notes={notes.filter((x) => x.flightId === flightId)} addNote={(t) => addNote(0, t)} dropNote={dropNote} />}
            </main>
          </>
        )}
      </div>
    </Reader>
  );
}

const NoteMark = ({ on }: { on: boolean }) => <span title="Has a note" className={`shrink-0 rounded-sm px-1 text-xs ${on ? "bg-primary-foreground/20" : "bg-hero text-hero-foreground"}`}>note</span>;

function FlightRow({ f, file, on, notes, open }: { f: FlightSummary; file?: FlightFile; on: boolean; notes: number; open: () => void }) {
  const active = f.stands === "active";
  const gaveUp = file && !active ? flagsOf(file).some((x) => x.big && x.kind !== "Gave up") : false;
  const trouble = active ? [] : [gaveUp && "work never done", f.refused && `${f.refused} refused`, f.failed && `${f.failed} failed`].filter(Boolean);
  const dim = on ? "text-primary-foreground/80" : "text-muted-foreground";
  return (
    <button type="button" aria-current={on} onClick={open} className={`block w-full rounded-sm px-3 py-2 text-start leading-snug ${on ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
      <span className="flex items-baseline gap-2"><span className="truncate font-medium">{clientOf(f)}</span>{active && <span className={`rounded-sm px-1.5 text-xs font-semibold ${on ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground"}`}>Active</span>}<span className={`ms-auto shrink-0 text-xs ${dim}`}>{day(f.startedAt)}, {clock(f.startedAt)}</span></span>
      <span className={`block truncate ${dim}`}>{active ? "Aim closed until it ends" : aimOf(f)}</span>
      <span className={`flex flex-wrap gap-x-2 text-xs ${dim}`}><span className={f.pilot === "Roi" && !on ? "font-medium text-foreground" : ""}>{f.pilot}</span><span>{f.stands === "no flight prepared" ? STANDS[f.stands] : `${active ? "" : "Finished, "}${plural(f.runtimeTurns, "turn")}`}</span></span>
      {(trouble.length > 0 || f.disputes > 0 || notes > 0) && <span className="flex flex-wrap gap-x-2 text-xs">{trouble.length > 0 && <span className={on ? "" : "text-destructive"}>{trouble.join(" · ")}</span>}{f.disputes > 0 && <span className={dim}>{plural(f.disputes, file?.events.some((e) => e.step === "feedback opened" && e.data.disputeType !== "experience authority") ? "dispute" : "feedback", "disputes or feedback")}</span>}{notes > 0 && <NoteMark on={on} />}</span>}
    </button>
  );
}

function StepRow({ file, e, on, kinds, noted, found, choose }: { file: FlightFile; e: FlightEvent; on: boolean; kinds: string[]; noted: boolean; found?: string; choose: () => void }) {
  const l = line(file, e), dim = on ? "text-primary-foreground/80" : "text-muted-foreground";
  const shown = kinds.filter((k) => !["Feedback", "Dispute", "Gave up"].includes(k));
  return (
    <button type="button" data-row={e.n} aria-current={on} onClick={choose} className={`flex h-[30px] w-full scroll-mt-7 items-center gap-2 px-4 text-start ${on ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
      <span className={`w-9 shrink-0 text-xs tabular-nums ${dim}`}>{clock(e.at)}</span>
      <span className={`w-[122px] shrink-0 truncate ${e.isModelCall || l.who === "Pilot" ? "font-medium" : dim}`}>{l.who}</span>
      <span dir="auto" className="min-w-0 flex-1 truncate">{found ? <T>{found}</T> : <>{l.what}{l.what && l.words ? " · " : ""}<span className={l.what ? dim : ""}>{l.words?.slice(0, 160)}</span></>}</span>
      {e.data.output?.move?.scaffold && <span className={`shrink-0 text-xs ${dim}`}>scaffold</span>}
      {shown.map((k) => <span key={k} className={`shrink-0 text-xs ${on ? "" : "text-destructive"}`}>{k.toLowerCase()}</span>)}
      {noted && <NoteMark on={on} />}
    </button>
  );
}

function Counts({ counts, id, choose, go, left }: { counts: Count[]; id: string; choose: (id: string) => void; go: (flightId: string, n: number) => void; left: number }) {
  const c = counts.find((x) => x.id === id) ?? counts[0];
  const byFlight = c ? [...Map.groupBy(c.items, (x) => x.f)] : [];
  return (
    <>
      <section aria-label="Counts" className="min-h-0 overflow-y-auto border-e bg-card pb-20">
        {([["refused", "Refused at the first attempt", "first attempts"], ["waits", "Waits", "the middle one"]] as const).map(([group, name, unit]) => (
          <div key={group}>
            <div className="sticky top-0 flex h-8 items-center bg-muted px-4 text-xs"><span className="font-semibold">{name}</span><span className="ms-auto text-muted-foreground">{unit}</span></div>
            {counts.filter((x) => x.group === group).map((x) => (
              <button key={x.id} type="button" aria-current={x.id === c?.id} onClick={() => choose(x.id)} className={`flex w-full items-baseline gap-3 px-4 py-2 text-start ${x.id === c?.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                <span className="min-w-0 flex-1">{x.name}</span><span className="text-end tabular-nums"><span className="font-semibold">{x.value}</span>{x.note && <span className="block text-xs opacity-80">{x.note}</span>}</span>
              </button>
            ))}
          </div>
        ))}
        {left > 0 && <p className="px-4 py-3 text-xs text-muted-foreground">Active flights are not counted.</p>}
      </section>
      <main id="step-pane" className="min-h-0 overflow-y-auto bg-card px-7 pt-6 pb-24">
        {c && <>
          <h1 className="text-lg font-semibold">{c.name}</h1>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">{c.explain}</p>
          <div className="mt-5 space-y-5">
            {!byFlight.length && <p>None, in {plural(c.of ?? 0, "first attempt")}.</p>}
            {byFlight.map(([f, items]) => (
              <div key={f.summary.flightId}>
                <div className="mb-1 flex gap-2"><span className="font-semibold">{clientOf(f.summary)}</span><span className="text-muted-foreground">{f.summary.pilot} · {day(f.summary.startedAt)}, {clock(f.summary.startedAt)} · {aimOf(f.summary)}</span></div>
                {items.map((x) => <button key={x.n} type="button" onClick={() => go(f.summary.flightId, x.n)} className="flex w-full gap-3 rounded-sm border-t px-2 py-1.5 text-start hover:bg-muted"><span className="min-w-0 flex-1 break-words">{x.text}</span><span className="shrink-0 text-primary">Open step {x.n}</span></button>)}
              </div>
            ))}
          </div>
        </>}
      </main>
    </>
  );
}
