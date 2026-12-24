import { z } from "zod/v4";
import { PaidBy } from "@/authored/flight-record.schema";

const databaseUrl = z
  .url({ protocol: /^postgres(ql)?$/ })
  .refine((url) => URL.canParse(url) && new URL(url).password !== "", { error: "holds no password" });

const addresses = z
  .string()
  .transform((list) => list.split(",").map((address) => address.trim().toLowerCase()))
  .pipe(z.array(z.email()).min(1));

const origin = z
  .string()
  .refine((url) => URL.canParse(url) && /^https?:$/.test(new URL(url).protocol) && new URL(url).origin === url);

const googleSetting =
  (name: "GOOGLE_CLIENT_ID" | "GOOGLE_CLIENT_SECRET" | "WEB_ORIGIN") =>
  (settings: { GOOGLE_SIGN_IN: "on" | "off" } & Partial<Record<typeof name, string>>) =>
    settings.GOOGLE_SIGN_IN === "off" ||
    (name === "WEB_ORIGIN" ? origin.safeParse(settings[name]).success : (settings[name] ?? "") !== "");

const ModelShape = z.object({
  MODEL_PAID_BY: PaidBy.default("api"),
  MODEL_API_KEY: z.string().optional(),
  CLAUDE_CODE_OAUTH_TOKEN: z.string().optional(),
  MODEL_API_URL: z.url({ protocol: /^https?$/ }),
  MODEL_CALL_TIMEOUT_SECONDS: z.coerce.number().int().positive(),
  MODEL_TRANSPORT_RETRIES: z.coerce.number().int().min(0),
});

type ModelEnvironment = z.infer<typeof ModelShape>;

const API_KEY_WHERE_READ = (settings: ModelEnvironment) =>
  settings.MODEL_PAID_BY === "subscription" || (settings.MODEL_API_KEY ?? "") !== "";
const TOKEN_WHERE_READ = (settings: ModelEnvironment) =>
  settings.MODEL_PAID_BY === "api" || (settings.CLAUDE_CODE_OAUTH_TOKEN ?? "") !== "";

const ModelEnvironment = ModelShape.refine(API_KEY_WHERE_READ, { path: ["MODEL_API_KEY"] }).refine(TOKEN_WHERE_READ, {
  path: ["CLAUDE_CODE_OAUTH_TOKEN"],
});

const Environment = z
  .object({
    APPLICATION_DATABASE_URL: databaseUrl,
    SIGN_IN_SECRET: z.string().min(32),
    LOCAL_SIGN_IN: z.enum(["on", "off"]),
    GOOGLE_SIGN_IN: z.enum(["on", "off"]),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    WEB_ORIGIN: z.string().optional(),
    PILOT_ADDRESSES: addresses,
    ...ModelShape.shape,
  })
  .refine(API_KEY_WHERE_READ, { path: ["MODEL_API_KEY"] })
  .refine(TOKEN_WHERE_READ, { path: ["CLAUDE_CODE_OAUTH_TOKEN"] })
  .refine(googleSetting("GOOGLE_CLIENT_ID"), { path: ["GOOGLE_CLIENT_ID"] })
  .refine(googleSetting("GOOGLE_CLIENT_SECRET"), { path: ["GOOGLE_CLIENT_SECRET"] })
  .refine(googleSetting("WEB_ORIGIN"), { path: ["WEB_ORIGIN"] });

const OwnerEnvironment = z.object({
  OWNER_DATABASE_URL: databaseUrl,
  APPLICATION_DATABASE_URL: databaseUrl,
});

export const SETTINGS = [...new Set([...Object.keys(Environment.shape), ...Object.keys(OwnerEnvironment.shape)])];

export interface Config {
  applicationDatabaseUrl: string;
  signIn: SignInSettings;
  model: ModelSettings;
}

export interface ModelSettings {
  apiKey: string;
  baseUrl: string;
  timeoutMilliseconds: number;
  transportRetries: number;
  subscriptionToken?: string;
}

export const paidByOf = ({ subscriptionToken }: ModelSettings): PaidBy =>
  subscriptionToken === undefined ? "api" : "subscription";

export interface SignInSettings {
  secret: string;
  local: boolean;
  google: GoogleSignInSettings | undefined;
  pilotAddresses: string[];
}

interface GoogleSignInSettings {
  clientId: string;
  clientSecret: string;
  origin: string;
}

export interface OwnerConfig {
  ownerDatabaseUrl: string;
  applicationDatabaseUrl: string;
}

function parsed<T>(schema: z.ZodType<T>, environment: Record<string, string | undefined>): T {
  const result = schema.safeParse(environment);
  if (!result.success)
    throw new Error(
      `the environment's settings fail their check: ${result.error.issues.map((i) => i.path.join(".")).join(", ")}`,
    );
  return result.data;
}

export function loadConfig(environment: Record<string, string | undefined> = process.env): Config {
  const settings = parsed(Environment, environment);
  return {
    applicationDatabaseUrl: settings.APPLICATION_DATABASE_URL,
    signIn: {
      secret: settings.SIGN_IN_SECRET,
      local: settings.LOCAL_SIGN_IN === "on",
      google:
        settings.GOOGLE_SIGN_IN === "on"
          ? {
              clientId: settings.GOOGLE_CLIENT_ID ?? "",
              clientSecret: settings.GOOGLE_CLIENT_SECRET ?? "",
              origin: settings.WEB_ORIGIN ?? "",
            }
          : undefined,
      pilotAddresses: settings.PILOT_ADDRESSES,
    },
    model: modelSettingsOf(settings),
  };
}

function modelSettingsOf(settings: ModelEnvironment): ModelSettings {
  const either = {
    baseUrl: settings.MODEL_API_URL,
    timeoutMilliseconds: settings.MODEL_CALL_TIMEOUT_SECONDS * 1000,
  };
  return settings.MODEL_PAID_BY === "subscription"
    ? { ...either, apiKey: "none", transportRetries: 0, subscriptionToken: settings.CLAUDE_CODE_OAUTH_TOKEN ?? "" }
    : { ...either, apiKey: settings.MODEL_API_KEY ?? "", transportRetries: settings.MODEL_TRANSPORT_RETRIES };
}

export function loadModelSettings(environment: Record<string, string | undefined> = process.env): ModelSettings {
  return modelSettingsOf(parsed(ModelEnvironment, environment));
}

export function loadOwnerConfig(environment: Record<string, string | undefined> = process.env): OwnerConfig {
  const settings = parsed(OwnerEnvironment, environment);
  return {
    ownerDatabaseUrl: settings.OWNER_DATABASE_URL,
    applicationDatabaseUrl: settings.APPLICATION_DATABASE_URL,
  };
}
