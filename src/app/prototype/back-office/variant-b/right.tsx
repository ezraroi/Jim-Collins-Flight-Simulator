"use client";
// PROTOTYPE — throwaway. The right pane: the flight at a glance, or one step in full.
/* eslint-disable */
import { useContext, useState, type ReactNode } from "react";
import type { FlightEvent, FlightFile } from "../data";
import { aimOf, bad, clientOf, clock, compare, COMPONENT, day, debriefAt, lasts, line, num, ord, partName, piecesOf, plural, previousCall, sentence, size, STANDS, title, took, tries, tryNumber, type Flag, type Piece } from "./words";
import { Changes, Chevron, Fold, Label, Prose, Quote, Raw, Readable, Reader, T, Tree, TurnLink } from "./reading";
import { Button } from "@/components/ui/button";

export interface Note { id: number; flightId: string; n: number; text: string; at: string }
type Step = (id: string, n: number) => FlightEvent | undefined;
const Section = ({ name, children }: { name: ReactNode; children: ReactNode }) => <section className="space-y-1.5"><h3 className="text-xs font-semibold text-muted-foreground">{name}</h3>{children}</section>;
const Said = ({ children }: { children: string }) => <div dir="auto" className="rounded-md bg-muted px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap"><T>{children}</T></div>;
const Link = ({ to, children }: { to: () => void; children: ReactNode }) => <button type="button" onClick={to} className="text-primary underline-offset-2 hover:underline">{children}</button>;

function Notes({ notes, add, drop, what }: { notes: Note[]; add: (t: string) => void; drop: (id: number) => void; what: string }) {
  const [text, set] = useState("");
  const save = () => { if (text.trim()) { add(text.trim()); set(""); } };
  return (
    <div className="space-y-3">
      {notes.map((x) => <div key={x.id} className="flex gap-3 rounded-sm border px-3 py-2"><p dir="auto" className="min-w-0 flex-1 whitespace-pre-wrap">{x.text}</p><button type="button" onClick={() => drop(x.id)} className="self-start text-xs text-muted-foreground hover:text-foreground">Remove</button></div>)}
      <textarea dir="auto" aria-label={`Note on ${what}`} placeholder={`Write a note on ${what}`} value={text} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save(); }} rows={3} className="w-full rounded-sm border bg-card px-3 py-2 outline-none focus-visible:border-ring" />
      <Button variant="outline" disabled={!text.trim()} onClick={save}>Add note</Button>
    </div>
  );
}

