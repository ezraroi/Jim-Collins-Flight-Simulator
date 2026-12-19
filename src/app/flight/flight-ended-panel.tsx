"use client";
import type { ReactNode } from "react";

// IF-15
import { useWords } from "../language";

export function FlightEndedPanel({ children }: { children: ReactNode }) {
  const { words } = useWords();
  return (
    <div className="fixed inset-0 z-20 flex items-start justify-center overflow-y-auto bg-foreground/20 px-4 py-[5vh] backdrop-blur-md">
      <section
        aria-labelledby="debrief-heading"
        className="w-full max-w-3xl rounded-overlay bg-overlay p-8 shadow-lg ring-1 ring-border"
      >
        <h2
          id="debrief-heading"
          className="mb-6 w-fit rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground"
        >
          {words["end.divider"]}
        </h2>
        {children}
      </section>
    </div>
  );
}
