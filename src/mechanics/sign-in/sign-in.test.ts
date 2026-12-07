import { describe, expect, test } from "vitest";
import type { ClockAndIds } from "../clock-and-ids";
import type { SignInSettings } from "../config";
import { migratedTestDatabase } from "../database/test-database";
import { pilotDirectory } from "../pilot-directory";
import { betterAuthSignIn } from "./better-auth-sign-in";
import { fakeSignIn } from "./fake-sign-in";
import type { SignIn, SignInOutcome } from "./sign-in";

const database = migratedTestDatabase();

const PASSWORD = "a-throwaway-password-for-tests";
const SECRET = "a-throwaway-sign-in-secret-of-thirty-two-characters";

const counter = (prefix: string): ClockAndIds => {
  let n = 0;
  return {
    now: () => "2026-12-07T00:00:00.000Z",
    newId: () => {
      n += 1;
      return `00000000-0000-4000-8${prefix}-${String(n).padStart(12, "0")}`;
    },
  };
};

type Build = (allowed: string[], options?: { local?: boolean }) => SignIn;

const adapters: [string, (label: string) => Build][] = [
  [
    "the fake",
    (label) => {
      const ids = counter(label === "fake" ? "001" : "002");
      const accounts = new Map<string, SignIn>();
      return (allowed, { local = true } = {}) => {
        const key = `${allowed.join(",")}|${String(local)}`;
        const existing = accounts.get(key);
        if (existing) return existing;
        const built = fakeSignIn(pilotDirectory(database().application, ids, allowed), ids, local);
        accounts.set(key, built);
        return built;
      };
    },
  ],
  [
    "Better Auth",
    () => {
      const ids = counter("003");
      return (allowed, { local = true } = {}) => {
        const settings: SignInSettings = { secret: SECRET, local, pilotAddresses: allowed };
        return betterAuthSignIn(database().application, settings, pilotDirectory(database().application, ids, allowed));
      };
    },
  ],
];

const cookieOf = (outcome: SignInOutcome): Headers => {
  if (outcome.kind !== "signed-in") throw new Error(`expected a sign-in, got ${outcome.kind}`);
  const cookies = outcome.headers.getSetCookie().map((cookie) => cookie.split(";")[0]);
  return new Headers({ cookie: cookies.join("; ") });
};

describe.each(adapters)(
  "a pilot signs in locally, and only an allowed address gets in (MVP §11, *How a pilot identifies themself*; IF-30): %s",
  (name, makeBuilder) => {
    const tag = name === "the fake" ? "fake" : "real";
    const address = (who: string) => `${who}.${tag}@example.test`;
    const build = makeBuilder(tag);

    test("an allowed pilot sets a password, is signed in, and has a pilotId", async () => {
      const one = address("first-sign-up");
      const signIn = build([one]);
      const headers = cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: true }));
      expect(await signIn.pilotOf(headers)).toMatch(/^[0-9a-f-]{36}$/);
    });

    test("signing in again finds the same pilotId from the address", async () => {
      const one = address("returning");
      const signIn = build([one]);
      const first = cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: true }));
      const second = cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: false }));
      expect(await signIn.pilotOf(second)).toBe(await signIn.pilotOf(first));
    });

    test("an address is matched whatever its case", async () => {
      const one = address("case");
      const signIn = build([one]);
      cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: true }));
      const again = cookieOf(
        await signIn.signInLocally({ address: one.toUpperCase(), password: PASSWORD, newAccount: false }),
      );
      expect(await signIn.pilotOf(again)).toBeDefined();
    });

    test("two pilots have two pilotIds", async () => {
      const one = address("pilot-one");
      const two = address("pilot-two");
      const signIn = build([one, two]);
      const first = cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: true }));
      const second = cookieOf(await signIn.signInLocally({ address: two, password: PASSWORD, newAccount: true }));
      expect(await signIn.pilotOf(first)).not.toBe(await signIn.pilotOf(second));
    });

    test("a third address is turned away before any account exists for it", async () => {
      const one = address("allowed");
      const third = address("third");
      expect(await build([one]).signInLocally({ address: third, password: PASSWORD, newAccount: true })).toEqual({
        kind: "not-allowed",
      });
      expect(
        await build([one, third]).signInLocally({ address: third, password: PASSWORD, newAccount: false }),
      ).toEqual({ kind: "not-matched" });
    });

    test("a third address signing in with no account is turned away, not told the password is wrong", async () => {
      const third = address("third-signing-in");
      expect(
        await build([address("allowed-only")]).signInLocally({ address: third, password: PASSWORD, newAccount: false }),
      ).toEqual({ kind: "not-allowed" });
    });

    test("the allow-list is checked on every sign-in, and a session outlives no removal", async () => {
      const one = address("removed");
      const before = cookieOf(await build([one]).signInLocally({ address: one, password: PASSWORD, newAccount: true }));
      const after = build([address("someone-else")]);
      expect(await after.signInLocally({ address: one, password: PASSWORD, newAccount: false })).toEqual({
        kind: "not-allowed",
      });
      expect(await after.pilotOf(before)).toBeUndefined();
    });

    test("a wrong password does not sign in", async () => {
      const one = address("wrong-password");
      const signIn = build([one]);
      cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: true }));
      expect(await signIn.signInLocally({ address: one, password: `${PASSWORD}-not`, newAccount: false })).toEqual({
        kind: "not-matched",
      });
    });

    test("a second account for one address is not made", async () => {
      const one = address("twice");
      const signIn = build([one]);
      cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: true }));
      expect(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: true })).toEqual({
        kind: "not-matched",
      });
    });

    test("with local sign-in off by its setting, nobody signs in locally", async () => {
      const one = address("local-off");
      expect(
        await build([one], { local: false }).signInLocally({ address: one, password: PASSWORD, newAccount: true }),
      ).toEqual({ kind: "not-allowed" });
    });

    test("a request with no session has no pilot", async () => {
      expect(await build([address("nobody")]).pilotOf(new Headers())).toBeUndefined();
    });
  },
);