export function Overview({ file, flags, jump, notes, addNote, dropNote }: { file: FlightFile; flags: Flag[]; jump: (n: number, tab?: string) => void; notes: Note[]; addNote: (t: string) => void; dropNote: (id: number) => void }) {
  const s = file.summary, ev = file.events, find = (step: string) => ev.find((e) => e.step === step);
  const scene = find("scene shown"), end = find("end flight"), report = ev.filter((e) => e.step === "evaluator" && e.data.outcome === "accepted").at(-1);
  const packages = ev.filter((e) => e.step === "quality gate report"), drawn = find("bundle")?.data.entries?.[0]?.nodeName;
  const replies = ev.filter((e) => e.step === "runtime" && !bad(e)).map((e) => ({ e, s: took(file, e) ?? 0 })).sort((a, b) => b.s - a.s);
  const sorted = [...flags.filter((x) => x.big), ...flags.filter((x) => !x.big)];
  const row = (k: string, v: ReactNode) => v && <><dt className="text-muted-foreground">{k}</dt><dd dir="auto">{v}</dd></>;
  const told = [
    packages.length === 1 ? `One package was written and ${packages[0]!.data.verdict === "approve" ? "approved" : "sent back"}.` : packages.length ? `${packages.length} packages were written; ${packages.at(-1)!.data.verdict === "approve" ? `package ${packages.length} was approved` : "none was approved, so there was nothing to fly"}.` : "",
    scene && `${s.pilot === "Roi" ? "Roi" : "The coding agent"} flew for ${plural(s.runtimeTurns, "turn")}${end ? ` over ${lasts((+new Date(end.at) - +new Date(scene.at)) / 1000)}` : ", and has not ended it"}.`,
    end && (report ? `The Evaluator classed it “${report.data.output.classification.label}”.` : "No debrief was written."),
  ].filter(Boolean).join(" ");
  return (
    <div className="space-y-6 px-7 pt-6 pb-24">
      <header><h2 className="text-lg font-semibold">{clientOf(s)} · {aimOf(s)}</h2><p className="mt-1 text-sm leading-relaxed">{told}</p></header>
      <Section name={sorted.length ? "Where to look" : "Nothing flagged"}>
        {sorted.length ? <div className="divide-y rounded-sm border">{sorted.map((x, i) => <button key={i} type="button" onClick={() => jump(x.n, "back")} className="flex w-full items-baseline gap-3 px-3 py-1.5 text-start hover:bg-muted"><span className={`w-28 shrink-0 text-xs ${["Feedback", "Dispute"].includes(x.kind) ? "text-muted-foreground" : "text-destructive"}`}>{x.kind}</span><span className={`min-w-0 flex-1 ${x.big ? "font-semibold" : ""}`}>{x.text}</span><span className="shrink-0 text-xs text-muted-foreground">step {x.n}</span></button>)}</div>
          : <p>The record holds no refused output, failure, undeclared help, package problem or feedback.</p>}
      </Section>
      {report && <Section name="What the Evaluator told the pilot"><Said>{report.data.output.debrief.firstLayer}</Said><Link to={() => jump(report.n, "back")}>The whole evaluation</Link></Section>}
      <Section name="Facts">
        <dl className="grid grid-cols-[130px_minmax(0,1fr)] gap-y-1">
          {row("Pilot", s.pilot)}{row("Where it stands", STANDS[s.stands])}{row("Asked for", `${day(s.startedAt)} at ${clock(s.startedAt)}`)}
          {row("Flown", scene && `${day(scene.at)}, ${clock(scene.at)}${end ? ` to ${clock(end.at)}` : ", not ended"}`)}
          {row("Why this aim", s.brief?.selectionRationale)}{row("Collins concept", drawn)}
          {row("Organization", file.built.flownPackage && `${file.built.flownPackage.organization.industry}, ${file.built.flownPackage.organization.organizationalForm}`)}
          {row("Language", find("request")?.data.language)}{row("Model calls", `${s.modelCalls}, of which ${s.refused} refused and ${s.failed} failed`)}
          {row("Waits for a reply", replies[0] && <>from {lasts(replies.at(-1)!.s)} to {lasts(replies[0].s)}, the longest at <TurnLink t={replies[0].e.turnIndex} /></>)}
        </dl>
      </Section>
      <Section name="Notes">
        {notes.filter((x) => x.n > 0).map((x) => <button key={x.id} type="button" onClick={() => jump(x.n, "notes")} className="flex w-full gap-3 rounded-sm border px-3 py-2 text-start hover:bg-muted"><span dir="auto" className="min-w-0 flex-1">{x.text}</span><span className="shrink-0 text-xs text-muted-foreground">step {x.n}</span></button>)}
        <Notes key={s.flightId} notes={notes.filter((x) => x.n === 0)} add={addNote} drop={dropNote} what="this flight" />
      </Section>
    </div>
  );
}

