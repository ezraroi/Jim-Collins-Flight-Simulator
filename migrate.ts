// MVP §11, *The flight record*, *The local stack*
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { loadOwnerConfig } from "./src/mechanics/config";
import { migrateDatabase } from "./src/mechanics/database/migrate";

const config = loadOwnerConfig();
const owner = new Pool({ connectionString: config.ownerDatabaseUrl });
await migrateDatabase(drizzle(owner), config.applicationDatabaseUrl);
await owner.end();
