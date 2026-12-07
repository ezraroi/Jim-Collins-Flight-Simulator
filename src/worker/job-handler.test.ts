import type { Job } from "pg-boss";
import { describe, expect, test } from "vitest";
import { jobHandler } from "./job-handler";

const SECRET = "sk-ant-planted-secret";

const job = (data: unknown): Job<unknown> => ({
  id: "job-1",
  name: "prepare-flight",
  data,
  expireInSeconds: 900,
  heartbeatSeconds: null,
  retryCount: 0,
  signal: new AbortController().signal,
});

const collect = () => {
  const lines: string[] = [];
  return { lines, write: (line: string) => lines.push(line) };
};

describe("the job handler's wrapper logs an unexpected failure and hands the job back to the queue to run again (MVP §11, *Errors, retries and logs*, L2)", () => {
  test("a handler that throws is logged as one JSON line, and the failure reaches the queue", async () => {
    const sink = collect();
    const handle = jobHandler("prepare-flight", () => Promise.reject(new TypeError(SECRET)), sink.write);
    await expect(handle([job({ flightId: "f" })])).rejects.toThrow(TypeError);
    expect(sink.lines.map((line): unknown => JSON.parse(line))).toEqual([
      { level: "error", event: "job-failed", job: "prepare-flight", jobId: "job-1", error: "TypeError" },
    ]);
    expect(sink.lines.join("\n")).not.toContain(SECRET);
  });

  test("a handler that completes is given the job's data and logs nothing", async () => {
    const sink = collect();
    const seen: unknown[] = [];
    const handle = jobHandler(
      "prepare-flight",
      (data) => {
        seen.push(data);
        return Promise.resolve();
      },
      sink.write,
    );
    await handle([job({ flightId: "f" })]);
    expect(seen).toEqual([{ flightId: "f" }]);
    expect(sink.lines).toEqual([]);
  });
});
