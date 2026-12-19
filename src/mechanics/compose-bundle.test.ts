import { describe, expect, test } from "vitest";
import { loadCollins } from "./collins";
import { loadAuthoredTexts } from "./authored-texts";
import { composeBundle, drawableConcepts, groundingPolicyVersionOf } from "./compose-bundle";

const MAX_CHARACTERS = 120_000;

const collins = loadCollins();
const GROUNDING_POLICY_VERSION = groundingPolicyVersionOf(loadAuthoredTexts());
const cases = drawableConcepts(collins).flatMap((concept) =>
  ["a", "b", "c"].map((seed) => ({ name: concept.name, id: concept.id, seed })),
);
const outputConcepts = collins.list({ type: "Concept" }).filter((c) => c.direction === "Output");

describe("a bundle composes for every drawable concept, three seeds each, within the composition rules", () => {
  test("the copy holds drawable concepts (CG-02)", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  describe.each(cases)("$name, seed $seed", ({ id, seed }) => {
    const bundle = composeBundle(collins, GROUNDING_POLICY_VERSION, id, seed);

    test("the same inputs give the same bundle (SC §11.4)", () => {
      expect(JSON.stringify(composeBundle(collins, GROUNDING_POLICY_VERSION, id, seed))).toBe(JSON.stringify(bundle));
    });

    test(`the bundle holds at most ${String(MAX_CHARACTERS)} characters (CG-08)`, () => {
      const size = bundle.entries.reduce((sum, e) => sum + e.sections.reduce((s, x) => s + x.text.length, 0), 0);
      expect(size).toBeLessThanOrEqual(MAX_CHARACTERS);
    });

    test("the bundle holds no article (CG-08)", () => {
      expect(bundle.entries.filter((e) => e.nodeType === "Article")).toEqual([]);
    });

    test("every section the bundle holds is source text or a generated report, so none is not classified (CG-08; MVP §6)", () => {
      const kinds = bundle.entries.flatMap((e) => e.sections.map((s) => s.kind));
      expect(kinds.filter((k) => k !== "source text" && k !== "generated report")).toEqual([]);
    });

    test("the bundle holds two to four cases (CG-06)", () => {
      const count = bundle.entries.filter((e) => e.nodeType === "Case Study").length;
      expect(count).toBeGreaterThanOrEqual(2);
      expect(count).toBeLessThanOrEqual(4);
    });
  });
});

describe("the bundle names the version the Collins grounding policy states (SC §5.4)", () => {
  test("an edited Version line is the version the bundle names", () => {
    const texts = new Map(loadAuthoredTexts());
    const policy = texts.get("collins-grounding-policy.md") ?? "";
    texts.set("collins-grounding-policy.md", policy.replace(/^\*\*Version:\*\* [0-9.]+/m, "**Version:** 9.9"));
    const [first] = cases;
    const bundle = composeBundle(collins, groundingPolicyVersionOf(texts), first?.id ?? "", "v");
    expect(bundle.producedWith.collinsGroundingPolicy).toBe("9.9");
  });
});

describe("no Output concept composes a bundle (CG-02)", () => {
  test("the copy holds Output concepts", () => {
    expect(outputConcepts.length).toBeGreaterThan(0);
  });

  test.each(outputConcepts.map((c) => ({ name: c.name, id: c.id })))("$name", ({ id }) => {
    expect(() => composeBundle(collins, GROUNDING_POLICY_VERSION, id, "a")).toThrow();
  });
});
