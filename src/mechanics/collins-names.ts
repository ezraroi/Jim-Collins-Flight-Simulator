import type { Collins } from "./collins";

export interface CollinsName {
  nodeId: string;
  name: string;
}

export const collinsNames = (collins: Collins): CollinsName[] =>
  collins
    .list()
    .map((n) => ({ nodeId: n.id, name: n.name }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.nodeId.localeCompare(b.nodeId));

export function namesMatching(names: readonly CollinsName[], typed: string): CollinsName[] {
  const wanted = typed.trim().toLowerCase();
  return wanted === "" ? [] : names.filter((n) => n.name.toLowerCase().includes(wanted));
}
