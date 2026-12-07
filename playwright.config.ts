// MVP §11, *The guardrails*, *The local stack*; #79
import { defineConfig, devices } from "@playwright/test";
import { CHECK_STACK } from "./e2e/check-stack";
import { webUrl } from "./local-stack";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: true,
  reporter: "list",
  globalSetup: "./e2e/check-stack.ts",
  use: { baseURL: webUrl(CHECK_STACK) },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
