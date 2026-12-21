import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { z } from "zod/v4";
import type { SignInSettings } from "../config";
import { betterAuthAccount, betterAuthSession, betterAuthUser, betterAuthVerification } from "../database/schema";
import { log } from "../log";
import type { AccountName, PilotDirectory } from "../pilot-directory";
import type { SignIn, SignInOutcome } from "./sign-in";

const NOT_ALLOWED = "not_allowed";
const SESSION_TURNED_AWAY_BY_HOOK = "FAILED_TO_CREATE_SESSION";
const GOOGLE_SESSION_TURNED_AWAY_BY_HOOK = "unable_to_create_session";
const BASE_PATH = "/sign-in";

const Failure = z.object({ code: z.string() });
const GoogleStart = z.object({ url: z.url() });

function signInLibrary(database: NodePgDatabase, settings: SignInSettings, directory: PilotDirectory) {
  return betterAuth({
    secret: settings.secret,
    baseURL: settings.google?.origin,
    basePath: BASE_PATH,
    socialProviders:
      settings.google === undefined
        ? {}
        : { google: { clientId: settings.google.clientId, clientSecret: settings.google.clientSecret } },
    account: { accountLinking: { requireLocalEmailVerified: false } },
    database: drizzleAdapter(database, {
      provider: "pg",
      schema: {
        user: betterAuthUser,
        session: betterAuthSession,
        account: betterAuthAccount,
        verification: betterAuthVerification,
      },
    }),
    emailAndPassword: { enabled: settings.local, autoSignIn: true },
    telemetry: { enabled: false },
    logger: {
      log: (level) => {
        log({ level: level === "error" || level === "warn" ? level : "info", event: "sign-in-library" });
      },
    },
    user: {
      validateUserInfo: ({ user, source }) =>
        typeof user.email === "string" &&
        directory.allows(user.email) &&
        (source.method !== "oauth" || user.emailVerified === true)
          ? undefined
          : { error: NOT_ALLOWED },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session, context) => {
            if (context === null) return false;
            const user = await context.context.internalAdapter.findUserById(session.userId);
            if (user === null) return false;
            const accounts = await context.context.internalAdapter.findAccounts(session.userId);
            const admission = await directory.admit(
              user.email,
              accounts.map((account) => ({ provider: account.providerId, accountId: account.accountId })),
            );
            return admission.kind === "admitted";
          },
        },
      },
    },
  });
}

export function betterAuthSignIn(
  database: NodePgDatabase,
  settings: SignInSettings,
  directory: PilotDirectory,
): SignIn {
  const library = signInLibrary(database, settings, directory);

  return {
    async signInLocally({ address, password, newAccount }): Promise<SignInOutcome> {
      if (!settings.local) return { kind: "not-allowed" };
      const response = newAccount
        ? await library.api.signUpEmail({ body: { email: address, password, name: "" }, asResponse: true })
        : await library.api.signInEmail({ body: { email: address, password }, asResponse: true });
      if (response.ok) return { kind: "signed-in", headers: response.headers };
      const { code } = Failure.parse(await response.json());
      return code === NOT_ALLOWED || code === SESSION_TURNED_AWAY_BY_HOOK || !directory.allows(address)
        ? { kind: "not-allowed" }
        : { kind: "not-matched" };
    },

    async startGoogleSignIn() {
      if (settings.google === undefined) return { kind: "not-allowed" };
      const response = await library.api.signInSocial({
        body: { provider: "google", callbackURL: "/", errorCallbackURL: BASE_PATH },
        asResponse: true,
      });
      const { url } = GoogleStart.parse(await response.json());
      return { kind: "go-to-google", location: url, headers: response.headers };
    },

    async finishGoogleSignIn(callback) {
      if (settings.google === undefined) return { kind: "not-allowed" };
      const response = await library.api.callbackOAuth({
        params: { id: "google" },
        query: Object.fromEntries(new URL(callback.url).searchParams),
        headers: callback.headers,
        asResponse: true,
      });
      const location = response.headers.get("location");
      if (location === null) return { kind: "not-finished" };
      const error = new URL(location, settings.google.origin).searchParams.get("error");
      if (error === null) return { kind: "signed-in", headers: response.headers };
      return error === NOT_ALLOWED || error === GOOGLE_SESSION_TURNED_AWAY_BY_HOOK
        ? { kind: "not-allowed" }
        : { kind: "not-finished" };
    },

    async pilotOf(headers) {
      const session = await library.api.getSession({ headers });
      return session === null ? undefined : directory.pilotOf(session.user.email);
    },
  };
}

// #178: the name the sign-in library holds for each account, read for the back office.
export const accountNames = (database: NodePgDatabase): Promise<AccountName[]> =>
  database
    .select({
      provider: betterAuthAccount.providerId,
      accountId: betterAuthAccount.accountId,
      name: betterAuthUser.name,
    })
    .from(betterAuthAccount)
    .innerJoin(betterAuthUser, eq(betterAuthAccount.userId, betterAuthUser.id));
