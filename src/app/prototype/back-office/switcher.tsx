"use client";
// PROTOTYPE — throwaway.
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { VariantA } from "./variant-a";
import { VariantB } from "./variant-b";
import { VariantC } from "./variant-c";

const VARIANTS = [
  { key: "A", name: "The conversation", View: VariantA },
  { key: "B", name: "Three panes", View: VariantB },
  { key: "C", name: "The map", View: VariantC },
];
export function Prototype() {
  const router = useRouter();
  const key = useSearchParams().get("variant") ?? "A";
  const at = Math.max(0, VARIANTS.findIndex((v) => v.key === key));
  const { View, name } = VARIANTS[at]!;
  const go = (by: number) => router.replace(`?variant=${VARIANTS[(at + by + VARIANTS.length) % VARIANTS.length]!.key}`);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.target instanceof HTMLElement && e.target.closest("input,textarea,select,[contenteditable]"))) return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <>
      <View key={key} />
      <div className="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-3 rounded-full bg-black px-4 py-2 text-sm text-white shadow-lg">
        <button type="button" aria-label="Previous variant" onClick={() => go(-1)}>←</button>
        <span>{VARIANTS[at]!.key} — {name}</span>
        <button type="button" aria-label="Next variant" onClick={() => go(1)}>→</button>
      </div>
    </>
  );
}
