// practice-selection-strategy.md
import { describe, test } from "vitest";
import type { FlightHistoryEntry } from "./select-practice";

describe("C6 The Brief carries nothing about the pilot's performance (PS-02): a history entry with a performance field does not typecheck.", () => {
  test("C6 no performance field in a history entry", () => {
    const entry: FlightHistoryEntry = {
      aim: "PC §9.3 Discrimination",
      conceptId: "concept",
      industry: "food and beverage manufacturing",
      organizationalForm: "family-owned business",
      // @ts-expect-error PS-02
      performance: "strong",
    };
    return entry;
  });
});
