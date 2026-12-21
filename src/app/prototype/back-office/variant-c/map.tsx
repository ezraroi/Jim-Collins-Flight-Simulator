"use client";
// PROTOTYPE — throwaway. The map: lanes down, steps across, drawn in SVG.
/* eslint-disable */
import { useEffect, useMemo, useRef, useState } from "react";
import type { FlightFile } from "../data";
import { fromStep, good, isTalk, LANES, laneOf, ms, nameOf, sentenceOf, sentTo, shortOf, sources, span, took, undeclared, WHOLE_TALK, type Ev, type LaneId, type Note } from "./model";

export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const o = new ResizeObserver(([x]) => setW(x!.contentRect.width));
    o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, w] as const;
}
const INK = "var(--foreground)", SOFT = "var(--muted-foreground)", LINE = "var(--border)", BLUE = "var(--primary)", WARM = "var(--hero)", RED = "var(--destructive)", PAPER = "var(--card)";

/** One step's mark. Its shape says who, its look says how it ended. */
export function Mark({ e, x, y, r, dashed }: { e: Ev; x: number; y: number; r: number; dashed?: boolean }) {
  const lane = laneOf(e);
  if (e.isModelCall) {
    const o = e.data.outcome;
    const k = r * 0.42;
    if (o === "refused" || o === "failed") return <g>
      <circle cx={x} cy={y} r={r} fill={o === "failed" ? RED : PAPER} stroke={RED} strokeWidth={1.75} />
      <path d={`M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}`} stroke={o === "failed" ? PAPER : RED} strokeWidth={1.75} strokeLinecap="round" />
    </g>;
    if (o === "stopped") return <circle cx={x} cy={y} r={r} fill={PAPER} stroke={BLUE} strokeDasharray="3 2" strokeWidth={1.5} />;
    const help = e.data.output?.move?.scaffold;
    return <g>
      {dashed && <circle cx={x} cy={y} r={r + 3.5} fill="none" stroke={BLUE} strokeDasharray="2.5 2.5" strokeWidth={1.25} />}
      {help ? <rect x={x - r * 0.95} y={y - r * 0.95} width={r * 1.9} height={r * 1.9} rx={2} transform={`rotate(45 ${x} ${y})`} fill={BLUE} /> : <circle cx={x} cy={y} r={r} fill={BLUE} />}
    </g>;
  }
  if (lane === "pilot") return <circle cx={x} cy={y} r={r * 0.8} fill={WARM} />;
  const s = r * 0.72;
  const back = (e.step === "quality gate report" && e.data.verdict !== "approve") || e.step === "package loop exhausted" || e.step === "preparation failed" || e.data.checks?.some((c: any) => !c.passed);
  return <rect x={x - s} y={y - s} width={s * 2} height={s * 2} rx={2.5} fill={back ? PAPER : SOFT} stroke={back ? RED : SOFT} strokeWidth={1.75} />;
}

/** A flight as one small strip, for the list. */
export function MiniMap({ f, width = 330 }: { f: FlightFile; width?: number }) {
  const step = width / (f.events.length + 1);
  const row = (e: Ev) => 6 + LANES.findIndex((l) => l.id === laneOf(e)) * 6;
  return <svg width={width} height={54} aria-label="The flight in small">
    {LANES.map((l, i) => <line key={l.id} x1={0} x2={width} y1={6 + i * 6} y2={6 + i * 6} stroke={LINE} strokeWidth={0.75} />)}
    {f.events.map((e, i) => {
      const x = step * (i + 1), y = row(e), bad = e.isModelCall && !good(e);
      return <circle key={e.n} cx={x} cy={y} r={bad ? 3 : e.isModelCall ? 2.6 : 1.7} fill={bad ? PAPER : e.isModelCall ? BLUE : laneOf(e) === "pilot" ? WARM : SOFT} stroke={bad ? RED : "none"} strokeWidth={1.5} />;
    })}
  </svg>;
}

const phaseOf = (events: Ev[]) => {
  const scene = events.find((e) => e.step === "scene shown")?.n ?? Infinity;
  const end = events.find((e) => e.step === "end flight")?.n ?? Infinity;
  return (e: Ev) => (e.n < scene ? 0 : e.n <= end ? 1 : 2);
};
const PHASES = ["Preparing the flight", "The conversation", "After the flight"];

