"use client";
// PROTOTYPE — throwaway. One flight as one scroll: before, the conversation, after.
/* eslint-disable */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { FlightEvent, FlightFile, FlightSummary } from "../data";
import { aimOf, cap, clientOf, clock, componentOf, count, day, flagsOf, human, loadFlight, notUsed, ordinal, remarksOn, rungOf, same, say, seconds, span, triesOf, useLoaded, usedOutput, useShared, type Flag } from "./lib";
import { Label, Notes, Panel } from "./panel";
import { Fold, Readable } from "./readable";

type Go = (n: number, jump?: boolean) => void;

function StepRow({ file, e, go, open }: { file: FlightFile; e: FlightEvent; go: Go; open: number | null }) {
  const { notes } = useShared();
  const noted = notes.some((x) => x.flightId === file.summary.flightId && x.n === e.n);
  const tries = triesOf(file, e);
  return (
    <button id={`step-${e.n}`} type="button" onClick={() => go(e.n)} className={`flex w-full items-baseline gap-3 rounded-md px-2 py-1.5 text-start text-sm hover:bg-muted ${open === e.n ? "bg-muted" : ""}`}>
      <span className="w-10 shrink-0 text-xs tabular-nums text-muted-foreground">{clock(e.at)}</span>
      <span className={`min-w-0 flex-1 ${e.isModelCall ? "" : "text-muted-foreground"}`}>{say(e)}{tries.length > 1 && e.isModelCall ? ` (${ordinal(tries.indexOf(e))} try)` : ""}</span>
      {noted && <Mark tone="note">Note</Mark>}
      {notUsed(e) && <Mark tone="trouble">{cap(e.data.outcome ?? "")}</Mark>}
    </button>
  );
}
const Steps = ({ file, events, go, open }: { file: FlightFile; events: FlightEvent[]; go: Go; open: number | null }) => <div className="-mx-2">{events.map((e) => <StepRow key={e.n} file={file} e={e} go={go} open={open} />)}</div>;

