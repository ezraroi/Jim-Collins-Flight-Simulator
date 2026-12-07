import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts", "*.test.ts"],
    sequence: { shuffle: true },
    typecheck: { enabled: true, include: ["src/**/*.test-d.ts"] },
    // MVP §11, *The guardrails*
    globalSetup: ["src/mechanics/database/test-database-setup.ts"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    expect: { poll: { timeout: 30_000 } },
  },
});
