// MVP §11, *The guardrails*: a database test runs against a throwaway, migrated PostgreSQL, and fails without Docker
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll } from "vitest";
import { queueOwnerSettings } from "../jobs";
import { migrateDatabase } from "./migrate";

const IMAGE = "postgres:18";

export interface TestDatabase {
  application: NodePgDatabase;
  applicationPool: Pool;
  applicationUrl: string;
  ownerPool: Pool;
}

export function migratedTestDatabase(): () => TestDatabase {
  let database: TestDatabase | undefined;
  const cleanups: (() => Promise<unknown>)[] = [];

  beforeAll(async () => {
    const container = await new PostgreSqlContainer(IMAGE)
      .withUsername("owner")
      .withPassword("throwaway-owner-password")
      .withDatabase("flight")
      .start();
    cleanups.push(() => container.stop());
    const ownerPool = new Pool({ connectionString: container.getConnectionUri() });
    cleanups.push(() => ownerPool.end());
    const applicationUrl = new URL(container.getConnectionUri());
    applicationUrl.username = "application_login";
    applicationUrl.password = "throwaway-application-password";
    await migrateDatabase(ownerPool, applicationUrl.href, new PgBoss(queueOwnerSettings(ownerPool)));
    const applicationPool = new Pool({ connectionString: applicationUrl.href });
    cleanups.push(() => applicationPool.end());
    database = {
      application: drizzle(applicationPool),
      applicationPool,
      applicationUrl: applicationUrl.href,
      ownerPool,
    };
  }, 120_000);

  afterAll(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup();
  });

  return () => {
    if (database === undefined) throw new Error("the test database is not started");
    return database;
  };
}
