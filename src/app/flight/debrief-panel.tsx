"use client";
import { useEffect, useRef, useState } from "react";
import { Capability } from "@/authored/flight-package.schema";
import { AIM_MEANING_WORDS, AIM_WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import type { CollinsName } from "@/mechanics/collins-names";
import type { ConsolidationPilotView } from "@/mechanics/consolidation";
import type { DebriefView } from "@/mechanics/debrief";
import type { DisputesView } from "@/mechanics/dispute";
import type { PilotView } from "@/mechanics/evaluation-report-checks";
import { standsAndRetry } from "@/mechanics/thread-stands";
import { useWords } from "../language";
import { ConsolidationView } from "./consolidation-view";
import { TalkAbout, TalkProvider, Threads } from "./dispute-thread";
import { ExperienceFeedback, type ExperienceFeedbackView } from "./experience-feedback";
import { FlightEndedPanel } from "./flight-ended-panel";
import { PulsingDots } from "./pulsing-dots";
import { Quote } from "./quote";
import { WaitForChange } from "./wait-for-change";

function Done() {
  const { words } = useWords();
  return (
    <form method="post" action="/flight/debrief/done" className="flex justify-end">
      <Button type="submit" size="lg" className="rounded-xl">
        {words["debrief.done"]}
      </Button>
    </form>
  );
}

function Talk(props: Parameters<typeof TalkAbout>[0] & { talk: boolean }) {
  const { talk, ...rest } = props;
  return talk ? <TalkAbout {...rest} /> : null;
}

function Report({ view, talk }: { view: PilotView; talk: boolean }) {
  const { words } = useWords();
  const { criteria } = view;
  const aim = AIM_WORDS[Capability.parse(criteria.aim)];
  return (
    <>
      <div className="rounded-3xl bg-card p-7 shadow-lg">
        <p className="text-xl leading-snug font-semibold">{view.debrief.firstLayer}</p>
      </div>
      {view.judgments.map((j) => (
        <div key={j.id} className="flex flex-col gap-3 rounded-2xl bg-card p-6 shadow-sm">
          <p className="leading-relaxed">
            <span className="me-1.5 font-semibold">
              {words[j.kind === "direct" ? "judgment.direct" : "judgment.contestable"]}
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
          {words["debrief.judged-against"]}
        </h3>
        <dl className="mt-4 grid gap-4 text-sm leading-relaxed">
          <div>
            <dt className="text-xs font-semibold text-muted-foreground">{words["debrief.aim"]}</dt>
            <dd className="mt-1">{words[aim]}</dd>
            <dd className="text-muted-foreground">{words[AIM_MEANING_WORDS[aim]]}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted-foreground">{words["debrief.evidence-of-arrival"]}</dt>
            {criteria.evidenceOfArrival.map((item, i) => (
              <dd key={i} className="mt-1">
                {item}
              </dd>
            ))}
          </div>
          {criteria.attractiveFailuresFallenInto.length === 0 ? null : (
            <div>
              <dt className="text-xs font-semibold text-muted-foreground">{words["debrief.attractive-failures"]}</dt>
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
        <summary className="cursor-pointer text-sm font-semibold text-primary">{words["debrief.more-detail"]}</summary>
        <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{view.debrief.detail}</p>
      </details>
    </>
  );
}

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
  const { words } = useWords();
  const corrected = disputes?.corrected;
  const current = corrected?.view ?? view;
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
          {words["debrief.corrected"]}
        </p>
      )}
      {disputes === undefined ? (
        <Report view={view} talk={false} />
      ) : (
        <TalkProvider disputes={disputes} names={names} judgments={current.judgments}>
          <Report view={current} talk />
        </TalkProvider>
      )}
      {corrected === undefined ? null : (
        <details className="rounded-2xl bg-card p-6 shadow-sm">
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            {words["debrief.see-original"]}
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

function Failed({ nextRetry }: { nextRetry: number }) {
  const { words } = useWords();
  const [tried, setTried] = useState(false);
  if (tried)
    return (
      <>
        <div className="flex flex-col gap-6 py-16">
          <p role="status" className="text-center text-lg font-semibold">
            {words["debrief.writing"]}
          </p>
          <PulsingDots />
        </div>
        <WaitForChange stands="begun" awaiting="ended" debrief={standsAndRetry({ stands: "failed", nextRetry })} />
      </>
    );
  return (
    <div className="flex flex-col gap-6">
      <p role="alert" className="text-lg">
        {words["debrief.failed"]}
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
          {words["failure.try-again"]}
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
  const { words } = useWords();
  switch (debrief.stands) {
    case "writing":
      return (
        <>
          <div className="flex flex-col gap-6 py-16">
            <p role="status" className="text-center text-lg font-semibold">
              {words["debrief.writing"]}
            </p>
            <PulsingDots />
          </div>
          <WaitForChange stands="begun" awaiting="ended" debrief="writing" />
        </>
      );
    case "failed":
      return <Failed key={debrief.nextRetry} nextRetry={debrief.nextRetry} />;
    case "cannot":
      return (
        <div className="flex flex-col gap-6">
          <p role="alert" className="text-lg">
            {words["debrief.cannot"]}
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
  consolidation,
}: {
  debrief: DebriefView;
  disputes?: DisputesView;
  names: readonly CollinsName[];
  feedback: ExperienceFeedbackView;
  consolidation: ConsolidationPilotView | null;
}) {
  const { words } = useWords();
  const [back, setBack] = useState(false);
  const showing = back && consolidation !== null;
  return (
    <FlightEndedPanel>
      {showing ? (
        <ConsolidationView view={consolidation}>
          <div className="flex justify-end">
            <Button
              size="lg"
              className="rounded-xl"
              onClick={() => {
                setBack(false);
              }}
            >
              {words["consolidation.to-debrief"]}
            </Button>
          </div>
        </ConsolidationView>
      ) : null}
      <div hidden={showing} className="flex flex-col gap-5">
        {consolidation === null ? null : (
          <div>
            <Button
              variant="link"
              className="px-0"
              onClick={() => {
                setBack(true);
              }}
            >
              {words["consolidation.back"]}
            </Button>
          </div>
        )}
        <Content debrief={debrief} disputes={disputes} names={names} feedback={feedback} />
      </div>
    </FlightEndedPanel>
  );
}
