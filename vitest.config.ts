import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    sequence: { shuffle: true },
    typecheck: { enabled: true, include: ["src/**/*.test-d.ts"] },
    // MVP §11, *The guardrails*: one throwaway PostgreSQL for the run, which each database test file copies
    globalSetup: ["src/mechanics/database/test-database-setup.ts"],
    // a timeout bounds a hang and asserts nothing: a slow runner, with every file running at once, takes several times a laptop's time
    testTimeout: 60_000,
    hookTimeout: 120_000,
    expect: { poll: { timeout: 30_000 } },
  },
});
