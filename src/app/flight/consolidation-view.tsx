"use client";
import type { ReactNode } from "react";
import type { CollinsTextView, ConsolidationPilotView } from "@/mechanics/consolidation";
import { useWords } from "../language";
import { CollinsHeading, CollinsMarkdown } from "./collins-markdown";
import { PulsingDots } from "./pulsing-dots";
import { Quote } from "./quote";

// IF-34
function CollinsText({ text, children }: { text: CollinsTextView; children: ReactNode }) {
  const { words } = useWords();
  return (
    <details aria-label={text.name}>
      <summary className="cursor-pointer">{children}</summary>
      <div lang="en" dir="ltr" className="mt-4">
        {text.sections.map((section, i) => (
          <div key={i} className={`flex flex-col gap-1.5 ${section.text === "" ? "pb-1.5" : "pb-5"}`}>
            {section.heading === null ? null : (
              <p className={`font-semibold ${section.heading.main ? "text-base" : "text-sm"}`}>
                <CollinsHeading text={section.heading.text} />
              </p>
            )}
            {section.text === "" ? null : <CollinsMarkdown text={section.text} />}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{words["collins-text.note"]}</p>
    </details>
  );
}

// IF-33
function Outline({ lines }: { lines: readonly string[] }) {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      {lines.map((line, i) => (
        <span key={i} className={`animate-pulse rounded-full bg-current/15 motion-reduce:animate-none ${line}`} />
      ))}
    </div>
  );
}

// IF-33, IF-34, IF-37
export function ConsolidationView({ view, children }: { view: ConsolidationPilotView | null; children?: ReactNode }) {
  const { words } = useWords();
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="consolidation-title" className="on-hero flex flex-col gap-4 rounded-3xl p-7 shadow-lg">
        <h3 id="consolidation-title" className="text-xs font-semibold text-muted-foreground">
          {words["consolidation.title"]}
        </h3>
        {view === null ? (
          <Outline lines={["mb-2 h-8 w-3/5", "h-4 w-full", "h-4 w-11/12", "h-4 w-2/3"]} />
        ) : (
          <>
            <CollinsText text={view.concept}>
              <h4 lang="en" dir="ltr" className="inline text-2xl leading-snug font-semibold sm:text-3xl">
                {view.concept.name}
              </h4>
            </CollinsText>
            <p className="leading-relaxed">{view.meaning}</p>
          </>
        )}
      </section>
      {view === null ? (
        <>
          <div className="rounded-2xl bg-card p-6 shadow-sm">
            <Outline lines={["h-4 w-1/3", "h-4 w-full", "h-4 w-4/5"]} />
          </div>
          <div className="flex flex-col gap-4 py-4">
            <p role="status" className="text-center text-lg font-semibold">
              {words["consolidation.writing"]}
            </p>
            <PulsingDots />
          </div>
        </>
      ) : (
        <>
          {view.appearances.map((a, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-2xl bg-card p-6 shadow-sm">
              <p className="leading-relaxed">{a.part}</p>
              <p className="leading-relaxed">{a.statement}</p>
              {a.quotes.map((quote, k) => (
                <Quote key={k} text={quote} />
              ))}
            </div>
          ))}
          {view.modelledOn === null && view.cases.length === 0 ? null : (
            <div className="flex flex-col gap-3 rounded-2xl bg-card p-6 shadow-sm">
              {view.modelledOn === null ? null : <p className="leading-relaxed">{view.modelledOn}</p>}
              {view.cases.map((c, i) => (
                <CollinsText key={i} text={c}>
                  <span lang="en" dir="ltr" className="leading-relaxed font-semibold">
                    {c.name}
                  </span>
                </CollinsText>
              ))}
            </div>
          )}
          {view.contrasts.map((c, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-2xl bg-card p-6 shadow-sm">
              <p className="leading-relaxed">{c.conceptNamed}</p>
              <p className="leading-relaxed">{c.statement}</p>
            </div>
          ))}
        </>
      )}
      {children}
    </div>
  );
}
