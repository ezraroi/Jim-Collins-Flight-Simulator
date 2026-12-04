import { readdirSync, readFileSync } from "node:fs";
import { z } from "zod/v4";
import { FlightPackage } from "./flight-package.schema";

const dir = new URL("./fixtures/", import.meta.url);
let failed = false;
// Files ending -turns.json hold Runtime turns, not packages; validate-contracts checks them (K16).
for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && !f.endsWith("-turns.json"))) {
  const result = FlightPackage.safeParse(JSON.parse(readFileSync(new URL(file, dir), "utf8")));
  if (result.success) {
    console.log(`PASS ${file}`);
  } else {
    failed = true;
    console.log(`FAIL ${file}\n${z.prettifyError(result.error)}`);
  }
}
process.exit(failed ? 1 : 0);
