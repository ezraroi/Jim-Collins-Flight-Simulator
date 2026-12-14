import { join } from "node:path";
import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { PgBoss } from "pg-boss";
import type { Pool } from "pg";
import { z } from "zod/v4";
import { JOB_NAMES, QUEUES, QUEUE_SCHEMA, RETIRED_QUEUES } from "../jobs";

const MIGRATIONS = join(process.cwd(), "src", "mechanics", "database", "migrations");

const Statement = z.object({ statement: z.string() });

async function formatted(owner: NodePgDatabase, template: string, login: string, password: string) {
  const { rows } = await owner.execute(
    sql`SELECT format(${template}::text, ${login}::text, ${password}::text) AS statement`,
  );
  return Statement.parse(rows[0]).statement;
}

export async function migrateDatabase(
  ownerPool: Pool,
  applicationDatabaseUrl: string,
  ownerQueue: PgBoss,
): Promise<void> {
  const owner = drizzle(ownerPool);
  await migrate(owner, { migrationsFolder: MIGRATIONS });
  const url = new URL(applicationDatabaseUrl);
  const login = decodeURIComponent(url.username);
  const password = decodeURIComponent(url.password);
  const { rows } = await owner.execute(sql`SELECT 1 FROM pg_roles WHERE rolname = ${login}`);
  const template =
    rows.length === 0 ? "CREATE ROLE %I LOGIN PASSWORD %L IN ROLE application" : "ALTER ROLE %I LOGIN PASSWORD %L";
  await owner.execute(sql.raw(await formatted(owner, template, login, password)));
  await owner.execute(sql.raw(await formatted(owner, "GRANT application TO %I", login, "")));
  await installQueue(ownerQueue, owner);
}

async function installQueue(boss: PgBoss, owner: NodePgDatabase): Promise<void> {
  await boss.start();
  for (const name of JOB_NAMES) {
    const { policy = "standard", ...options } = QUEUES[name];
    const existing = await boss.getQueue(name);
    // L1; pg-boss's documentation
    if (existing !== null && existing.policy !== policy) await boss.deleteQueue(name);
    if (existing === null || existing.policy !== policy) await boss.createQueue(name, { ...options, policy });
    else await boss.updateQueue(name, options);
  }
  // pg-boss's documentation
  for (const name of RETIRED_QUEUES) if ((await boss.getQueue(name)) !== null) await boss.deleteQueue(name);
  await boss.stop({ graceful: false });
  for (const statement of [
    `GRANT USAGE ON SCHEMA ${QUEUE_SCHEMA} TO application`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${QUEUE_SCHEMA} TO application`,
    `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ${QUEUE_SCHEMA} TO application`,
    `GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA ${QUEUE_SCHEMA} TO application`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA ${QUEUE_SCHEMA} GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO application`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA ${QUEUE_SCHEMA} GRANT USAGE, SELECT ON SEQUENCES TO application`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA ${QUEUE_SCHEMA} GRANT EXECUTE ON FUNCTIONS TO application`,
  ])
    await owner.execute(sql.raw(statement));
}
