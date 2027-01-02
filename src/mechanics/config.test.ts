import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { SETTINGS, loadConfig, loadModelSettings, loadOwnerConfig, paidByOf } from "./config";

const APPLICATION_URL = "postgres://application_login:planted-password@localhost:5432/flight";
const OWNER_URL = "postgres://owner:planted-owner-password@localhost:5432/flight";
const SECRET = "planted-sign-in-secret-of-thirty-two-characters";

const environment = {
  APPLICATION_DATABASE_URL: APPLICATION_URL,
  SIGN_IN_SECRET: SECRET,
  LOCAL_SIGN_IN: "on",
  GOOGLE_SIGN_IN: "off",
  PILOT_ADDRESSES: "Pilot-One@Example.test, pilot-two@example.test",
  MODEL_API_KEY: "planted-api-key",
  MODEL_API_URL: "http://127.0.0.1:8080",
  MODEL_CALL_TIMEOUT_SECONDS: "300",
  MODEL_TRANSPORT_RETRIES: "2",
};

const expected = {
  applicationDatabaseUrl: APPLICATION_URL,
  signIn: {
    secret: SECRET,
    local: true,
    google: undefined,
    pilotAddresses: ["pilot-one@example.test", "pilot-two@example.test"],
  },
  model: {
    apiKey: "planted-api-key",
    baseUrl: "http://127.0.0.1:8080",
    timeoutMilliseconds: 300_000,
    transportRetries: 2,
  },
};

describe("the config module reads the environment, checks it with Zod and never hands out the environment's name (MVP §11, L6, L7)", () => {
  test("a complete environment gives the settings", () => {
    expect(loadConfig(environment)).toEqual(expected);
  });

  test("the environment's name is not handed out", () => {
    expect(loadConfig({ ...environment, NODE_ENV: "production" })).toEqual(expected);
  });

  test("local sign-in is off by its setting", () => {
    expect(loadConfig({ ...environment, LOCAL_SIGN_IN: "off" }).signIn.local).toBe(false);
  });

  const google = {
    ...environment,
    GOOGLE_SIGN_IN: "on",
    GOOGLE_CLIENT_ID: "planted-client-id",
    GOOGLE_CLIENT_SECRET: "planted-client-secret",
    WEB_ORIGIN: "http://localhost:3000",
  };

  test("Google sign-in is on by its setting, its client ID, its secret and the web service's origin read from the environment (MVP §11, *How a pilot identifies themself*)", () => {
    expect(loadConfig(google).signIn.google).toEqual({
      clientId: "planted-client-id",
      clientSecret: "planted-client-secret",
      origin: "http://localhost:3000",
    });
  });

  test("with Google sign-in off, its empty settings are not read", () => {
    const off = { ...environment, GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", WEB_ORIGIN: "http://localhost:" };
    expect(loadConfig(off).signIn.google).toBeUndefined();
  });

  test.each(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "WEB_ORIGIN"])(
    "Google sign-in on with %s empty stops the start and names it, and the secret is not repeated",
    (name) => {
      const missing = { ...google, [name]: "" };
      expect(() => loadConfig(missing)).toThrow(new RegExp(name));
      expect(() => loadConfig(missing)).not.toThrow(/planted-client-secret/);
    },
  );

  test("a web origin with no port, or with a path, stops Google sign-in's start (MVP §11, *The local stack*)", () => {
    expect(() => loadConfig({ ...google, WEB_ORIGIN: "http://localhost:" })).toThrow(/WEB_ORIGIN/);
    expect(() => loadConfig({ ...google, WEB_ORIGIN: "http://localhost:3000/sign-in" })).toThrow(/WEB_ORIGIN/);
  });

  test("the model call's timeout and the SDK's transport retry count are settings (MVP §11, *The model*)", () => {
    const tuned = loadConfig({ ...environment, MODEL_CALL_TIMEOUT_SECONDS: "5", MODEL_TRANSPORT_RETRIES: "0" });
    expect(tuned.model).toMatchObject({ timeoutMilliseconds: 5000, transportRetries: 0 });
    expect(() => loadConfig({ ...environment, MODEL_TRANSPORT_RETRIES: "-1" })).toThrow(/MODEL_TRANSPORT_RETRIES/);
  });

  const subscription = {
    ...environment,
    MODEL_PAID_BY: "subscription",
    MODEL_API_KEY: "",
    CLAUDE_CODE_OAUTH_TOKEN: "planted-token",
  };

  test("one setting pays for the model calls with the Claude subscription: its token is read, the API key is not, and only Claude Code retries (MVP §11, *The model*; #185)", () => {
    const { model } = loadConfig({ ...subscription, MODEL_API_KEY: "planted-api-key" });
    expect(model).toMatchObject({ subscriptionToken: "planted-token", transportRetries: 0 });
    expect(paidByOf(model)).toBe("subscription");
    expect(JSON.stringify(model)).not.toContain("planted-api-key");
  });

  test("API credit pays where the setting says so or is absent, and the token is not read", () => {
    for (const setting of [{ MODEL_PAID_BY: "api" }, {}]) {
      const { model } = loadConfig({ ...environment, CLAUDE_CODE_OAUTH_TOKEN: "planted-token", ...setting });
      expect(paidByOf(model)).toBe("api");
      expect(JSON.stringify(model)).not.toContain("planted-token");
    }
  });

  test.each([
    ["CLAUDE_CODE_OAUTH_TOKEN", { ...subscription, CLAUDE_CODE_OAUTH_TOKEN: "" }],
    ["MODEL_API_KEY", { ...environment, MODEL_API_KEY: "" }],
    ["MODEL_PAID_BY", { ...environment, MODEL_PAID_BY: "planted-wrong" }],
  ])("a missing or wrong %s stops the start and is named, for the scripts that call a model too", (name, wrong) => {
    expect(() => loadConfig(wrong)).toThrow(new RegExp(name));
    expect(() => loadModelSettings(wrong)).toThrow(new RegExp(name));
    expect(() => loadConfig(wrong)).not.toThrow(/planted/);
  });

  test("a missing setting stops the start and is named", () => {
    expect(() => loadConfig({})).toThrow(/APPLICATION_DATABASE_URL/);
  });

  test("a malformed setting is named and its value is not repeated", () => {
    const bad = "not a url planted-password";
    expect(() => loadConfig({ ...environment, APPLICATION_DATABASE_URL: bad })).toThrow(/APPLICATION_DATABASE_URL/);
    expect(() => loadConfig({ ...environment, APPLICATION_DATABASE_URL: bad })).not.toThrow(/planted-password/);
  });

  test("an allow-list holding something that is not an address is named and not repeated", () => {
    const bad = { ...environment, PILOT_ADDRESSES: "pilot-one@example.test, planted-not-an-address" };
    expect(() => loadConfig(bad)).toThrow(/PILOT_ADDRESSES/);
    expect(() => loadConfig(bad)).not.toThrow(/planted-not-an-address/);
  });

  test("a database URL with no password fails at the start (MVP §11, *The local stack*)", () => {
    expect(() =>
      loadConfig({ ...environment, APPLICATION_DATABASE_URL: "postgres://application_login@localhost:5432/flight" }),
    ).toThrow(/APPLICATION_DATABASE_URL/);
  });

  test("the application's settings never hold the owner's URL", () => {
    expect(JSON.stringify(loadConfig({ ...environment, OWNER_DATABASE_URL: OWNER_URL }))).not.toContain(
      "planted-owner-password",
    );
  });
});

