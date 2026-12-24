"use client";
import type { PaidBy } from "@/authored/flight-record.schema";
import type { WordId } from "@/authored/interface-words";
import { useWords } from "./language";

const WORDS: Record<PaidBy, WordId> = {
  api: "entry.paid-by-api",
  subscription: "entry.paid-by-subscription",
};

// IF-39
export function PaidByLine({ paidBy }: { paidBy: PaidBy }) {
  const { words } = useWords();
  return <p className="text-xs text-muted-foreground">{words[WORDS[paidBy]]}</p>;
}
