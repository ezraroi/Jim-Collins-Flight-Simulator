// MVP §11, *The flight record*, *The local stack*
import { Pool } from "pg";
import { PgBoss } from "pg-boss";
import { loadOwnerConfig } from "./src/mechanics/config";
import { migrateDatabase } from "./src/mechanics/database/migrate";
import { queueOwnerSettings } from "./src/mechanics/jobs";

const config = loadOwnerConfig();
const owner = new Pool({ connectionString: config.ownerDatabaseUrl });
await migrateDatabase(owner, config.applicationDatabaseUrl, new PgBoss(queueOwnerSettings(owner)));
await owner.end();
