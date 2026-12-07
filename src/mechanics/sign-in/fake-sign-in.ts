// MVP §11, *How a pilot identifies themself*; #79: the sign-in adapter's fake
import type { ClockAndIds } from "../clock-and-ids";
import type { PilotDirectory } from "../pilot-directory";
import type { SignIn, SignInOutcome } from "./sign-in";

const COOKIE = "fake-sign-in";
const STATE_COOKIE = "fake-google-state";

// #101
export interface GoogleIdentity {
  subject: string;
  address: string;
  verified: boolean;
}

// #101
export interface FakeGoogle {
  answer: GoogleIdentity | undefined;
}

const cookieOf = (headers: Headers, name: string): string | undefined =>
  (headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim().split("="))
    .find(([cookie]) => cookie === name)?.[1];

export function fakeSignIn(
  directory: PilotDirectory,
  clockAndIds: ClockAndIds,
  { local = true, google }: { local?: boolean; google?: FakeGoogle | undefined } = {},
): SignIn {
  const accounts = new Map<string, { password: string; accountId: string }>();
  const sessions = new Map<string, string>();
  const states = new Set<string>();

  const signedIn = async (address: string, provider: string, accountId: string): Promise<SignInOutcome> => {
    const admission = await directory.admit(address, [{ provider, accountId }]);
    if (admission.kind === "not-allowed") return admission;
    const token = clockAndIds.newId();
    sessions.set(token, address);
    return { kind: "signed-in", headers: new Headers({ "set-cookie": `${COOKIE}=${token}; Path=/; HttpOnly` }) };
  };

  return {
    async signInLocally({ address, password, newAccount }) {
      const key = address.toLowerCase();
      if (!local || !directory.allows(key)) return { kind: "not-allowed" };
      const account = accounts.get(key);
      if (newAccount) {
        if (account !== undefined) return { kind: "not-matched" };
        const created = { password, accountId: clockAndIds.newId() };
        accounts.set(key, created);
        return signedIn(key, "local", created.accountId);
      }
      if (account?.password !== password) return { kind: "not-matched" };
      return signedIn(key, "local", account.accountId);
    },

    startGoogleSignIn() {
      if (google === undefined) return Promise.resolve({ kind: "not-allowed" });
      const state = clockAndIds.newId();
      states.add(state);
      return Promise.resolve({
        kind: "go-to-google",
        location: `https://accounts.google.test/authorize?state=${state}`,
        headers: new Headers({ "set-cookie": `${STATE_COOKIE}=${state}; Path=/; HttpOnly` }),
      });
    },

    async finishGoogleSignIn(callback) {
      if (google === undefined) return { kind: "not-allowed" };
      const query = new URL(callback.url).searchParams;
      const state = query.get("state");
      if (state === null || cookieOf(callback.headers, STATE_COOKIE) !== state || !states.delete(state))
        return { kind: "not-finished" };
      const identity = google.answer;
      if (query.has("error") || identity === undefined) return { kind: "not-finished" };
      const address = identity.address.toLowerCase();
      if (!identity.verified || !directory.allows(address)) return { kind: "not-allowed" };
      return signedIn(address, "google", identity.subject);
    },

    async pilotOf(headers) {
      const token = cookieOf(headers, COOKIE);
      const address = token === undefined ? undefined : sessions.get(token);
      return address === undefined ? undefined : directory.pilotOf(address);
    },
  };
}
