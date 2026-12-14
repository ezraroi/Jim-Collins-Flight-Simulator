import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { migrateDatabase } from "./database/migrate";
import { migratedTestDatabase } from "./database/test-database";
import {
  jobDataOf,
  jobQueue,
  packageAttemptExpiry,
  queueOwnerSettings,
  queueSettings,
  RETIRED_QUEUES,
  SWEEP_SCHEDULE,
} from "./jobs";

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

describe("each package attempt is a job of its own, which never expires while one of its calls can still succeed (MVP §11, *The Run Harness*)", () => {
  const SETTINGS = { apiKey: "k", baseUrl: "http://fake.test", timeoutMilliseconds: 600_000, transportRetries: 2 };

  test("the expiry covers three model steps (the Package Designer's two turns and the Gate) of three attempts, each call its timeout for every transport try and the SDK's longest wait between them, plus a margin", () => {
    expect(packageAttemptExpiry(SETTINGS)).toBe(17_340);
    expect(packageAttemptExpiry({ ...SETTINGS, timeoutMilliseconds: 1_500, transportRetries: 0 })).toBe(74);
  });

  test("a package-attempt job carries its key fields and the expiry the worker's settings give it", async () => {
    const queue = jobQueue(started(), { "package-attempt": packageAttemptExpiry(SETTINGS) });
    await queue.send("package-attempt", { flightId: "flight-c", attempt: "2" });
    const [job] = await started().fetch("package-attempt");
    expect(job).toMatchObject({ data: { flightId: "flight-c", attempt: "2" }, expireInSeconds: 17_340 });
  });

  test("a package attempt that fails for good passes to *preparation-failed*", async () => {
    expect(await started().getQueue("package-attempt")).toMatchObject({ deadLetter: "preparation-failed" });
  });
});

describe("the migration sets the debrief's dead letter on a database whose queue already exists (IF-17; MVP §11, *The Run Harness*)", () => {
  test("a debrief queue with no dead letter passes to *debrief-failed* once the migration runs again", async () => {
    const { ownerPool, applicationUrl } = database();
    const owner = new PgBoss(queueOwnerSettings(ownerPool));
    await owner.start();
    await owner.updateQueue("debrief", { deadLetter: null });
    expect(await owner.getQueue("debrief")).not.toMatchObject({ deadLetter: "debrief-failed" });
    await owner.stop({ graceful: false });
    await migrateDatabase(ownerPool, applicationUrl, new PgBoss(queueOwnerSettings(ownerPool)));
    expect(await started().getQueue("debrief")).toMatchObject({ deadLetter: "debrief-failed" });
  });
});

describe("the migration sets the dispute decision's dead letter on a database whose queue already exists (IF-25; MVP §11, *The Run Harness*)", () => {
  test("a dispute-decision queue with no dead letter passes to *decision-failed* once the migration runs again", async () => {
    const { ownerPool, applicationUrl } = database();
    const owner = new PgBoss(queueOwnerSettings(ownerPool));
    await owner.start();
    await owner.updateQueue("dispute-decision", { deadLetter: null });
    expect(await owner.getQueue("dispute-decision")).not.toMatchObject({ deadLetter: "decision-failed" });
    await owner.stop({ graceful: false });
    await migrateDatabase(ownerPool, applicationUrl, new PgBoss(queueOwnerSettings(ownerPool)));
    expect(await started().getQueue("dispute-decision")).toMatchObject({ deadLetter: "decision-failed" });
  });
});

describe("the Session Analyzer's queue holds at most one job for a flight, queued or running, and passes a job that fails for good to its dead letter (MVP §9; MVP §11, *The Run Harness*)", () => {
  test("a second job for the same flight is taken as already queued and adds nothing; another flight's job is queued", async () => {
    const queue = jobQueue(started());
    await queue.send("session-analyzer", { flightId: "flight-sa-1", retry: 0 });
    await queue.send("session-analyzer", { flightId: "flight-sa-1", retry: 3 });
    await queue.send("session-analyzer", { flightId: "flight-sa-2", retry: 0 });
    const jobs = await started().fetch("session-analyzer", { batchSize: 10 });
    expect(jobs.map((j) => j.data)).toHaveLength(2);
    expect(jobs.map((j) => j.data)).toEqual(
      expect.arrayContaining([
        { flightId: "flight-sa-1", retry: 0 },
        { flightId: "flight-sa-2", retry: 0 },
      ]),
    );
    await queue.send("session-analyzer", { flightId: "flight-sa-1", retry: 3 });
    expect(await started().fetch("session-analyzer", { batchSize: 10 })).toEqual([]);
  });

  test("a job queued before its data carried a retry reads as retry 0 (L8)", () => {
    expect(jobDataOf("session-analyzer", { flightId: "flight-old" })).toEqual({ flightId: "flight-old", retry: 0 });
  });

  test("a Session Analyzer job that fails for good passes to *session-analyzer-failed*", async () => {
    expect(await started().getQueue("session-analyzer")).toMatchObject({
      policy: "exclusive",
      deadLetter: "session-analyzer-failed",
    });
  });

  test("the migration gives a Session Analyzer queue made before this policy its policy and dead letter", async () => {
    const { ownerPool, applicationUrl } = database();
    const owner = new PgBoss(queueOwnerSettings(ownerPool));
    await owner.start();
    await owner.deleteQueue("session-analyzer");
    await owner.createQueue("session-analyzer", { retryLimit: 2 });
    expect(await owner.getQueue("session-analyzer")).toMatchObject({ policy: "standard" });
    await owner.stop({ graceful: false });
    await migrateDatabase(ownerPool, applicationUrl, new PgBoss(queueOwnerSettings(ownerPool)));
    expect(await started().getQueue("session-analyzer")).toMatchObject({
      policy: "exclusive",
      deadLetter: "session-analyzer-failed",
    });
  });
});

describe("the migration leaves no queue or schedule under a retired job name (MVP §11, *How the application runs*; pg-boss's documentation)", () => {
  test("the sweep's queue and schedule under its retired name are removed once the migration runs again; the sweep's own stays", async () => {
    const { ownerPool, applicationUrl } = database();
    const owner = new PgBoss(queueOwnerSettings(ownerPool));
    await owner.start();
    for (const name of RETIRED_QUEUES) {
      await owner.createQueue(name);
      await owner.schedule(name, SWEEP_SCHEDULE, {});
    }
    await owner.stop({ graceful: false });
    await migrateDatabase(ownerPool, applicationUrl, new PgBoss(queueOwnerSettings(ownerPool)));
    for (const name of RETIRED_QUEUES) expect(await started().getQueue(name)).toBeNull();
    const retired = new Set<string>(RETIRED_QUEUES);
    const { rows } = await ownerPool.query<{ name: string }>("SELECT name FROM pgboss.schedule");
    expect(rows.filter((r) => retired.has(r.name))).toEqual([]);
    expect(await started().getQueue("sweep")).not.toBeNull();
  });
});
