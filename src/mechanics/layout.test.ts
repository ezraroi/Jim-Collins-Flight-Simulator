import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import {
  CLAUDE_SUBSCRIPTION,
  GENERATE,
  ROOT,
  SRC,
  filesUnderSrc,
  importsOf,
  locationProblem,
  problemWith,
  type Folder,
} from "./layout";

const problemsIn = (folder: Folder, name: string, line: string) =>
  importsOf(line).flatMap((spec) => problemWith(spec, join(SRC, folder, name)) ?? []);

describe("each folder imports only what it may (MVP §11; #54, #71)", () => {
  test("every import under src/", () => {
    const failures = filesUnderSrc()
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".d.ts"))
      .flatMap((file) =>
        importsOf(readFileSync(file, "utf8")).flatMap((spec) => {
          const problem = problemWith(spec, file);
          return problem ? [`${relative(ROOT, file)} ${problem}`] : [];
        }),
      );
    expect(failures).toEqual([]);
  });

  test.each<[Folder, string, string]>([
    ["authored", "x.ts", `import { loadCollins } from "@/mechanics/collins";`],
    ["authored", "x.ts", `import { selectPractice } from "../mechanics/select-practice";`],
    ["authored", "x.ts", `const m = await import("./select-practice");`],
    ["authored", "x.ts", `import { NextResponse } from "next/server";`],
    ["mechanics", "x.ts", `import Page from "@/app/page";`],
    ["mechanics", "x.ts", `import { run } from "../worker/run";`],
    ["app", "page.tsx", `import { run } from "@/worker/run";`],
    ["worker", "run.ts", `import Page from "../app/page";`],
    ["components", "ui/x.tsx", `import { ENGLISH_WORDS } from "@/authored/interface-words";`],
    ["components", "ui/x.tsx", `import { ok } from "@/mechanics/result";`],
    ["lib", "x.ts", `import { Button } from "@/components/ui/button";`],
    ["worker", "run.ts", `import { cn } from "@/lib/utils";`],
    ["back-office", "app/page.tsx", `import Page from "@/app/page";`],
    ["back-office", "app/page.tsx", `import { run } from "../../worker/run";`],
    ["app", "page.tsx", `import { reading } from "@/back-office/services";`],
    ["worker", "run.ts", `import { reading } from "@/back-office/services";`],
    ["mechanics", "x.ts", `import { reading } from "@/back-office/services";`],
  ])("the check fails on a planted import in src/%s/%s: %s", (folder, name, line) => {
    expect(problemsIn(folder, name, line)).not.toEqual([]);
  });

  test.each<[Folder, string, string]>([
    ["authored", "x.ts", `import { z } from "zod/v4";`],
    ["mechanics", "x.ts", `import { FlightPackage } from "@/authored/flight-package.schema";`],
    ["mechanics", "x.ts", `import { FlightPackage } from "../authored/flight-package.schema";`],
    ["app", "page.tsx", `import { Button } from "@/components/ui/button";`],
    ["components", "ui/x.tsx", `import { cn } from "@/lib/utils";`],
    ["back-office", "app/page.tsx", `import { backOfficeReading } from "@/mechanics/back-office-reading";`],
    ["back-office", "app/page.tsx", `import { Button } from "@/components/ui/button";`],
    ["back-office", "app/page.tsx", `import { reading } from "../services";`],
  ])("an allowed import passes in src/%s/%s: %s", (folder, name, line) => {
    expect(problemsIn(folder, name, line)).toEqual([]);
  });
});

describe("every file under src/ lies in a folder the table lists (MVP §11)", () => {
  test("every file under src/", () => {
    const failures = filesUnderSrc().flatMap((file) => {
      const where = locationProblem(file);
      return where ? [`${relative(ROOT, file)} ${where}`] : [];
    });
    expect(failures).toEqual([]);
  });

  test.each(["hooks/use-x.ts", "db/schema.ts", "auth/config.ts", "x.ts"])(
    "the check fails on a planted file outside the table: src/%s",
    (file) => {
      expect(locationProblem(join(SRC, file))).toBeDefined();
    },
  );

  test("a file in a listed folder passes: src/worker/run.ts", () => {
    expect(locationProblem(join(SRC, "worker", "run.ts"))).toBeUndefined();
  });
});

describe(`no file but ${GENERATE} imports the Anthropic SDK (MVP §11, model rule 1)`, () => {
  test("the check fails on a planted import in src/mechanics/x.ts", () => {
    expect(problemsIn("mechanics", "x.ts", `import Anthropic from "@anthropic-ai/sdk";`)).not.toEqual([]);
  });

  test(`an import in ${GENERATE} passes`, () => {
    expect(problemsIn("mechanics", "generate.ts", `import Anthropic from "@anthropic-ai/sdk";`)).toEqual([]);
  });
});

describe(`no file but ${CLAUDE_SUBSCRIPTION} imports the Claude Agent SDK (MVP §11, *The model*; #185)`, () => {
  const AGENT_SDK = `import { query } from "@anthropic-ai/claude-agent-sdk";`;

  test.each(["x.ts", "generate.ts"])("the check fails on a planted import in src/mechanics/%s", (name) => {
    expect(problemsIn("mechanics", name, AGENT_SDK)).not.toEqual([]);
  });

  test("its own import passes, and it may not import the Anthropic SDK", () => {
    expect(problemsIn("mechanics", "claude-subscription.ts", AGENT_SDK)).toEqual([]);
    expect(problemsIn("mechanics", "claude-subscription.ts", `import "@anthropic-ai/sdk";`)).not.toEqual([]);
  });
});
