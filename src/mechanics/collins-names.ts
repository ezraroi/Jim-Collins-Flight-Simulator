// IF-22; CG-27; PC §8.1: `dispute.collins-pick` matches the names the pilot types and nothing else, and never judges that a concept applies
import type { Collins } from "./collins";

export interface CollinsName {
  nodeId: string;
  name: string;
}

// IF-22: the names of every node in the product's copy of the Collins graph, in the order of their names
export const collinsNames = (collins: Collins): CollinsName[] =>
  collins
    .list()
    .map((n) => ({ nodeId: n.id, name: n.name }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.nodeId.localeCompare(b.nodeId));

// IF-22: a name matches when it holds what the pilot typed
export function namesMatching(names: readonly CollinsName[], typed: string): CollinsName[] {
  const wanted = typed.trim().toLowerCase();
  return wanted === "" ? [] : names.filter((n) => n.name.toLowerCase().includes(wanted));
}
