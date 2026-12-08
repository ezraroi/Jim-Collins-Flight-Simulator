import { describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { GateFindings } from "@/authored/quality-gate-report.schema";
import { outputFormatOf } from "./generate";
import { API_SCHEMA_LIMITS, LLM_OUTPUT_SCHEMAS, schemaCounts } from "./output-schemas";

const overLimits = (schema: z.ZodType) => {
  const { optional, union } = schemaCounts(outputFormatOf(schema).schema);
  return [
    ...(optional > API_SCHEMA_LIMITS.optional ? [`${String(optional)} optional fields`] : []),
    ...(union > API_SCHEMA_LIMITS.union ? [`${String(union)} union-typed fields`] : []),
  ];
};

describe("every LLM output schema is one the API can be sent: it converts to the API's reduced copy, and stays inside the API's documented limits of 24 optional fields and 16 union-typed fields in one request (MVP §11, model rule 2; #106). The undocumented limit on a compiled grammar's size is checked live, by `npm run check-api-schemas`.", () => {
  test.each(LLM_OUTPUT_SCHEMAS.map((o): [string, z.ZodType] => [o.name, o.schema]))(
    "the %s converts and is inside the limits",
    (_name, schema) => {
      expect(overLimits(schema)).toEqual([]);
    },
  );

  test("fails on a planted schema with 25 optional fields", () => {
    const planted = z.object(
      Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`f${String(i)}`, z.string().optional()])),
    );
    expect(overLimits(planted)).toEqual(["25 optional fields"]);
  });

  test("fails on a planted schema with 17 union-typed fields", () => {
    const planted = z.object(
      Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`f${String(i)}`, z.union([z.string(), z.number()])])),
    );
    expect(overLimits(planted)).toEqual(["17 union-typed fields"]);
  });

  test("a Gate finding's fail carries its change in the shape the API holds the reply to (#106)", () => {
    const Variant = z.object({
      properties: z.object({ result: z.object({ const: z.string() }) }).loose(),
      required: z.array(z.string()),
    });
    const Sent = z.object({
      properties: z.object({
        findings: z.object({
          items: z.object({ anyOf: z.array(Variant).optional(), oneOf: z.array(Variant).optional() }),
        }),
      }),
    });
    const { items } = Sent.parse(outputFormatOf(GateFindings).schema).properties.findings;
    const variants = items.anyOf ?? items.oneOf ?? [];
    const required = Object.fromEntries(
      variants.map((v) => [v.properties.result.const, v.required.includes("change")]),
    );
    expect(required).toEqual({ pass: false, fail: true, "not applicable": false });
  });
});
