import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { SETTINGS, loadConfig, loadOwnerConfig } from "./config";

const APPLICATION_URL = "postgres://application_login:planted-password@localhost:5432/flight";
const OWNER_URL = "postgres://owner:planted-owner-password@localhost:5432/flight";
const SECRET = "planted-sign-in-secret-of-thirty-two-characters";

const environment = {
  APPLICATION_DATABASE_URL: APPLICATION_URL,
  SIGN_IN_SECRET: SECRET,
  LOCAL_SIGN_IN: "on",
  PILOT_ADDRESSES: "Pilot-One@Example.test, pilot-two@example.test",
  ANTHROPIC_API_KEY: "planted-api-key",
  ANTHROPIC_BASE_URL: "http://127.0.0.1:8080",
  MODEL_CALL_TIMEOUT_SECONDS: "300",
  MODEL_TRANSPORT_RETRIES: "2",
};

const expected = {
  applicationDatabaseUrl: APPLICATION_URL,
  signIn: {
    secret: SECRET,
    local: true,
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

  test("the model call's timeout and the SDK's transport retry count are settings (MVP §11, *The model*)", () => {
    const tuned = loadConfig({ ...environment, MODEL_CALL_TIMEOUT_SECONDS: "5", MODEL_TRANSPORT_RETRIES: "0" });
    expect(tuned.model).toMatchObject({ timeoutMilliseconds: 5000, transportRetries: 0 });
    expect(() => loadConfig({ ...environment, MODEL_TRANSPORT_RETRIES: "-1" })).toThrow(/MODEL_TRANSPORT_RETRIES/);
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

  test("a database URL with no password is refused at the start (MVP §11, *The local stack*)", () => {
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

describe(".env.example lists every setting the config module reads, with no values (MVP §11, L6)", () => {
  const lines = readFileSync(join(process.cwd(), ".env.example"), "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "" && !line.startsWith("#"));

  test("every setting is listed, and nothing else", () => {
    expect(lines.map((line) => line.split("=")[0]).sort()).toEqual([...SETTINGS].sort());
  });

  test("no setting has a value", () => {
    expect(lines.filter((line) => !line.endsWith("="))).toEqual([]);
  });
});
