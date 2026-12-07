// MVP §11, *How a pilot identifies themself*; #79: the sign-in adapter's fake
import type { ClockAndIds } from "../clock-and-ids";
import type { PilotDirectory } from "../pilot-directory";
import type { SignIn, SignInOutcome } from "./sign-in";

const COOKIE = "fake-sign-in";

export function fakeSignIn(directory: PilotDirectory, clockAndIds: ClockAndIds, local = true): SignIn {
  const accounts = new Map<string, { password: string; accountId: string }>();
  const sessions = new Map<string, string>();

  const signedIn = async (address: string, accountId: string): Promise<SignInOutcome> => {
    const admission = await directory.admit(address, [{ provider: "local", accountId }]);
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
        return signedIn(key, created.accountId);
      }
      if (account?.password !== password) return { kind: "not-matched" };
      return signedIn(key, account.accountId);
    },

    async pilotOf(headers) {
      const token = (headers.get("cookie") ?? "")
        .split(";")
        .map((part) => part.trim().split("="))
        .find(([name]) => name === COOKIE)?.[1];
      const address = token === undefined ? undefined : sessions.get(token);
      return address === undefined ? undefined : directory.pilotOf(address);
    },
  };
}
