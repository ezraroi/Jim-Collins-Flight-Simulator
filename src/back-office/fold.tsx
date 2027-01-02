"use client";

import { useState, type ReactNode } from "react";

// #203
export function Fold({ summary, open, children }: { summary: string; open: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(open);
  const [wasOpen, setWasOpen] = useState(open);
  // #206
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setShown(true);
  }
  return (
    <details
      open={shown}
      onToggle={(event) => {
        setShown(event.currentTarget.open);
      }}
      className="border-t border-border pt-3"
    >
      <summary className="cursor-pointer font-semibold">{summary}</summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}
