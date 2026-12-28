import { describe, expect, test } from "vitest";
import { classify, headingsAfterExcerpt } from "@/authored/collins-sections";
import { loadCollins } from "./collins";

const section = (heading: string | null, level: number) => ({ heading, level, text: "Text." });
const kinds = (...sections: ReturnType<typeof section>[]) => classify("Concept", sections).map((s) => s.kind);

const nodes = loadCollins().list();

describe("a concept's excerpt runs from its heading to the end of the concept (MVP §6; #162)", () => {
  test.each([
    ["the same", 3],
    ["a higher", 1],
    ["a lower", 4],
  ])("a heading of %s level after the excerpt's is source text", (_, level) => {
    expect(kinds(section("Excerpts from *A Book*", 3), section("STAGE 1", level), section("STAGE 2", level))).toEqual([
      "source text",
      "source text",
      "source text",
    ]);
  });

  test("every section before the excerpt is a generated report", () => {
    expect(
      kinds(
        section(null, 0),
        section("1. **Essence**", 1),
        section("Origins", 3),
        section("Excerpts from *A Book*", 3),
      ),
    ).toEqual(["generated report", "generated report", "generated report", "source text"]);
  });

  test("a concept with no excerpt is all generated report", () => {
    expect(kinds(section(null, 0), section("Essence", 1), section("What It Is NOT", 2))).toEqual([
      "generated report",
      "generated report",
      "generated report",
    ]);
  });
});

describe("the headings after a concept's excerpt are listed (#162)", () => {
  test("only those after it, in order", () => {
    expect(
      headingsAfterExcerpt("Concept", [
        section("Essence", 1),
        section("Excerpts from *A Book*", 3),
        section("STAGE 1", 3),
        section("STAGE 2", 4),
      ]),
    ).toEqual(["STAGE 1", "STAGE 2"]);
  });

  test("none for a concept with no excerpt, or for a node that is not a concept", () => {
    expect(headingsAfterExcerpt("Concept", [section("Essence", 1), section("Origins", 2)])).toEqual([]);
    expect(headingsAfterExcerpt("Article", [section("Excerpts from *A Book*", 3), section("Notes", 3)])).toEqual([]);
  });
});

describe("the product's copy of the Collins graph holds what the classification gives (MVP §6; #162)", () => {
  test("every node's stored kinds", () => {
    const failures = nodes.flatMap((node) =>
      classify(node.type, node.sections).flatMap((s, i) =>
        s.kind === node.sections[i]?.kind ? [] : [`${node.name}: ${s.heading ?? "no heading"} is ${s.kind}`],
      ),
    );
    expect(failures).toEqual([]);
  });

  test("the headings after an excerpt are the five stages of Five Stages of Decline", () => {
    expect(nodes.flatMap((node) => headingsAfterExcerpt(node.type, node.sections).map((h) => [node.name, h]))).toEqual([
      ["Five Stages of Decline", "STAGE 1: HUBRIS BORN OF SUCCESS."],
      ["Five Stages of Decline", "STAGE 2: UNDISCIPLINED PURSUIT OF MORE."],
      ["Five Stages of Decline", "STAGE 3: DENIAL OF RISK AND PERIL."],
      ["Five Stages of Decline", "STAGE 4: GRASPING FOR SALVATION."],
      ["Five Stages of Decline", "STAGE 5: CAPITULATION TO IRRELEVANCE OR DEATH."],
    ]);
  });
});
