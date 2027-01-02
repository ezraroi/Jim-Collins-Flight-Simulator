import { describe, expect, test } from "vitest";
import { commandOf } from "./flight-record-command";

describe("npm run flight-record -- <command> reads its command (#177, #178, #182; MVP §1)", () => {
  test("list prints the flights as text, and with --json as JSON", () => {
    expect(commandOf(["list"])).toEqual({ command: "list", json: false });
    expect(commandOf(["list", "--json"])).toEqual({ command: "list", json: true });
  });

  test("show prints one flight, an active one only with --open-anyway", () => {
    expect(commandOf(["show", "f-1"])).toEqual({ command: "show", flightId: "f-1", json: false, openAnyway: false });
    expect(commandOf(["show", "f-1", "--json", "--open-anyway"])).toEqual({
      command: "show",
      flightId: "f-1",
      json: true,
      openAnyway: true,
    });
  });

  test("analysis prints the analysis of one flight, an active one only with --open-anyway (#203)", () => {
    expect(commandOf(["analysis", "f-1"])).toEqual({
      command: "analysis",
      flightId: "f-1",
      json: false,
      openAnyway: false,
    });
    expect(commandOf(["analysis", "f-1", "--json", "--open-anyway"])).toEqual({
      command: "analysis",
      flightId: "f-1",
      json: true,
      openAnyway: true,
    });
    expect(commandOf(["analysis"])).toEqual({ command: "usage" });
    expect(commandOf(["analysis", "f-1", "2"])).toEqual({ command: "usage" });
  });

  test("counts prints the counts across flights with their flights, and with --json as JSON (#182)", () => {
    expect(commandOf(["counts"])).toEqual({ command: "counts", json: false });
    expect(commandOf(["counts", "--json"])).toEqual({ command: "counts", json: true });
    expect(commandOf(["counts", "f-1"])).toEqual({ command: "usage" });
    expect(commandOf(["counts", "--open-anyway"])).toEqual({ command: "usage" });
  });

  test("step prints one step of a flight, named by its number in show or by its key, an active flight's only with --open-anyway (#179)", () => {
    expect(commandOf(["step", "f-1", "12"])).toEqual({
      command: "step",
      flightId: "f-1",
      step: 12,
      json: false,
      openAnyway: false,
    });
    expect(commandOf(["step", "f-1", "f-1 | runtime |  | 3 | 0", "--json", "--open-anyway"])).toEqual({
      command: "step",
      flightId: "f-1",
      step: "f-1 | runtime |  | 3 | 0",
      json: true,
      openAnyway: true,
    });
    expect(commandOf(["step", "f-1"])).toEqual({ command: "usage" });
    expect(commandOf(["step", "f-1", "2", "3"])).toEqual({ command: "usage" });
  });

  test("note writes a note as the coding agent on a flight, or on one step named by its number or its key, its text read from standard input, an active flight's only with --open-anyway (#181)", () => {
    expect(commandOf(["note", "f-1"])).toEqual({
      command: "note",
      flightId: "f-1",
      on: { kind: "the flight" },
      json: false,
      openAnyway: false,
    });
    expect(commandOf(["note", "f-1", "7", "--open-anyway"])).toEqual({
      command: "note",
      flightId: "f-1",
      on: { kind: "a step", step: 7 },
      json: false,
      openAnyway: true,
    });
    expect(commandOf(["note", "f-1", "f-1 | runtime |  | 3 | 0", "--json"])).toEqual({
      command: "note",
      flightId: "f-1",
      on: { kind: "a step", step: "f-1 | runtime |  | 3 | 0" },
      json: true,
      openAnyway: false,
    });
    expect(commandOf(["note"])).toEqual({ command: "usage" });
    expect(commandOf(["note", "f-1", "2", "3"])).toEqual({ command: "usage" });
    expect(commandOf(["note", "f-1", "--by", "Roi"])).toEqual({ command: "usage" });
  });

  test("note writes on one entry of the flight's analysis, named with --entry by the key analysis prints, and never on an entry and a step at once (#206)", () => {
    expect(commandOf(["note", "f-1", "--entry", "detectedHelp:1", "--json"])).toEqual({
      command: "note",
      flightId: "f-1",
      on: { kind: "an entry", entry: "detectedHelp:1" },
      json: true,
      openAnyway: false,
    });
    expect(commandOf(["note", "f-1", "--entry=observations:o2", "--open-anyway"])).toMatchObject({
      on: { kind: "an entry", entry: "observations:o2" },
      openAnyway: true,
    });
    expect(commandOf(["note", "f-1", "7", "--entry", "detectedHelp:1"])).toEqual({ command: "usage" });
    expect(commandOf(["note", "f-1", "--entry"])).toEqual({ command: "usage" });
    expect(commandOf(["analysis", "f-1", "--entry", "detectedHelp:1"])).toEqual({ command: "usage" });
  });

  test("anything else prints the usage", () => {
    expect(commandOf([])).toEqual({ command: "usage" });
    expect(commandOf(["show"])).toEqual({ command: "usage" });
    expect(commandOf(["show", "f-1", "f-2"])).toEqual({ command: "usage" });
    expect(commandOf(["list", "now"])).toEqual({ command: "usage" });
    expect(commandOf(["list", "--open-anyway"])).toEqual({ command: "usage" });
    expect(commandOf(["list", "--fake"])).toEqual({ command: "usage" });
    expect(commandOf(["--json"])).toEqual({ command: "usage" });
  });
});
