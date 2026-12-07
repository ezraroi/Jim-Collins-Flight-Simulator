"use client";
// IF-15 to IF-28, IF-11, IF-32; MVP §8; #85, look E: the debrief as a panel on its own surface over the blurred, read-only conversation
import { useEffect, useRef, useState } from "react";
import { Capability } from "@/authored/flight-package.schema";
import { AIM_WORDS, WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import type { CollinsName } from "@/mechanics/collins-names";
import type { DebriefView } from "@/mechanics/debrief";
import type { DisputesView } from "@/mechanics/dispute";
import type { PilotView } from "@/mechanics/evaluation-report-checks";
import { TalkAbout, TalkProvider, Threads } from "./dispute-thread";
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

// IF-20: a conversation's control, only on the report that stands
function Talk(props: Parameters<typeof TalkAbout>[0] & { talk: boolean }) {
  const { talk, ...rest } = props;
  return talk ? <TalkAbout {...rest} /> : null;
}

// IF-18: what `pilotView` returns, in its order, and nothing else of the report; IF-20, IF-24: each conversation under what it is about
function Report({ view, talk }: { view: PilotView; talk: boolean }) {
  const { criteria } = view;
  return (
    <>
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
          <Talk talk={talk} place={`judgment ${j.id}`} target={{ kind: "judgment", judgmentId: j.id }} />
          {talk ? <Threads about={{ kind: "judgment", judgmentId: j.id }} /> : null}
        </div>
      ))}
      <Talk
        talk={talk}
        place="missed"
        target={{ kind: "debrief", about: "omission" }}
        word="dispute.talk-about-missed"
      />
      {talk ? <Threads about={{ kind: "debrief", about: "omission" }} /> : null}
      <div className="rounded-2xl bg-card p-6 shadow-sm">
        <p className="leading-relaxed">{view.route}</p>
        <Talk talk={talk} place="route" target={{ kind: "debrief", about: "classification" }} />
        {talk ? <Threads about={{ kind: "debrief", about: "classification" }} /> : null}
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
        <Talk talk={talk} place="judged-against" target={{ kind: "debrief", about: "standard" }} />
        {talk ? <Threads about={{ kind: "debrief", about: "standard" }} /> : null}
      </section>
      <details className="rounded-2xl bg-card p-6 shadow-sm">
        <summary className="cursor-pointer text-sm font-semibold text-primary">{WORDS["debrief.more-detail"]}</summary>
        <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{view.debrief.detail}</p>
      </details>
    </>
  );
}

// IF-18: the corrected report stands in the original's place, which stays a tap away; each showing is recorded once shown
function Debrief({
  view,
  disputes,
  names,
  feedback,
}: {
  view: PilotView;
  disputes: DisputesView | undefined;
  names: readonly CollinsName[];
  feedback: ExperienceFeedbackView;
}) {
  const corrected = disputes?.corrected;
  const recorded = useRef<string | null>(null);
  useEffect(() => {
    const shown = corrected?.feedbackId ?? "";
    if (recorded.current === shown) return;
    recorded.current = shown;
    void fetch(corrected === undefined ? "/flight/debrief/shown" : "/flight/dispute/corrected-shown", {
      method: "POST",
    });
  });
  return (
    <div className="flex flex-col gap-5">
      {corrected === undefined ? null : (
        <p role="note" className="text-sm font-semibold text-primary">
          {WORDS["debrief.corrected"]}
        </p>
      )}
      {disputes === undefined ? (
        <Report view={view} talk={false} />
      ) : (
        <TalkProvider disputes={disputes} names={names}>
          <Report view={corrected?.view ?? view} talk />
        </TalkProvider>
      )}
      {corrected === undefined ? null : (
        <details className="rounded-2xl bg-card p-6 shadow-sm">
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            {WORDS["debrief.see-original"]}
          </summary>
          <div className="mt-4 flex flex-col gap-5">
            <Report view={view} talk={false} />
          </div>
        </details>
      )}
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

function Content({
  debrief,
  disputes,
  names,
  feedback,
}: {
  debrief: DebriefView;
  disputes: DisputesView | undefined;
  names: readonly CollinsName[];
  feedback: ExperienceFeedbackView;
}) {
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
      return <Debrief view={debrief.view} disputes={disputes} names={names} feedback={feedback} />;
  }
}

export function DebriefPanel({
  debrief,
  disputes,
  names,
  feedback,
}: {
  debrief: DebriefView;
  disputes?: DisputesView;
  names: readonly CollinsName[];
  feedback: ExperienceFeedbackView;
}) {
  return (
    <div className="fixed inset-0 z-20 flex items-start justify-center overflow-y-auto bg-foreground/20 px-4 py-[5vh] backdrop-blur-md">
      <section
        aria-labelledby="debrief-heading"
        className="w-full max-w-3xl rounded-overlay bg-overlay p-8 shadow-lg ring-1 ring-border"
      >
        <h2 id="debrief-heading" className="mb-6 text-xs font-semibold text-muted-foreground">
          {WORDS["end.divider"]}
        </h2>
        <Content debrief={debrief} disputes={disputes} names={names} feedback={feedback} />
      </section>
    </div>
  );
}
