// MVP §11, *Errors, retries and logs*, L2
import type { Job } from "pg-boss";
import { errorName, log, standardOutput, type WriteLine } from "@/mechanics/log";

export function jobHandler(
  name: string,
  handle: (data: unknown) => Promise<void>,
  write: WriteLine = standardOutput,
): (jobs: Job<unknown>[]) => Promise<void> {
  return async (jobs) => {
    for (const job of jobs) {
      try {
        await handle(job.data);
      } catch (error) {
        log({ level: "error", event: "job-failed", job: name, jobId: job.id, error: errorName(error) }, write);
        throw error;
      }
    }
  };
}
