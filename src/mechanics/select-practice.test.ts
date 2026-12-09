import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { FlightPackage } from "@/authored/flight-package.schema";
import { Aim, PracticeBrief } from "@/authored/practice-brief.schema";
import { INDUSTRIES, ORGANIZATIONAL_FORMS, SIMULATED_CLIENT_NAMES } from "@/authored/variation-policy";
import { idsIn } from "./pilot-screen-ids";
import { checkPackageAgainstBrief } from "./check-package-against-brief";
import { loadCollins } from "./collins";
import { reasonsOf } from "./result";
import { drawableConcepts } from "./compose-bundle";
import { loadAuthoredTexts } from "./authored-texts";
import { selectPractice, strategyOf, type AimValue, type FlightHistoryEntry } from "./select-practice";

const collins = loadCollins();
const STRATEGY = strategyOf(loadAuthoredTexts());
const PATTERN_WINDOW = STRATEGY.patternWindow;
const concepts = drawableConcepts(collins).map((c) => c.id);
const SEEDS = 3000;
const seeds = Array.from({ length: SEEDS }, (_, i) => `seed-${String(i)}`);
const SLOW = 60_000;

const at = <T>(list: readonly T[], i: number): T => {
  const value = list[i % list.length];
  assert(value !== undefined, `no item at ${String(i)}`);
  return value;
};

const entry = (i: number, over: Partial<FlightHistoryEntry> = {}): FlightHistoryEntry => ({
  aim: at(Aim.options, i),
  conceptId: at(concepts, i),
  industry: at(INDUSTRIES, i),
  organizationalForm: at(ORGANIZATIONAL_FORMS, i),
  ...over,
});
const history = Array.from({ length: 8 }, (_, i) => entry(i));

describe("the strategy's version and PS-09's window are read from practice-selection-strategy.md (CODING_STANDARDS.md, *Meaning and models*)", () => {
  const texts = loadAuthoredTexts();
  const edited = (change: (text: string) => string) =>
    new Map([...texts].map(([name, text]) => [name, name === "practice-selection-strategy.md" ? change(text) : text]));

  test("the Brief names the version the strategy states, and its patterns to avoid follow the window its Parameters state", () => {
    const changed = strategyOf(
      edited((t) =>
        t
          .replace(/^\*\*Version:\*\* [0-9.]+/m, "**Version:** 9.9")
          .replace(/^(\| Window of recent flights for patterns to avoid \| )\d+( \| PS-09 \|)$/m, "$12$2"),
      ),
    );
    expect(changed).toEqual({ version: "9.9", patternWindow: 2 });
    const brief = selectPractice(collins, changed, [entry(0), entry(1), entry(2)], "window");
    expect(brief.producedWith.practiceSelectionStrategy).toBe("9.9");
    expect(brief.patternsToAvoid.industries).toEqual(
      INDUSTRIES.filter((i) => i === at(INDUSTRIES, 1) || i === at(INDUSTRIES, 2)),
    );
  });

  test("a strategy that states no window for PS-09 is not read", () => {
    expect(() => strategyOf(edited((t) => t.replace(/\| PS-09 \|$/m, "| PS-99 |")))).toThrow(/PS-09/);
  });
});

const simulatedRun = (p: number): FlightHistoryEntry[] => {
  const h: FlightHistoryEntry[] = [];
  for (let f = 0; f < 20; f++) {
    const b = selectPractice(collins, STRATEGY, h, `pilot-${String(p)}-flight-${String(f)}`);
    h.push(entry(f, { aim: b.aim, conceptId: b.collinsRetrievalDirection.conceptId }));
  }
  return h;
};
const unmet = (h: FlightHistoryEntry[]) => ({
  aims: Aim.options.filter((a) => !h.some((x) => x.aim === a)).length,
  concepts: concepts.filter((c) => !h.some((x) => x.conceptId === c)).length,
});

describe("C1 Reach (PS-05, PS-07). Over 3,000 seeds on an empty history, each of the five aims and each of the 17 drawable concepts is drawn at least once, and Recognition and Transfer never are.", () => {
  test("C1 reach", () => {
    const aims = new Set<string>();
    const conceptIds = new Set<string>();
    for (const seed of seeds) {
      const b = selectPractice(collins, STRATEGY, [], seed);
      aims.add(b.aim);
      conceptIds.add(b.collinsRetrievalDirection.conceptId);
    }
    expect(aims.size).toBe(5);
    expect(concepts.length).toBe(17);
    expect(conceptIds.size).toBe(concepts.length);
    expect([...aims].filter((a) => a.includes("Recognition") || a.includes("Transfer"))).toEqual([]);
  });
});

describe("C2 Determinism (PS-08). The same history and seed give deeply equal Briefs.", () => {
  test("C2 determinism", () => {
    expect(JSON.stringify(selectPractice(collins, STRATEGY, history, "same"))).toBe(
      JSON.stringify(selectPractice(collins, STRATEGY, history, "same")),
    );
  });
});

