"use client";
// PROTOTYPE — throwaway. Recorded content made readable: light Markdown, plain labels, forms as outlines.
/* eslint-disable */
import { createContext, useContext, type ReactNode } from "react";

export const Lexicon = createContext<Record<string, string>>({});

function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g).map((x, i) =>
    x.startsWith("**") ? <strong key={i} className="font-semibold">{x.slice(2, -2)}</strong>
    : x.startsWith("`") && x.length > 2 ? <code key={i} className="rounded-sm bg-muted px-1 text-[0.92em]">{x.slice(1, -1)}</code>
    : x.startsWith("*") && x.length > 2 ? <em key={i}>{x.slice(1, -1)}</em> : x);
}
export function Md({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (!l.trim()) continue;
    const h = /^(#{1,6})\s+(.*)/.exec(l);
    if (h) { out.push(<p key={i} dir="auto" className={h[1]!.length <= 2 ? "pt-3 text-base font-semibold" : "pt-2 font-semibold"}>{inline(h[2]!)}</p>); continue; }
    if (l.trim().startsWith("|")) {
      const rows: string[][] = [];
      for (; i < lines.length && lines[i]!.trim().startsWith("|"); i++) rows.push(lines[i]!.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      i--;
      const body = rows.filter((r) => !r.every((c) => /^:?-+:?$/.test(c)));
      out.push(<table key={i} className="w-full text-left text-[13px]"><tbody>{body.map((r, j) => <tr key={j} className={`border-b align-top ${j === 0 ? "text-muted-foreground" : ""}`}>{r.map((c, k) => <td key={k} className="py-1.5 pe-3 [overflow-wrap:anywhere]">{inline(c)}</td>)}</tr>)}</tbody></table>);
      continue;
    }
    const li = /^\s*(?:[-*]|\d+\.)\s+(.*)/.exec(l);
    if (li) { out.push(<p key={i} dir="auto" className="ms-4 before:-ms-3 before:me-1.5 before:text-muted-foreground before:content-['·']">{inline(li[1]!)}</p>); continue; }
    out.push(<p key={i} dir="auto" className="whitespace-pre-wrap">{inline(l)}</p>);
  }
  return <div className="space-y-2 leading-relaxed [overflow-wrap:anywhere]">{out}</div>;
}

const LABEL: Record<string, string> = {
  firstLayer: "What the pilot reads first", detail: "More details", route: "Why", aim: "Aim", evidenceOfArrival: "What would show arrival", attractiveFailuresFallenInto: "Tempting mistakes made",
  undeclaredHelp: "Help the Runtime did not declare", packageProblems: "Problems in the package", collinsResponses: "Where Collins is silent", revealedFactIds: "Facts revealed", perturbationId: "Pressure added",
  from: "Found in", judgmentIds: "Rests on", restsOn: "Rests on", nodeId: "Collins node", turnIndex: "Turn", rung: "Step on the ladder of help", contrasts: "Contrasts", what: "What", validPerturbations: "Pressures it may add",
  initialScene: "The scene", separatingFactIds: "Facts that tell the readings apart", modelledOn: "Modelled on", entries: "Collins nodes", text: "Text", at: "When", drawnConceptId: "The concept drawn", conceptId: "Concept",
  both: "Noticed by both, turns", evaluatorOnly: "Only the Evaluator, turns", analyzerOnly: "Only the Session Analyzer, turns", attractiveFailures: "Tempting mistakes", pilotText: "The pilot's words",
};
const SKIP = new Set(["producedWith", "seed", "nodeType", "level", "analyzerStamp", "wholeNode", "evaluationReportId", "sessionEvidencePackageId", "pilotId", "feedbackId", "routeNamesLabel"]);
export const label = (k: string) => LABEL[k] ?? (/\s/.test(k) ? k : k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/^./, (c) => c.toUpperCase()).replace(/ ids?$/, ""));

/** Any recorded value, as labels and text rather than JSON. */
export function Value({ v, depth = 0 }: { v: any; depth?: number }) {
  const words = useContext(Lexicon);
  if (v === null || v === undefined || v === "") return <span className="text-muted-foreground">none</span>;
  if (typeof v === "boolean") return <>{v ? "yes" : "no"}</>;
  if (typeof v === "number") return <>{v}</>;
  if (typeof v === "string") {
    if (words[v]) return <span dir="auto" title={v}>{words[v]}</span>;
    return /(^|\n)#{1,6} |\*\*|\n\|/.test(v) ? <Md text={v} /> : <span dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere]">{v}</span>;
  }
  if (Array.isArray(v)) {
    if (!v.length) return <span className="text-muted-foreground">none</span>;
    if (v.every((x) => typeof x === "number")) return <>{v.join(", ")}</>;
    if (v.every((x) => typeof x !== "object")) return <ul className="space-y-1">{v.map((x, i) => <li key={i} dir="auto" className="flex gap-2"><span className="text-muted-foreground">·</span><div className="min-w-0"><Value v={x} depth={depth + 1} /></div></li>)}</ul>;
    return <div className="divide-y">{v.map((x, i) => {
      const title = x?.nodeName ?? x?.heading;
      return title ? <details key={i} className="py-1.5"><summary className="cursor-pointer" dir="auto">{title} <span className="text-muted-foreground">{x.role ?? x.kind ?? ""}</span></summary><div className="ps-4 pt-2"><Value v={Object.fromEntries(Object.entries(x).filter(([k]) => !["nodeName", "heading", "role", "kind", "nodeId"].includes(k)))} depth={depth + 1} /></div></details>
        : <div key={i} className="py-2.5 first:pt-0"><Value v={x} depth={depth + 1} /></div>;
    })}</div>;
  }
  const rows = Object.entries(v).filter(([k]) => !SKIP.has(k));
  return <dl className={depth ? "space-y-1.5" : "space-y-4"}>{rows.map(([k, x]) => {
    const block = typeof x === "object" && x !== null && (!Array.isArray(x) || x.length > 0) && !(Array.isArray(x) && typeof x[0] === "number");
    const long = block || (typeof x === "string" && x.length > 130);
    return <div key={k} className={long ? "" : "flex gap-2"}>
      <dt className={`shrink-0 text-[13px] text-muted-foreground ${long ? "mb-0.5" : ""}`}>{label(k)}</dt>
      <dd className={`min-w-0 ${block && depth ? "border-s ps-3" : ""}`}><Value v={x} depth={depth + 1} /></dd>
    </div>;
  })}</dl>;
}

/** A schema, as the list of things the answer must hold. */
export function Form({ s, root = s, depth = 0 }: { s: any; root?: any; depth?: number }): ReactNode {
  if (!s || depth > 7) return null;
  if (s.$ref) { const d = root?.$defs?.[String(s.$ref).split("/").pop()!]; return d ? <Form s={{ ...d, description: s.description ?? d.description }} root={root} depth={depth} /> : null; }
  const any = s.anyOf?.find((x: any) => x.type !== "null");
  if (any) return <Form s={any} root={root} depth={depth} />;
  if (s.type === "array") return <Form s={s.items} root={root} depth={depth} />;
  if (!s.properties) return s.enum ? <span className="text-muted-foreground">one of: {s.enum.join(", ")}</span> : null;
  return <ul className={depth ? "border-s ps-4" : ""}>{Object.entries<any>(s.properties).map(([k, p]) => <li key={k} className="py-1">
    <span className="font-medium">{label(k)}</span>{p.type === "array" && <span className="text-muted-foreground"> (a list)</span>} {p.description && <span className="text-muted-foreground"> {p.description}</span>}
    <div><Form s={p} root={root} depth={depth + 1} /></div></li>)}</ul>;
}
export const parsed = (t: string): any => { try { return JSON.parse(t); } catch { return null; } };
export const Plain = ({ text }: { text: string }) => <pre dir="auto" className="whitespace-pre-wrap rounded-md bg-muted p-4 font-sans text-[13px] leading-relaxed [overflow-wrap:anywhere]">{text}</pre>;
