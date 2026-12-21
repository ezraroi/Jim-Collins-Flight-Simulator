"use client";
// PROTOTYPE — throwaway. The conversation view: the scene and every turn in one scroll, with the step detail opening in place.
/* eslint-disable */
import { useState, type ReactNode } from "react";
import type { FlightFile } from "../data";
import { clock, good, nameOf, sentenceOf, span, ms, undeclared, type Ev, type Note } from "./model";
import { Value } from "./read";

/** Where a step sits in the conversation view: a turn row or a folded section. */
export function placeOf(e: Ev): string {
  if (e.step === "runtime") return `runtime-${e.turnIndex}`;
  if (e.step === "pilot message") return `pilot-${e.turnIndex}`;
  if (e.step === "scene shown" || e.step === "end flight") return "scene";
  if (["consolidator", "consolidation failed", "consolidation closed"].includes(e.step)) return "consolidation";
  if (["evaluator", "debrief failed", "debrief shown", "debrief closed", "shared quotes"].includes(e.step) && !e.attempt) return "debrief";
  if (/feedback|acknowledg|dispute|talk ended|decision/.test(e.step) || (e.step === "evaluator" && e.attempt)) return "feedback";
  if (/session|dropped|undeclared/.test(e.step)) return "analysis";
  return "before";
}

