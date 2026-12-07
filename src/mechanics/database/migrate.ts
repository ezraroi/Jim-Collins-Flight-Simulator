// MVP §11, *The flight record*, *The local stack*; CODING_STANDARDS.md: a migration only goes forward
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { PgBoss } from "pg-boss";
import type { Pool } from "pg";
import { z } from "zod/v4";
import { JOB_NAMES, QUEUE_OPTIONS, QUEUE_SCHEMA } from "../jobs";

const MIGRATIONS = join(process.cwd(), "src", "mechanics", "database", "migrations");

const Statement = z.object({ statement: z.string() });

async function formatted(owner: NodePgDatabase, template: string, login: string, password: string) {
  const { rows } = await owner.execute(
    sql`SELECT format(${template}::text, ${login}::text, ${password}::text) AS statement`,
  );
  return Statement.parse(rows[0]).statement;
}

export async function migrateDatabase(ownerPool: Pool, applicationDatabaseUrl: string): Promise<void> {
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
  await installQueue(ownerPool, owner);
}

// MVP §11, *How the application runs*: the queue's tables sit outside the record's guard
async function installQueue(pool: Pool, owner: NodePgDatabase): Promise<void> {
  const boss = new PgBoss({
    db: { executeSql: (text, values) => pool.query(text, values) },
    schema: QUEUE_SCHEMA,
    supervise: false,
    schedule: false,
  });
  await boss.start();
  for (const name of JOB_NAMES)
    if ((await boss.getQueue(name)) === null) await boss.createQueue(name, QUEUE_OPTIONS);
    else await boss.updateQueue(name, QUEUE_OPTIONS);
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
