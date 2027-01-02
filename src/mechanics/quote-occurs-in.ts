const collapseSpaces = (s: string) => s.replace(/\s+/g, " ").trim();

export interface Span {
  start: number;
  end: number;
}

const literal = (words: string) => words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// #202, *One reading*
export function quoteSpans(source: string, quote: string): Span[] {
  if (!quoteOccursIn(source, quote)) return [];
  const words = collapseSpaces(quote).split(" ").map(literal).join("\\s+");
  return [...source.matchAll(new RegExp(words, "g"))].map((m) => ({ start: m.index, end: m.index + m[0].length }));
}

// EV-03; CO-06, CO-07; SA-03, SA-05; GC-01; #150
export function quoteOccursIn(
  source: string,
  quote: string,
  normalize: (s: string) => string = collapseSpaces,
): boolean {
  const words = normalize(quote);
  return words !== "" && normalize(source).includes(words);
}
