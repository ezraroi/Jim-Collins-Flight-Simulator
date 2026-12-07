// MVP §11, *The local stack*, *The guardrails*; local-stack.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { composeArgs, run, runs } from "../local-stack";

export const CHECK_STACK = composeArgs("check");

// .github/workflows/check.yml
const LOG = "test-results/check-stack.log";

function stopCheckStack(): void {
  mkdirSync("test-results", { recursive: true });
  writeFileSync(LOG, run([...CHECK_STACK, "logs", "--no-color"], { capture: true }));
  run([...CHECK_STACK, "down", "--volumes", "--remove-orphans"]);
}

export default function startCheckStack(): () => void {
  run([...CHECK_STACK, "down", "--volumes", "--remove-orphans"]);
  if (!runs([...CHECK_STACK, "up", "--detach", "--build", "--wait"])) {
    stopCheckStack();
    throw new Error(`the check stack did not start: ${LOG}`);
  }
  return stopCheckStack;
}