describe("C3 Weighting (PS-06). On a history where one aim was met 4 times and the others never, over 3,000 seeds each unmet aim is drawn more often than the aim met 4 times, and that aim is still drawn at least once.", () => {
  test("C3 weighting", () => {
    const heavy: AimValue = at(Aim.options, 0);
    const skewed = Array.from({ length: 4 }, (_, i) => entry(i, { aim: heavy }));
    const tally = new Map<string, number>(Aim.options.map((a) => [a, 0]));
    for (const seed of seeds) {
      const a = selectPractice(collins, STRATEGY, skewed, seed).aim;
      tally.set(a, (tally.get(a) ?? 0) + 1);
    }
    const heavyCount = tally.get(heavy) ?? 0;
    expect(heavyCount).toBeGreaterThan(0);
    for (const [aim, n] of tally) if (aim !== heavy) expect(n, aim).toBeGreaterThan(heavyCount);
  });
});

describe("C4 Patterns to avoid (PS-09). The Brief lists exactly the industries and forms of the last 5 flights of the history, and none from an older one.", () => {
  test("C4 patterns to avoid", () => {
    const b = selectPractice(collins, STRATEGY, history, "patterns");
    const last = history.slice(-PATTERN_WINDOW);
    const older = history.slice(0, -PATTERN_WINDOW);
    const wantI = new Set(last.map((h) => h.industry));
    const wantF = new Set(last.map((h) => h.organizationalForm));
    expect(new Set(b.patternsToAvoid.industries)).toEqual(wantI);
    expect(b.patternsToAvoid.industries.length).toBe(wantI.size);
    expect(new Set(b.patternsToAvoid.organizationalForms)).toEqual(wantF);
    expect(b.patternsToAvoid.organizationalForms.length).toBe(wantF.size);
    expect(older.filter((h) => b.patternsToAvoid.industries.includes(h.industry) && !wantI.has(h.industry))).toEqual(
      [],
    );
  });
});

describe("C5 Variation constraint (PS-10). The Brief's minimum is 0 for an aim the history does not hold and 2 for one it does.", () => {
  test("C5 variation constraint", () => {
    const met = selectPractice(collins, STRATEGY, history, "c5-a");
    const metAim = history.some((h) => h.aim === met.aim);
    const fresh = selectPractice(collins, STRATEGY, [], "c5-b");
    expect(met.scenarioVariationConstraints.minimumStructuralDifferences).toBe(metAim ? 2 : 0);
    expect(fresh.scenarioVariationConstraints.minimumStructuralDifferences).toBe(0);
  });
});

describe("C6 The Brief is valid and carries nothing about the pilot's performance (PS-02, PS-11): it parses against its schema, and a Brief with a performance field does not parse. That a history entry with one does not typecheck is select-practice.test-d.ts's.", () => {
  const brief = selectPractice(collins, STRATEGY, history, "c6");

  test("C6 no performance", () => {
    expect(PracticeBrief.safeParse(brief).success).toBe(true);
  });

  test("C6 fails on a planted Brief with a performance field", () => {
    expect(PracticeBrief.safeParse({ ...brief, pilotPerformance: "weak" }).success).toBe(false);
  });
});

describe("C7 Package against Brief (VP-02). A fixture package with a matching Brief passes; the same package fails with each of the two changes: its industry on the avoid list, its form on the avoid list.", () => {
  const pkg = FlightPackage.parse(
    JSON.parse(readFileSync(new URL("./fixtures/flight-01.json", import.meta.url), "utf8")),
  );
  const base = PracticeBrief.parse({
    ...selectPractice(collins, STRATEGY, [], "c7"),
    id: pkg.references.practiceBriefId,
    aim: pkg.references.capability,
    patternsToAvoid: { industries: [], organizationalForms: [] },
  });
  const { id: _id, references: _references, ...content } = pkg;

  test("C7 package against Brief", () => {
    expect(reasonsOf(checkPackageAgainstBrief(content, base))).toEqual([]);
  });

  test("C7 fails on a planted package whose industry is on the avoid list", () => {
    const brief = { ...base, patternsToAvoid: { industries: [pkg.organization.industry], organizationalForms: [] } };
    expect(reasonsOf(checkPackageAgainstBrief(content, brief)).some((v) => v.startsWith("VP-02"))).toBe(true);
  });

  test("C7 fails on a planted package whose organizational form is on the avoid list", () => {
    const brief = {
      ...base,
      patternsToAvoid: { industries: [], organizationalForms: [pkg.organization.organizationalForm] },
    };
    expect(reasonsOf(checkPackageAgainstBrief(content, brief)).some((v) => v.startsWith("VP-02"))).toBe(true);
  });
});