const Chip = ({ children, tone }: { children: ReactNode; tone?: "bad" | "note" }) =>
  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[12px] leading-5 ${tone === "bad" ? "border-destructive/40 text-destructive" : tone === "note" ? "border-foreground/30 bg-muted" : "text-muted-foreground"}`}>{children}</span>;

export function Conversation({ f, n, go, notes, detail }: { f: FlightFile; n: number | null; go: (n: number) => void; notes: Note[]; detail: ReactNode }) {
  const ev = f.events;
  const sel = ev.find((e) => e.n === n);
  const here = sel ? placeOf(sel) : null;
  const [open, setOpen] = useState<Set<string>>(new Set());
  const isOpen = (k: string) => open.has(k) || here === k;
  const toggle = (k: string) => setOpen((s) => { const x = new Set(s); if (x.has(k)) x.delete(k); else x.add(k); return x; });
  const client = f.built?.flownPackage?.scenarioWorld?.simulatedClient?.name ?? "Client";
  const scene = f.built?.flownPackage, shown = ev.find((e) => e.step === "scene shown"), ended = ev.find((e) => e.step === "end flight");
  const turns = ev.filter((e) => (e.step === "runtime" && good(e)) || e.step === "pilot message");
  const unheard = new Set(undeclared(f));
  const noted = new Set(notes.map((x) => x.n));
  const out = (s: string) => ev.findLast((e) => e.step === s && !e.attempt && good(e))?.data.output;
  const co = out("consolidator"), evo = out("evaluator"), sa = out("session analyzer");
  const of = (k: string) => ev.filter((e) => placeOf(e) === k);
  const lastTalk = turns.at(-1);
  const Detail = ({ k }: { k: string }) => (here === k ? <div className="mt-4 rounded-xl border bg-background p-5">{detail}</div> : null);

  const marks = (e: Ev) => {
    const tries = e.step === "runtime" ? ev.filter((x) => x.step === "runtime" && x.turnIndex === e.turnIndex) : [e];
    const refused = tries.filter((x) => !good(x) && x.isModelCall);
    const mv = e.data.output?.move;
    const pilotNote = e.step === "pilot message" && noted.has(e.n);
    return <>
      {(noted.has(e.n) || refused.some((x) => noted.has(x.n))) && <Chip tone="note">Note</Chip>}
      {refused.map((x) => <button key={x.n} type="button" onClick={() => go(x.n)}><Chip tone="bad">Try {x.retry + 1} {x.data.outcome}</Chip></button>)}
      {mv?.scaffold && <Chip>Help: {mv.scaffold.rung.replace(/^(\d+) /, "step $1, ")}</Chip>}
      {mv?.revealedFactIds?.length > 0 && <Chip>{mv.revealedFactIds.length} fact{mv.revealedFactIds.length > 1 ? "s" : ""} revealed</Chip>}
      {mv?.perturbationId && <Chip>Pressure added</Chip>}
      {mv?.endProposal && <Chip>Proposed to end</Chip>}
      {e.step === "runtime" && unheard.has(e.turnIndex) && <Chip tone="bad">Help not declared, noticed later</Chip>}
      {pilotNote ? null : null}
    </>;
  };
  const Row = ({ e }: { e: Ev }) => {
    const pilot = e.step === "pilot message", sim = e.data.output?.move?.voice === "simulator";
    const text = pilot ? e.data.text : e.data.output?.message;
    const on = here === placeOf(e);
    return <div id={`c-${placeOf(e)}`} className="scroll-mt-6">
      <div className="grid grid-cols-[minmax(0,1fr)_240px] items-start gap-6">
        <button type="button" onClick={() => go(e.n)} aria-label={`Open ${nameOf(e)}`} className={`rounded-xl px-4 py-3 text-left ${pilot ? "ms-20 bg-muted" : sim ? "me-20 border border-dashed border-primary/50 bg-card" : "me-20 border bg-card shadow-sm"} ${on ? "ring-2 ring-primary" : "hover:ring-1 hover:ring-ring/50"}`}>
          <span className="mb-1 flex gap-2 text-[12.5px] text-muted-foreground"><span className="font-medium text-foreground">{pilot ? `${f.summary.pilot}, the pilot` : sim ? "The simulator" : `${client}, the client`}</span><span>turn {e.turnIndex}</span><span>{clock(e.at)}</span></span>
          <span dir="auto" className="block whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{text}</span>
        </button>
        <div className="flex flex-wrap gap-1.5 pt-2">{marks(e)}</div>
      </div>
      <Detail k={placeOf(e)} />
    </div>;
  };
  const Fold = ({ k, title, seen, line, bad, children }: { k: string; title: string; seen: string; line: ReactNode; bad?: boolean; children?: ReactNode }) => {
    const steps = of(k);
    return <section id={`c-${k}`} className="scroll-mt-6 rounded-xl border bg-card">
      <button type="button" onClick={() => toggle(k)} className="block w-full px-5 py-4 text-left">
        <span className="flex items-baseline gap-3"><span className="font-semibold">{title}</span><span className="text-[13px] text-muted-foreground">{seen}</span><span className="flex-1" />{bad && <Chip tone="bad">refused or failed</Chip>}<span className="text-[13px] text-muted-foreground">{isOpen(k) ? "Fold" : "Open"}</span></span>
        <span dir="auto" className={`mt-1 block text-muted-foreground ${isOpen(k) ? "" : "line-clamp-2"}`}>{line}</span>
      </button>
      {isOpen(k) && <div className="space-y-5 border-t px-5 py-5">
        {children}
        {steps.length > 0 && <div><p className="mb-1.5 text-[13px] font-medium">How it was made</p><div className="flex flex-wrap gap-1.5">{steps.map((e) => <button key={e.n} type="button" onClick={() => go(e.n)} className={`rounded-full border px-2.5 py-0.5 text-[13px] hover:bg-muted ${n === e.n ? "bg-muted ring-1 ring-primary" : ""} ${e.isModelCall && !good(e) ? "border-destructive/40 text-destructive" : ""}`}>{nameOf(e)}{e.isModelCall && !good(e) ? `, ${e.data.outcome}` : ""}{noted.has(e.n) ? " · note" : ""}</button>)}</div></div>}
        <Detail k={k} />
      </div>}
    </section>;
  };
  const failed = (k: string) => of(k).some((e) => e.isModelCall && !good(e));
  const feedback = ev.filter((e) => e.step === "feedback opened");

  return <div className="space-y-4">
    <Fold k="before" title="Before the flight" seen="never shown to the pilot" bad={failed("before")} line={`${ev.filter((e) => e.step === "quality gate report").length} package${ev.filter((e) => e.step === "quality gate report").length === 1 ? "" : "s"} written; ${ev.filter((e) => e.step === "quality gate report" && e.data.verdict !== "approve").length} sent back.`} />
    {scene && shown ? <div id="c-scene" className="scroll-mt-6 space-y-4 py-4">
      <div className="grid grid-cols-[minmax(0,1fr)_240px] gap-6"><div className="rounded-xl bg-muted/50 px-5 py-4">
        <p className="mb-1 text-[12.5px] text-muted-foreground">The scene, as the pilot read it · {clock(shown.at)}</p>
        <p dir="auto" className="whitespace-pre-wrap leading-relaxed">{scene.initialScene}</p>
        {scene.requestedResponse && <p dir="auto" className="mt-3 leading-relaxed">{scene.requestedResponse.request} {scene.requestedResponse.constraint}</p>}
      </div></div>
      {turns.map((e) => <Row key={e.n} e={e} />)}
      {turns.length > 0 && lastTalk?.step === "runtime" && ended && <p className="pe-[264px] text-center text-[13px] text-muted-foreground">{turns.filter((t) => t.step === "pilot message").length === 0 ? `The pilot never replied. The pilot ended the flight ${span(ms(lastTalk.at, ended.at))} after the client's first turn, at ${clock(ended.at)}.` : `After the Runtime's last turn the pilot ended the flight, at ${clock(ended.at)}.`}</p>}
      {lastTalk?.step === "pilot message" && ended && <p className="pe-[264px] text-center text-[13px] text-muted-foreground">The pilot ended the flight at {clock(ended.at)}.</p>}
      {!ended && <p className="pe-[264px] text-center text-[13px] text-muted-foreground">The flight is still open here: the pilot has not ended it.</p>}
      <Detail k="scene" />
    </div> : <p className="py-6 text-center text-muted-foreground">No flight was prepared, so there was no conversation.</p>}
    {ended && <>
      <Fold k="consolidation" title="Consolidation" seen="shown to the pilot first" bad={failed("consolidation")} line={co?.concept?.meaning ?? "No consolidation was accepted."}>
        {co && <Value v={{ appearances: co.appearances, contrasts: co.contrasts }} />}
      </Fold>
      <Fold k="debrief" title="Debrief" seen={evo ? "shown to the pilot" : "the pilot never got one"} bad={failed("debrief")} line={evo?.debrief?.firstLayer ?? "None of the Evaluator's answers was accepted, so there is no debrief."}>
        {evo && <Value v={{ detail: evo.debrief.detail, "The Evaluator's classification": `${evo.classification.label}. ${evo.classification.route}`, judgments: evo.judgments, undeclaredHelp: evo.undeclaredHelp, packageProblems: evo.packageProblems }} />}
        {!evo && <Value v={{ "Why the last answer was refused": ev.findLast((e) => e.step === "evaluator")?.data.reasons }} />}
      </Fold>
      <Fold k="analysis" title="Session analysis" seen="for the design team; never shown to the pilot" bad={failed("analysis")} line={sa ? `${sa.observations?.length ?? 0} observations, ${sa.detectedHelp?.length ?? 0} passages of help that was not declared.` : "No analysis was accepted."}>
        {sa && <Value v={{ detectedHelp: sa.detectedHelp, observations: sa.observations }} />}
      </Fold>
      <Fold k="feedback" title="Disputes and feedback" seen={feedback.length ? `${feedback.length} from the pilot` : "none"} line={feedback.length ? feedback.map((x) => `${x.data.category}${x.data.pilotText ? `: ${x.data.pilotText}` : ", with no words"}`).join(" · ") : "The pilot sent none."}>
        {feedback.map((x) => <div key={x.n} className="space-y-1"><p className="font-medium">{x.data.category} <span className="font-normal text-muted-foreground">about {x.data.target?.kind === "flight" ? "the whole flight" : x.data.target?.kind}</span></p><p dir="auto">{x.data.pilotText ?? "The pilot wrote no words with it."}</p>
          {ev.filter((e) => e.attempt === x.attempt && e.n > x.n).map((e) => <p key={e.n} dir="auto" className="text-muted-foreground">{sentenceOf(e)}{e.data.text ? `: ${e.data.text}` : ""}</p>)}</div>)}
      </Fold>
    </>}
  </div>;
}
