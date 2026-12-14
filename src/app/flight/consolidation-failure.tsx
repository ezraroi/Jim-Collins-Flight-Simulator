"use client";
import { useState, type ReactNode } from "react";
import { WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import { standsAndRetry } from "@/mechanics/thread-stands";
import { ConsolidationView } from "./consolidation-view";
import { WaitForChange } from "./wait-for-change";

// IF-35, IF-36
export function ToDebrief() {
  return (
    <form method="post" action="/flight/consolidation/to-debrief" className="flex justify-end">
      <Button type="submit" size="lg" className="rounded-xl">
        {WORDS["consolidation.to-debrief"]}
      </Button>
    </form>
  );
}

function Unwritten({ word, children }: { word: "consolidation.failed" | "consolidation.cannot"; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <h3 className="text-sm font-semibold">{WORDS["consolidation.title"]}</h3>
      <p role="alert" className="text-lg">
        {WORDS[word]}
      </p>
      <div className="flex justify-end gap-2">{children}</div>
    </div>
  );
}

// IF-36
export function ConsolidationFailed({ nextRetry }: { nextRetry: number }) {
  const [tried, setTried] = useState(false);
  if (tried)
    return (
      <ConsolidationView view={null}>
        <WaitForChange
          stands="begun"
          awaiting="ended"
          consolidation={standsAndRetry({ stands: "failed", nextRetry })}
        />
      </ConsolidationView>
    );
  return (
    <Unwritten word="consolidation.failed">
      <Button
        variant="outline"
        size="lg"
        className="rounded-xl"
        onClick={() => {
          setTried(true);
          void fetch("/flight/consolidation/try-again", { method: "POST" });
        }}
      >
        {WORDS["failure.try-again"]}
      </Button>
      <ToDebrief />
    </Unwritten>
  );
}

// IF-36
export function ConsolidationCannot() {
  return (
    <Unwritten word="consolidation.cannot">
      <ToDebrief />
    </Unwritten>
  );
}
