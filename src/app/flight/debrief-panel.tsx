"use client";
// IF-15 to IF-19, IF-27, IF-28, IF-11, IF-32; MVP §8; #85, look E: the debrief as a panel on its own surface over the blurred, read-only conversation
import { useEffect, useRef, useState } from "react";
import { Capability } from "@/authored/flight-package.schema";
import { AIM_WORDS, WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import type { DebriefView } from "@/mechanics/debrief";
import type { PilotView } from "@/mechanics/evaluation-report-checks";
import { ExperienceFeedback, type ExperienceFeedbackView } from "./experience-feedback";
import { WaitForChange } from "./wait-for-change";

// IF-18; §1.1: the aim in its own word, never the value the report stores
const aimOnScreen = (aim: string): string => WORDS[AIM_WORDS[Capability.parse(aim)]];

function Quote({ text }: { text: string }) {
  return (
    <blockquote className="border-l-2 border-border pl-4 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
      {text}
    </blockquote>
  );
}

// IF-19
function Done() {
  return (
    <form method="post" action="/flight/debrief/done" className="flex justify-end">
      <Button type="submit" size="lg" className="rounded-xl">
        {WORDS["debrief.done"]}
      </Button>
    </form>
  );
}

// IF-18: what `pilotView` returns, in its order, and nothing else of the report
function Debrief({ view, feedback }: { view: PilotView; feedback: ExperienceFeedbackView }) {
  const recorded = useRef(false);
  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    void fetch("/flight/debrief/shown", { method: "POST" });
  });
  const { criteria } = view;
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-3xl bg-card p-7 shadow-lg">
        <p className="text-xl leading-snug font-semibold">{view.debrief.firstLayer}</p>
      </div>
      {view.judgments.map((j) => (
        <div key={j.id} className="flex flex-col gap-3 rounded-2xl bg-card p-6 shadow-sm">
          <p className="leading-relaxed">
            <span className="me-1.5 font-semibold">
              {WORDS[j.kind === "direct" ? "judgment.direct" : "judgment.contestable"]}
            </span>
            {j.claim}
          </p>
          {j.rationale === undefined ? null : (
            <p className="text-sm leading-relaxed text-muted-foreground">{j.rationale}</p>
          )}
          {j.quotes.map((quote, i) => (
            <Quote key={i} text={quote} />
          ))}
        </div>
      ))}
      <div className="rounded-2xl bg-card p-6 shadow-sm">
        <p className="leading-relaxed">{view.route}</p>
      </div>
      <section aria-labelledby="judged-against" className="rounded-2xl bg-card p-6 shadow-sm">
        <h3 id="judged-against" className="text-sm font-semibold">
          {WORDS["debrief.judged-against"]}
        </h3>
        <dl className="mt-4 grid gap-4 text-sm leading-relaxed">
          <div>
            <dt className="text-xs font-semibold text-muted-foreground">{WORDS["debrief.aim"]}</dt>
            <dd className="mt-1">{aimOnScreen(criteria.aim)}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted-foreground">{WORDS["debrief.evidence-of-arrival"]}</dt>
            {criteria.evidenceOfArrival.map((item, i) => (
              <dd key={i} className="mt-1">
                {item}
              </dd>
            ))}
          </div>
          {criteria.attractiveFailuresFallenInto.length === 0 ? null : (
            <div>
              <dt className="text-xs font-semibold text-muted-foreground">{WORDS["debrief.attractive-failures"]}</dt>
              {criteria.attractiveFailuresFallenInto.map((f, i) => (
                <dd key={i} className="mt-1 flex flex-col gap-2">
                  {f.statement}
                  <Quote text={f.quote} />
                </dd>
              ))}
            </div>
          )}
        </dl>
      </section>
      <details className="rounded-2xl bg-card p-6 shadow-sm">
        <summary className="cursor-pointer text-sm font-semibold text-primary">{WORDS["debrief.more-detail"]}</summary>
        <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{view.debrief.detail}</p>
      </details>
      <ExperienceFeedback {...feedback} />
      <Done />
    </div>
  );
}

// IF-17: try again writes no event; the panel waits again until the record changes
function Failed() {
  const [tried, setTried] = useState(false);
  if (tried)
    return (
      <>
        <p role="status" className="py-16 text-center text-lg font-semibold">
          {WORDS["debrief.writing"]}
        </p>
        <WaitForChange stands="begun" awaiting="ended" debrief="failed" />
      </>
    );
  return (
    <div className="flex flex-col gap-6">
      <p role="alert" className="text-lg">
        {WORDS["debrief.failed"]}
      </p>
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          size="lg"
          className="rounded-xl"
          onClick={() => {
            setTried(true);
            void fetch("/flight/debrief/try-again", { method: "POST" });
          }}
        >
          {WORDS["failure.try-again"]}
        </Button>
        <Done />
      </div>
    </div>
  );
}

function Content({ debrief, feedback }: { debrief: DebriefView; feedback: ExperienceFeedbackView }) {
  switch (debrief.stands) {
    case "writing":
      return (
        <>
          <p role="status" className="py-16 text-center text-lg font-semibold">
            {WORDS["debrief.writing"]}
          </p>
          <WaitForChange stands="begun" awaiting="ended" debrief="writing" />
        </>
      );
    case "failed":
      return <Failed />;
    case "cannot":
      return (
        <div className="flex flex-col gap-6">
          <p role="alert" className="text-lg">
            {WORDS["debrief.cannot"]}
          </p>
          <Done />
        </div>
      );
    case "shown":
      return <Debrief view={debrief.view} feedback={feedback} />;
  }
}

export function DebriefPanel({ debrief, feedback }: { debrief: DebriefView; feedback: ExperienceFeedbackView }) {
  return (
    <div className="fixed inset-0 z-20 flex items-start justify-center overflow-y-auto bg-foreground/20 px-4 py-[5vh] backdrop-blur-md">
      <section
        aria-labelledby="debrief-heading"
        className="w-full max-w-3xl rounded-overlay bg-overlay p-8 shadow-lg ring-1 ring-border"
      >
        <h2 id="debrief-heading" className="mb-6 text-xs font-semibold text-muted-foreground">
          {WORDS["end.divider"]}
        </h2>
        <Content debrief={debrief} feedback={feedback} />
      </section>
    </div>
  );
}
