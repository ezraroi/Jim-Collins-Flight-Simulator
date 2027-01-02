import { describe, expect, test } from "vitest";
import { migratedTestDatabase } from "./test-database";

const database = migratedTestDatabase();

const PILOT = "00000000-0000-4000-8000-000000000001";

describe("the application's role adds to the pilot directory and never rewrites it; the owner role creates the tables (MVP §11, *How a pilot identifies themself*, *The flight record*)", () => {
  test("the application's role adds a pilot and an identity, and reads them", async () => {
    const pool = database().applicationPool;
    await pool.query("INSERT INTO pilots (pilot_id, address) VALUES ($1, 'privileges@example.test')", [PILOT]);
    await pool.query(
      "INSERT INTO sign_in_identities (provider, account_id, pilot_id) VALUES ('credential', 'privileges-1', $1)",
      [PILOT],
    );
    const { rows } = await pool.query("SELECT pilot_id FROM sign_in_identities WHERE account_id = 'privileges-1'");
    expect(rows).toEqual([{ pilot_id: PILOT }]);
  });

  test.each([
    "UPDATE sign_in_identities SET pilot_id = pilot_id",
    "DELETE FROM sign_in_identities",
    "TRUNCATE sign_in_identities",
    "UPDATE pilots SET address = address",
    "DELETE FROM pilots",
    "TRUNCATE pilots",
    "UPDATE flight_events SET data = data",
    "DELETE FROM flight_events",
    "TRUNCATE flight_events",
    "UPDATE package_events SET data = data",
    "DELETE FROM package_events",
    "TRUNCATE package_events",
  ])("the database refuses the application's role: %s", async (statement) => {
    await expect(database().applicationPool.query(statement)).rejects.toThrow(/permission denied/);
  });

  test.each([
    "CREATE TABLE planted (id int)",
    "DROP TABLE pilots",
    "ALTER TABLE pilots ADD COLUMN planted int",
    "DROP TABLE flight_events",
    "DROP TABLE package_events",
    "ALTER TABLE flight_events DROP CONSTRAINT flight_events_key",
  ])("only the owner role changes the tables: %s", async (statement) => {
    await expect(database().applicationPool.query(statement)).rejects.toThrow(/permission denied|must be owner/);
  });
});
