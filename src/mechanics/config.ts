// MVP §11, L6, L7; .env.example
import { z } from "zod/v4";

// MVP §11, *The flight record*, *The local stack*
const databaseUrl = z
  .url({ protocol: /^postgres(ql)?$/ })
  .refine((url) => URL.canParse(url) && new URL(url).password !== "", { error: "holds no password" });

// MVP §11, *How a pilot identifies themself*
const addresses = z
  .string()
  .transform((list) => list.split(",").map((address) => address.trim().toLowerCase()))
  .pipe(z.array(z.email()).min(1));

// MVP §11, *How a pilot identifies themself*, *The local stack*
const origin = z
  .string()
  .refine((url) => URL.canParse(url) && /^https?:$/.test(new URL(url).protocol) && new URL(url).origin === url);

const googleSetting =
  (name: "GOOGLE_CLIENT_ID" | "GOOGLE_CLIENT_SECRET" | "WEB_ORIGIN") =>
  (settings: { GOOGLE_SIGN_IN: "on" | "off" } & Partial<Record<typeof name, string>>) =>
    settings.GOOGLE_SIGN_IN === "off" ||
    (name === "WEB_ORIGIN" ? origin.safeParse(settings[name]).success : (settings[name] ?? "") !== "");

// MVP §11, *The model*
const ModelEnvironment = z.object({
  MODEL_API_KEY: z.string().min(1),
  MODEL_API_URL: z.url({ protocol: /^https?$/ }),
  MODEL_CALL_TIMEOUT_SECONDS: z.coerce.number().int().positive(),
  MODEL_TRANSPORT_RETRIES: z.coerce.number().int().min(0),
});

const Environment = z
  .object({
    APPLICATION_DATABASE_URL: databaseUrl,
    // MVP §11, *How a pilot identifies themself*
    SIGN_IN_SECRET: z.string().min(32),
    LOCAL_SIGN_IN: z.enum(["on", "off"]),
    GOOGLE_SIGN_IN: z.enum(["on", "off"]),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    WEB_ORIGIN: z.string().optional(),
    PILOT_ADDRESSES: addresses,
    ...ModelEnvironment.shape,
  })
  .refine(googleSetting("GOOGLE_CLIENT_ID"), { path: ["GOOGLE_CLIENT_ID"] })
  .refine(googleSetting("GOOGLE_CLIENT_SECRET"), { path: ["GOOGLE_CLIENT_SECRET"] })
  .refine(googleSetting("WEB_ORIGIN"), { path: ["WEB_ORIGIN"] });

// MVP §11, *The flight record*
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

// MVP §11, *The model*, rule 1; #79, *Config module*
export interface ModelSettings {
  apiKey: string;
  baseUrl: string;
  timeoutMilliseconds: number;
  transportRetries: number;
}

export interface SignInSettings {
  secret: string;
  local: boolean;
  google: GoogleSignInSettings | undefined;
  pilotAddresses: string[];
}

// MVP §11, *How a pilot identifies themself*, *The local stack*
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

const modelSettingsOf = (settings: z.infer<typeof ModelEnvironment>): ModelSettings => ({
  apiKey: settings.MODEL_API_KEY,
  baseUrl: settings.MODEL_API_URL,
  timeoutMilliseconds: settings.MODEL_CALL_TIMEOUT_SECONDS * 1000,
  transportRetries: settings.MODEL_TRANSPORT_RETRIES,
});

// #91: the probe of streamed property order reads the model's settings only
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
