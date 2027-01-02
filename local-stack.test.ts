import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { z } from "zod/v4";
import { loadConfig, paidByOf } from "@/mechanics/config";
import {
  commandOf,
  composeArgs,
  isShared,
  modelInWords,
  refusalToStart,
  sharingRefusal,
  stackFor,
  unpaidRefusal,
} from "./local-stack";

describe("npm run stack -- <command> reads its command (MVP §11, *The local stack*)", () => {
  test("up starts the real stack, and up --fake the fake one", () => {
    expect(commandOf(["up"])).toEqual({ command: "up", stack: "real", share: false, force: false });
    expect(commandOf(["up", "--fake"])).toEqual({ command: "up", stack: "fake", share: false, force: false });
  });

  test("up --force starts with uncommitted changes, and no other command takes --force", () => {
    expect(commandOf(["up", "--force"])).toEqual({ command: "up", stack: "real", share: false, force: true });
    expect(commandOf(["down", "--force"])).toEqual({ command: "usage" });
  });

  test("up --share shares the real stack, and nothing else takes --share", () => {
    expect(commandOf(["up", "--share"])).toEqual({ command: "up", stack: "real", share: true, force: false });
    expect(commandOf(["up", "--share", "--fake"])).toEqual({ command: "usage" });
    expect(commandOf(["status", "--share"])).toEqual({ command: "usage" });
  });

  test("status, down and wipe name no stack unless --fake is given", () => {
    expect(commandOf(["status"])).toEqual({ command: "status", stack: undefined });
    expect(commandOf(["down", "--fake"])).toEqual({ command: "down", stack: "fake" });
    expect(commandOf(["wipe"])).toEqual({ command: "wipe", stack: undefined });
  });

  test("logs follows every service, or the one named", () => {
    expect(commandOf(["logs"])).toEqual({ command: "logs", stack: undefined, service: undefined });
    expect(commandOf(["logs", "worker"])).toEqual({ command: "logs", stack: undefined, service: "worker" });
  });

  test("anything else prints the usage", () => {
    expect(commandOf([])).toEqual({ command: "usage" });
    expect(commandOf(["start"])).toEqual({ command: "usage" });
    expect(commandOf(["up", "--real"])).toEqual({ command: "usage" });
    expect(commandOf(["down", "now"])).toEqual({ command: "usage" });
  });
});

describe("a command acts on the stack it names, else the one running, else the real one", () => {
  test("--fake names the fake stack whatever runs", () => {
    expect(stackFor("fake", { real: true, fake: false })).toBe("fake");
  });

  test("with no stack named, the running fake stack is the one", () => {
    expect(stackFor(undefined, { real: false, fake: true })).toBe("fake");
  });

  test("with no stack named and none running, or both, the real stack is the one", () => {
    expect(stackFor(undefined, { real: false, fake: false })).toBe("real");
    expect(stackFor(undefined, { real: true, fake: true })).toBe("real");
  });
});

describe("up refuses to start when the working tree has uncommitted changes", () => {
  test("a clean working tree starts", () => {
    expect(refusalToStart("", false)).toBeUndefined();
  });

  test("a changed or untracked file refuses, naming each", () => {
    const refusal = refusalToStart(" M compose.yaml\n?? notes.txt\n", false);
    expect(refusal).toMatch(/2 uncommitted change/);
    expect(refusal).toMatch(/--force/);
    expect(refusal).toContain("?? notes.txt");
  });

  test("--force starts anyway", () => {
    expect(refusalToStart(" M compose.yaml\n", true)).toBeUndefined();
  });
});

describe("the pilots' stack starts with Google sign-in on (MVP §11, *The local stack*)", () => {
  const { services } = z
    .object({ services: z.record(z.string(), z.object({ environment: z.record(z.string(), z.string()).optional() })) })
    .parse(parse(readFileSync("compose.pilots.yaml", "utf8")));

  test.each(["web", "back-office", "worker"])("%s's settings pass their check", (service) => {
    expect(() =>
      loadConfig({
        APPLICATION_DATABASE_URL: "postgres://application_login:throwaway-application-password@postgres:5432/flight",
        SIGN_IN_SECRET: "throwaway-sign-in-secret-for-the-local-stack",
        LOCAL_SIGN_IN: "on",
        GOOGLE_SIGN_IN: "on",
        GOOGLE_CLIENT_ID: "client",
        GOOGLE_CLIENT_SECRET: "secret",
        PILOT_ADDRESSES: "pilot-one@example.test",
        MODEL_API_KEY: "key",
        MODEL_API_URL: "https://api.anthropic.com",
        MODEL_CALL_TIMEOUT_SECONDS: "600",
        MODEL_TRANSPORT_RETRIES: "2",
        ...services[service]?.environment,
      }),
    ).not.toThrow();
  });

  test("npm run flight-record reads the real stack from the same Compose files (MVP §1)", () => {
    const { scripts } = z
      .object({ scripts: z.object({ "flight-record": z.string() }) })
      .parse(JSON.parse(readFileSync("package.json", "utf8")));
    const filesOf = (args: readonly string[]) => args.filter((_, i) => args[i - 1] === "--file");
    expect(filesOf(scripts["flight-record"].split(" "))).toEqual(filesOf(composeArgs("real", "named")));
  });
});

