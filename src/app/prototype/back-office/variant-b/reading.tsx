"use client";
// PROTOTYPE — throwaway. Turns recorded text and recorded objects into something a person can read.
/* eslint-disable */
import { createContext, useContext, useState, type ReactNode } from "react";
import { lineDiff, sentence } from "./words";

/** What recorded ids mean, what is being searched for, and how to jump to a turn. */
export const Reader = createContext<{ find: string; names: Map<string, string>; toTurn: (t: number) => void }>({ find: "", names: new Map(), toTurn: () => {} });

export function T({ children }: { children: string }) {
  const { find } = useContext(Reader);
  if (find.length < 2) return <>{children}</>;
  const out: ReactNode[] = [], low = children.toLowerCase(), q = find.toLowerCase();
  let at = 0;
  for (let i = low.indexOf(q); i >= 0; i = low.indexOf(q, at)) {
    out.push(children.slice(at, i), <mark key={i} className="rounded-sm bg-primary/20 text-foreground">{children.slice(i, i + q.length)}</mark>);
    at = i + q.length;
  }
  return <>{out}{children.slice(at)}</>;
}
const Inline = ({ text }: { text: string }) => (
  <>{text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((s, i) =>
    s.startsWith("**") && s.length > 4 ? <strong key={i} className="font-semibold"><T>{s.slice(2, -2)}</T></strong>
    : s.startsWith("`") && s.length > 2 ? <span key={i} className="rounded-sm bg-muted px-1"><T>{s.slice(1, -1)}</T></span>
    : <T key={i}>{s}</T>)}</>
);
export function Prose({ text, className = "" }: { text: string; className?: string }) {
  const out: ReactNode[] = [], lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (!l.trim()) continue;
    if (l.startsWith("|")) {
      const rows: string[][] = [];
      for (; i < lines.length && lines[i]!.startsWith("|"); i++) if (!/^\|[\s|:-]+$/.test(lines[i]!)) rows.push(lines[i]!.replace(/^\||\|\s*$/g, "").split("|").map((c) => c.trim()));
      i--;
      out.push(<div key={i} className="overflow-x-auto"><table className="w-full text-start align-top text-xs"><tbody>{rows.map((r, j) => <tr key={j} className={`border-b ${j === 0 ? "font-semibold" : ""}`}>{r.map((c, k) => <td key={k} className="py-1.5 pe-3 align-top"><Inline text={c} /></td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    const h = /^(#+)\s+(.*)/.exec(l), b = /^(\s*)(?:[-*]|\d+\.)\s+(.*)/.exec(l);
    if (h) out.push(<p key={i} dir="auto" className="pt-2 font-semibold"><Inline text={h[2]!} /></p>);
    else if (b) out.push(<p key={i} dir="auto" className="ps-4 -indent-3" style={{ marginInlineStart: b[1]!.length * 6 }}>· <Inline text={b[2]!} /></p>);
    else out.push(<p key={i} dir="auto"><Inline text={l} /></p>);
  }
  return <div className={`space-y-1.5 leading-relaxed break-words ${className}`}>{out}</div>;
}
export const Label = ({ children }: { children: ReactNode }) => <div className="text-xs font-medium text-muted-foreground">{children}</div>;
export const Quote = ({ from, children }: { from?: string; children: string }) => (
  <div dir="auto" className="border-s-2 ps-2.5 leading-snug">“<T>{children}</T>”{from && <span className="text-xs text-muted-foreground"> — {from === "runtime" ? "client or simulator" : from.replace(/-/g, " ")}</span>}</div>
);
export const TurnLink = ({ t }: { t: number }) => {
  const { toTurn } = useContext(Reader);
  return <button type="button" onClick={() => toTurn(t)} className="text-primary underline-offset-2 hover:underline">Turn {t}</button>;
};
export function Fold({ title, aside, open = false, children }: { title: ReactNode; aside?: ReactNode; open?: boolean; children: ReactNode }) {
  const [shown, set] = useState(open);
  return (
    <div className="rounded-sm border">
      <button type="button" aria-expanded={shown} onClick={() => set(!shown)} className="flex w-full items-center gap-2 px-3 py-1.5 text-start hover:bg-muted">
        <Chevron open={shown} /><span className="min-w-0 flex-1 truncate">{title}</span>{aside && <span className="shrink-0 text-xs text-muted-foreground">{aside}</span>}
      </button>
      {shown && <div className="border-t px-3 py-2.5">{children}</div>}
    </div>
  );
}
export const Chevron = ({ open }: { open: boolean }) => <span aria-hidden className={`inline-block w-2.5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`}>›</span>;

const KEY: Record<string, string> = { turnIndex: "Turn", factId: "Fact", revealedFactIds: "Facts", separatingFactIds: "Facts that separate the readings", nodeId: "Collins node", restsOn: "Rests on", gap: "Gap", drawnConceptId: "Drawn concept", conceptId: "Concept", modelledOn: "Modelled on", firstLayer: "First layer", collinsResponses: "Collins ideas withheld or qualified" };
const HIDE = new Set(["producedWith", "seed"]);
const long = (v: any) => typeof v === "string" ? v.length > 60 : v !== null && typeof v === "object" && !(Array.isArray(v) && !v.length);
const name = (v: any, i: number, names: Map<string, string>) => String(v.nodeName ?? v.heading ?? v.name ?? (v.ruleId && `${v.ruleId} · ${v.result ?? v.reason ?? ""}`) ?? (v.statement ?? v.claim ?? v.description ?? v.what) ?? names.get(v.nodeId) ?? v.id ?? `Item ${i + 1}`);

/** Any recorded object as labels and words. */
export function Tree({ v, k = "" }: { v: any; k?: string }): ReactNode {
  const { names, find } = useContext(Reader);
  if (v === null || v === undefined || (Array.isArray(v) && !v.length)) return <span className="text-muted-foreground">none</span>;
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (typeof v === "number") return k === "turnIndex" ? <TurnLink t={v} /> : String(v);
  if (typeof v === "string") return names.has(v) ? <span dir="auto"><T>{names.get(v)!}</T></span> : v.includes("\n") ? <Prose text={v} /> : <span dir="auto" className="break-words"><T>{v}</T></span>;
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== "object")) return v.length === 1 ? <Tree v={v[0]} k={k} /> : <ul className="space-y-1">{v.map((x, i) => <li key={i} className="flex gap-2"><span className="text-muted-foreground">·</span><span className="min-w-0"><Tree v={x} k={k} /></span></li>)}</ul>;
    if (v.length > 5) return <div className="space-y-1">{v.map((x, i) => { const hit = find.length > 1 && JSON.stringify(x).toLowerCase().includes(find.toLowerCase()); return <Fold key={`${i}${hit}`} open={hit} title={name(x, i, names)} aside={x.role ?? x.kind ?? x.status}><Tree v={x} /></Fold>; })}</div>;
    return <div className="space-y-2.5">{v.map((x, i) => <div key={i} className={x?.quote ? "" : "border-s-2 ps-3"}><Tree v={x} /></div>)}</div>;
  }
  if (typeof v.quote === "string" && typeof v.from === "string") return <Quote from={v.from}>{v.quote}</Quote>;
  if (typeof v.heading === "string" && typeof v.text === "string") return <div><Label>{v.heading} · {v.kind}</Label><Prose text={v.text} /></div>;
  return (
    <div className="space-y-2">
      {Object.entries(v).filter(([key]) => !HIDE.has(key)).map(([key, x]) => long(x)
        ? <div key={key}><Label>{KEY[key] ?? sentence(key)}</Label><div className={`mt-0.5 ${x && typeof x === "object" && !Array.isArray(x) ? "border-s-2 ps-3" : ""}`}><Tree v={x} k={key} /></div></div>
        : <div key={key} className="flex gap-2"><Label>{KEY[key] ?? sentence(key)}</Label><div className="-mt-0.5 min-w-0"><Tree v={x} k={key} /></div></div>)}
    </div>
  );
}
export const Raw = ({ text }: { text: string }) => <pre dir="auto" className="max-h-[60vh] overflow-auto rounded-sm bg-muted p-3 text-xs leading-relaxed break-words whitespace-pre-wrap"><T>{text}</T></pre>;

/** A sent text, readable: an object becomes labels and words, anything else is prose. */
export function Readable({ text, schema }: { text: string; schema?: boolean }) {
  if (!schema && /^\s*[{[]/.test(text)) { try { return <Tree v={JSON.parse(text)} />; } catch { /* prose */ } }
  return schema && /^\s*[{[]/.test(text) ? <Raw text={text} /> : <Prose text={text} />;
}
export function Changes({ was, now }: { was: string; now: string }) {
  const d = lineDiff(was, now);
  if (!d) return <Raw text={now} />;
  const near = d.map((_, i) => d.slice(Math.max(0, i - 1), i + 2).some((x) => x.sign !== " "));
  const rows: ReactNode[] = [];
  let skipped = 0;
  d.forEach((x, i) => {
    if (!near[i]) { skipped++; return; }
    if (skipped) { rows.push(<div key={`s${i}`} className="py-1 text-muted-foreground">{skipped} lines the same</div>); skipped = 0; }
    rows.push(<div key={i} dir="auto" className={`flex gap-2 px-2 py-0.5 ${x.sign === "+" ? "bg-primary/10" : x.sign === "-" ? "text-muted-foreground line-through" : "text-muted-foreground"}`}><span aria-hidden className="w-2 shrink-0 no-underline">{x.sign}</span><span className="min-w-0 break-words whitespace-pre-wrap"><T>{x.text}</T></span></div>);
  });
  if (skipped) rows.push(<div key="end" className="py-1 text-muted-foreground">{skipped} lines the same</div>);
  return <div className="text-xs leading-relaxed">{rows}</div>;
}
