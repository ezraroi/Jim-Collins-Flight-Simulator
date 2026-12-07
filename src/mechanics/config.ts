// MVP §11, L6, L7; .env.example
import { z } from "zod/v4";

const Environment = z.object({
  // MVP §11, *The flight record*
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

export const SETTINGS = Object.keys(Environment.shape);

export interface Config {
  databaseUrl: string;
}

export function loadConfig(environment: Record<string, string | undefined> = process.env): Config {
  const parsed = Environment.safeParse(environment);
  if (!parsed.success)
    throw new Error(
      `the environment's settings fail their check: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`,
    );
  return { databaseUrl: parsed.data.DATABASE_URL };
}
