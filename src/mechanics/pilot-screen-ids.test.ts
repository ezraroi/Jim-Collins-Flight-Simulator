import { describe, expect, test } from "vitest";
import { idsIn } from "./pilot-screen-ids";

describe("K44 The ID matcher finds an ID the package or the report defines, and a rule ID, as a whole word, ignoring case (§1.1; DC-22, EV-21)", () => {
  const defined = ["F6", "F8", "j4", "af-1"];

  test.each<[string, string[]]>([
    ["Recognise F6 or F8 before you recommend.", ["F6", "F8"]],
    ["So we're talking about j4, the judgment that…", ["j4"]],
    ["You disputed J4 and, through it, the route.", ["J4"]],
    ["f6 was never reached.", ["f6"]],
    ["(af-1) is the failure.", ["af-1"]],
    ["This breaks SG-20 and ev-09.", ["SG-20", "ev-09"]],
    [
      "GC-10, SA-03, PS-09, IF-07, RC-13, RB-05, VP-02, CG-20 and DC-17.",
      ["GC-10", "SA-03", "PS-09", "IF-07", "RC-13", "RB-05", "VP-02", "CG-20", "DC-17"],
    ],
    // IF-38
    ["כך עולה מהשיחה, בEV-03 וגם בF6.", ["EV-03", "F6"]],
    ["Это видно вEV-03.", ["EV-03"]],
  ])("finds the IDs in %j", (text, found) => {
    expect(idsIn(text, defined)).toEqual(found);
  });

  test.each([
    "The OF6X line is ordinary.",
    "Sales fell 6% in F60 terms.",
    "The j45 project is someone else's.",
    "SG-2a is no rule, nor is XSG-20.",
    "a plain sentence with no identifier in it",
  ])("finds none in %j", (text) => {
    expect(idsIn(text, defined)).toEqual([]);
  });

  test("an ID with characters a regular expression treats as special is matched literally", () => {
    expect(idsIn("See f.1 here, not fx1.", ["f.1"])).toEqual(["f.1"]);
  });
});
