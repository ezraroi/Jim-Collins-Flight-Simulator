import { sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { ClockAndIds } from "../clock-and-ids";
import type { SignInSettings } from "../config";
import { migratedTestDatabase } from "../database/test-database";
import { pilotDirectory, pilotsShown } from "../pilot-directory";
import { accountNames, betterAuthSignIn } from "./better-auth-sign-in";
import { fakeSignIn, type FakeGoogle, type GoogleIdentity } from "./fake-sign-in";
import type { SignIn, SignInOutcome } from "./sign-in";

const database = migratedTestDatabase();

const PASSWORD = "a-throwaway-password-for-tests";
const SECRET = "a-throwaway-sign-in-secret-of-thirty-two-characters";
const GOOGLE = {
  clientId: "a-throwaway-client-id.apps.googleusercontent.com",
  clientSecret: "a-throwaway-client-secret",
  origin: "http://localhost:3000",
};

const PREFIXES: Record<string, string> = {
  fake: "001",
  real: "003",
  "google-fake": "006",
  "google-real": "007",
  "google-answered": "008",
};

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

type Build = (allowed: string[], options?: { local?: boolean; google?: boolean }) => SignIn;

const fakeAdapter = (label: string, google: FakeGoogle = { answer: undefined }): Build => {
  const ids = counter(PREFIXES[label] ?? "000");
  const accounts = new Map<string, SignIn>();
  return (allowed, { local = true, google: googleOn = false } = {}) => {
    const key = `${allowed.join(",")}|${String(local)}|${String(googleOn)}`;
    const existing = accounts.get(key);
    if (existing) return existing;
    const built = fakeSignIn(pilotDirectory(database().application, ids, allowed), ids, {
      local,
      google: googleOn ? google : undefined,
    });
    accounts.set(key, built);
    return built;
  };
};

const adapters: [string, (label: string) => Build][] = [
  ["the fake", (label) => fakeAdapter(label)],
  [
    "Better Auth",
    (label) => {
      const ids = counter(PREFIXES[label] ?? "000");
      return (allowed, { local = true, google = false } = {}) => {
        const settings: SignInSettings = {
          secret: SECRET,
          local,
          google: google ? GOOGLE : undefined,
          pilotAddresses: allowed,
        };
        return betterAuthSignIn(database().application, settings, pilotDirectory(database().application, ids, allowed));
      };
    },
  ],
];

const cookiesOf = (headers: Headers): Headers =>
  new Headers({
    cookie: headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; "),
  });

const cookieOf = (outcome: SignInOutcome): Headers => {
  if (outcome.kind !== "signed-in") throw new Error(`expected a sign-in, got ${outcome.kind}`);
  return cookiesOf(outcome.headers);
};

const googleCallback = (query: Record<string, string>, headers?: Headers) =>
  new Request(`${GOOGLE.origin}/sign-in/callback/google?${new URLSearchParams(query).toString()}`, { headers });

const googleSignIn = async (
  signIn: SignIn,
  answer: Record<string, string> = { code: "a-throwaway-code" },
): Promise<SignInOutcome> => {
  const start = await signIn.startGoogleSignIn();
  if (start.kind !== "go-to-google") return start;
  const state = new URL(start.location).searchParams.get("state") ?? "";
  return signIn.finishGoogleSignIn(googleCallback({ ...answer, state }, cookiesOf(start.headers)));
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

    test("an address off the list is turned away before any account exists for it", async () => {
      const one = address("allowed");
      const third = address("third");
      expect(await build([one]).signInLocally({ address: third, password: PASSWORD, newAccount: true })).toEqual({
        kind: "not-allowed",
      });
      expect(
        await build([one, third]).signInLocally({ address: third, password: PASSWORD, newAccount: false }),
      ).toEqual({ kind: "not-matched" });
    });

    test("an address off the list signing in with no account is turned away, not told the password is wrong", async () => {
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

describe.each(adapters)(
  "a Google sign-in that Google does not answer signs nobody in (MVP §11, *How a pilot identifies themself*; IF-30; #101): %s",
  (name, makeBuilder) => {
    const tag = name === "the fake" ? "google-fake" : "google-real";
    const address = (who: string) => `${who}.${tag}@example.test`;
    const build = makeBuilder(tag);

    test("with Google sign-in on, a pilot still signs in locally", async () => {
      const one = address("local-beside-google");
      const signIn = build([one], { google: true });
      cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: true }));
      const again = cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: false }));
      expect(await signIn.pilotOf(again)).toMatch(/^[0-9a-f-]{36}$/);
    });

    test("with Google sign-in off by its setting, no Google sign-in starts", async () => {
      expect(await build([address("google-off")]).startGoogleSignIn()).toEqual({ kind: "not-allowed" });
    });

    test("a Google sign-in the pilot cancelled is not finished", async () => {
      const signIn = build([address("cancelled")], { google: true });
      expect(await googleSignIn(signIn, { error: "access_denied" })).toEqual({ kind: "not-finished" });
    });

    test("a callback that no sign-in here started is not finished", async () => {
      const signIn = build([address("forged")], { google: true });
      expect(
        await signIn.finishGoogleSignIn(googleCallback({ code: "a-throwaway-code", state: "a-state-nobody-issued" })),
      ).toEqual({ kind: "not-finished" });
    });
  },
);