interface PaneProps { file: FlightFile; e: FlightEvent; tab: string; setTab: (t: string) => void; step: Step; jump: (n: number) => void; flags: Flag[]; unfolded: string[]; unfold: (f: (a: string[]) => string[]) => void; openHits: boolean; notes: Note[]; addNote: (t: string) => void; dropNote: (id: number) => void }
export function StepPane(p: PaneProps) {
  const { file, e, tab } = p, id = file.summary.flightId, d = e.data, s = d.stamp, u = d.usage;
  const prev = e.isModelCall ? previousCall(file, e) : undefined;
  const whole = e.isModelCall ? p.step(id, e.n) : undefined, before = prev ? p.step(id, prev.n) : undefined;
  const ready = whole && (!prev || before);
  const pieces = ready ? compare(piecesOf(whole), before ? piecesOf(before) : null) : null;
  const fresh = pieces?.filter((x) => x.isNew).length, secs = e.isModelCall ? took(file, e) : null, all = e.isModelCall ? tries(file, e) : [], i = all.findIndex((x) => x.n === e.n);
  const sent = u ? u.input + u.cacheRead + u.cacheWrite : 0;
  const tabs: [string, string, boolean][] = [
    ["back", e.isModelCall ? "What came back" : "What was recorded", true], ["sent", pieces ? `What was sent ${pieces.length}` : "What was sent", e.isModelCall],
    ["new", prev && pieces ? `New since last call ${fresh}` : "New since last call", e.isModelCall], ["details", "Details", true], ["notes", `Notes${p.notes.length ? ` ${p.notes.length}` : ""}`, true],
  ];
  return (
    <>
      <header className="sticky top-0 z-10 border-b bg-card px-7 pt-4">
        <div className="flex items-baseline gap-3"><h2 className="min-w-0 flex-1 text-base font-semibold">{title(file, e)}</h2><span className="shrink-0 text-xs text-muted-foreground">step {e.n} of {file.events.length} · {clock(e.at, true)}</span></div>
        <div className="mt-2 grid h-9 grid-cols-[1.2fr_1.25fr_1.25fr_0.85fr_1.2fr] gap-3">
          {(s ? [["Who", s.component], ["Model, effort", `${s.model.replace(/^claude-/, "")}, ${s.effort}`], ["Outcome", `${d.outcome}${all.length > 1 ? `, try ${i + 1} of ${all.length}` : ""}`], ["How long", secs === null ? "not known" : `about ${lasts(secs)}`], ["Tokens in → out", u ? `${num(sent)} → ${num(u.output)}` : "not recorded"]] : [["Who", line(file, e).who], ["Model, effort", "no model called"]]).map(([k, v]) => (
            <div key={k} className="min-w-0"><div className="text-xs text-muted-foreground">{k}</div><div title={v} className={`truncate ${k === "Outcome" && bad(e) ? "font-medium text-destructive" : ""}`}>{v}</div></div>
          ))}
        </div>
        <div role="tablist" className="mt-2 -mb-px flex gap-5">{tabs.map(([k, v, on]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => p.setTab(k)} className={`border-b-2 pb-2 whitespace-nowrap ${tab === k ? "border-primary font-medium text-primary" : `border-transparent hover:text-foreground ${on ? "text-muted-foreground" : "text-muted-foreground/60"}`}`}>{v}</button>)}</div>
      </header>
      <div className="space-y-5 px-7 pt-5 pb-24">
        {tab === "back" && <><Trouble {...p} all={all} at={i} /><Back {...p} /></>}
        {(tab === "sent" || tab === "new") && (!e.isModelCall ? <p className="text-muted-foreground">No model was called here, so nothing was sent.</p> : !ready || !pieces ? <p className="text-muted-foreground">Reading what was sent…</p> : tab === "sent" ? <Sent {...p} pieces={pieces} whole={whole} /> : <New {...p} pieces={pieces} prev={prev} was={before ? piecesOf(before) : []} />)}
        {tab === "details" && <Details file={file} e={e} whole={whole} jump={p.jump} />}
        {tab === "notes" && <Notes key={e.n} notes={p.notes} add={p.addNote} drop={p.dropNote} what="this step" />}
      </div>
    </>
  );
}

/** Refusals and flags, always first and always in the same place. */
function Trouble({ file, e, flags, jump, all, at }: PaneProps & { all: FlightEvent[]; at: number }) {
  const next = all[at + 1];
  const rest = flags.filter((x) => ["Undeclared help", "Package problem", "Dropped"].includes(x.kind));
  const report = file.events.filter((x) => x.step === "evaluator" && x.data.outcome === "accepted").at(-1);
  const named = e.step === "runtime" ? (report?.data.output.undeclaredHelp ?? []).filter((x: any) => x.turnIndex === e.turnIndex) : [];
  return (
    <>
      {bad(e) && <div className="space-y-2 rounded-sm border border-destructive/40 px-4 py-3">
        <p className="font-semibold">{e.data.outcome === "refused" ? "Our code refused this output, so nothing used it." : "The call failed."}</p>
        {(e.data.reasons ?? [e.data.error?.message ?? "No reason is recorded."]).map((r, i) => <p key={i} dir="auto" className="break-words"><T>{r}</T></p>)}
        <p className="text-muted-foreground">{next ? <Link to={() => jump(next.n)}>See the {ord(at + 1)} try (step {next.n}, {next.data.outcome})</Link> : "It was not tried again."}</p>
      </div>}
      {at > 0 && !bad(e) && <p className="text-muted-foreground">This is the {ord(at)} try. <Link to={() => jump(all[at - 1]!.n)}>See the refused one before it</Link></p>}
      {rest.length > 0 && <div className="space-y-2 rounded-sm border border-destructive/40 px-4 py-3">
        {rest.map((x, i) => <p key={i} className="font-medium">{x.text}</p>)}
        {named.map((x: any, i: number) => <div key={i} className="space-y-1"><Quote>{x.quote}</Quote><p dir="auto">{x.what}</p>{report && <Link to={() => jump(report.n)}>See the evaluation</Link>}</div>)}
      </div>}
    </>
  );
}

