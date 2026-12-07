// MVP §11, *The guardrails*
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
    testDatabase: { ownerUrl: string; template: string } | { failed: string };
  }
}

const SERVER_SETTINGS = ["max_connections=1000", "fsync=off", "synchronous_commit=off", "autovacuum=off"];

export default async function setup(project: TestProject): Promise<(() => Promise<void>) | undefined> {
  // MVP §11, *The guardrails*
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
