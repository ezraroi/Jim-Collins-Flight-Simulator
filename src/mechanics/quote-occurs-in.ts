export const collapseSpaces = (s: string) => s.replace(/\s+/g, " ").trim();

// EV-03; CO-06, CO-07; SA-03, SA-05; GC-01; #150
export function quoteOccursIn(
  source: string,
  quote: string,
  normalize: (s: string) => string = collapseSpaces,
): boolean {
  const words = normalize(quote);
  return words !== "" && normalize(source).includes(words);
}
