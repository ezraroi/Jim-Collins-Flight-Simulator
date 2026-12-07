import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { ROOT, SRC, filesUnderSrc } from "./layout";

// end-flight.ts; src/app/flight/end/route.ts
const WRITER = "src/mechanics/end-flight.ts";
const PILOT_ACT = "src/app/flight/end/route.ts";
const WRITING_NAMES = ["endFlight", "endFlightKey"];

function problemsIn(file: string, source: string): string[] {
  const problems: string[] = [];
  if (file !== WRITER && /\bstep\s*:\s*["']end flight["']/.test(source))
    problems.push("builds an end flight event outside end-flight.ts");
  for (const m of source.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["'][^"']*end-flight["']/g)) {
    const names = (m[1] ?? "").split(",").map((n) => n.trim().split(/\s+as\s+/)[0]);
    if (file !== PILOT_ACT && names.some((n) => n !== undefined && WRITING_NAMES.includes(n)))
      problems.push("imports what writes end flight, outside the pilot's End flight route");
  }
  return problems;
}

describe("no code path writes end flight but the pilot's act (MVP §8; MVP §11, *The Run Harness*; IF-14)", () => {
  test("every file under src/ but the tests", () => {
    const failures = filesUnderSrc()
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test(-d)?\.ts$/.test(f))
      .flatMap((file) => {
        const rel = relative(ROOT, file);
        return problemsIn(rel, readFileSync(file, "utf8")).map((p) => `${rel} ${p}`);
      });
    expect(failures).toEqual([]);
  });

  test.each([
    ["src/worker/job-handler.ts", `import { endFlight } from "@/mechanics/end-flight";`],
    ["src/mechanics/runtime-turn.ts", `import { hasEnded, endFlightKey } from "./end-flight";`],
    ["src/mechanics/retry.ts", `const event = { flightId, step: "end flight", attempt: "" };`],
    ["src/app/flight/messages/route.ts", `import { endFlight as end } from "@/mechanics/end-flight";`],
  ])("the check fails on a planted line in %s: %s", (file, line) => {
    expect(problemsIn(file, line)).not.toEqual([]);
  });

  test.each([
    [PILOT_ACT, `import { endFlight } from "@/mechanics/end-flight";`],
    ["src/mechanics/runtime-turn.ts", `import { hasEnded } from "./end-flight";`],
    ["src/mechanics/conversation.ts", `if (record.some((e) => e.step === "end flight")) return "ended";`],
  ])("an allowed line passes in %s: %s", (file, line) => {
    expect(problemsIn(file, line)).toEqual([]);
  });

  test(`${PILOT_ACT} exists`, () => {
    expect(() => readFileSync(join(SRC, "..", PILOT_ACT))).not.toThrow();
  });
});
