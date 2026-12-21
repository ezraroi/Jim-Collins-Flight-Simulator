"use client";
// PROTOTYPE — throwaway. Plain counts across flights, each opening the flights behind it.
/* eslint-disable */
import { useState, type ReactNode } from "react";
import type { FlightEvent, FlightFile } from "../data";
import { clientOf, clock, count, day, notUsed, span, useShared } from "./lib";

interface Behind { flightId: string; n: number; label: string; value: string }
const CALLS: [string, (e: FlightEvent) => boolean][] = [
  ["Package Designer, first half", (e) => e.step === "package designer" && e.turnIndex === 1],
  ["Package Designer, second half", (e) => e.step === "package designer" && e.turnIndex === 2],
  ["Package Quality Gate", (e) => e.step === "package quality gate"],
  ["Runtime", (e) => e.step === "runtime"],
  ["Consolidator", (e) => e.step === "consolidator"],
  ["Evaluator, the debrief", (e) => e.step === "evaluator"],
  ["Evaluator, in a dispute", (e) => e.step === "dispute talk" || e.step === "dispute decision"],
  ["Session Analyzer", (e) => e.step === "session analyzer"],
];
function Row({ cells, behind }: { cells: ReactNode[]; behind: Behind[] }) {
  const [open, setOpen] = useState(false);
  const { openFlight } = useShared();
  return (
    <>
      <tr className="border-t border-border">
        {cells.map((c, i) => <td key={i} className={`py-2.5 text-sm ${i ? "text-end tabular-nums" : "font-medium"}`}>{c}</td>)}
        <td className="w-40 py-2.5 text-end text-sm">{behind.length > 0 && <button type="button" aria-expanded={open} className="text-primary hover:underline" onClick={() => setOpen(!open)}>{open ? "Hide" : "Show"} {count(new Set(behind.map((b) => b.flightId)).size, "flight")}</button>}</td>
      </tr>
      {open && <tr><td colSpan={cells.length + 1} className="pb-3"><div className="rounded-lg bg-muted p-1.5">{behind.map((b, i) => <button key={i} type="button" onClick={() => openFlight(b.flightId, b.n)} className="flex w-full gap-4 rounded-md px-3 py-1.5 text-start text-sm hover:bg-card"><span className="w-80 shrink-0 truncate">{b.label}</span><span className="min-w-0 flex-1 truncate text-muted-foreground" dir="auto">{b.value}</span></button>)}</div></td></tr>}
    </>
  );
}
const Head = ({ cells }: { cells: string[] }) => <thead><tr>{[...cells, ""].map((c, i) => <th key={i} className={`pb-2 text-xs font-medium text-muted-foreground ${i ? "text-end" : "text-start"}`}>{c}</th>)}</tr></thead>;

export function Counts({ files }: { files: FlightFile[] | null }) {
  if (!files) return <p className="pt-6 text-sm text-muted-foreground">Reading every flight…</p>;
  const of = files.filter((f) => f.summary.stands !== "active");
  const label = (f: FlightFile) => `${f.summary.pilot === "Roi" ? "Roi" : "Coding agent"} with ${clientOf(f.summary)}, ${day(f.summary.startedAt)} ${clock(f.summary.startedAt)}`;
  const waits: [string, RegExp, (f: FlightFile, w: any) => number][] = [
    ["From the request to the scene", /^request>scene shown$/, (f) => f.events.find((e) => e.step === "scene shown")?.n ?? 1],
    ["From the scene to the client's first word", /^scene shown>runtime/, (f) => f.events.find((e) => e.step === "runtime")?.n ?? 1],
    ["From a pilot's message to the reply's first word", /^pilot message \d+>/, (f, w) => f.events.find((e) => e.step === "runtime" && e.turnIndex === Number(w.to.match(/\d+/)[0]) && !notUsed(e))?.n ?? 1],
    ["From the flight's end to the debrief", /^end flight>debrief shown$/, (f) => f.events.find((e) => e.step === "debrief shown")?.n ?? 1],
  ];
  return (
    <div className="space-y-12 pt-6">
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">Counted from {count(of.length, "flight")} in the list. An active flight is left out until it ends.</p>
      <section>
        <h2 className="mb-1 text-lg font-semibold">Outputs refused at the first attempt</h2>
        <p className="mb-4 text-sm text-muted-foreground">Each output a component had to write, and how many of its first tries were refused.</p>
        <table className="w-full"><Head cells={["Component", "Outputs asked for", "First try refused", "Never accepted"]} /><tbody>
          {CALLS.map(([name, is]) => {
            const firsts = of.flatMap((f) => f.events.filter((e) => is(e) && e.retry === 0).map((e) => ({ f, e })));
            const bad = firsts.filter(({ e }) => e.data.outcome === "refused");
            const never = firsts.filter(({ f, e }) => f.events.filter((x) => x.step === e.step && x.attempt === e.attempt && x.turnIndex === e.turnIndex).every(notUsed));
            if (!firsts.length) return null;
            return <Row key={name} cells={[name, firsts.length, bad.length, never.length]} behind={bad.map(({ f, e }) => ({ flightId: f.summary.flightId, n: e.n, label: label(f), value: e.data.reasons?.[0] ?? "" }))} />;
          })}
        </tbody></table>
      </section>
      <section>
        <h2 className="mb-1 text-lg font-semibold">Waits</h2>
        <p className="mb-4 text-sm text-muted-foreground">How long the pilot waited. The middle one has as many shorter waits as longer ones.</p>
        <table className="w-full"><Head cells={["The wait", "Counted", "Shortest", "Middle", "Longest"]} /><tbody>
          {waits.map(([name, is, at]) => {
            const all = of.flatMap((f) => (f.built.waits ?? []).filter((w: any) => is.test(`${w.from}>${w.to}`)).map((w: any) => ({ f, w }))).sort((a, b) => a.w.seconds - b.w.seconds);
            if (!all.length) return null;
            const t = (i: number) => span(all[i]!.w.seconds), many = /message/.test(name);
            return <Row key={name} cells={[name, all.length, t(0), t(Math.floor((all.length - 1) / 2)), t(all.length - 1)]}
              behind={[...all].reverse().filter((x, i, l) => !many || l.findIndex((y) => y.f === x.f) === i).map(({ f, w }) => ({ flightId: f.summary.flightId, n: at(f, w), label: label(f), value: `${span(w.seconds)}${many ? `, its longest, before turn ${w.to.match(/\d+/)[0]}` : ""}` }))} />;
          })}
        </tbody></table>
      </section>
    </div>
  );
}
