import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { z } from "zod/v4";
import { CHECK_STACK } from "./check-stack";

const Event = z.object({
  flightId: z.string(),
  preparationId: z.string().nullable(),
  step: z.string(),
  attempt: z.string(),
  turnIndex: z.number(),
  retry: z.number(),
  outcome: z.string().nullable(),
});
type Event = z.infer<typeof Event>;

// ADR 0003
const EVENTS = `
WITH events AS (
  SELECT sequence AS place, 0::bigint AS within, NULL::text AS preparation_id, flight_id, pilot_id, step, attempt, turn_index, retry, data
  FROM flight_events
  UNION ALL
  SELECT c.sequence, e.sequence, e.preparation_id, c.flight_id, c.pilot_id, e.step, e.attempt, e.turn_index, e.retry, e.data
  FROM package_events e
  JOIN flight_events c ON c.step = 'preparation chosen' AND c.data->>'preparationId' = e.preparation_id
  WHERE NOT EXISTS (
    SELECT 1 FROM flight_events later
    WHERE later.flight_id = c.flight_id AND later.step = c.step AND later.sequence > c.sequence
  )
)
`;

const READ = `${EVENTS}
SELECT coalesce(json_agg(json_build_object(
  'flightId', e.flight_id, 'preparationId', e.preparation_id, 'step', e.step, 'attempt', e.attempt,
  'turnIndex', e.turn_index, 'retry', e.retry, 'outcome', e.data->>'outcome'
) ORDER BY e.place, e.within), '[]')
FROM events e JOIN pilots p ON p.pilot_id::text = e.pilot_id
WHERE p.address = :'address';
`;

const FLOWN = `${EVENTS}
SELECT coalesce((
  SELECT jsonb_set(
    ((first.data->'output')::jsonb || (second.data->'output')::jsonb) - 'collinsResponses',
    '{scenarioWorld,simulatedClient,name}',
    (brief.data->'scenarioVariationConstraints'->'simulatedClientName')::jsonb
  )
  FROM events f
  JOIN events brief ON brief.flight_id = f.flight_id AND brief.step = 'practice brief' AND brief.within = 0
  JOIN events first ON first.flight_id = f.flight_id AND first.attempt = f.data->>'packageAttempt'
    AND first.step = 'package designer' AND first.turn_index = 1 AND first.data->>'outcome' = 'accepted'
  JOIN events second ON second.flight_id = f.flight_id AND second.attempt = f.data->>'packageAttempt'
    AND second.step = 'package designer' AND second.turn_index = 2 AND second.data->>'outcome' = 'accepted'
  JOIN pilots p ON p.pilot_id::text = f.pilot_id
  WHERE p.address = :'address' AND f.step = 'package flown'
  ORDER BY f.place DESC
  LIMIT 1
), 'null')
`;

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

const PILOT_ID = `
SELECT to_json(pilot_id::text) FROM pilots WHERE address = :'address';
`;

export const pilotIdOf = (address: string): string => z.string().parse(query(address, PILOT_ID));

const pilotEvents = (address: string): Event[] => z.array(Event).parse(query(address, READ));

export const flownPackage = (address: string): unknown => query(address, FLOWN);

const FlownClient = z.object({
  organization: z.object({ name: z.string() }),
  scenarioWorld: z.object({ simulatedClient: z.object({ name: z.string(), jobTitle: z.string() }) }),
});

// IF-07, IF-09
export function clientOnScreen(address: string): string {
  const { organization, scenarioWorld } = FlownClient.parse(flownPackage(address));
  const { name, jobTitle } = scenarioWorld.simulatedClient;
  return `${name}${jobTitle}, ${organization.name}`;
}

const BUNDLE = `${EVENTS}
SELECT coalesce((
  SELECT b.data
  FROM events b
  JOIN events r ON r.flight_id = b.flight_id AND r.step = 'request'
  JOIN pilots p ON p.pilot_id::text = b.pilot_id
  WHERE p.address = :'address' AND b.step = 'bundle'
  ORDER BY r.place DESC
  LIMIT 1
), 'null')
`;

const Bundle = z.object({
  id: z.string(),
  drawnConceptId: z.string(),
  entries: z.array(
    z.object({
      nodeId: z.string(),
      nodeName: z.string(),
      sections: z.array(
        z.object({
          heading: z.string().nullable(),
          level: z.number(),
          text: z.string(),
        }),
      ),
    }),
  ),
});

export const flightBundle = (address: string): z.infer<typeof Bundle> => Bundle.parse(query(address, BUNDLE));

// MVP §11, *The Run Harness*; ADR 0003
const keyOf = (e: Event) => [e.preparationId ?? e.flightId, e.step, e.attempt, e.turnIndex, e.retry].join(" | ");

export function activeFlight(address: string): Event[] {
  const events = pilotEvents(address);
  const flightId = events.findLast((e) => e.step === "request")?.flightId;
  return events.filter((e) => e.flightId === flightId);
}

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
  const asked = new Set(after.filter((e) => e.step === "request").map((e) => e.flightId));
  const written = after.filter((e) => !kept.has(keyOf(e)) && asked.has(e.flightId));
  expect(written.filter((e) => !jobSteps.includes(e.step)).map(keyOf)).toEqual([]);
}

export async function scan(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

// IF-05, IF-33
export const pulsingIn = (region: Locator): Promise<number> =>
  region.evaluate(
    (element) =>
      element.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations === Infinity).length,
  );

// IF-05, IF-33
export async function holdsStillWhenAsked(page: Page, region: Locator): Promise<void> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => pulsingIn(region)).toBe(0);
  await page.emulateMedia({ reducedMotion: null });
}

export const PREPARATION = [
  "practice brief",
  "preparation chosen",
  "preparation opened",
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
  "consolidator",
  "consolidation failed",
  "evaluator",
  "debrief failed",
  "session analyzer",
  "session evidence package",
  "undeclared-help comparison",
  "dropped declarations",
  "shared quotes",
];
export const DECIDING = ["dispute decision", "decision failed"];

const LANGUAGE = `${EVENTS}
SELECT coalesce(json_agg(json_build_object(
  'step', e.step,
  'chosen', e.data->>'language',
  'received', e.data->'stamp'->'producedWith'->>'flight-language-text',
  'text', (
    SELECT p->>'content' FROM json_array_elements((e.data->'context'->'parts')::json) p
    WHERE p->>'artifact' = 'flight-language-text'
  )
) ORDER BY e.place, e.within), '[]')
FROM events e JOIN pilots p ON p.pilot_id::text = e.pilot_id
WHERE p.address = :'address' AND (e.step = 'request' OR e.data->'stamp' IS NOT NULL);
`;

const LanguageEvent = z.object({
  step: z.string(),
  chosen: z.string().nullable(),
  received: z.string().nullable(),
  text: z.string().nullable(),
});

export const languageEvents = (address: string): z.infer<typeof LanguageEvent>[] =>
  z.array(LanguageEvent).parse(query(address, LANGUAGE));

const REOPENED = `
SELECT coalesce(json_agg(json_build_object(
  'flightId', e.flight_id, 'retry', e.retry, 'reopenedBy', e.data->>'reopenedBy'
) ORDER BY e.sequence), '[]')
FROM flight_events e JOIN pilots p ON p.pilot_id::text = e.pilot_id
WHERE p.address = :'address' AND e.step = 'session analyzer reopened';
`;

const Reopening = z.object({ flightId: z.string(), retry: z.number(), reopenedBy: z.string() });

// #182
export const reopenings = (address: string): z.infer<typeof Reopening>[] =>
  z.array(Reopening).parse(query(address, REOPENED));
