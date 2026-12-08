import { describe, expect, test } from "vitest";
import type { ClockAndIds } from "./clock-and-ids";
import { migratedTestDatabase } from "./database/test-database";
import { pilotDirectory } from "./pilot-directory";

const database = migratedTestDatabase();

let n = 0;
const ids: ClockAndIds = {
  now: () => "2026-12-07T00:00:00.000Z",
  newId: () => {
    n += 1;
    return `00000000-0000-4000-8004-${String(n).padStart(12, "0")}`;
  },
};

const LOCAL = { provider: "credential", accountId: "local-1" };
const GOOGLE = { provider: "google", accountId: "google-1" };

describe("every sign-in finds the pilotId from the address and adds its identity, added and never rewritten (MVP §11, *How a pilot identifies themself*)", () => {
  test("a second sign-in method on one address keeps one pilotId", async () => {
    const directory = pilotDirectory(database().application, ids, ["methods@example.test"]);
    const local = await directory.admit("methods@example.test", [LOCAL]);
    const google = await directory.admit("Methods@Example.test", [GOOGLE]);
    expect(local.kind).toBe("admitted");
    expect(google).toEqual(local);
    expect(await directory.pilotOf("methods@example.test")).toBe(local.kind === "admitted" ? local.pilotId : "");
  });

  test("an identity linked to one pilot is never linked to another", async () => {
    const directory = pilotDirectory(database().application, ids, ["first@example.test", "second@example.test"]);
    const identity = { provider: "google", accountId: "moved-1" };
    expect((await directory.admit("first@example.test", [identity])).kind).toBe("admitted");
    expect(await directory.admit("second@example.test", [identity])).toEqual({ kind: "not-allowed" });
  });

  test("an address not on the allow-list is turned away and gets no pilotId", async () => {
    const directory = pilotDirectory(database().application, ids, ["allowed@example.test"]);
    expect(await directory.admit("other@example.test", [{ provider: "google", accountId: "other-1" }])).toEqual({
      kind: "not-allowed",
    });
    const wider = pilotDirectory(database().application, ids, ["allowed@example.test", "other@example.test"]);
    expect(await wider.pilotOf("other@example.test")).toBeUndefined();
  });
});

describe("the sweep reads each pilot's flights in turn, so it lists every pilotId the directory holds (MVP §11, *The Run Harness*; CODING_STANDARDS.md)", () => {
  test("the directory lists every pilotId it holds, whether or not its address is still on the allow-list", async () => {
    const directory = pilotDirectory(database().application, ids, ["listed@example.test"]);
    const admitted = await directory.admit("listed@example.test", [{ provider: "google", accountId: "listed-1" }]);
    const narrower = pilotDirectory(database().application, ids, []);
    expect(await narrower.pilotIds()).toContain(admitted.kind === "admitted" ? admitted.pilotId : "");
  });
});
