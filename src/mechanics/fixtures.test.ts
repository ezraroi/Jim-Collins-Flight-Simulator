// flight-package.schema.ts; flight-record.schema.ts; fixtures/NOTES.md
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { FlightPackage } from "@/authored/flight-package.schema";
import { FlightRecord } from "@/authored/flight-record.schema";

const dir = new URL("./fixtures/", import.meta.url);
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, dir), "utf8"));
const jsonFiles = readdirSync(dir).filter((f) => f.endsWith(".json"));

const packages = jsonFiles.filter((f) => /^flight-\d+\.json$/.test(f));
const records = jsonFiles.filter((f) => f.endsWith("-record.json"));

const failure = (result: { success: true } | { success: false; error: z.ZodError }) =>
  result.success ? "" : z.prettifyError(result.error);

describe("each hand-run flight's Flight Package parses against the Flight Package schema", () => {
  test("both hand-run flights have a package", () => {
    expect(packages).toEqual(["flight-01.json", "flight-02.json"]);
  });

  test.each(packages)("%s", (file) => {
    expect(failure(FlightPackage.safeParse(read(file)))).toBe("");
  });
});

describe("each hand-run flight's flight record parses against the flight-record schema", () => {
  test("both hand-run flights have a record", () => {
    expect(records).toEqual(["flight-01-record.json", "flight-02-record.json"]);
  });

  test.each(records)("%s", (file) => {
    expect(failure(FlightRecord.safeParse(read(file)))).toBe("");
  });
});