export function FlightMap({ f, selected, onSelect, open, setOpen, notes, compact, onLane, lane }: {
  f: FlightFile; selected: number | null; onSelect: (n: number) => void; open: boolean; setOpen: (o: boolean) => void;
  notes: Note[]; compact: boolean; onLane: (l: LaneId) => void; lane: LaneId | null;
}) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const events = f.events;
  const LABEL = 224;
  const unheard = useMemo(() => new Set(undeclared(f)), [f]);
  const talk = events.filter(isTalk);
  const grouped = talk.length > 4;
  const inTalk = (e: Ev) => grouped && isTalk(e);

  const rowH = compact ? 25 : 48;
  const top = compact ? 26 : 34;
  const tops: Record<string, { y: number; h: number }> = {};
  let y = top;
  for (const l of LANES) { const h = l.id === "runtime" ? rowH * (compact ? 1.6 : 1.5) : rowH; tops[l.id] = { y, h }; y += h; }
  const bottom = y;
  const height = bottom + (compact ? 8 : 26);

  const phase = phaseOf(events);
  const at = useMemo(() => {
    const weight = (e: Ev) => (inTalk(e) ? (open ? 1 : 6 / talk.length) : open && grouped ? 0.66 : 1);
    const pads: { n: number; text: string }[] = [];
    let u = 0;
    const raw = new Map<number, number>();
    events.forEach((e, i) => {
      const p = events[i - 1];
      if (p) {
        const gap = ms(p.at, e.at);
        if (phase(p) !== phase(e)) u += 0.7;
        if (gap > 5 * 60_000 && !inTalk(e) && !e.isModelCall || gap > 60 * 60_000) { if (phase(p) === phase(e)) u += 0.9; pads.push({ n: e.n, text: span(gap) }); }
        if (inTalk(e) !== inTalk(p)) u += 0.35;
      }
      const w = weight(e);
      raw.set(e.n, u + w / 2);
      u += w;
    });
    const k = Math.min(64, Math.max(1, (width - LABEL - 24) / u));
    return { x: new Map([...raw].map(([n, v]) => [n, LABEL + 12 + v * k])), k, pads };
  }, [f, width, open]);
  const X = (e: Ev) => at.x.get(e.n) ?? 0;
  const simulator = (e: Ev) => e.data.output?.move?.voice === "simulator";
  const Y = (e: Ev) => { const t = tops[laneOf(e)]!; return laneOf(e) === "runtime" ? t.y + t.h * (simulator(e) ? 0.73 : 0.27) : t.y + t.h / 2; };
  const rOf = (e: Ev) => Math.min(compact ? 6.5 : 9.5, Math.max(2.4, at.k * (inTalk(e) ? (open ? 0.5 : 6 / talk.length * 0.75) : open && grouped ? 0.33 : 0.38)));

  const curve = (a: Ev, b: Ev) => {
    const x1 = X(a), y1 = Y(a), x2 = X(b), y2 = Y(b);
    if (y1 === y2) { const lift = Math.min(compact ? 9 : 19, (x2 - x1) * 0.35); return `M${x1} ${y1}C${x1 + (x2 - x1) * 0.25} ${y1 - lift} ${x2 - (x2 - x1) * 0.25} ${y2 - lift} ${x2} ${y2}`; }
    const d = Math.max(14, Math.min(90, (x2 - x1) * 0.5));
    return `M${x1} ${y1}C${x1 + d} ${y1} ${x2 - d} ${y2} ${x2} ${y2}`;
  };
  const focus = events.find((e) => e.n === (hover ?? selected));
  const given = focus?.isModelCall ? [...new Set((focus.contextParts ?? []).flatMap((p) => p.artifact === "runtime-conversation-turns" ? talk.filter((t) => t.n < focus.n) : [fromStep(events, p.version)]).filter((x): x is Ev => !!x))] : focus ? sources(events, focus) : [];
  const onward = focus ? [...new Set([...sentTo(events, focus).map((u) => u.by), ...events.filter((e) => !e.isModelCall && sources(events, e).includes(focus))])] : [];
  const near = new Set([focus?.n, ...given.map((e) => e.n), ...onward.map((e) => e.n)]);
  const noted = new Set(notes.map((n) => n.n));

  const bands = PHASES.map((name, i) => ({ name, list: events.filter((e) => phase(e) === i) })).filter((b) => b.list.length);
  const box = grouped ? { x1: X(talk[0]!) - rOf(talk[0]!) - 9, x2: X(talk.at(-1)!) + rOf(talk[0]!) + 9, y1: tops.pilot!.y + 3, y2: tops.runtime!.y + tops.runtime!.h - 3 } : null;
  const hovered = hover === null ? undefined : focus;
  const labelSide = new Map<number, "above" | "below">();
  { const ends: Record<string, { below: number; above: number }> = {};
    for (const e of events) {
      const t = shortOf(e);
      if (!t || e.step === "runtime" || inTalk(e)) continue;
      const lane = ends[laneOf(e)] ??= { below: -1e9, above: -1e9 };
      const w = t.length * 6.2, x = X(e);
      if (x - w / 2 > lane.below + 6) { labelSide.set(e.n, "below"); lane.below = x + w / 2; }
      else if (x - w / 2 > lane.above + 6) { labelSide.set(e.n, "above"); lane.above = x + w / 2; }
    } }

  return <div ref={ref} className="relative w-full">
    {width > 0 && <svg width={width} height={height} className="block select-none" role="group" aria-label="Map of the flight">
      {bands.map((b, i) => {
        const a = X(b.list[0]!) - at.k * 0.45, z = X(b.list.at(-1)!) + at.k * 0.45, t = ms(b.list[0]!.at, b.list.at(-1)!.at);
        const days = t > 12 * 3600_000;
        return <g key={b.name}>
          <rect x={a} y={top - 4} width={Math.max(0, z - a)} height={bottom - top + 8} rx={10} fill="var(--muted)" opacity={0.55} pointerEvents="none" />
          <text x={a + 8} y={compact ? 14 : 18} fontSize={12.5} fontWeight={600} fill={INK}>{b.name}{!compact && z - a > 250 && <tspan fontWeight={400} fill={SOFT}>{`  ${t < 1000 ? "times not recorded" : days ? "" : span(t)}`}</tspan>}</text>
        </g>;
      })}
      {LANES.map((l) => {
        const t = tops[l.id]!, on = lane === l.id;
        return <g key={l.id} className="cursor-pointer" onClick={() => onLane(l.id)} role="button" aria-label={`About the ${l.name}`}>
          <rect x={0} y={t.y + 1} width={LABEL - 8} height={t.h - 2} rx={8} fill={on ? "var(--muted)" : "transparent"} />
          <line x1={LABEL - 4} x2={width} y1={t.y + t.h} y2={t.y + t.h} stroke={LINE} />
          <text x={8} y={t.y + t.h / 2 + (compact ? 4 : -2)} fontSize={13} fontWeight={600} fill={INK}>{l.name}</text>
          {!compact && <text x={8} y={t.y + t.h / 2 + 14} fontSize={12} fill={SOFT}>{l.does}</text>}
        </g>;
      })}
      {box && <g className={open ? "" : "cursor-pointer"} onClick={() => !open && setOpen(true)}>
        <rect x={box.x1} y={box.y1} width={box.x2 - box.x1} height={box.y2 - box.y1} rx={10} fill={PAPER} stroke={LINE} />
      </g>}

      {events.flatMap((e) => sources(events, e).map((s) => {
        const retry = e.isModelCall && e.retry > 0;
        const hot = focus && (focus.n === e.n || focus.n === s.n) && false;
        return <path key={`${s.n}-${e.n}`} d={curve(s, e)} fill="none" stroke={retry ? RED : SOFT} strokeWidth={inTalk(e) && !open ? 0.75 : 1.25} strokeDasharray={retry ? "3 3" : undefined} opacity={focus ? 0.13 : hot ? 1 : retry ? 0.7 : 0.4} />;
      }))}
      {focus && given.map((g) => <path key={`g${g.n}`} d={curve(g, focus)} fill="none" stroke={BLUE} strokeWidth={1.75} opacity={given.length > 8 ? 0.35 : 0.85} />)}
      {focus && onward.map((g) => <path key={`o${g.n}`} d={curve(focus, g)} fill="none" stroke={WARM} strokeWidth={1.5} strokeDasharray="5 3" opacity={onward.length > 8 ? 0.35 : 0.75} />)}

      {at.pads.map((p) => { const e = events.find((x) => x.n === p.n)!; const q = events[events.indexOf(e) - 1]!; const x = (X(e) + X(q)) / 2; return <g key={`p${p.n}`}>
        <line x1={x} x2={x} y1={top} y2={bottom} stroke={SOFT} strokeDasharray="1 5" strokeLinecap="round" opacity={0.7} />
        {!compact && <text x={x} y={bottom + 18} fontSize={11.5} textAnchor="middle" fill={SOFT}>{p.text} later</text>}
      </g>; })}

      {events.map((e, i) => {
        const x = X(e), cy = Y(e), r = rOf(e), small = inTalk(e) && !open;
        const text = shortOf(e);
        const side = labelSide.get(e.n);
        const above = side === "above";
        return <g key={e.n} data-n={e.n} role="button" tabIndex={0} aria-label={sentenceOf(e)} className="cursor-pointer outline-none" opacity={focus && !near.has(e.n) ? 0.35 : 1}
          onMouseEnter={() => setHover(e.n)} onMouseLeave={() => setHover(null)} onFocus={(ev) => ev.currentTarget.matches(":focus-visible") && setHover(e.n)} onBlur={() => setHover(null)}
          onClick={() => { setHover(null); if (small && !compact) setOpen(true); else onSelect(e.n); }} onKeyDown={(k) => { if (k.key === "Enter") onSelect(e.n); }}>
          <rect x={x - Math.max(r + 3, small ? 0 : 9)} y={cy - r - 8} width={Math.max(r + 3, small ? 0 : 9) * 2} height={r * 2 + 16} fill="transparent" />
          {(selected === e.n || hover === e.n) && <circle cx={x} cy={cy} r={r + 5} fill="none" stroke={INK} strokeWidth={1.5} />}
          <Mark e={e} x={x} y={cy} r={r} dashed={e.step === "runtime" && unheard.has(e.turnIndex)} />
          {noted.has(e.n) && <g><circle cx={x + r} cy={cy - r} r={4.5} fill={INK} stroke={PAPER} strokeWidth={1.5} /></g>}
          {!compact && !open && !small && side && <text x={x} y={above ? cy - r - 4 : cy + r + 11} fontSize={11} textAnchor="middle" fill={text === "refused" || text === "send back" || text === "gave up" ? RED : SOFT} stroke="var(--background)" strokeWidth={3} paintOrder="stroke">{text}</text>}
          {open && !compact && inTalk(e) && e.step === "runtime" && <text x={x} y={box!.y2 - 5} fontSize={11} textAnchor="middle" fill={SOFT}>{e.turnIndex}</text>}
        </g>;
      })}
      {box && !open && !compact && <text x={(box.x1 + box.x2) / 2} y={box.y2 + 15} fontSize={11.5} fontWeight={600} textAnchor="middle" fill={BLUE} className="cursor-pointer" onClick={() => setOpen(true)}>{f.summary.runtimeTurns} turns: click to open</text>}
      {box && open && <text x={box.x2 - 4} y={box.y2 + 15} fontSize={11.5} fontWeight={600} textAnchor="end" fill={BLUE} className="cursor-pointer" onClick={() => setOpen(false)}>fold the conversation</text>}
      {tops.runtime && box && open && !compact && <g fontSize={10.5} fill={SOFT}><text x={LABEL - 12} y={tops.runtime.y + tops.runtime.h * 0.27 + 4} textAnchor="end">client</text><text x={LABEL - 12} y={tops.runtime.y + tops.runtime.h * 0.73 + 4} textAnchor="end">simulator</text></g>}
    </svg>}
    {hovered && <HoverCard events={events} e={hovered} x={X(hovered)} y={Y(hovered)} width={width} given={given} onward={onward} />}
  </div>;
}

