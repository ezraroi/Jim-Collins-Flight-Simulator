// PS-08; MVP §11, *The guardrails*
import { describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { systemClockAndIds } from "./clock-and-ids";

describe("The clock-and-ID module gives the time as the flight record's `at` takes it, and a new UUID on each call.", () => {
  test("now is an ISO date-time", () => {
    expect(z.iso.datetime().safeParse(systemClockAndIds.now()).success).toBe(true);
  });

  test("newId is a UUID, new on each call", () => {
    const first = systemClockAndIds.newId();
    expect(z.uuid().safeParse(first).success).toBe(true);
    expect(systemClockAndIds.newId()).not.toBe(first);
  });
});
