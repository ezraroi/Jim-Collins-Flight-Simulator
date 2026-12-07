// MVP §11, *The guardrails*: a database test runs against a throwaway, migrated PostgreSQL, and fails without Docker
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Client, Pool } from "pg";
import { afterAll, beforeAll, inject } from "vitest";
import { systemClockAndIds } from "../clock-and-ids";

export interface TestDatabase {
  application: NodePgDatabase;
  applicationPool: Pool;
  applicationUrl: string;
  ownerPool: Pool;
}

// test-database-setup.ts: one key for every file's copy of the template, since a copy waits for no other
const COPYING = 7_919;
const APPLICATION_PASSWORD = "throwaway-application-password";

// each file its own copy of the migrated template, and its own login in the application's role, so no file sees another's rows or role changes
async function copyOfTemplate(ownerUrl: string, template: string): Promise<{ owner: URL; application: URL }> {
  const suffix = systemClockAndIds.newId().replaceAll("-", "_");
  const database = `flight_${suffix}`;
  const login = `application_login_${suffix}`;
  const admin = new Client({ connectionString: ownerUrl });
  await admin.connect();
  try {
    await admin.query("SELECT pg_advisory_lock($1)", [COPYING]);
    await admin.query(
      `CREATE DATABASE ${admin.escapeIdentifier(database)} TEMPLATE ${admin.escapeIdentifier(template)}`,
    );
    await admin.query(
      `CREATE ROLE ${admin.escapeIdentifier(login)} LOGIN PASSWORD ${admin.escapeLiteral(APPLICATION_PASSWORD)} IN ROLE application`,
    );
  } finally {
    await admin.end();
  }
  const owner = new URL(ownerUrl);
  owner.pathname = `/${database}`;
  const application = new URL(owner);
  application.username = login;
  application.password = APPLICATION_PASSWORD;
  return { owner, application };
}

export function migratedTestDatabase(): () => TestDatabase {
  let database: TestDatabase | undefined;
  const cleanups: (() => Promise<unknown>)[] = [];

  beforeAll(async () => {
    const server = inject("testDatabase");
    if ("failed" in server) throw new Error(`the test database did not start: ${server.failed}`);
    const { owner, application } = await copyOfTemplate(server.ownerUrl, server.template);
    const ownerPool = new Pool({ connectionString: owner.href });
    cleanups.push(() => ownerPool.end());
    const applicationPool = new Pool({ connectionString: application.href });
    cleanups.push(() => applicationPool.end());
    database = {
      application: drizzle(applicationPool),
      applicationPool,
      applicationUrl: application.href,
      ownerPool,
    };
  });

  afterAll(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup();
  });

  return () => {
    if (database === undefined) throw new Error("the test database is not started");
    return database;
  };
}
