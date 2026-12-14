import type { ReactNode } from "react";
import { WORDS } from "@/authored/interface-words";
import type { ConsolidationPilotView } from "@/mechanics/consolidation";
import { PulsingDots } from "./pulsing-dots";
import { Quote } from "./quote";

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
            <h4 className="text-xl leading-snug font-semibold">{view.conceptName}</h4>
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
          {view.modelledOn === null ? null : (
            <div className="rounded-2xl bg-card p-6 shadow-sm">
              <p className="leading-relaxed">{view.modelledOn}</p>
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
