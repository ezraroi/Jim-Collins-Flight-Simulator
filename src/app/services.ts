// CODING_STANDARDS.md: one module of the web service builds the real services; MVP §11, L6
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { systemClockAndIds } from "@/mechanics/clock-and-ids";
import { loadConfig } from "@/mechanics/config";
import { pilotDirectory } from "@/mechanics/pilot-directory";
import { betterAuthSignIn } from "@/mechanics/sign-in/better-auth-sign-in";
import type { SignIn } from "@/mechanics/sign-in/sign-in";

interface Services {
  signIn: SignIn;
  localSignIn: boolean;
}

let built: Services | undefined;

export function services(): Services {
  if (built === undefined) {
    const config = loadConfig();
    const database = drizzle(new Pool({ connectionString: config.applicationDatabaseUrl }));
    const directory = pilotDirectory(database, systemClockAndIds, config.signIn.pilotAddresses);
    built = { signIn: betterAuthSignIn(database, config.signIn, directory), localSignIn: config.signIn.local };
  }
  return built;
}