function useRules(p: PaneProps) {
  const gate = p.file.events.find((x) => x.step === "package quality gate");
  const whole = gate && p.step(p.file.summary.flightId, gate.n), rules = new Map<string, string>();
  if (whole) for (const x of piecesOf(whole).sort((a, b) => Number(a.name === "package-quality-rubric") - Number(b.name === "package-quality-rubric")))
    for (const m of x.body.matchAll(/^\|\s*([A-Z]{2}-\d+)\s*\|\s*([^|]+?)\s*\|/gm)) if (!rules.has(m[1]!)) rules.set(m[1]!, m[2]!);
  return rules;
}
function Findings({ p, items }: { p: PaneProps; items: any[] }) {
  const rules = useRules(p);
  const of = (r: string) => items.filter((x) => x.result === r);
  const one = (x: any, i: number) => <div key={i} className="space-y-1.5 border-t py-3 first:border-t-0 first:pt-0"><p className="font-medium">{x.ruleId}{rules.has(x.ruleId) && `: ${rules.get(x.ruleId)}`}</p>{x.change && <p dir="auto"><T>{x.change}</T></p>}{(x.evidence ?? []).map((q: any, j: number) => <Quote key={j} from={q.from}>{q.quote}</Quote>)}</div>;
  return <>
    <Section name={`${plural(of("fail").length, "rule")} broken`}>{of("fail").length ? of("fail").map(one) : <p>The Gate found every rule it judged kept, or not applicable.</p>}</Section>
    <Fold title={`${plural(of("pass").length, "rule")} kept`}>{of("pass").map(one)}</Fold>
    {of("not applicable").length > 0 && <Fold title={`${plural(of("not applicable").length, "rule")} not applicable`}>{of("not applicable").map(one)}</Fold>}
  </>;
}
const Card = ({ k }: { k: any }) => !k ? <p>No package is recorded.</p> : <>
  <Section name="The scene the pilot read"><Said>{k.initialScene}</Said></Section>
  <Section name="The pilot’s role"><p dir="auto"><T>{k.pilotRole}</T></p></Section>
  <Section name="The client"><p dir="auto">{k.scenarioWorld.simulatedClient.name}, {k.scenarioWorld.simulatedClient.jobTitle}</p></Section>
  <Section name="What the client asked for"><Tree v={k.requestedResponse} /></Section>
</>;