describe("the owner's settings are read only by the migrations (MVP §11, *The flight record*)", () => {
  test("the owner's URL and the application's URL", () => {
    expect(loadOwnerConfig({ OWNER_DATABASE_URL: OWNER_URL, APPLICATION_DATABASE_URL: APPLICATION_URL })).toEqual({
      ownerDatabaseUrl: OWNER_URL,
      applicationDatabaseUrl: APPLICATION_URL,
    });
  });

  test("a missing owner URL stops the migrations and is named", () => {
    expect(() => loadOwnerConfig({ APPLICATION_DATABASE_URL: APPLICATION_URL })).toThrow(/OWNER_DATABASE_URL/);
  });
});

describe(".env.example lists every setting the config module or Compose reads, and the coding agent's password, with no values (MVP §11, L6, *The local stack*, *How a pilot identifies themself*)", () => {
  const lines = readFileSync(join(process.cwd(), ".env.example"), "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "" && !line.startsWith("#"));
  const COMPOSE_OWN = ["COMPOSE_PROJECT_NAME"];
  const READ_BY_THE_CODING_AGENT = ["CODING_AGENT_PASSWORD"];
  const composeReads = ["compose.yaml", "compose.share.yaml"]
    .flatMap((file) => [...readFileSync(join(process.cwd(), file), "utf8").matchAll(/\$\{([A-Z_]+)/g)])
    .flatMap(([, name]) => (name === undefined || COMPOSE_OWN.includes(name) ? [] : [name]));

  test("every setting is listed, and nothing else", () => {
    expect(lines.map((line) => line.split("=")[0]).sort()).toEqual(
      [...new Set([...SETTINGS, ...composeReads, ...READ_BY_THE_CODING_AGENT])].sort(),
    );
  });

  test("no setting has a value", () => {
    expect(lines.filter((line) => !line.endsWith("="))).toEqual([]);
  });
});
