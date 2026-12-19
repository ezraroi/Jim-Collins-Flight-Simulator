"use client";
import { useWords } from "../language";

export function Ended() {
  const { words } = useWords();
  return (
    <div role="separator" aria-label={words["end.divider"]} className="flex items-center gap-4 text-muted-foreground">
      <span aria-hidden className="h-px flex-1 bg-border" />
      <span className="text-sm font-semibold">{words["end.divider"]}</span>
      <span aria-hidden className="h-px flex-1 bg-border" />
    </div>
  );
}
