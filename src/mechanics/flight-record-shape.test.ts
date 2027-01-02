import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { FLIGHT_RECORD_SCHEMA_VERSION, FlightEvent, KEY_PARTS } from "@/authored/flight-record.schema";
import { isRecord, LLM_OUTPUT_SCHEMAS } from "./output-schemas";

// MVP §11, *The flight record*; ADR 0001
const SHAPES: Readonly<Record<string, string>> = {
  "0.9": "34ec2bb70b951568",
  "0.10": "6721f86fbc251770",
  "0.11": "6721f86fbc251770",
  "0.12": "185327a1d34d0b1e",
  "0.13": "e99d3da2615dff8c",
  "0.14": "46cabd5f682dc39a",
  "0.15": "d89ca72404e8a444",
  "0.16": "21f9f0536db543d8",
  "0.17": "774f6400e0fa3898",
  "0.18": "96822c412adecb7e",
  "0.19": "bc80415dc4f0bd97",
};

const ANY_ORDER = ["required", "enum"];

function structureOf(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(structureOf);
  if (!isRecord(node)) return node;
  const kept = Object.entries(node)
    .filter(([key, value]) => !(key === "description" && typeof value === "string"))
    .map(([key, value]): [string, unknown] => [
      key,
      ANY_ORDER.includes(key) && Array.isArray(value) ? value.map(String).sort() : structureOf(value),
    ]);
  return Object.fromEntries(kept.sort(([a], [b]) => (a < b ? -1 : 1)));
}

const shapeOf = (schema: z.ZodType) => structureOf(z.toJSONSchema(schema, { io: "input" }));
const fingerprint = (shape: unknown) => createHash("sha256").update(JSON.stringify(shape)).digest("hex").slice(0, 16);

describe("the flight-record schema's version rises whenever the shape of anything an event holds changes; a check written in code, or the contents of a recorded context or reply, is the reviewer's (MVP §11, *The flight record*; #163)", () => {
  test("the present shape is the one recorded for the present version", () => {
    const present = fingerprint({
      event: shapeOf(FlightEvent),
      keyParts: structureOf(KEY_PARTS),
      outputs: LLM_OUTPUT_SCHEMAS.map(({ name, schema }) => [name, shapeOf(schema)]),
    });
    expect(
      SHAPES[FLIGHT_RECORD_SCHEMA_VERSION],
      "the shape of something an event holds changed: raise FLIGHT_RECORD_SCHEMA_VERSION, add its shape here beside the earlier ones, and add an upgrade to flight-record-upgrades.ts if older data would fail the new shape",
    ).toBe(present);
  });

  const planted = z.object({ kind: z.enum(["a", "b"]).describe("One."), description: z.string() });

  test("a description changed alone is the same shape", () => {
    const reworded = z.object({
      kind: z.enum(["a", "b"]).describe("Another."),
      description: z.string().describe("D."),
    });
    expect(shapeOf(reworded)).toEqual(shapeOf(planted));
  });

  test.each([
    ["a field added", planted.extend({ more: z.string().optional() })],
    ["a field renamed", z.object({ type: z.enum(["a", "b"]), description: z.string() })],
    ["a field named description removed", planted.omit({ description: true })],
    ["a value added", planted.extend({ kind: z.enum(["a", "b", "c"]) })],
    ["a stricter pattern", planted.extend({ description: z.string().regex(/^a/) })],
    ["a field made optional", planted.partial({ kind: true })],
  ])("%s is another shape", (_change, schema) => {
    expect(fingerprint(shapeOf(schema))).not.toBe(fingerprint(shapeOf(planted)));
  });
});
