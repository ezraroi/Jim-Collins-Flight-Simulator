import type { NodeType, Section, SectionKind } from "./collins.schema";

export type SectionWithoutKind = Omit<Section, "kind">;

const plain = (heading: string) =>
  heading
    .replace(/[*_]/g, "")
    .replace(/^\d+\.\s*/, "")
    .trim()
    .toLowerCase();

const isExcerpt = (s: SectionWithoutKind) => s.heading !== null && plain(s.heading).startsWith("excerpts from");

/** MVP §6 */
export function classify(type: NodeType, sections: SectionWithoutKind[]): Section[] {
  let inExcerpt = false;
  let inArticle = false;
  return sections.map((s) => {
    const name = s.heading === null ? null : plain(s.heading);
    let kind: SectionKind;
    if (type === "Case Study" || type === "Stage") kind = "generated report";
    else if (type === "Tool") kind = "source text";
    else if (type === "Concept") {
      if (isExcerpt(s)) inExcerpt = true;
      kind = inExcerpt ? "source text" : "generated report";
    } else {
      if (name === "article") inArticle = true;
      kind = inArticle ? "source text" : name === "concepts" ? "generated report" : "not classified";
    }
    return { ...s, kind };
  });
}

/** #162 */
export function headingsAfterExcerpt(type: NodeType, sections: SectionWithoutKind[]): string[] {
  const excerpt = type === "Concept" ? sections.findIndex(isExcerpt) : -1;
  return excerpt === -1 ? [] : sections.slice(excerpt + 1).flatMap((s) => s.heading ?? []);
}