describe("a pilot signs in with Google, and only an allowed address gets in, through the sign-in adapter's fake (MVP §11, *How a pilot identifies themself*; IF-30; #101)", () => {
  const google: FakeGoogle = { answer: undefined };
  const build = fakeAdapter("google-answered", google);
  const withGoogle = (allowed: string[]) => build(allowed, { google: true });
  const address = (who: string) => `${who}.fake-google@example.test`;

  const googleAnswers = (who: string, verified = true): GoogleIdentity => {
    const identity = { subject: `google-subject-${who}`, address: address(who), verified };
    google.answer = identity;
    return identity;
  };

  test("an allowed pilot signs in with Google and has a pilotId", async () => {
    const signIn = withGoogle([address("first")]);
    googleAnswers("first");
    expect(await signIn.pilotOf(cookieOf(await googleSignIn(signIn)))).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("a returning Google sign-in finds the same pilotId from the address", async () => {
    const signIn = withGoogle([address("returning")]);
    googleAnswers("returning");
    const first = cookieOf(await googleSignIn(signIn));
    const second = cookieOf(await googleSignIn(signIn));
    expect(await signIn.pilotOf(second)).toBe(await signIn.pilotOf(first));
  });

  test("a pilot who signed in locally gets the same pilotId by Google", async () => {
    const one = address("both-methods");
    const signIn = withGoogle([one]);
    const local = cookieOf(await signIn.signInLocally({ address: one, password: PASSWORD, newAccount: true }));
    googleAnswers("both-methods");
    expect(await signIn.pilotOf(cookieOf(await googleSignIn(signIn)))).toBe(await signIn.pilotOf(local));
  });

  test("a Google address is matched whatever its case", async () => {
    const signIn = withGoogle([address("case")]);
    google.answer = { ...googleAnswers("case"), address: address("case").toUpperCase() };
    expect(await signIn.pilotOf(cookieOf(await googleSignIn(signIn)))).toBeDefined();
  });

  test("an address off the list is turned away by Google sign-in, and no pilot is made for it", async () => {
    const third = address("third");
    googleAnswers("third");
    expect(await googleSignIn(withGoogle([address("allowed")]))).toEqual({ kind: "not-allowed" });
    expect(await pilotDirectory(database().application, counter("004"), [third]).pilotOf(third)).toBeUndefined();
  });

  test("the allow-list is checked on every Google sign-in, a returning one included, and a session outlives no removal", async () => {
    const one = address("removed");
    googleAnswers("removed");
    const before = cookieOf(await googleSignIn(withGoogle([one])));
    const after = withGoogle([address("someone-else")]);
    expect(await googleSignIn(after)).toEqual({ kind: "not-allowed" });
    expect(await after.pilotOf(before)).toBeUndefined();
  });

  test("an address Google has not verified is turned away", async () => {
    const signIn = withGoogle([address("unverified")]);
    googleAnswers("unverified", false);
    expect(await googleSignIn(signIn)).toEqual({ kind: "not-allowed" });
  });
});

describe("Google sign-in sends Google the one redirect URI registered for the laptop (MVP §11, *The local stack*; #101)", () => {
  test("the client ID, and the redirect URI built from the web service's origin", async () => {
    const allowed = ["redirect@example.test"];
    const signIn = betterAuthSignIn(
      database().application,
      { secret: SECRET, local: true, google: GOOGLE, pilotAddresses: allowed },
      pilotDirectory(database().application, counter("005"), allowed),
    );
    const start = await signIn.startGoogleSignIn();
    if (start.kind !== "go-to-google") throw new Error(`expected Google, got ${start.kind}`);
    const location = new URL(start.location);
    expect(location.origin).toBe("https://accounts.google.com");
    expect(location.searchParams.get("client_id")).toBe(GOOGLE.clientId);
    expect(location.searchParams.get("redirect_uri")).toBe("http://localhost:3000/sign-in/callback/google");
  });
});

describe("the back office shows a pilot by their name where the sign-in library holds one, and by their address where it does not (#178)", () => {
  test("a pilot with a named account is shown by the name, and a pilot without one by the address", async () => {
    const named = "named.pilot@example.test";
    const unnamed = "unnamed.pilot@example.test";
    const allowed = [named, unnamed];
    const directory = pilotDirectory(database().application, counter("009"), allowed);
    const signIn = betterAuthSignIn(
      database().application,
      { secret: SECRET, local: true, google: undefined, pilotAddresses: allowed },
      directory,
    );
    for (const address of allowed) {
      expect((await signIn.signInLocally({ address, password: PASSWORD, newAccount: true })).kind).toBe("signed-in");
    }
    await database().application.execute(sql`UPDATE better_auth_user SET name = 'Dana Levi' WHERE email = ${named}`);
    const shown = await pilotsShown(database().application, await accountNames(database().application));
    expect(shown.get((await directory.pilotOf(named)) ?? "")).toBe("Dana Levi");
    expect(shown.get((await directory.pilotOf(unnamed)) ?? "")).toBe(unnamed);
  });
});
