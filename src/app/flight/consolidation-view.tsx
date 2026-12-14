import type { ReactNode } from "react";
import { WORDS } from "@/authored/interface-words";
import type { CollinsTextView, ConsolidationPilotView } from "@/mechanics/consolidation";
import { PulsingDots } from "./pulsing-dots";
import { Quote } from "./quote";

// IF-34: the name opens, on the same screen, the text the flight's bundle holds for it, each section under the words for its kind
function CollinsText({ text, children }: { text: CollinsTextView; children: ReactNode }) {
  return (
    <details aria-label={text.name}>
      <summary className="cursor-pointer">{children}</summary>
      <div className="mt-4 flex flex-col gap-5">
        {text.sections.map((section, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <p className="text-xs text-muted-foreground">
              {WORDS[section.kind === "source text" ? "collins-text.source" : "collins-text.generated"]}
            </p>
            {section.heading === null ? null : <p className="text-sm font-semibold">{section.heading}</p>}
            <p className="text-sm leading-relaxed whitespace-pre-line">{section.text}</p>
          </div>
        ))}
      </div>
    </details>
  );
}

// IF-33, IF-34, IF-37
export function ConsolidationView({ view, children }: { view: ConsolidationPilotView | null; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      <h3 className="text-sm font-semibold">{WORDS["consolidation.title"]}</h3>
      {view === null ? (
        <div className="flex flex-col gap-6 py-16">
          <p role="status" className="text-center text-lg font-semibold">
            {WORDS["consolidation.writing"]}
          </p>
          <PulsingDots />
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-3xl bg-card p-7 shadow-lg">
            <CollinsText text={view.concept}>
              <h4 className="inline text-xl leading-snug font-semibold">{view.concept.name}</h4>
            </CollinsText>
            <p className="leading-relaxed">{view.meaning}</p>
          </div>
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
                  <span className="leading-relaxed font-semibold">{c.name}</span>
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
