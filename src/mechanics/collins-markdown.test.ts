import { describe, expect, test } from "vitest";
import { loadCollins } from "./collins";
import { collinsMarkdown, collinsPlainHeading, collinsPlainText, inline } from "./collins-markdown";

const collins = loadCollins();
const SECTIONS = [...collins.list({ type: "Concept" }), ...collins.list({ type: "Case Study" })].flatMap((node) =>
  node.sections.map((section) => ({ where: `${node.name} / ${section.heading ?? "(no heading)"}`, section })),
);

const letters = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "");

// IF-34
const TARGET = String.raw`\((?:[^()\\]|\\.|\((?:[^()\\]|\\.)*\))*\)`;
const IMAGE = new RegExp(String.raw`!\[[^\]]*\]${TARGET}`, "g");
const LINK_TARGET = new RegExp(String.raw`\]${TARGET}`, "g");
const withoutTargets = (text: string) => text.replace(IMAGE, " ").replace(LINK_TARGET, "] ");

// IF-34
const lettersOfTheSource = (text: string) =>
  letters(
    withoutTargets(text)
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/^\s*([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/gm, " "),
  );

const parentheses = (text: string) => text.replace(/[^()]/g, "");

describe("the Collins text a name opens is rendered from its Markdown, and the words do not change (IF-34)", () => {
  test("the product's copy holds concept and case sections to render", () => {
    expect(SECTIONS.length).toBeGreaterThan(1000);
  });

  test("no section of a concept or a case shows a .md file name or any piece of one, a link's target or a raw <br>, in its heading or its text", () => {
    const shown = SECTIONS.map(({ where, section }) => ({
      where,
      text: `${collinsPlainHeading(section.heading ?? "")}\n${collinsPlainText(section.text)}`,
    }));
    expect(shown.filter(({ text }) => /\.md\b/i.test(text)).map((s) => s.where)).toEqual([]);
    expect(shown.filter(({ text }) => text.includes("](")).map((s) => s.where)).toEqual([]);
    expect(shown.filter(({ text }) => /<br/i.test(text)).map((s) => s.where)).toEqual([]);
  });

  test("every section shows the letters and digits its source holds, in order, and no others", () => {
    const changed = SECTIONS.filter(
      ({ section }) => letters(collinsPlainText(section.text)) !== lettersOfTheSource(section.text),
    );
    expect(changed.map((s) => s.where)).toEqual([]);
  });

  test("every section shows the parentheses its source holds outside its links' and images' targets, in order, and no others", () => {
    const changed = SECTIONS.filter(
      ({ section }) => parentheses(collinsPlainText(section.text)) !== parentheses(withoutTargets(section.text)),
    );
    expect(changed.map((s) => s.where)).toEqual([]);
  });

  test("no section shows a Markdown marker the renderer leaves unread: no asterisk, and no table rule", () => {
    const marked = SECTIONS.filter(({ section }) => {
      const text = collinsPlainText(section.text);
      return text.includes("*") || /\|\s*:?-{3,}/.test(text);
    });
    expect(marked.map((s) => s.where)).toEqual([]);
  });
});

describe("each Markdown construct the copy holds, as the pilot reads it (IF-34)", () => {
  test("a link shows its words only, with no file name; a bracket that is no link stays", () => {
    expect(inline("See [Level 5 Leadership](level-5-leadership.md) and [Bill] Gates.")).toEqual([
      { kind: "text", text: "See " },
      { kind: "text", text: "Level 5 Leadership" },
      { kind: "text", text: " and [Bill] Gates." },
    ]);
  });

  test("a link or an image whose target holds parentheses is read whole, and a parenthesis around a link stays", () => {
    expect(inline("See [Wal-Mart](wal-mart-(us).md) now.")).toEqual([
      { kind: "text", text: "See " },
      { kind: "text", text: "Wal-Mart" },
      { kind: "text", text: " now." },
    ]);
    expect(inline("Before ![flywheel](files/fly(wheel).svg) after")).toEqual([{ kind: "text", text: "Before  after" }]);
    expect(inline("(see [GE](general-electric-ge.md)).")).toEqual([
      { kind: "text", text: "(see " },
      { kind: "text", text: "GE" },
      { kind: "text", text: ")." },
    ]);
  });

  test("bold, italics and both, including the copy's runs of three asterisks", () => {
    expect(inline("**Appears in: ***Built to Last*;")).toEqual([
      { kind: "strong", children: [{ kind: "text", text: "Appears in: " }] },
      { kind: "em", children: [{ kind: "text", text: "Built to Last" }] },
      { kind: "text", text: ";" },
    ]);
    expect(inline("**Appears in:*** Turning the Flywheel*")).toEqual([
      { kind: "strong", children: [{ kind: "text", text: "Appears in:" }] },
      { kind: "em", children: [{ kind: "text", text: " Turning the Flywheel" }] },
    ]);
    expect(inline("***BE 2.0***")).toEqual([
      { kind: "strong", children: [{ kind: "em", children: [{ kind: "text", text: "BE 2.0" }] }] },
    ]);
    expect(inline("**[Genius of the AND:](genius-of-the-and.md)**")).toEqual([
      { kind: "strong", children: [{ kind: "text", text: "Genius of the AND:" }] },
    ]);
  });

  test("an escaped character shows as itself, and a raw <br> is a line break", () => {
    expect(inline("(**Grade: \\_\\_\\_\\_**)")).toEqual([
      { kind: "text", text: "(" },
      { kind: "strong", children: [{ kind: "text", text: "Grade: ____" }] },
      { kind: "text", text: ")" },
    ]);
    expect(inline("Misconception   <br> ")).toEqual([
      { kind: "text", text: "Misconception   " },
      { kind: "break" },
      { kind: "text", text: " " },
    ]);
  });

  test("an asterisk no emphasis closes shows nothing", () => {
    expect(inline("**Appears* in:** How the Mighty Fall")).toEqual([
      { kind: "strong", children: [{ kind: "text", text: "Appears in:" }] },
      { kind: "text", text: " How the Mighty Fall" },
    ]);
  });

  test("an image shows nothing, since the copy holds no image file", () => {
    expect(inline("inconsistent.   ![hedgehog-concept](files/hedgehog-concept.svg)")).toEqual([
      { kind: "text", text: "inconsistent.   " },
    ]);
  });

  test("each line of a paragraph keeps its own line; a blank line starts a new paragraph", () => {
    expect(collinsMarkdown("**Name:** Wal-Mart\n**Type:** visionary   \n\nNext.")).toEqual([
      {
        kind: "paragraph",
        content: [
          { kind: "strong", children: [{ kind: "text", text: "Name:" }] },
          { kind: "text", text: " Wal-Mart" },
          { kind: "break" },
          { kind: "strong", children: [{ kind: "text", text: "Type:" }] },
          { kind: "text", text: " visionary" },
        ],
      },
      { kind: "paragraph", content: [{ kind: "text", text: "Next." }] },
    ]);
  });

  test("a list, a numbered list nested in it, and a checkbox item, which shows as an item with no box (IF-37)", () => {
    expect(
      collinsMarkdown("- **Hedgehog:** three circles   \n    1. Passion   \n    2. Best   \n- [ ] Asked?"),
    ).toEqual([
      {
        kind: "list",
        ordered: false,
        start: 1,
        items: [
          {
            content: [
              { kind: "strong", children: [{ kind: "text", text: "Hedgehog:" }] },
              { kind: "text", text: " three circles" },
            ],
            lists: [
              {
                kind: "list",
                ordered: true,
                start: 1,
                items: [
                  { content: [{ kind: "text", text: "Passion" }], lists: [] },
                  { content: [{ kind: "text", text: "Best" }], lists: [] },
                ],
              },
            ],
          },
          { content: [{ kind: "text", text: "Asked?" }], lists: [] },
        ],
      },
    ]);
  });

  test("a table whose header cells are all empty has no header", () => {
    expect(collinsMarkdown("|   |   |\n|:---|:---|\n| Growth <br> | Steady |")).toEqual([
      {
        kind: "table",
        align: ["left", "left"],
        head: null,
        rows: [[[{ kind: "text", text: "Growth " }, { kind: "break" }], [{ kind: "text", text: "Steady" }]]],
      },
    ]);
  });

  test("a table with its header, its alignment and its rows, and a rule", () => {
    expect(
      collinsMarkdown("| The Concept <br> | Counter |\n|:---|---:|\n| **Facing reality** | Lurching |\n --- "),
    ).toEqual([
      {
        kind: "table",
        align: ["left", "right"],
        head: [[{ kind: "text", text: "The Concept " }, { kind: "break" }], [{ kind: "text", text: "Counter" }]],
        rows: [
          [
            [{ kind: "strong", children: [{ kind: "text", text: "Facing reality" }] }],
            [{ kind: "text", text: "Lurching" }],
          ],
        ],
      },
      { kind: "rule" },
    ]);
  });
});