function HoverCard({ events, e, x, y, width, given, onward }: { events: Ev[]; e: Ev; x: number; y: number; width: number; given: Ev[]; onward: Ev[] }) {
  const left = Math.min(Math.max(0, x - 150), width - 320);
  const words = e.step === "runtime" ? e.data.output?.message : e.step === "pilot message" ? e.data.text : null;
  const parts = e.contextParts ?? [];
  return <div className="pointer-events-none absolute z-20 w-80 space-y-1.5 rounded-lg border bg-popover p-3 text-[13px] shadow-lg" style={{ left, top: y + 22 }}>
    <p className="font-semibold">{sentenceOf(e)}</p>
    {words && <p dir="auto" className="line-clamp-3 text-muted-foreground">{words}</p>}
    {e.isModelCall && <p className="text-muted-foreground"><span className="text-primary">Was given</span> {parts.length} parts, {parts.filter((p) => fromStep(events, p.version)).length} of them from this flight. Took {took(events, e)}.</p>}
    {!e.isModelCall && given.length > 0 && <p className="text-muted-foreground"><span className="text-primary">Follows</span> {given.map(nameOf).join("; ")}</p>}
    {onward.length > 0 && <p className="text-muted-foreground"><span className="font-medium text-hero">Passed on to</span> {[...new Set(onward.map((o) => nameOf(o).replace(/, (turn|try|reply).*/, "")))].slice(0, 5).join("; ")}</p>}
  </div>;
}

export function Legend() {
  const ev = (x: any): Ev => ({ step: "runtime", data: {}, isModelCall: true, ...x });
  const items: [Ev, string, boolean?][] = [
    [ev({ data: { outcome: "accepted" } }), "a model answered"], [ev({ data: { outcome: "refused" } }), "our code refused the answer; the dashed line is the next try"],
    [ev({ data: { outcome: "delivered", output: { move: { scaffold: {} } } } }), "the simulator helped"], [ev({ data: { outcome: "delivered" } }), "help the Runtime did not declare", true],
    [ev({ step: "pilot message", isModelCall: false }), "the pilot acted"], [ev({ step: "bundle", isModelCall: false }), "our code worked"], [ev({ step: "quality gate report", isModelCall: false, data: { verdict: "revise" } }), "sent back"],
  ];
  return <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12.5px] text-muted-foreground">
    {items.map(([e, t, d]) => <span key={t} className="flex items-center gap-1.5"><svg width={18} height={18}><Mark e={e} x={9} y={9} r={5} dashed={!!d} /></svg>{t}</span>)}
  </div>;
}
