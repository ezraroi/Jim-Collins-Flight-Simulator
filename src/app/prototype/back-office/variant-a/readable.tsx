"use client";
// PROTOTYPE — throwaway. Recorded text made readable: Markdown, or JSON as labels and values.
/* eslint-disable */
import { useState, type ReactNode } from "react";
import { human } from "./lib";

export function Fold({ title, side, open = false, children, className = "" }: { title: ReactNode; side?: ReactNode; open?: boolean; children: ReactNode; className?: string }) {
  const [on, setOn] = useState(open);
  return (
    <div className={className}>
      <button type="button" aria-expanded={on} onClick={() => setOn(!on)} className="flex w-full items-baseline gap-2 rounded-sm py-1.5 text-start text-sm hover:text-primary">
        <span aria-hidden className={`w-3 shrink-0 text-muted-foreground transition-transform ${on ? "rotate-90" : ""}`}>›</span>
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]" dir="auto">{title}</span>
        {side !== undefined && <span className="shrink-0 text-xs text-muted-foreground">{side}</span>}
      </button>
      {on && <div className="ms-5 pb-2">{children}</div>}
    </div>
  );
}

const inline = (s: string): ReactNode[] =>
  s.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g).map((p, i) =>
    p.startsWith("**") && p.length > 4 ? <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong>
    : p.startsWith("`") && p.length > 2 ? <code key={i} className="rounded-sm bg-muted px-1 text-[0.92em]">{p.slice(1, -1)}</code>
    : p.startsWith("*") && p.length > 2 ? <em key={i}>{p.slice(1, -1)}</em> : p);

export function Markdown({ text }: { text: string }) {
  const lines = text.split("\n"), out: ReactNode[] = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i]!;
    const h = /^(#{1,6})\s+(.*)/.exec(line);
    if (!line.trim()) { i++; continue; }
    if (h) { out.push(<p key={i} dir="auto" className={`mt-4 mb-1 font-semibold first:mt-0 ${h[1]!.length <= 2 ? "text-base" : "text-sm"}`}>{inline(h[2]!)}</p>); i++; continue; }
    if (line.trimStart().startsWith("|")) {
      const rows: string[][] = []; const at = i;
      while (i < lines.length && lines[i]!.trimStart().startsWith("|")) { const c = lines[i]!.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((x) => x.trim()); if (!c.every((x) => /^:?-+:?$/.test(x))) rows.push(c); i++; }
      out.push(<table key={at} className="my-2 w-full border-collapse text-[0.94em]"><tbody>{rows.map((r, j) => <tr key={j} className={`border-b border-border align-top ${j === 0 ? "text-muted-foreground" : ""}`}>{r.map((c, l) => <td key={l} dir="auto" className="py-1.5 pe-3 [overflow-wrap:anywhere]">{inline(c)}</td>)}</tr>)}</tbody></table>);
      continue;
    }
    const li = /^(\s*)([-*]|\d+\.)\s+(.*)/.exec(line);
    if (li) { out.push(<p key={i} dir="auto" className="my-0.5 flex gap-2" style={{ marginInlineStart: li[1]!.length * 6 }}><span className="text-muted-foreground">{li[2] === "-" || li[2] === "*" ? "•" : li[2]}</span><span className="min-w-0">{inline(li[3]!)}</span></p>); i++; continue; }
    if (/^---+$/.test(line.trim())) { out.push(<hr key={i} className="my-3 border-border" />); i++; continue; }
    out.push(<p key={i} dir="auto" className="my-1.5">{inline(line)}</p>); i++;
  }
  return <div className="text-sm leading-relaxed [overflow-wrap:anywhere]">{out}</div>;
}

const QUIET = new Set(["producedWith", "outputSchema", "seed", "flightId", "pilotId"]);
const titleOf = (o: any) => {
  if (o.ruleId && (o.reason || o.change)) { const t = `${o.ruleId}: ${o.reason ?? o.change}`; return t.length > 110 ? `${t.slice(0, 110)}…` : t; }
  const named = o.nodeName ?? o.name ?? o.heading ?? o.ruleId ?? o.check ?? o.claim ?? o.statement ?? o.description ?? o.supplied ?? o.test ?? o.id ?? o.role ?? o.from ?? Object.values(o).find((v) => typeof v === "string") ?? "Item";
  const s = String(named); return s.length > 110 ? `${s.slice(0, 110)}…` : s;
};
function Value({ v, depth }: { v: any; depth: number }): ReactNode {
  if (v === null || v === undefined || v === "") return <p className="text-sm text-muted-foreground">None</p>;
  if (typeof v === "string") return <Markdown text={v} />;
  if (typeof v !== "object") return <p className="text-sm">{v === true ? "Yes" : v === false ? "No" : String(v)}</p>;
  if (Array.isArray(v)) {
    if (!v.length) return <p className="text-sm text-muted-foreground">None</p>;
    if (v.every((x) => typeof x !== "object")) return <ul className="space-y-1 text-sm leading-relaxed">{v.map((x, i) => <li key={i} dir="auto" className="flex gap-2"><span className="text-muted-foreground">•</span><span className="min-w-0 [overflow-wrap:anywhere]">{String(x)}</span></li>)}</ul>;
    if (v.every((x) => x && typeof x.quote === "string")) return <ul className="space-y-1 text-sm">{v.map((x, i) => <li key={i} dir="auto" className="border-s-2 border-border ps-3 text-muted-foreground">“{x.quote}” <span className="text-xs">{x.from}</span></li>)}</ul>;
    return <div className="divide-y divide-border">{v.map((x, i) => x && typeof x === "object" ? <Fold key={i} title={titleOf(x)} open={v.length === 1}><Value v={x} depth={depth + 1} /></Fold> : <p key={i} className="py-1 text-sm">{String(x)}</p>)}</div>;
  }
  const entries = Object.entries(v).filter(([key, x]) => !QUIET.has(key) && !(/(^id|Id)$/.test(key) && typeof x === "string" && x.length > 30 && !x.includes(" ")));
  return (
    <div className={depth ? "space-y-2.5" : "space-y-4"}>
      {entries.map(([key, x]) => {
        const short = x === null || typeof x !== "object" ? String(x).length < 60 : Array.isArray(x) && !x.length;
        return short
          ? <p key={key} className="text-sm" ><span className="text-muted-foreground">{human(key)}: </span><span dir="auto">{x === null || Array.isArray(x) ? "none" : x === true ? "yes" : x === false ? "no" : String(x)}</span></p>
          : <div key={key}><p className="mb-0.5 text-xs font-medium text-muted-foreground">{human(key)}</p><Value v={x} depth={depth + 1} /></div>;
      })}
    </div>
  );
}
export function Readable({ value }: { value: unknown }) {
  let v = value;
  if (typeof v === "string" && /^\s*[[{]/.test(v)) try { v = JSON.parse(v); } catch { /* plain text */ }
  if (v && typeof v === "object" && ("$schema" in v || "$defs" in v)) return <Raw value={v} />;
  return <Value v={v} depth={0} />;
}
export const Raw = ({ value }: { value: unknown }) => (
  <pre dir="ltr" className="max-h-[32rem] overflow-y-auto rounded-sm bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{typeof value === "string" ? value : JSON.stringify(value, null, 2)}</pre>
);
