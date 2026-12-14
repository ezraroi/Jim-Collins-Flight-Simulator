import { run } from "../local-stack";
import { CHECK_STACK } from "./check-stack";

type Role = "package designer" | "runtime" | "consolidator" | "dispute decision";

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

export const releaseAll = (): Promise<void> => control("/release");
