import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { migratedTestDatabase } from "./database/test-database";
import { jobQueue, queueSettings } from "./jobs";

const database = migratedTestDatabase();
let boss: PgBoss | undefined;
const started = () => {
  if (boss === undefined) throw new Error("the queue is not started");
  return boss;
};

beforeAll(async () => {
  boss = new PgBoss(queueSettings(database().applicationUrl, true));
  await boss.start();
});

afterAll(async () => {
  await boss?.stop({ graceful: false });
});

describe("the job queue holds only pointers, and the application's role runs it (MVP §11, L4, *The guardrails*)", () => {
  test("the application's role sends a job and the worker fetches its key fields", async () => {
    await jobQueue(started()).send("prepare-flight", { flightId: "flight-a" });
    const [job] = await started().fetch("prepare-flight");
    expect(job?.data).toEqual({ flightId: "flight-a" });
  });

  test("a job whose data holds more than its key fields is not sent", async () => {
    const planted = { flightId: "flight-b", practiceBrief: "record data" };
    await expect(jobQueue(started()).send("prepare-flight", planted)).rejects.toThrow();
  });
});
