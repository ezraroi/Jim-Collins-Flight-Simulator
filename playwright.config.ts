// MVP §11, *The guardrails*; #79
import { defineConfig, devices } from "@playwright/test";
import { webUrl } from "./stack-status";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: true,
  reporter: "list",
  use: { baseURL: webUrl() },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
