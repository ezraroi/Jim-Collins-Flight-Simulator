import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { SETTINGS, loadConfig } from "./config";

const URL = "postgres://app:planted-password@localhost:5432/flight";

describe("the config module reads the environment, checks it with Zod and never hands out the environment's name (MVP §11, L6, L7)", () => {
  test("a complete environment gives the settings", () => {
    expect(loadConfig({ DATABASE_URL: URL })).toEqual({ databaseUrl: URL });
  });

  test("the environment's name is not handed out", () => {
    expect(loadConfig({ DATABASE_URL: URL, NODE_ENV: "production" })).toEqual({ databaseUrl: URL });
  });

  test("a missing setting stops the start and is named", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  test("a malformed setting is named and its value is not repeated", () => {
    const bad = "not a url planted-password";
    expect(() => loadConfig({ DATABASE_URL: bad })).toThrow(/DATABASE_URL/);
    expect(() => loadConfig({ DATABASE_URL: bad })).not.toThrow(/planted-password/);
  });
});

describe(".env.example lists every setting the config module reads, with no values (MVP §11, L6)", () => {
  const lines = readFileSync(join(process.cwd(), ".env.example"), "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "" && !line.startsWith("#"));

  test("every setting is listed, and nothing else", () => {
    expect(lines.map((line) => line.split("=")[0]).sort()).toEqual([...SETTINGS].sort());
  });

  test("no setting has a value", () => {
    expect(lines.filter((line) => !line.endsWith("="))).toEqual([]);
  });
});
