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

  test("counts prints the counts across flights with their flights, and with --json as JSON (#182)", () => {
    expect(commandOf(["counts"])).toEqual({ command: "counts", json: false });
    expect(commandOf(["counts", "--json"])).toEqual({ command: "counts", json: true });
    expect(commandOf(["counts", "f-1"])).toEqual({ command: "usage" });
    expect(commandOf(["counts", "--open-anyway"])).toEqual({ command: "usage" });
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
