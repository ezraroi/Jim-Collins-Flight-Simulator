import { describe, expect, test } from "vitest";
import { flightCounts } from "./flight-counts";

describe("the flight counts are derived from the flight record's events", () => {
  test("a flight with a request and nothing after it is running", () => {
    expect(flightCounts([{ flightId: "f1", step: "request" }])).toEqual({ running: 1, ended: 0, debriefed: 0 });
  });

  test("a flight the pilot ended is ended until its debrief is shown, and debriefed after", () => {
    expect(
      flightCounts([
        { flightId: "f1", step: "request" },
        { flightId: "f1", step: "end flight" },
        { flightId: "f2", step: "request" },
        { flightId: "f2", step: "end flight" },
        { flightId: "f2", step: "evaluator" },
        { flightId: "f2", step: "debrief shown" },
        { flightId: "f3", step: "request" },
        { flightId: "f3", step: "scene shown" },
      ]),
    ).toEqual({ running: 1, ended: 1, debriefed: 1 });
  });

  test("a request whose preparation found no flight is counted in none of the three (IF-06)", () => {
    expect(
      flightCounts([
        { flightId: "f1", step: "request" },
        { flightId: "f1", step: "package loop exhausted" },
        { flightId: "f2", step: "request" },
        { flightId: "f2", step: "preparation failed" },
      ]),
    ).toEqual({ running: 0, ended: 0, debriefed: 0 });
  });
});
