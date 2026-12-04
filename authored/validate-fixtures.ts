import { readdirSync, readFileSync } from "node:fs";
import { z } from "zod/v4";
import { FlightPackage } from "./flight-package.schema";

const dir = new URL("./fixtures/", import.meta.url);
let failed = false;
// Files ending -turns.json, -evaluation.json and -feedback.json hold Runtime turns, Evaluation Reports and
// Feedback Records, not packages; validate-contracts checks them (K16, K20).
const notPackages = ["-turns.json", "-evaluation.json", "-feedback.json"];
for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && !notPackages.some((s) => f.endsWith(s)))) {
  const result = FlightPackage.safeParse(JSON.parse(readFileSync(new URL(file, dir), "utf8")));
  if (result.success) {
    console.log(`PASS ${file}`);
  } else {
    failed = true;
    console.log(`FAIL ${file}\n${z.prettifyError(result.error)}`);
  }
}
process.exit(failed ? 1 : 0);