describe("the real stack says what pays for its model calls, and starts only with it (MVP §11, *The local stack*; #185)", () => {
  const api = { MODEL_PAID_BY: "api", MODEL_API_KEY: "planted-key", MODEL_API_URL: "https://api.anthropic.com" };
  const subscription = { ...api, MODEL_PAID_BY: "subscription", CLAUDE_CODE_OAUTH_TOKEN: "planted-token" };

  test("each payment needs its own secret and not the other's", () => {
    expect(unpaidRefusal(api)).toBeUndefined();
    expect(unpaidRefusal({ ...api, MODEL_API_KEY: "" })).toMatch(/MODEL_API_KEY/);
    expect(unpaidRefusal({ ...subscription, MODEL_API_KEY: "" })).toBeUndefined();
    expect(unpaidRefusal({ ...subscription, CLAUDE_CODE_OAUTH_TOKEN: "" })).toMatch(/claude setup-token/);
  });

  test("its words name the payment, and the fake stack stays fake", () => {
    expect(modelInWords("real", api)).toBe("real (https://api.anthropic.com)");
    expect(modelInWords("real", subscription)).toMatch(/Claude subscription/);
    expect(modelInWords("fake", { MODEL_API_URL: "http://fake-anthropic:8080" })).toBe(
      "fake (http://fake-anthropic:8080)",
    );
  });
});

describe("up --share opens the web service alone, with Google sign-in only, on API credit (MVP §11, *The local stack*)", () => {
  const { services } = z
    .object({
      services: z.record(
        z.string(),
        z.object({
          environment: z.record(z.string(), z.string()).optional(),
          networks: z.array(z.string()).optional(),
          ports: z.array(z.string()).optional(),
        }),
      ),
    })
    .parse(parse(readFileSync("compose.share.yaml", "utf8")));

  const inEnv = {
    WEB_ORIGIN: "https://flight.planted-name.ts.net",
    SIGN_IN_SECRET: "a-planted-sign-in-secret-of-thirty-two-characters",
    GOOGLE_CLIENT_ID: "client",
    GOOGLE_CLIENT_SECRET: "secret",
  };

  test.each(["web", "back-office", "worker"])("%s runs with them, whatever .env says", (service) => {
    const config = loadConfig({
      APPLICATION_DATABASE_URL: "postgres://application_login:throwaway-application-password@postgres:5432/flight",
      PILOT_ADDRESSES: "pilot-one@example.test",
      MODEL_API_KEY: "key",
      CLAUDE_CODE_OAUTH_TOKEN: "planted-token",
      MODEL_API_URL: "https://api.anthropic.com",
      MODEL_CALL_TIMEOUT_SECONDS: "600",
      MODEL_TRANSPORT_RETRIES: "2",
      LOCAL_SIGN_IN: "on",
      GOOGLE_SIGN_IN: "off",
      MODEL_PAID_BY: "subscription",
      ...services[service]?.environment,
      ...inEnv,
    });
    expect(config.signIn.local).toBe(false);
    expect(config.signIn.google?.origin).toBe(inEnv.WEB_ORIGIN);
    expect(paidByOf(config.model)).toBe("api");
  });

  test("the tunnel is on a network that holds only it and the web service, and publishes no port", () => {
    const onTunnel = Object.entries(services).flatMap(([name, s]) => (s.networks?.includes("tunnel") ? [name] : []));
    expect(onTunnel.sort()).toEqual(["tunnel", "web"]);
    expect(services.tunnel?.networks).toEqual(["tunnel"]);
    expect(services.tunnel?.ports).toBeUndefined();
  });

  test("the tunnel sends the public address to the web service and nowhere else", () => {
    const address = "${TS_CERT_DOMAIN}:443";
    expect(JSON.parse(readFileSync("tunnel/serve.json", "utf8"))).toEqual({
      TCP: { "443": { HTTPS: true } },
      Web: { [address]: { Handlers: { "/": { Proxy: "http://web:3000" } } } },
      AllowFunnel: { [address]: true },
    });
  });

  test("it starts when .env sets all it needs", () => {
    expect(sharingRefusal(inEnv)).toBeUndefined();
  });

  test.each(Object.keys(inEnv))("it refuses to start without %s, and names it", (name) => {
    const refusal = sharingRefusal({ ...inEnv, [name]: "" });
    expect(refusal).toContain(name);
    expect(refusal?.split("\n")).toHaveLength(2);
  });

  test.each([
    "http://localhost:3000",
    "https://flight.planted-name.ts.net/sign-in",
    "https://other.planted-name.ts.net",
  ])("it refuses %s as the public address", (WEB_ORIGIN) => {
    expect(sharingRefusal({ ...inEnv, WEB_ORIGIN })).toMatch(/WEB_ORIGIN/);
  });

  test("a stack is shared while it has a tunnel", () => {
    const web = { service: "web", state: "running", status: "" };
    expect(isShared([web])).toBe(false);
    expect(isShared([web, { ...web, service: "tunnel" }])).toBe(true);
  });
});
