import type { EntryKey } from "@/mechanics/back-office-reading";

export const idOf = (...names: (string | number)[]) => names.join("-").replaceAll(/[^\p{L}\p{N}]+/gu, "-");

// #202, *The view*
export const entryId = (key: string) => idOf("entry", key);

// #206
export const entryAddress = (flightId: string, key: EntryKey) =>
  `/flights/${flightId}?${new URLSearchParams({ view: "analysis", entry: key }).toString()}#${entryId(key)}`;
