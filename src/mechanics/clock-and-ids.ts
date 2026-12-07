// PS-08; MVP §11, *The guardrails*
import { randomUUID } from "node:crypto";

export interface ClockAndIds {
  // flight-record.schema.ts, `at`
  now(): string;
  // MVP §11, *How a pilot identifies themself*
  newId(): string;
}

export const systemClockAndIds: ClockAndIds = {
  now: () => new Date().toISOString(),
  newId: () => randomUUID(),
};
