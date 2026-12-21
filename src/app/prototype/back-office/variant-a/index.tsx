"use client";
// PROTOTYPE — throwaway. Variant A, "The conversation": the flight is a chat, the machinery is its margin.
/* eslint-disable */
import { useEffect, useMemo, useRef, useState } from "react";
import { getList, type FlightFile, type FlightSummary } from "../data";
import { Counts } from "./counts";
import { Flight, Mark } from "./flight";
import { aimOf, clientOf, clock, count, day, flagsOf, loadFlight, notUsed, componentOf, say, SharedContext, useLoaded, type Note, type Shared } from "./lib";

function wrongs(s: FlightSummary, f: FlightFile | undefined): string {
  if (s.stands === "active") return "";
  if (!f) return s.refused ? `${count(s.refused, "output")} refused` : "";
  const by = new Map<string, number>();
  for (const e of f.events) if (notUsed(e)) by.set(componentOf(e), (by.get(componentOf(e)) ?? 0) + 1);
  const back = f.events.filter((e) => e.step === "quality gate report" && e.data["verdict"] !== "approve").length;
  return [...[...by].map(([c, n]) => `${c}: ${n} refused or failed`), back ? `${count(back, "package")} sent back` : "", f.events.some((e) => e.step === "end flight") && !f.events.some((e) => e.step === "debrief shown") ? "No debrief" : ""].filter(Boolean).join(". ");
}

export function VariantA() {
  const list = useLoaded("list", getList);
  const files = useLoaded(list ? "all" : "none", async () => (list ? Promise.all(list.map((s) => loadFlight(s.flightId))) : null));
  const [view, setView] = useState<"flights" | "counts" | "notes">("flights");
  const [who, setWho] = useState<string | null>(null);
  const [open, setOpen] = useState<{ id: string; n: number | null } | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const scrolled = useRef(0);
  const shared = useMemo<Shared>(() => ({
    notes,
    addNote: (flightId, n, text) => setNotes((x) => [...x, { id: Date.now(), flightId, n, text }]),
    dropNote: (id) => setNotes((x) => x.filter((y) => y.id !== id)),
    openFlight: (id, n) => { scrolled.current = window.scrollY; setOpen({ id, n: n ?? null }); },
  }), [notes]);
  useEffect(() => { window.scrollTo(0, open ? 0 : scrolled.current); }, [open]);
  if (!list) return <p className="p-10 text-muted-foreground">Loading the flights…</p>;
  const shown = list.filter((s) => !who || s.pilot === who).sort((a, b) => Number(b.stands === "active") - Number(a.stands === "active") || b.startedAt.localeCompare(a.startedAt));
  const fileOf = (id: string) => files?.find((f) => f.summary.flightId === id);
  const current = open && list.find((s) => s.flightId === open.id);
  const pilots = [...new Set(list.map((s) => s.pilot))];

  return (
    <SharedContext.Provider value={shared}>
      {current ? <Flight key={current.flightId} summary={current} start={open.n} back={() => setOpen(null)} /> : (
        <main className="mx-auto max-w-5xl px-8 pt-10 pb-32">
          <div className="flex items-baseline gap-6">
            {(["flights", "counts", "notes"] as const).map((v) => <button key={v} type="button" aria-current={view === v} onClick={() => setView(v)} className={`text-2xl font-semibold ${view === v ? "" : "text-muted-foreground/60 hover:text-foreground"}`}>{{ flights: "Flights", counts: "Counts", notes: notes.length ? `Notes (${notes.length})` : "Notes" }[v]}</button>)}
            <span className="flex-1" />
            {view !== "notes" && <div className="flex gap-1 text-sm" role="group" aria-label="Pilot">{[null, ...pilots].map((p) => <button key={p ?? "all"} type="button" aria-pressed={who === p} onClick={() => setWho(p)} className={`rounded-full px-3 py-1 ${who === p ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>{p === null ? "Every pilot" : p === "Roi" ? p : "Coding agent"}</button>)}</div>}
          </div>
          {view === "counts" && <Counts files={files ? files.filter((f) => !who || f.summary.pilot === who) : null} />}
          {view === "notes" && <div className="max-w-2xl pt-6">{notes.length === 0 ? <p className="leading-relaxed text-muted-foreground">No notes yet. Open a flight, then add one to the flight or to any of its steps.</p> : notes.map((x) => { const s = list.find((l) => l.flightId === x.flightId)!, e = fileOf(x.flightId)?.events.find((y) => y.n === x.n); return <button key={x.id} type="button" onClick={() => shared.openFlight(x.flightId, x.n ?? undefined)} className="block w-full border-b border-border py-3 text-start hover:text-primary"><span className="block" dir="auto">{x.text}</span><span className="text-sm text-muted-foreground">{s.pilot === "Roi" ? "Roi" : "Coding agent"} with {clientOf(s)}. {e ? say(e) : "On the whole flight"}</span></button>; })}</div>}
          {view === "flights" && <ul className="mt-6 space-y-2">
            {shown.map((s) => {
              const active = s.stands === "active", f = fileOf(s.flightId), wrong = wrongs(s, f), noted = notes.filter((x) => x.flightId === s.flightId).length;
              const other = f && !active ? flagsOf(f).filter((x) => /Undeclared help/.test(x.text)).length : 0;
              return (
                <li key={s.flightId}>
                  <button type="button" onClick={() => shared.openFlight(s.flightId)} className={`grid w-full grid-cols-[7rem_minmax(0,1fr)_19rem] items-baseline gap-6 rounded-xl border px-5 py-4 text-start hover:border-ring ${active ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
                    <span className="text-sm text-muted-foreground">{day(s.startedAt)}<br />{clock(s.startedAt)}</span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">{s.pilot === "Roi" ? "Roi" : "Coding agent"} with {clientOf(s)}{active && <Mark tone="note">Active</Mark>}{noted > 0 && <Mark tone="note">{count(noted, "note")}</Mark>}</span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">{active ? "Closed while the pilot is flying" : `${aimOf(s)}. ${s.stands === "no flight prepared" ? "No flight was prepared" : `${count(f?.events.filter((e) => e.step === "pilot message").length ?? 0, "pilot message")}, finished`}${s.disputes ? `. ${f?.events.some((e) => e.step === "dispute talk" || e.step === "dispute decision") ? count(s.disputes, "dispute") : `Feedback: ${f?.events.filter((e) => e.step === "feedback opened").map((e) => String(e.data["option"] ?? "").replace(/-/g, " ")).join(", ") ?? count(s.disputes, "dispute")}`}` : ""}`}</span>
                    </span>
                    <span className="text-sm leading-relaxed text-muted-foreground">{wrong && <span className="block">{wrong}</span>}{other > 0 && <span className="block">Undeclared help in {count(other, "turn")}</span>}</span>
                  </button>
                </li>
              );
            })}
          </ul>}
        </main>
      )}
    </SharedContext.Provider>
  );
}
