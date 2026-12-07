/**
 * Checks the Practice Selection Strategy's code against its rules
 * (practice-selection-strategy.md) and the Variation Policy's code half
 * (variation-policy.md, VP-01 and VP-02).
 *
 * PASS CONDITIONS, written before the first run:
 *  C1  Reach (PS-05, PS-07). Over 3,000 seeds on an empty history, each of the
 *      five aims and each of the 17 drawable concepts is drawn at least once,
 *      and Recognition and Transfer never are.
 *  C2  Determinism (PS-08). The same history and seed give deeply equal Briefs.
 *  C3  Weighting (PS-06). On a history where one aim was met 4 times and the
 *      others never, over 3,000 seeds each unmet aim is drawn more often than
 *      the aim met 4 times, and that aim is still drawn at least once.
 *  C4  Patterns to avoid (PS-09). The Brief lists exactly the industries and
 *      forms of the last 5 flights of the history, and none from an older one.
 *  C5  Variation constraint (PS-10). The Brief's minimum is 0 for an aim the
 *      history does not hold and 2 for one it does.
 *  C6  The Brief is valid and carries nothing about the pilot's performance
 *      (PS-02, PS-11): it parses against its schema, a history entry with a
 *      performance field does not typecheck, and a Brief with one does not parse.
 *  C7  Package against Brief (VP-02). A fixture package with a matching Brief
 *      passes; the same package fails with each of the two changes: its
 *      industry on the avoid list, its form on the avoid list. (Amended for
 *      "The flight record", #55: a different aim is no longer a case, since code
 *      fills the package's aim from the Brief.)
 *  C8  Coverage in a run (PS-06). Simulating 20 flights for 200 pilots, the
 *      mean number of aims never met is under 0.05 and of concepts under 4.
 *  C9  Weighting beats a uniform draw (PS-06). On the same pilots and flights,
 *      the mean number of concepts never met with the weights is below that of a
 *      uniform draw, and so is the mean for aims, or equal at 0.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { loadCollins } from "./collins";
import { drawableConcepts } from "./compose-bundle";
import { FlightPackage } from "@/authored/flight-package.schema";
import { PracticeBrief, Aim } from "@/authored/practice-brief.schema";
import { selectPractice, PATTERN_WINDOW, type FlightHistoryEntry, type AimValue } from "./select-practice";
import { checkPackageAgainstBrief } from "./check-package-against-brief";
import { INDUSTRIES, ORGANIZATIONAL_FORMS } from "@/authored/variation-policy";

const collins = loadCollins();
const results: [string, boolean, string][] = [];
const check = (name: string, ok: boolean, detail = "") => {
  results.push([name, ok, detail]);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
};

const concepts = drawableConcepts(collins).map((c) => c.id);
const SEEDS = 3000;
const seeds = Array.from({ length: SEEDS }, (_, i) => `seed-${i}`);

// C1
{
  const aims = new Set<string>();
  const conceptIds = new Set<string>();
  for (const seed of seeds) {
    const b = selectPractice(collins, [], seed);
    aims.add(b.aim);
    conceptIds.add(b.collinsRetrievalDirection.conceptId);
  }
  const noExcluded = ![...aims].some((a) => a.includes("Recognition") || a.includes("Transfer"));
  check("C1 reach", aims.size === 5 && conceptIds.size === concepts.length && concepts.length === 17 && noExcluded,
    `${aims.size} aims, ${conceptIds.size} of ${concepts.length} concepts`);
}

const entry = (i: number, over: Partial<FlightHistoryEntry> = {}): FlightHistoryEntry => ({
  aim: Aim.options[i % 5]!,
  conceptId: concepts[i % concepts.length]!,
  industry: INDUSTRIES[i % INDUSTRIES.length]!,
  organizationalForm: ORGANIZATIONAL_FORMS[i % ORGANIZATIONAL_FORMS.length]!,
  ...over,
});
const history = Array.from({ length: 8 }, (_, i) => entry(i));

// C2
{
  const a = selectPractice(collins, history, "same");
  const b = selectPractice(collins, history, "same");
  check("C2 determinism", JSON.stringify(a) === JSON.stringify(b));
}

// C3
{
  const heavy = Aim.options[0] as AimValue;
  const skewed = Array.from({ length: 4 }, (_, i) => entry(i, { aim: heavy }));
  const tally = new Map<string, number>(Aim.options.map((a) => [a, 0]));
  for (const seed of seeds) {
    const a = selectPractice(collins, skewed, seed).aim;
    tally.set(a, (tally.get(a) ?? 0) + 1);
  }
  const heavyCount = tally.get(heavy)!;
  const othersAbove = [...tally].filter(([a]) => a !== heavy).every(([, n]) => n > heavyCount);
  check("C3 weighting", othersAbove && heavyCount > 0, `met-4 aim drawn ${heavyCount} of ${SEEDS}; others ${[...tally].filter(([a]) => a !== heavy).map(([, n]) => n).join(", ")}`);
}

// C4
{
  const b = selectPractice(collins, history, "patterns");
  const last = history.slice(-PATTERN_WINDOW);
  const older = history.slice(0, -PATTERN_WINDOW);
  const wantI = new Set(last.map((h) => h.industry));
  const wantF = new Set(last.map((h) => h.organizationalForm));
  const exact =
    b.patternsToAvoid.industries.length === wantI.size && b.patternsToAvoid.industries.every((i) => wantI.has(i)) &&
    b.patternsToAvoid.organizationalForms.length === wantF.size && b.patternsToAvoid.organizationalForms.every((f) => wantF.has(f));
  const noOlder = older.every((h) => !b.patternsToAvoid.industries.includes(h.industry) || wantI.has(h.industry));
  check("C4 patterns to avoid", exact && noOlder, `${b.patternsToAvoid.industries.length} industries, ${b.patternsToAvoid.organizationalForms.length} forms`);
}

// C5
{
  const met = selectPractice(collins, history, "c5-a");
  const metAim = history.some((h) => h.aim === met.aim);
  const fresh = selectPractice(collins, [], "c5-b");
  check("C5 variation constraint",
    met.scenarioVariationConstraints.minimumStructuralDifferences === (metAim ? 2 : 0) &&
      fresh.scenarioVariationConstraints.minimumStructuralDifferences === 0,
    `aim met before: ${metAim}`);
}

// C6
{
  const brief = selectPractice(collins, history, "c6");
  // @ts-expect-error a history entry has no field for how the pilot performed (PS-02)
  const notAllowed: FlightHistoryEntry = { ...entry(0), performance: "strong" };
  void notAllowed;
  const withPerformance = PracticeBrief.safeParse({ ...brief, pilotPerformance: "weak" });
  check("C6 no performance", PracticeBrief.safeParse(brief).success && !withPerformance.success);
}

// C7
{
  const pkg = FlightPackage.parse(JSON.parse(readFileSync(new URL("./fixtures/flight-01.json", import.meta.url), "utf8")));
  const base = PracticeBrief.parse({
    ...selectPractice(collins, [], "c7"),
    id: pkg.references.practiceBriefId,
    aim: pkg.references.capability,
    patternsToAvoid: { industries: [], organizationalForms: [] },
  });
  const { id: _id, references: _references, ...content } = pkg;
  const passes = checkPackageAgainstBrief(content, base).length === 0;
  const industryHit = checkPackageAgainstBrief(content, { ...base, patternsToAvoid: { industries: [pkg.organization.industry], organizationalForms: [] } });
  const formHit = checkPackageAgainstBrief(content, { ...base, patternsToAvoid: { industries: [], organizationalForms: [pkg.organization.organizationalForm] } });
  check("C7 package against Brief",
    passes && industryHit.some((v) => v.startsWith("VP-02")) && formHit.some((v) => v.startsWith("VP-02")),
    `clean: ${passes}`);
}

// C8
{
  const pilots = 200;
  let unmetAims = 0;
  let unmetConcepts = 0;
  for (let p = 0; p < pilots; p++) {
    const h: FlightHistoryEntry[] = [];
    for (let f = 0; f < 20; f++) {
      const b = selectPractice(collins, h, `pilot-${p}-flight-${f}`);
      h.push(entry(f, { aim: b.aim, conceptId: b.collinsRetrievalDirection.conceptId }));
    }
    unmetAims += Aim.options.filter((a) => !h.some((x) => x.aim === a)).length;
    unmetConcepts += concepts.filter((c) => !h.some((x) => x.conceptId === c)).length;
  }
  const mA = unmetAims / pilots;
  const mC = unmetConcepts / pilots;
  check("C8 coverage in a run", mA < 0.05 && mC < 4, `mean unmet aims ${mA.toFixed(3)}, concepts ${mC.toFixed(2)}`);
}

// C9
{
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
      aimsMet.add(Aim.options[draw(unit(`u-${p}-${f}-aim`), 5)]!);
      conceptsMet.add(concepts[draw(unit(`u-${p}-${f}-concept`), concepts.length)]!);
    }
    uniformAims += 5 - aimsMet.size;
    uniformConcepts += concepts.length - conceptsMet.size;
    const h: FlightHistoryEntry[] = [];
    for (let f = 0; f < 20; f++) {
      const b = selectPractice(collins, h, `pilot-${p}-flight-${f}`);
      h.push(entry(f, { aim: b.aim, conceptId: b.collinsRetrievalDirection.conceptId }));
    }
    weightedAims += Aim.options.filter((a) => !h.some((x) => x.aim === a)).length;
    weightedConcepts += concepts.filter((c) => !h.some((x) => x.conceptId === c)).length;
  }
  const f = (n: number) => (n / pilots).toFixed(2);
  check("C9 weighting beats uniform",
    weightedConcepts < uniformConcepts && weightedAims <= uniformAims,
    `at 20 flights, mean never met — concepts: weighted ${f(weightedConcepts)}, uniform ${f(uniformConcepts)}; aims: weighted ${f(weightedAims)}, uniform ${f(uniformAims)}`);
}

process.exit(results.every(([, ok]) => ok) ? 0 : 1);