/** What came back from a model, or what the record holds for any other step. */
function Back(p: PaneProps) {
  const { file, e } = p, d = e.data, out = d.output, { names } = useContext(Reader), rules = useRules(p);
  const raw = <Fold title={<span className="text-muted-foreground">As recorded (JSON)</span>}><Raw text={JSON.stringify(out ?? d, null, 2)} /></Fold>;
  if (e.isModelCall && out === undefined) return <p className="text-muted-foreground">No output is recorded.</p>;
  if (e.step === "runtime" && out?.move) {
    const m = out.move, cell = "space-y-1";
    return <>
      <Section name={bad(e) ? "The words it wrote (the pilot did not see them)" : `What the pilot saw, from the ${m.voice}`}><Said>{out.message}</Said></Section>
      <Section name="The hidden Move, written first">
        <div className="space-y-3 rounded-sm border px-4 py-3">
          <div className="grid grid-cols-3 gap-3"><div className={cell}><Label>Voice</Label>{sentence(m.voice)}</div><div className={cell}><Label>Behavior</Label>{sentence(m.behavior)}</div><div className={cell}><Label>Scaffold</Label>{m.scaffold ? m.scaffold.rung.replace(/^(\d) /, "Rung $1: ") : "none"}</div></div>
          {m.scaffold && <><div className={cell}><Label>The gap it states</Label><p dir="auto"><T>{m.scaffold.gap}</T></p></div><div className={cell}><Label>Why now</Label><p dir="auto"><T>{m.scaffold.reason}</T></p></div></>}
          <div className={cell}><Label>Facts this turn gave the pilot</Label><Tree v={m.revealedFactIds} /></div>
          {m.perturbationId && <div className={cell}><Label>Planned turn of events it brought in</Label><p dir="auto"><T>{names.get(m.perturbationId) ?? m.perturbationId}</T></p></div>}
          {m.endProposal && <div className={cell}><Label>It proposed ending the flight</Label><Tree v={m.endProposal} /></div>}
          {m.collinsResponses?.length > 0 && <div className={cell}><Label>Collins ideas it withheld or qualified</Label><Tree v={m.collinsResponses} /></div>}
        </div>
      </Section>{raw}</>;
  }
  if (e.step === "package quality gate") return <><Findings key={e.n} p={p} items={out.findings} />{raw}</>;
  if (e.step === "evaluator") {
    const { debrief, classification, judgments, undeclaredHelp, packageProblems, ...rest } = out;
    return <>
      <Section name="The debrief, first layer"><Said>{debrief.firstLayer}</Said></Section>
      <Section name="The debrief, its detail"><Prose text={debrief.detail} /></Section>
      <Section name="How it classed the flight"><p className="font-medium">{sentence(classification.label)}</p><p dir="auto"><T>{classification.route}</T></p></Section>
      <Section name={plural(judgments.length, "judgment")}><div className="space-y-4">{judgments.map((j: any) => <div key={j.id} className="space-y-1.5"><p dir="auto" className="font-medium"><T>{j.claim}</T> <span className="text-xs font-normal text-muted-foreground">{j.kind}</span></p>{j.rationale && <p dir="auto"><T>{j.rationale}</T></p>}{j.evidence.map((q: any, i: number) => <Quote key={i} from={q.from}>{q.quote}</Quote>)}</div>)}</div></Section>
      <Section name="Help it says the Runtime did not declare"><Tree v={undeclaredHelp} /></Section>
      <Section name="Problems it found in the package"><Tree v={packageProblems} /></Section>
      <Section name="The rest"><Tree v={rest} /></Section>{raw}</>;
  }
  if (e.isModelCall) return <><Tree key={e.n} v={out.package ?? out} />{out.package && <Section name="Collins ideas withheld or qualified"><Tree v={out.collinsResponses} /></Section>}{raw}</>;
  switch (e.step) {
    case "scene shown": return <><Card k={file.built.flownPackage} /><p className="text-xs text-muted-foreground">The step itself records only the moment. The words come from the package that was flown.</p></>;
    case "debrief shown": { const x = debriefAt(file, e)?.debrief; return x ? <><Section name="First layer"><Said>{x.firstLayer}</Said></Section><Section name="Detail, behind one more click"><Prose text={x.detail} /></Section></> : <p>No accepted debrief comes before this step.</p>; }
    case "pilot message": return <><Said>{d.text}</Said></>;
    case "package flown": return <><p>Package {d.packageAttempt}, in full:</p><Tree v={(({ id, ...x }: any) => x)(file.built.flownPackage ?? {})} /></>;
    case "code checks": return <div className="divide-y rounded-sm border">{d.checks.map((c: any) => <div key={c.check} className="space-y-1 px-3 py-2"><div className="flex gap-3"><span className="min-w-0 flex-1">{c.check === "schema" ? "The package has the right shape" : `${c.check}${rules.has(c.check) ? `: ${rules.get(c.check)}` : ""}`}</span><span className={c.passed ? "text-muted-foreground" : "text-destructive"}>{c.passed ? "passed" : "did not pass"}</span></div>{c.detail && <p className="break-words"><T>{c.detail}</T></p>}</div>)}</div>;
    case "quality gate report": return <>
      <p>{d.verdict === "approve" ? "Our code read the Gate’s findings and approved the package." : "Our code read the checks and the Gate’s findings, and sent the package back to the Package Designer."}</p>
      <Section name="What blocked it">{d.blockingReasons?.length ? d.blockingReasons.map((x: any, i: number) => <div key={i} className="space-y-1 border-t py-2.5 first:border-t-0"><p className="font-medium">{x.ruleId}{rules.has(x.ruleId) && `: ${rules.get(x.ruleId)}`}</p><p dir="auto"><T>{x.reason}</T></p></div>) : <p>Nothing.</p>}</Section>
      <Section name="Changes asked for">{d.recommendedChanges?.length ? d.recommendedChanges.map((x: any, i: number) => <p key={i} dir="auto"><span className="font-medium">{x.ruleId}{x.blocking ? "" : " (does not block)"}</span> <T>{x.change}</T></p>) : <p>None.</p>}</Section>{raw}</>;
    case "undeclared-help comparison": { const turns = (a: number[]) => a?.length ? <span className="flex gap-3">{a.map((t) => <TurnLink key={t} t={t} />)}</span> : "none"; return <><p>Turns where a component found help that the Runtime did not declare.</p><Section name="Found by both the Evaluator and the Session Analyzer">{turns(d.both)}</Section><Section name="By the Evaluator only">{turns(d.evaluatorOnly)}</Section><Section name="By the Session Analyzer only">{turns(d.analyzerOnly)}</Section></>; }
    case "session evidence package": { const k = file.built.sessionEvidencePackage; return k ? <><p>Our code joined what the Session Analyzer judged with the flight record.</p><Tree v={(({ id, flightId, analyzerStamp, ...x }: any) => x)(k)} /></> : <p>Nothing more is recorded.</p>; }
  }
  const { producedWith, id, ...rest } = d;
  return Object.keys(rest).length ? <><Tree v={rest} />{raw}</> : <p className="text-muted-foreground">The record keeps only the moment it happened: {day(e.at)} at {clock(e.at, true)}.</p>;
}

