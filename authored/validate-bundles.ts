import { loadCollins } from "./collins";
import { composeBundle, drawableConcepts } from "./compose-bundle";

/** CG-08. */
const MAX_CHARACTERS = 120_000;

const collins = loadCollins();
const failures: string[] = [];
const sizes: number[] = [];
const concepts = drawableConcepts(collins);

// composeBundle parses each bundle through the schema and throws on one that does not fit.
for (const concept of concepts) {
  for (const seed of ["a", "b", "c"]) {
    const bundle = composeBundle(collins, concept.id, seed);
    if (JSON.stringify(bundle) !== JSON.stringify(composeBundle(collins, concept.id, seed))) {
      failures.push(`${concept.name}, seed ${seed}: the same inputs gave two bundles`);
    }
    const size = bundle.entries.reduce((sum, e) => sum + e.sections.reduce((s, x) => s + x.text.length, 0), 0);
    sizes.push(size);
    if (size > MAX_CHARACTERS) failures.push(`${concept.name}, seed ${seed}: ${size} characters, over ${MAX_CHARACTERS}`);
    if (bundle.entries.some((e) => e.nodeType === "Article")) failures.push(`${concept.name}, seed ${seed}: the bundle holds an article`);
    const cases = bundle.entries.filter((e) => e.nodeType === "Case Study").length;
    if (cases < 2 || cases > 4) failures.push(`${concept.name}, seed ${seed}: ${cases} cases, outside two to four`);
  }
}
for (const output of collins.list({ type: "Concept" }).filter((c) => c.direction === "Output")) {
  try {
    composeBundle(collins, output.id, "a");
    failures.push(`${output.name}: an Output concept composed a bundle`);
  } catch {
    // expected: CG-02
  }
}

if (failures.length) {
  console.log(failures.map((f) => `FAIL ${f}`).join("\n"));
  process.exit(1);
}
console.log(
  `PASS ${concepts.length} concepts, 3 seeds each: bundles of ${Math.min(...sizes)} to ${Math.max(...sizes)} characters, copy version ${collins.manifest.version}`,
);
