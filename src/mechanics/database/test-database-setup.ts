// MVP §11, *The guardrails*: one throwaway PostgreSQL for the whole Vitest run, migrated once into a template that each database test file copies (test-database.ts)
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { Pool } from "pg";
import { PgBoss } from "pg-boss";
import type { TestProject } from "vitest/node";
import { queueOwnerSettings } from "../jobs";
import { migrateDatabase } from "./migrate";

const IMAGE = "postgres:18";
const TEMPLATE = "flight_template";

declare module "vitest" {
  export interface ProvidedContext {
    // the owner's URL of the server's maintenance database and the migrated template, or why the server did not start
    testDatabase: { ownerUrl: string; template: string } | { failed: string };
  }
}

// a throwaway server: every file's pools and job queues at once, and no durability or autovacuum, which could connect to the template while a file copies it
const SERVER_SETTINGS = ["max_connections=1000", "fsync=off", "synchronous_commit=off", "autovacuum=off"];

export default async function setup(project: TestProject): Promise<(() => Promise<void>) | undefined> {
  // a file with no database test still runs without Docker; a database test fails, in test-database.ts, rather than skipping
  let container;
  try {
    container = await new PostgreSqlContainer(IMAGE)
      .withUsername("owner")
      .withPassword("throwaway-owner-password")
      .withDatabase(TEMPLATE)
      .withCommand(["postgres", ...SERVER_SETTINGS.flatMap((s) => ["-c", s])])
      .start();
  } catch (error) {
    project.provide("testDatabase", { failed: error instanceof Error ? error.message : String(error) });
    return undefined;
  }
  const started = container;
  try {
    // the template is copied only while nothing is connected to it, so its pool ends here
    const ownerPool = new Pool({ connectionString: started.getConnectionUri() });
    try {
      const applicationUrl = new URL(started.getConnectionUri());
      applicationUrl.username = "application_login";
      applicationUrl.password = "throwaway-application-password";
      await migrateDatabase(ownerPool, applicationUrl.href, new PgBoss(queueOwnerSettings(ownerPool)));
    } finally {
      await ownerPool.end();
    }
  } catch (error) {
    await started.stop();
    throw error;
  }
  const ownerUrl = new URL(started.getConnectionUri());
  ownerUrl.pathname = "/postgres";
  project.provide("testDatabase", { ownerUrl: ownerUrl.href, template: TEMPLATE });
  return async () => {
    await started.stop();
  };
}
