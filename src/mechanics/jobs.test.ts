import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { migratedTestDatabase } from "./database/test-database";
import { jobQueue, packageAttemptExpiry, queueSettings } from "./jobs";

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

// MVP §11, *The Run Harness*: one job for each package attempt, decided jointly with Roi on 7 December 2026
describe("each package attempt is a job of its own, which never expires while one of its calls can still succeed (MVP §11, *The Run Harness*)", () => {
  const SETTINGS = { apiKey: "k", baseUrl: "http://fake.test", timeoutMilliseconds: 600_000, transportRetries: 2 };

  test("the expiry covers two model steps of three attempts, each call its timeout for every transport try and the SDK's longest wait between them, plus a margin", () => {
    // 2 steps × 3 attempts × (600 s × 3 tries + 2 waits × 60 s) + 60 s
    expect(packageAttemptExpiry(SETTINGS)).toBe(11_580);
    expect(packageAttemptExpiry({ ...SETTINGS, timeoutMilliseconds: 1_500, transportRetries: 0 })).toBe(69);
  });

  test("a package-attempt job carries its key fields and the expiry the worker's settings give it", async () => {
    const queue = jobQueue(started(), { "package-attempt": packageAttemptExpiry(SETTINGS) });
    await queue.send("package-attempt", { flightId: "flight-c", attempt: "2" });
    const [job] = await started().fetch("package-attempt");
    expect(job).toMatchObject({ data: { flightId: "flight-c", attempt: "2" }, expireInSeconds: 11_580 });
  });

  test("a package attempt that fails for good passes to *preparation-failed*", async () => {
    expect(await started().getQueue("package-attempt")).toMatchObject({ deadLetter: "preparation-failed" });
  });
});
