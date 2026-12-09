// §1.1; DC-22; EV-21; #117
const RULE_PREFIXES = ["SG", "EV", "DC", "RB", "VP", "CG", "RC", "GC", "SA", "PS", "IF"];

const word = (pattern: string) => new RegExp(`(?<![\\p{L}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{N}_])`, "giu");

const escaped = (id: string) => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const RULE_ID = `(?:${RULE_PREFIXES.join("|")})-\\p{N}+`;

export function idsIn(text: string, defined: Iterable<string>): string[] {
  const ids = [...new Set(defined)].filter((id) => id.trim() !== "").map(escaped);
  const pattern = word([RULE_ID, ...ids].join("|"));
  return [...text.matchAll(pattern)].map((m) => m[0]);
}

export function idsOnThePilotScreen(
  rule: "DC-22" | "EV-21",
  texts: readonly (readonly [where: string, text: string | undefined])[],
  defined: Iterable<string>,
): string[] {
  const ids = [...defined];
  return texts.flatMap(([where, text]) => {
    const found = text === undefined ? [] : idsIn(text, ids);
    return found.length === 0
      ? []
      : [`${rule}: ${where} names ${found.map((f) => `"${f}"`).join(", ")}; say what each names, in plain words`];
  });
}