/** trouble = something the system did not accept; note = ours; plain = the machinery at work */
export const Mark = ({ tone = "plain", children }: { tone?: "plain" | "trouble" | "note"; children: ReactNode }) => (
  <span className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-xs ${tone === "trouble" ? "bg-hero/10 font-medium text-hero" : tone === "note" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{children}</span>
);

function Chapter({ id, title, seen, line, mark, open, toggle, children }: { id: string; title: string; seen?: string; line: ReactNode; mark?: ReactNode; open: boolean; toggle: () => void; children: ReactNode }) {
  return (
    <section id={`chapter-${id}`} className="scroll-mt-6 rounded-xl border border-border bg-card">
      <button type="button" aria-expanded={open} onClick={toggle} className="block w-full rounded-xl px-5 py-4 text-start hover:bg-muted/50">
        <span className="flex items-baseline gap-2">
          <span className="font-semibold">{title}</span>
          {seen && <span className="text-xs text-muted-foreground">{seen}</span>}
          <span className="flex-1" />
          {mark}
          <span className="text-sm text-muted-foreground">{open ? "Close" : "Open"}</span>
        </span>
        <span dir="auto" className={`mt-1 text-sm leading-relaxed text-muted-foreground ${open ? "block" : "line-clamp-2"}`}>{line}</span>
      </button>
      {open && <div className="space-y-6 border-t border-border px-5 py-5">{children}</div>}
    </section>
  );
}

/** A quoted passage; clicking it goes to the turn it came from. */
function Quote({ file, q, go }: { file: FlightFile; q: { from: string; quote: string }; go: Go }) {
  const t = file.built.transcript?.find((x: any) => x.from === q.from && same(x.text ?? "").includes(same(q.quote)));
  const e = t && file.events.find((x) => x.step === (t.from === "pilot" ? "pilot message" : "runtime") && x.turnIndex === t.turnIndex && !notUsed(x));
  const body = <span dir="auto" className="block border-s-2 border-border ps-3 text-start text-sm leading-relaxed text-muted-foreground">“{q.quote}”{e && <span className="text-xs text-primary"> turn {t.turnIndex}</span>}</span>;
  return e ? <button type="button" className="mt-1.5 block w-full hover:[&>span]:border-primary" onClick={() => go(e.n, true)}>{body}</button> : <div className="mt-1.5">{body}</div>;
}
const Passage = ({ title, text, quotes = [], file, go }: { title?: string; text: string; quotes?: any[]; file: FlightFile; go: Go }) => (
  <div>{title && <Label>{title}</Label>}<p dir="auto" className="text-sm leading-relaxed">{text}</p>{quotes.map((q, i) => <Quote key={i} file={file} q={q} go={go} />)}</div>
);

/* ---------- the conversation ---------- */
function Markers({ file, e, flags }: { file: FlightFile; e: FlightEvent; flags: Flag[] }) {
  const { notes } = useShared();
  const move = e.step === "runtime" ? e.data.output?.move : null;
  const refused = e.step === "runtime" ? triesOf(file, e).filter(notUsed).length : 0;
  const mine = flags.filter((f) => f.turn === e.turnIndex && e.step === "runtime" && !/output/.test(f.text));
  const quoted = remarksOn(file, e.step === "runtime" ? "runtime" : "pilot", e.turnIndex, e.data.text ?? e.data.output?.message ?? "").filter((r) => r.quote && /debrief/.test(r.by)).length;
  return (
    <>
      {notes.some((x) => x.flightId === file.summary.flightId && x.n === e.n) && <Mark tone="note">Note</Mark>}
      {refused > 0 && <Mark tone="trouble">{count(refused, "try", "tries")} refused first</Mark>}
      {move?.scaffold && <Mark>Scaffold: {rungOf(move.scaffold.rung)}</Mark>}
      {move?.revealedFactIds?.length > 0 && <Mark>{count(move.revealedFactIds.length, "fact")} revealed</Mark>}
      {move?.perturbationId && <Mark>Perturbation</Mark>}
      {move?.endProposal && <Mark>Proposed an end</Mark>}
      {[...new Set(mine.map((f) => /Undeclared help/.test(f.text) ? "Undeclared help" : /a fact/.test(f.text) ? cap(f.text.replace(/^Turn \d+, a fact /, "fact ")) : "Declaration dropped"))].map((t) => <Mark key={t} tone="trouble">{t}</Mark>)}
      {quoted > 0 && <Mark>Quoted in the debrief</Mark>}
    </>
  );
}
function TurnRow({ file, e, client, flags, go, open }: { file: FlightFile; e: FlightEvent; client: string; flags: Flag[]; go: Go; open: number | null }) {
  const pilot = e.step === "pilot message";
  const simulator = e.data.output?.move?.voice === "simulator";
  const text = e.data.text ?? e.data.output?.message ?? "";
  const on = open === e.n;
  const tint = pilot ? "bg-primary/10 ms-14" : simulator ? "border border-primary/30 bg-background" : "bg-card shadow-sm me-14";
  return (
    <div id={`step-${e.n}`} className="grid scroll-mt-24 grid-cols-[minmax(0,1fr)_11.5rem] items-start gap-5">
      <button type="button" aria-label={`Behind ${pilot ? "the pilot's answer to" : ""} turn ${e.turnIndex}`} onClick={() => go(e.n)} className={`rounded-xl px-4 py-3 text-start outline-offset-2 ${tint} ${on ? "outline-2 outline-primary" : "hover:outline-1 hover:outline-ring/50"}`}>
        <span className="mb-1 flex gap-2 text-xs text-muted-foreground"><span className="font-medium">{pilot ? file.summary.pilot === "Roi" ? "Roi" : "Pilot" : simulator ? "Simulator" : client}</span><span>{clock(e.at)}</span></span>
        <span dir="auto" className="block text-[0.95rem] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</span>
      </button>
      <button type="button" tabIndex={-1} aria-label={`Markers for turn ${e.turnIndex}`} onClick={() => go(e.n)} className="flex min-h-8 flex-col items-start gap-1 pt-2 text-start"><Markers file={file} e={e} flags={flags} /></button>
    </div>
  );
}

/* ---------- before and after ---------- */
function Before({ file, go, open }: { file: FlightFile; go: Go; open: number | null }) {
  const brief = file.summary.brief, flown = file.events.find((e) => e.step === "package flown")?.data["packageAttempt"];
  const bundle = file.events.find((e) => e.step === "bundle")?.data;
  const prep = file.events.filter((e) => !["package designer", "code checks", "package quality gate", "quality gate report"].includes(e.step) && e.n < (file.events.find((x) => x.step === "runtime")?.n ?? Infinity));
  return (
    <>
      <div className="grid grid-cols-2 gap-5"><Passage title="Aim" text={aimOf(file.summary)} file={file} go={go} /><Passage title="Collins concept" text={bundle?.["entries"]?.[0]?.nodeName ?? "Not recorded"} file={file} go={go} /></div>
      {brief?.selectionRationale && <Passage title="How code drew them" text={brief.selectionRationale} file={file} go={go} />}
      {file.built.packages.map((p: any) => {
        const events = file.events.filter((e) => e.attempt === p.attempt && ["package designer", "code checks", "package quality gate", "quality gate report"].includes(e.step));
        const r = events.find((e) => e.step === "quality gate report")?.data;
        return (
          <div key={p.attempt}>
            <p className="mb-1 flex items-center gap-2 text-sm font-semibold">Package {p.attempt}{r && r["verdict"] !== "approve" && <Mark tone="trouble">Sent back</Mark>}{p.attempt === flown && <Mark>Flown</Mark>}</p>
            {r?.["blockingReasons"]?.map((b: any, i: number) => <p key={i} dir="auto" className="my-1.5 border-s-2 border-hero/30 ps-3 text-sm leading-relaxed"><span className="text-xs text-muted-foreground">{b.ruleId} </span>{b.reason}</p>)}
            <Steps file={file} events={events} go={go} open={open} />
            {p.package && <Fold title="Read this Flight Package"><Readable value={p.package} /></Fold>}
          </div>
        );
      })}
      <Fold title="The other steps" side={count(prep.length, "step")}><Steps file={file} events={prep} go={go} open={open} /></Fold>
    </>
  );
}

const chapterOf = (file: FlightFile, n: number): string | null => {
  const e = file.events.find((x) => x.n === n)!;
  if (["runtime", "pilot message"].includes(e.step)) return notUsed(e) ? "record" : null;
  if (["consolidator", "consolidation closed", "consolidation failed"].includes(e.step)) return "consolidation";
  if (["evaluator", "debrief shown", "debrief closed", "debrief failed"].includes(e.step)) return "debrief";
  if (["session analyzer", "session analyzer failed", "session analyzer reopened", "session evidence package", "undeclared-help comparison", "dropped declarations"].includes(e.step)) return "analysis";
  if (/feedback|acknowledg|dispute|talk ended|decision/.test(e.step)) return "feedback";
  return e.n < (file.events.find((x) => x.step === "runtime")?.n ?? Infinity) ? "before" : "record";
};

export function Flight({ summary, start, back }: { summary: FlightSummary; start: number | null; back: () => void }) {
  const [agreed, setAgreed] = useState(summary.stands !== "active");
  const file = useLoaded(summary.flightId, () => loadFlight(summary.flightId));
  return (
    <div>
      <div className="mx-auto max-w-5xl px-8 pt-6"><Button variant="ghost" className="-ms-2.5" onClick={back}>‹ All flights</Button></div>
      {!agreed ? (
        <div className="mx-auto max-w-lg px-8 pt-24">
          <Mark tone="note">Active</Mark>
          <h1 className="mt-3 text-2xl font-semibold">This flight is still being flown</h1>
          <p className="mt-3 leading-relaxed text-muted-foreground">{summary.pilot === "Roi" ? "Roi" : `The ${summary.pilot}`} started it on {day(summary.startedAt)} at {clock(summary.startedAt)} and has not ended it. Inside are the facts the client still holds back and the Runtime's hidden Moves. A pilot who reads them can no longer fly this flight as a real one.</p>
          <div className="mt-6 flex gap-2"><Button size="lg" onClick={back}>Leave it closed</Button><Button size="lg" variant="outline" onClick={() => setAgreed(true)}>Open anyway</Button></div>
        </div>
      ) : file ? <Scroll file={file} start={start} /> : <p className="mx-auto max-w-5xl px-8 pt-10 text-muted-foreground">Loading the flight…</p>}
    </div>
  );
}

function Scroll({ file, start }: { file: FlightFile; start: number | null }) {
  const { notes } = useShared();
  const s = file.summary, client = clientOf(s);
  const [chapters, setChapters] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<number | null>(null);
  const [allFlags, setAllFlags] = useState(false);
  const flags = useMemo(() => flagsOf(file), [file]);
  const toggle = (id: string) => setChapters((c) => { const x = new Set(c); if (!x.delete(id)) x.add(id); return x; });
  const go = useCallback<Go>((n, jump) => {
    const el = document.getElementById(`step-${n}`), top = el?.getBoundingClientRect().top;
    setOpen(n);
    if (!jump) {
      if (el && top !== undefined) requestAnimationFrame(() => { const now = el.getBoundingClientRect(); if (now.top !== top) window.scrollBy(0, now.top - Math.min(Math.max(top, 80), window.innerHeight - 200)); });
      return;
    }
    const ch = chapterOf(file, n);
    if (ch) setChapters((c) => new Set(c).add(ch));
    setTimeout(() => (document.getElementById(`step-${n}`) ?? document.getElementById(`chapter-${ch}`))?.scrollIntoView({ block: "center" }), 60);
  }, [file]);
  const close = useCallback(() => setOpen(null), []);
  useEffect(() => { if (start !== null) go(start, true); }, [start, go]);

  const first = (step: string) => file.events.find((e) => e.step === step);
  const of = (...steps: string[]) => file.events.filter((e) => steps.includes(e.step));
  const talk = file.events.filter((e) => e.step === "pilot message" || (e.step === "runtime" && !notUsed(e)));
  const scene = file.built.flownPackage, shown = first("scene shown"), ended = first("end flight"), lastPack = file.built.packages.length;
  const turns = talk.filter((e) => e.step === "runtime"), stepped = turns.filter((e) => e.data.output?.move?.voice === "simulator");
  const co = usedOutput(file, "consolidator")?.data.output, ev = usedOutput(file, "evaluator")?.data.output, sa = usedOutput(file, "session analyzer")?.data.output;
  const feedback = of("feedback opened", "acknowledgment", "pilot dispute turn", "dispute talk", "talk ended", "dispute decision", "decision failed");
  const bad = (...steps: string[]) => { const n = of(...steps).filter(notUsed).length; return n ? <Mark tone="trouble">{n} refused</Mark> : null; };
  const sendBacks = of("quality gate report").filter((e) => e.data["verdict"] !== "approve").length;
  const replies = of("pilot message").length;
  const Pilot = s.pilot === "Roi" ? "Roi" : `The ${s.pilot}`;
  const story = [
    shown ? `${lastPack === 1 ? "The first package was approved" : `Package ${lastPack} was approved, after ${sendBacks === 1 ? "one was" : `${sendBacks} were`} sent back`}, ${span(seconds(s.startedAt, first("package flown")?.at ?? shown.at))} after the request. The pilot saw the scene at ${clock(shown.at)}.` : `${lastPack === 1 ? "The package was" : `All ${lastPack} packages were`} sent back, so there was no flight.`,
    turns.length ? `${replies ? `${Pilot} answered ${client} ${replies === 1 ? "once" : `${replies} times`}` : `${client} spoke once and ${Pilot === "Roi" ? Pilot : Pilot.toLowerCase()} did not answer`}${ended ? `, then ended the flight${replies ? ` after ${span(seconds(shown!.at, ended.at))}` : ""}` : " so far"}.${stepped.length ? ` The simulator stepped in at ${stepped.length === 1 ? "turn" : "turns"} ${stepped.map((e) => e.turnIndex).join(", ")}.` : ""}` : "",
    ended ? (ev ? `The debrief was written${first("debrief shown") ? " and shown" : ""}.` : "No debrief was made: none of the Evaluator's outputs was accepted.") : "",
  ].filter(Boolean).join(" ");
  const shownFlags = allFlags ? flags : flags.slice(0, 5);

  return (
    <>
      <main className={`mx-auto max-w-5xl px-8 pb-32 ${open !== null ? "me-[43rem]" : ""}`}>
        <header className="pt-4 pb-8">
          <h1 className="flex items-center gap-3 text-2xl font-semibold">{Pilot} with {client}{s.stands === "active" && <Mark tone="note">Active</Mark>}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{day(s.startedAt)}, {clock(s.startedAt)}. Aim: {aimOf(s)}.</p>
          <p className="mt-4 max-w-2xl leading-relaxed">{story}</p>
          {flags.length > 0 && <div className="mt-5 max-w-2xl">
            <Label>{count(flags.length, "flag")} in the record</Label>
            <ul className="-mx-2">{shownFlags.map((f, i) => <li key={i}><button type="button" onClick={() => go(f.turn && first("runtime") ? (file.events.find((e) => e.step === "runtime" && e.turnIndex === f.turn && !notUsed(e))?.n ?? f.n) : f.n, true)} className="flex w-full items-baseline gap-2.5 rounded-md px-2 py-1 text-start text-sm hover:bg-muted"><span aria-hidden className="size-1.5 shrink-0 -translate-y-0.5 rounded-full bg-hero" /><span className="shrink-0">{f.text}</span>{f.detail && <span dir="auto" className="min-w-0 flex-1 truncate text-muted-foreground">{f.detail}</span>}</button></li>)}</ul>
            {flags.length > 5 && <button type="button" className="mt-1 text-sm text-primary hover:underline" onClick={() => setAllFlags(!allFlags)}>{allFlags ? "Show fewer" : `Show ${flags.length - 5} more`}</button>}
          </div>}
          <div className="mt-4 max-w-2xl"><Notes flightId={s.flightId} n={null} />{notes.filter((x) => x.flightId === s.flightId && x.n !== null).map((x) => <button key={x.id} type="button" onClick={() => go(x.n!, true)} className="mt-1 flex w-full gap-2 text-start text-sm hover:text-primary"><Mark tone="note">Note</Mark><span className="shrink-0 text-muted-foreground">{say(file.events.find((e) => e.n === x.n)!)}:</span><span dir="auto" className="truncate">{x.text}</span></button>)}</div>
        </header>

        <Chapter id="before" title="Before the flight" seen="never shown to the pilot" open={chapters.has("before")} toggle={() => toggle("before")} mark={bad("package designer", "package quality gate")}
          line={`Code drew the aim and the Collins concept “${first("bundle")?.data["entries"]?.[0]?.nodeName ?? ""}”. The Package Designer wrote ${count(lastPack, "package")}${sendBacks ? `; ${sendBacks} ${sendBacks === 1 ? "was" : "were"} sent back` : ""}.`}>
          <Before file={file} go={go} open={open} />
        </Chapter>

        {scene && shown && <div className="space-y-5 py-10">
          <div className="grid grid-cols-[minmax(0,1fr)_11.5rem] gap-5">
            <div><Label>The scene, as the pilot read it</Label><p dir="auto" className="leading-relaxed whitespace-pre-wrap">{scene.initialScene}</p>
              {scene.requestedResponse && <p dir="auto" className="mt-3 leading-relaxed">{scene.requestedResponse.request} {scene.requestedResponse.constraint}</p>}</div>
          </div>
          {talk.map((e) => <TurnRow key={e.n} file={file} e={e} client={client} flags={flags} go={go} open={open} />)}
          <p className="pt-2 pe-[12.75rem] text-center text-sm text-muted-foreground">{ended ? `${Pilot} ended the flight at ${clock(ended.at)}` : "The flight is still open here"}</p>
        </div>}

        {ended && <div className="space-y-3">
          <Chapter id="consolidation" title="Consolidation" seen="shown to the pilot first" open={chapters.has("consolidation")} toggle={() => toggle("consolidation")} mark={bad("consolidator")} line={co?.concept?.meaning ?? "No consolidation is in the record."}>
            {co?.appearances?.map((a: any, i: number) => <Passage key={i} title={`${a.part} (${human(a.kind).toLowerCase()})`} text={a.statement} quotes={a.evidence} file={file} go={go} />)}
            {co?.contrasts?.length > 0 && <Readable value={{ contrasts: co.contrasts }} />}
            <div><Label>How it was made</Label><Steps file={file} events={of("consolidator", "consolidation failed", "consolidation closed")} go={go} open={open} /></div>
          </Chapter>
          <Chapter id="debrief" title="Debrief" seen={ev ? "shown to the pilot" : "the pilot never got one"} open={chapters.has("debrief")} toggle={() => toggle("debrief")} mark={bad("evaluator")} line={ev?.debrief?.firstLayer ?? `The Evaluator wrote ${count(of("evaluator").length, "output")} and each was refused.`}>
            {ev && <><Passage title="More details" text={ev.debrief.detail} file={file} go={go} />
              <Passage title={`The Evaluator's classification: ${ev.classification.label}`} text={ev.classification.route} file={file} go={go} />
              {ev.judgments.map((j: any) => <Passage key={j.id} title={`Judgment, ${j.kind}`} text={j.claim} quotes={j.evidence} file={file} go={go} />)}
              {ev.criteriaStated?.attractiveFailuresFallenInto?.map((a: any, i: number) => <Passage key={i} title="An attractive failure the pilot fell into" text={a.statement} quotes={a.quote ? [{ from: "pilot", quote: a.quote }] : []} file={file} go={go} />)}</>}
            {!ev && of("evaluator").at(-1)?.data.reasons?.map((r, i) => <Passage key={i} title="Why the last one was refused" text={r} file={file} go={go} />)}
            <div><Label>How it was made</Label><Steps file={file} events={of("evaluator", "debrief failed", "shared quotes", "debrief shown", "debrief closed")} go={go} open={open} /></div>
          </Chapter>
          <Chapter id="analysis" title="Session analysis" seen="never shown to the pilot" open={chapters.has("analysis")} toggle={() => toggle("analysis")} mark={bad("session analyzer")} line={sa ? `${count(sa.observations?.length ?? 0, "observation")}, ${count(sa.interpretations?.length ?? 0, "interpretation")}, ${count(sa.declaredScaffolds?.length ?? 0, "declared scaffold")}, ${count(sa.detectedHelp?.length ?? 0, "passage")} of undeclared help.` : "No analysis was accepted."}>
            {sa?.observations?.map((o: any) => <Passage key={o.id} title="Observation" text={o.statement} quotes={o.evidence} file={file} go={go} />)}
            {sa?.interpretations?.map((o: any) => <Passage key={o.id} title="Interpretation" text={`${o.statement} ${o.rationale ?? ""}`} quotes={o.evidence} file={file} go={go} />)}
            {sa && <Fold title="The rest of the analysis"><Readable value={Object.fromEntries(Object.entries(sa).filter(([key]) => !["observations", "interpretations"].includes(key)))} /></Fold>}
            <div><Label>How it was made</Label><Steps file={file} events={of("dropped declarations", "session analyzer", "session analyzer failed", "session analyzer reopened", "session evidence package", "undeclared-help comparison")} go={go} open={open} /></div>
          </Chapter>
          <Chapter id="feedback" title="Disputes and feedback" open={chapters.has("feedback")} toggle={() => toggle("feedback")} line={feedback.length ? `${human(first("feedback opened")?.data["option"] ?? "")}. ${first("feedback opened")?.data["pilotText"] ?? "The pilot wrote no words with it."}` : "The pilot sent none."}>
            {of("feedback opened").map((f) => <div key={f.n} className="space-y-3"><Passage title={`${human(f.data["option"])}, about ${f.data["target"]?.kind === "flight" ? "the whole flight" : human(f.data["target"]?.kind ?? "").toLowerCase()}`} text={f.data["pilotText"] ?? "The pilot wrote no words with it."} file={file} go={go} />
              {file.events.filter((e) => e.attempt === f.attempt && ["pilot dispute turn", "dispute talk", "acknowledgment"].includes(e.step) && !notUsed(e)).map((e) => <Passage key={e.n} title={e.step === "pilot dispute turn" ? "Pilot" : e.step === "acknowledgment" ? "The answer the pilot saw" : "Evaluator"} text={e.data["text"] ?? e.data.output?.message ?? JSON.stringify(e.data.output)} file={file} go={go} />)}</div>)}
            {feedback.length > 0 && <Steps file={file} events={feedback} go={go} open={open} />}
          </Chapter>
        </div>}
        <div className="mt-3"><Chapter id="record" title="Every step, in order" open={chapters.has("record")} toggle={() => toggle("record")} line={`${count(file.events.length, "step")}, ${count(s.modelCalls, "model call")}.`}>{chapters.has("record") && <Steps file={file} events={file.events} go={go} open={open} />}</Chapter></div>
      </main>
      {open !== null && <Panel file={file} n={open} go={go} close={close} />}
    </>
  );
}
