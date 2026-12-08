import { randomUUID } from "node:crypto";

export interface ClockAndIds {
  now(): string;
  newId(): string;
}

export const systemClockAndIds: ClockAndIds = {
  now: () => new Date().toISOString(),
  newId: () => randomUUID(),
};
