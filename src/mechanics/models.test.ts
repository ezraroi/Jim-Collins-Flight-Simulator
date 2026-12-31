import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { LlmComponent } from "@/authored/stamp.schema";
import { loadModels, type Models } from "./models";

const roots: string[] = [];

function rootWith(models: unknown): string {
  const root = mkdtempSync(join(tmpdir(), "models-"));
  roots.push(root);
  mkdirSync(join(root, "src", "mechanics"), { recursive: true });
  writeFileSync(join(root, "src", "mechanics", "models.json"), JSON.stringify(models));
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("each LLM component's model, effort and maximum output length are read from one config file (MVP §11, *The model*)", () => {
  const models = loadModels();
  const withRuntime = (change: Partial<Record<keyof Models["Runtime"], unknown>>) =>
    rootWith({ ...models, Runtime: { ...models.Runtime, ...change } });

  test("the file names every LLM component", () => {
    expect(Object.keys(models).sort()).toEqual([...LlmComponent.options].sort());
  });

  test("a value changed in the file is the value code reads", () => {
    expect(loadModels(withRuntime({ maxOutputTokens: 123 })).Runtime.maxOutputTokens).toBe(123);
  });

  test("a file without a component, or with a value the API would not take, stops the start and names where", () => {
    const { Runtime: _runtime, ...others } = models;
    expect(() => loadModels(rootWith(others))).toThrow(/models\.json.*Runtime/);
    expect(() => loadModels(withRuntime({ model: "" }))).toThrow(/Runtime\.model/);
    expect(() => loadModels(withRuntime({ effort: "highest" }))).toThrow(/Runtime\.effort/);
    expect(() => loadModels(withRuntime({ maxOutputTokens: 0 }))).toThrow(/Runtime\.maxOutputTokens/);
  });
});
