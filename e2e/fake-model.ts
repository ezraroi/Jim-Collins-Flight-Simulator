import { run } from "../local-stack";
import { CHECK_STACK } from "./check-stack";
import type { Role } from "./fake-anthropic-server";

let origin: string | undefined;

async function control(path: string): Promise<void> {
  origin ??= `http://${run([...CHECK_STACK, "port", "fake-anthropic", "8080"], { capture: true }).trim()}`;
  const response = await fetch(`${origin}${path}`, { method: "POST" });
  if (response.status !== 204) throw new Error(`the fake model answered ${path} with ${String(response.status)}`);
}

export async function whileHeld(role: Role, body: () => Promise<void>): Promise<void> {
  await control(`/hold/${encodeURIComponent(role)}`);
  try {
    await body();
  } finally {
    await control(`/release/${encodeURIComponent(role)}`);
  }
}

export const refusePackagesFor = (bundleId: string): Promise<void> =>
  control(`/refuse-packages/${encodeURIComponent(bundleId)}`);

// #182: every Session Analyzer output of the flight is refused, so its work fails for good.
export const refuseSessionAnalysisFor = (bundleId: string): Promise<void> =>
  control(`/refuse-session-analysis/${encodeURIComponent(bundleId)}`);

export const releaseAll = (): Promise<void> => control("/release");
