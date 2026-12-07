// MVP §11, *The flight record*, *The local stack*; CODING_STANDARDS.md: a migration only goes forward
import { join } from "node:path";
import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { z } from "zod/v4";

const MIGRATIONS = join(process.cwd(), "src", "mechanics", "database", "migrations");

const Statement = z.object({ statement: z.string() });

async function formatted(owner: NodePgDatabase, template: string, login: string, password: string) {
  const { rows } = await owner.execute(
    sql`SELECT format(${template}::text, ${login}::text, ${password}::text) AS statement`,
  );
  return Statement.parse(rows[0]).statement;
}

export async function migrateDatabase(owner: NodePgDatabase, applicationDatabaseUrl: string): Promise<void> {
  await migrate(owner, { migrationsFolder: MIGRATIONS });
  const url = new URL(applicationDatabaseUrl);
  const login = decodeURIComponent(url.username);
  const password = decodeURIComponent(url.password);
  const { rows } = await owner.execute(sql`SELECT 1 FROM pg_roles WHERE rolname = ${login}`);
  const template =
    rows.length === 0 ? "CREATE ROLE %I LOGIN PASSWORD %L IN ROLE application" : "ALTER ROLE %I LOGIN PASSWORD %L";
  await owner.execute(sql.raw(await formatted(owner, template, login, password)));
  await owner.execute(sql.raw(await formatted(owner, "GRANT application TO %I", login, "")));
}