describe("C8 Coverage in a run (PS-06). Simulating 20 flights for 200 pilots, the mean number of aims never met is under 0.05 and of concepts under 4.", () => {
  test(
    "C8 coverage in a run",
    () => {
      const pilots = 200;
      let unmetAims = 0;
      let unmetConcepts = 0;
      for (let p = 0; p < pilots; p++) {
        const u = unmet(simulatedRun(p));
        unmetAims += u.aims;
        unmetConcepts += u.concepts;
      }
      expect(unmetAims / pilots).toBeLessThan(0.05);
      expect(unmetConcepts / pilots).toBeLessThan(4);
    },
    SLOW,
  );
});

describe("C9 Weighting beats a uniform draw (PS-06). On the same pilots and flights, the mean number of concepts never met with the weights is below that of a uniform draw, and so is the mean for aims, or equal at 0.", () => {
  test(
    "C9 weighting beats uniform",
    () => {
      const pilots = 200;
      const draw = (u: number, n: number) => Math.min(n - 1, Math.floor(u * n));
      const unit = (key: string) => parseInt(createHash("sha256").update(key).digest("hex").slice(0, 8), 16) / 2 ** 32;
      let uniformAims = 0;
      let uniformConcepts = 0;
      let weightedAims = 0;
      let weightedConcepts = 0;
      for (let p = 0; p < pilots; p++) {
        const aimsMet = new Set<string>();
        const conceptsMet = new Set<string>();
        for (let f = 0; f < 20; f++) {
          aimsMet.add(at(Aim.options, draw(unit(`u-${String(p)}-${String(f)}-aim`), 5)));
          conceptsMet.add(at(concepts, draw(unit(`u-${String(p)}-${String(f)}-concept`), concepts.length)));
        }
        uniformAims += 5 - aimsMet.size;
        uniformConcepts += concepts.length - conceptsMet.size;
        const u = unmet(simulatedRun(p));
        weightedAims += u.aims;
        weightedConcepts += u.concepts;
      }
      expect(weightedConcepts).toBeLessThan(uniformConcepts);
      expect(weightedAims).toBeLessThanOrEqual(uniformAims);
    },
    SLOW,
  );
});

describe("C10 Simulated client's name (PS-13). The same history and seed give the same name, and a different history with the same seed gives it too, since the draw reads nothing of the pilot. Over 3,000 seeds every culture is drawn and most of the names are, each a first name and a family name of one culture.", () => {
  const nameOf = (h: readonly FlightHistoryEntry[], seed: string) =>
    selectPractice(collins, STRATEGY, h, seed).scenarioVariationConstraints.simulatedClientName;

  test("C10 the same seed gives the same name, whatever the history", () => {
    expect(nameOf(history, "c10")).toBe(nameOf(history, "c10"));
    expect(nameOf([], "c10")).toBe(nameOf(history, "c10"));
  });

  test("C10 different seeds give many names, each from one culture's lists", () => {
    const names = new Set(seeds.map((seed) => nameOf([], seed)));
    const possible = SIMULATED_CLIENT_NAMES.reduce((n, c) => n + c.firstNames.length * c.familyNames.length, 0);
    expect(names.size).toBeGreaterThan(possible * 0.9);
    const cultures = new Set<string>();
    for (const name of names) {
      const [first, family, ...rest] = name.split(" ");
      expect(rest, name).toEqual([]);
      const culture = SIMULATED_CLIENT_NAMES.find(
        (c) => c.firstNames.some((f) => f === first) && c.familyNames.some((f) => f === family),
      );
      expect(culture, name).toBeDefined();
      if (culture) cultures.add(culture.culture);
    }
    expect(cultures.size).toBe(SIMULATED_CLIENT_NAMES.length);
  });

  test("C10 the rationale says the name was drawn", () => {
    const brief = selectPractice(collins, STRATEGY, [], "c10");
    expect(brief.selectionRationale).toContain(brief.scenarioVariationConstraints.simulatedClientName);
  });
});

describe("C11 The name lists (Variation Policy §1.3). Every culture has 8 first names and 8 family names, none repeated within a list, and no name is read as an ID by DC-22's matcher.", () => {
  const all = SIMULATED_CLIENT_NAMES.flatMap((c) => [...c.firstNames, ...c.familyNames]);

  test("C11 each culture has 8 and 8, none repeated", () => {
    expect(SIMULATED_CLIENT_NAMES.length).toBeGreaterThanOrEqual(10);
    for (const c of SIMULATED_CLIENT_NAMES) {
      expect(c.firstNames.length, c.culture).toBe(8);
      expect(c.familyNames.length, c.culture).toBe(8);
      expect(new Set(c.firstNames).size, c.culture).toBe(8);
      expect(new Set(c.familyNames).size, c.culture).toBe(8);
    }
  });

  test("C11 no name is one word of two, and no name is read as an ID", () => {
    for (const name of all) {
      expect(name, name).toMatch(/^\p{L}+$/u);
      expect(idsIn(name, []), name).toEqual([]);
    }
  });
});
