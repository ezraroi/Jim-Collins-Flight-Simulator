type LogLine =
  | { level: "error"; event: "unexpected-failure"; method: string; route: string; error: string }
  | { level: "error" | "warn" | "info"; event: "sign-in-library" }
  | { level: "error"; event: "job-failed"; job: string; jobId: string; error: string }
  | { level: "error"; event: "queue-error" }
  | { level: "info"; event: "sweep"; flights: number; due: number }
  | { level: "info"; event: "worker-started" }
  | { level: "info"; event: "worker-stopping"; signal: string };

export type WriteLine = (line: string) => void;

export const standardOutput: WriteLine = (line) => {
  process.stdout.write(`${line}\n`);
};

export const log = (line: LogLine, write: WriteLine = standardOutput): void => {
  write(JSON.stringify(line));
};

export const errorName = (error: unknown): string => (error instanceof Error ? error.constructor.name : typeof error);
