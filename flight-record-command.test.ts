import { describe, expect, test } from "vitest";
import { commandOf } from "./flight-record-command";

describe("npm run flight-record -- <command> reads its command (#177; MVP §1)", () => {
  test("list prints the flights as text, and with --json as JSON", () => {
    expect(commandOf(["list"])).toEqual({ command: "list", json: false });
    expect(commandOf(["list", "--json"])).toEqual({ command: "list", json: true });
  });

  test("anything else prints the usage", () => {
    expect(commandOf([])).toEqual({ command: "usage" });
    expect(commandOf(["show"])).toEqual({ command: "usage" });
    expect(commandOf(["list", "now"])).toEqual({ command: "usage" });
    expect(commandOf(["list", "--fake"])).toEqual({ command: "usage" });
    expect(commandOf(["--json"])).toEqual({ command: "usage" });
  });
});