const isTurn = (x: Piece) => x.name === null && !x.thinking;
/** One piece of what was sent. Its open state is kept by name, so it stays open on the next step. */
function Part({ x, biggest, p, changes }: { x: Piece; biggest: number; p: PaneProps; changes?: boolean }) {
  const [exact, setExact] = useState(false), { find } = useContext(Reader);
  const key = x.name ?? "thinking", hits = find.length > 1 ? x.body.toLowerCase().split(find).length - 1 : 0;
  const open = changes || p.unfolded.includes(key) || (p.openHits && hits > 0 && find.length > 2);
  const flip = () => p.unfold((a) => (a.includes(key) ? a.filter((k) => k !== key) : [...a, key]));
  return (
    <div className="border-t first:border-t-0">
      <button type="button" aria-expanded={open} disabled={changes} onClick={flip} className="flex h-8 w-full items-center gap-2 px-3 text-start enabled:hover:bg-muted">
        {!changes && <Chevron open={open} />}<span className={`min-w-0 flex-1 truncate ${x.isNew ? "font-semibold" : ""}`}>{x.thinking ? "The model’s own thinking, sent back to it" : partName(x.name!)}</span>
        {hits > 0 && <span className="rounded-sm bg-primary/20 px-1 text-xs">{plural(hits, "match", "matches")}</span>}
        {x.isNew !== undefined && <span className={`text-xs ${x.isNew ? "text-primary" : "text-muted-foreground"}`}>{x.isNew ? (x.before !== undefined ? "changed" : "new") : "same as last call"}</span>}
        <span aria-hidden className="h-1 w-16 rounded-full bg-muted"><span className="block h-1 rounded-full bg-primary/50" style={{ width: `${Math.max(3, (x.text.length / biggest) * 100)}%` }} /></span>
        <span className="w-20 text-end text-xs text-muted-foreground tabular-nums">{size(x.text.length)}</span>
      </button>
      {open && <div className="px-4 pt-1 pb-4">
        <div className="mb-2 text-end text-xs"><Link to={() => setExact(!exact)}>{exact ? "Readable" : "Exactly as sent"}</Link></div>
        {exact ? <Raw text={x.text} /> : changes && x.before !== undefined ? <Changes was={x.before} now={x.body} /> : <Readable text={x.body} schema={/schema/.test(x.name ?? "")} />}
      </div>}
    </div>
  );
}
function Turn({ x, file }: { x: Piece; file: FlightFile }) {
  const { find } = useContext(Reader), [full, setFull] = useState(x.isNew !== false), [exact, setExact] = useState(false);
  let out: any = null;
  if (x.role === "assistant") try { out = JSON.parse(x.text); } catch { /* words */ }
  const words: string = out?.message ?? (out ? "" : x.text), open = full || (find.length > 1 && x.text.toLowerCase().includes(find));
  const who = x.role === "user" ? "Pilot" : out?.move ? (out.move.voice === "simulator" ? "Simulator" : "Client") : "The model’s earlier answer";
  return (
    <div className="border-t px-3 py-2 first:border-t-0">
      <button type="button" onClick={() => setFull(!full)} aria-expanded={open} className="flex w-full items-center gap-2 text-start"><Chevron open={open} /><span className="font-medium">{who}</span>{out?.move && <span className="text-xs text-muted-foreground">with its hidden Move: {out.move.behavior}{out.move.scaffold ? `, scaffold ${out.move.scaffold.rung[0]}` : ""}</span>}<span className={`ms-auto text-xs ${x.isNew ? "text-primary" : "text-muted-foreground"}`}>{x.isNew === undefined ? "" : x.isNew ? "new" : "same as last call"}</span><span className="w-20 text-end text-xs text-muted-foreground tabular-nums">{size(x.text.length)}</span></button>
      <div className="ps-[18px]">
        {open && <div className="text-end text-xs"><Link to={() => setExact(!exact)}>{exact ? "Readable" : "Exactly as sent"}</Link></div>}
        {exact && open ? <Raw text={x.text} /> : words ? <p dir="auto" className={open ? "leading-relaxed whitespace-pre-wrap" : "truncate text-muted-foreground"}><T>{words}</T></p> : open && <Tree v={out?.package ?? out} />}
        {open && !exact && out?.move && <div className="mt-2"><Fold title="The Move it was sent with"><Tree v={out.move} /></Fold></div>}
      </div>
    </div>
  );
}
function Sent(p: PaneProps & { pieces: Piece[]; whole: FlightEvent }) {
  const { pieces, whole, file, e } = p, r = whole.data.context!.request, total = pieces.reduce((a, x) => a + x.text.length, 0), biggest = Math.max(...pieces.map((x) => x.text.length));
  const { system, messages, output_config, model, stream, ...rest } = r as any, schema = JSON.stringify(output_config?.format?.schema ?? null, null, 2);
  // Runs of the same kind, in the order the model received them.
  const runs: { turns: boolean; role: string; items: { x: Piece; i: number }[] }[] = [];
  pieces.forEach((x, i) => { const last = runs.at(-1), turns = isTurn(x); if (last && last.turns === turns && (turns || (last.role === "system") === (x.role === "system"))) last.items.push({ x, i }); else runs.push({ turns, role: x.role, items: [{ x, i }] }); });
  return <>
    <p>The {COMPONENT[e.step]} was sent {plural(pieces.length, "piece")}, {size(total)} in all, in this order.</p>
    {runs.map((run, k) => <Section key={`${e.n}/${k}`} name={run.turns ? `${e.step === "runtime" ? "The conversation so far" : "Earlier in the same call"}: ${plural(run.items.length, "turn")}` : run.role === "system" ? "Its standing instructions" : k === 1 ? "Its material" : "Then, last"}>
      <div className="rounded-sm border">{run.items.map(({ x, i }) => run.turns ? <Turn key={i} x={x} file={file} /> : <Part key={i} x={x} biggest={biggest} p={p} />)}</div>
    </Section>)}
    <Section name="Sent beside the words"><Fold key={e.n} title="The form its answer must take" aside={size(schema.length)}><Raw text={schema} /></Fold><p className="text-xs text-muted-foreground">Effort {output_config?.effort ?? "not set"} · at most {num(rest.max_tokens ?? 0)} tokens back{stream ? " · answered word by word" : ""}</p></Section>
  </>;
}
function New(p: PaneProps & { pieces: Piece[]; prev?: FlightEvent; was: Piece[] }) {
  const { pieces, prev, was, e, file, jump } = p;
  if (!prev) return <p>This is the first call of the {COMPONENT[e.step]} in this flight, so there is nothing to compare it with. Everything in “What was sent” is new.</p>;
  const fresh = pieces.filter((x) => x.isNew), same = pieces.filter((x) => !x.isNew), chars = (a: Piece[]) => a.reduce((n, x) => n + x.text.length, 0);
  const gone = was.filter((w) => !pieces.some((x) => x.text === w.text) && !pieces.some((x) => x.name && x.name === w.name));
  const again = tryNumber(file, e) > 0, link = <Link to={() => jump(prev.n)}>step {prev.n}</Link>;
  return <>
    {fresh.length ? <p>Against {link}, the call before: <span className="font-semibold">{plural(fresh.length, "piece")} new or changed</span>, {size(chars(fresh))} of {size(chars(pieces))}.</p>
      : <p className="font-medium">Nothing is new. {again ? "This try was sent exactly what the refused one was sent" : "It was sent exactly what the call before was sent"} ({link}){again ? ", with no word of why that one was refused." : "."}</p>}
    {fresh.length > 0 && <div className="rounded-sm border">{fresh.map((x, i) => isTurn(x) ? <Turn key={`${e.n}/${i}`} x={x} file={file} /> : <Part key={`${e.n}/${i}`} x={x} biggest={Math.max(...pieces.map((y) => y.text.length))} p={p} changes />)}</div>}
    {gone.length > 0 && <Section name="No longer sent"><p>{gone.map((x) => (x.name ? partName(x.name) : x.thinking ? "its own thinking" : "a turn of the last call")).join(", ")}</p></Section>}
    {same.length > 0 && <Fold key={e.n} title={`${plural(same.length, "piece")} repeated, word for word`} aside={size(chars(same))}><ul className="space-y-0.5">{same.map((x, i) => <li key={i} className="flex gap-3"><span className="min-w-0 flex-1 truncate">{x.name ? partName(x.name) : x.thinking ? "Its own thinking" : x.role === "user" ? "A pilot’s message" : "An earlier answer"}</span><span className="text-xs text-muted-foreground">{size(x.text.length)}</span></li>)}</ul></Fold>}
  </>;
}
function Details({ file, e, whole, jump }: { file: FlightFile; e: FlightEvent; whole?: FlightEvent; jump: (n: number) => void }) {
  const d = e.data, u = d.usage, secs = e.isModelCall ? took(file, e) : null, all = e.isModelCall ? tries(file, e) : [];
  const first = d.firstWordAt && secs !== null ? secs - (+new Date(e.at) - +new Date(d.firstWordAt)) / 1000 : null;
  const row = (k: string, v: ReactNode) => v !== undefined && v !== null && v !== "" && <><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 break-words">{v}</dd></>;
  return <>
    <dl className="grid grid-cols-[150px_minmax(0,1fr)] gap-y-1.5">
      {row("Recorded", `${day(e.at)}, ${clock(e.at, true)}`)}{row("Package", ["package designer", "code checks", "package quality gate", "quality gate report"].includes(e.step) && e.attempt)}{row("Turn", e.turnIndex || null)}
      {e.isModelCall && <>{row("Tries", all.map((x, i) => <span key={x.n} className="me-3">{x.n === e.n ? <b className="font-semibold">{ord(i)}, {x.data.outcome}</b> : <Link to={() => jump(x.n)}>{ord(i)}, {x.data.outcome}</Link>}</span>))}
        {row("How long", secs === null ? "Not known: the record gives this step and the one before it the same time" : `about ${lasts(secs)}, counted from the step it waited for`)}{row("First word", first !== null && `after ${lasts(first)}`)}{row("Why it stopped", d.stopReason && (d.stopReason === "end_turn" ? "it had finished" : sentence(d.stopReason)))}
        {u && <>{row("Tokens sent", num(u.input + u.cacheRead + u.cacheWrite))}{row("· read from the cache", num(u.cacheRead))}{row("· written to the cache", num(u.cacheWrite))}{row("· neither", num(u.input))}{row("Tokens that came back", num(u.output))}</>}{row("Anthropic’s request ID", d.requestId)}</>}
      {row("Key in the record", e.key)}
    </dl>
    {(d.stamp?.producedWith ?? d.producedWith) && <Section name="Versions it was made with"><dl className="grid grid-cols-[230px_minmax(0,1fr)] gap-y-1">{Object.entries(d.stamp?.producedWith ?? d.producedWith).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{partName(k)}</dt><dd className="min-w-0 truncate" title={String(v)}>{/\|/.test(String(v)) ? "from this flight" : String(v)}</dd></div>)}</dl></Section>}
    <Fold key={e.n} title={<span className="text-muted-foreground">The whole step as recorded (JSON)</span>}><Raw text={JSON.stringify(whole ?? e, null, 2)} /></Fold>
  </>;
}
