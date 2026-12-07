// IF-29; #100; MVP §11, *The flight record*; flight-record.schema.ts, `keyOf`
import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { z } from "zod/v4";
import { CHECK_STACK } from "./check-stack";

const Event = z.object({
  flightId: z.string(),
  step: z.string(),
  attempt: z.string(),
  turnIndex: z.number(),
  retry: z.number(),
  outcome: z.string().nullable(),
});
type Event = z.infer<typeof Event>;

const READ = `
SELECT coalesce(json_agg(json_build_object(
  'flightId', e.flight_id, 'step', e.step, 'attempt', e.attempt,
  'turnIndex', e.turn_index, 'retry', e.retry, 'outcome', e.data->>'outcome'
) ORDER BY e.sequence), '[]')
FROM flight_events e JOIN pilots p ON p.pilot_id::text = e.pilot_id
WHERE p.address = :'address';
`;

const FLOWN = `
SELECT coalesce((
  SELECT d.data->'output'->'package'
  FROM flight_events d
  JOIN flight_events f ON f.flight_id = d.flight_id AND f.step = 'package flown' AND d.attempt = f.data->>'packageAttempt'
  JOIN pilots p ON p.pilot_id::text = d.pilot_id
  WHERE p.address = :'address' AND d.step = 'package designer' AND d.data->>'outcome' = 'accepted'
  ORDER BY f.sequence DESC
  LIMIT 1
), 'null')
`;

// compose.yaml, `postgres`; check-stack.ts
function query(address: string, sql: string): unknown {
  const output = execFileSync(
    "docker",
    [
      ...CHECK_STACK,
      "exec",
      "-T",
      "--env",
      "PGOPTIONS=-c default_transaction_read_only=on",
      "postgres",
      "psql",
      "--username=owner",
      "--dbname=flight",
      "--no-align",
      "--tuples-only",
      "--quiet",
      "--set=ON_ERROR_STOP=1",
      `--set=address=${address}`,
      "--file=-",
    ],
    { encoding: "utf8", input: sql },
  );
  return JSON.parse(output);
}

const pilotEvents = (address: string): Event[] => z.array(Event).parse(query(address, READ));

// IF-07
export const flownPackage = (address: string): unknown => query(address, FLOWN);

const keyOf = (e: Event) => [e.flightId, e.step, e.attempt, e.turnIndex, e.retry].join(" | ");

// IF-04
export function currentFlight(address: string): Event[] {
  const events = pilotEvents(address);
  const flightId = events.findLast((e) => e.step === "request")?.flightId;
  return events.filter((e) => e.flightId === flightId);
}

// IF-29
export async function returnWritesNothing(
  address: string,
  leaveAndReturn: () => Promise<void>,
  jobSteps: string[] = [],
): Promise<void> {
  const before = pilotEvents(address);
  await leaveAndReturn();
  const after = pilotEvents(address);
  const kept = new Set(before.map(keyOf));
  expect(after.filter((e) => kept.has(keyOf(e)))).toHaveLength(before.length);
  const written = after.filter((e) => !kept.has(keyOf(e)));
  expect(written.filter((e) => !jobSteps.includes(e.step)).map(keyOf)).toEqual([]);
}

// IF-32
export async function scan(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

// IF-05, IF-16, IF-25
export const PREPARATION = [
  "practice brief",
  "bundle",
  "package designer",
  "code checks",
  "package quality gate",
  "quality gate report",
  "package loop exhausted",
  "preparation failed",
  "package flown",
];
export const AFTER_END = [
  "evaluator",
  "debrief failed",
  "session analyzer",
  "session evidence package",
  "undeclared-help comparison",
  "dropped declarations",
];
export const DECIDING = ["dispute decision", "decision failed"];
