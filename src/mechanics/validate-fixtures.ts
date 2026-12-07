import { readdirSync, readFileSync } from "node:fs";
import { z } from "zod/v4";
import { FlightPackage } from "@/authored/flight-package.schema";
import { FlightRecord } from "@/authored/flight-record.schema";

const dir = new URL("./fixtures/", import.meta.url);
let failed = false;
// Files ending -turns.json, -evaluation.json, -feedback.json and -session-analyzer-output.json hold Runtime
// turns, Evaluation Reports, Feedback Records and Session Analyzer Outputs, not packages; validate-contracts
// checks them (K16, K20, K26). Files ending -record.json hold flight records, checked here against the
// flight-record schema and rebuilt into views by validate-contracts (K29).
const notPackages = ["-turns.json", "-evaluation.json", "-feedback.json", "-session-analyzer-output.json"];
for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && !notPackages.some((s) => f.endsWith(s)))) {
  const schema = file.endsWith("-record.json") ? FlightRecord : FlightPackage;
  const result = schema.safeParse(JSON.parse(readFileSync(new URL(file, dir), "utf8")));
  if (result.success) {
    console.log(`PASS ${file}`);
  } else {
    failed = true;
    console.log(`FAIL ${file}\n${z.prettifyError(result.error)}`);
  }
}
process.exit(failed ? 1 : 0);
