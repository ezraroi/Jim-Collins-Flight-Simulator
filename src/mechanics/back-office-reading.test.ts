import { describe, expect, test } from "vitest";
import { FlightEvent, type Step } from "@/authored/flight-record.schema";
import { backOfficeReading } from "./back-office-reading";
import { migratedTestDatabase } from "./database/test-database";
import { flightRecordStore } from "./flight-record-store";
import { fixtureFlownBy } from "./preparation-test-kit";

const database = migratedTestDatabase();
const store = () => flightRecordStore(database().application);
const reading = () => backOfficeReading({ store: store() });

let ids = 0;
const newId = (prefix: string) => `${prefix}-0000-4000-8000-${String(++ids).padStart(12, "0")}`;
let seconds = 0;
const at = () => new Date(Date.UTC(2026, 11, 21, 9, 0, ++seconds)).toISOString();

const appended = async (events: readonly FlightEvent[]) => {
  for (const event of events) {
    const written = await store().append(event);
    expect(written.ok, JSON.stringify(written)).toBe(true);
  }
};

const upTo = (events: readonly FlightEvent[], step: Step) =>
  events.slice(0, events.findIndex((e) => e.step === step) + 1);

const flown = (fixture: "flight-01" | "flight-02" = "flight-01") => {
  const pilotId = newId("51000000");
  const flightId = newId("41000000");
  return { pilotId, flightId, events: fixtureFlownBy(pilotId, flightId, at, fixture) };
};

const listed = async (flightId: string) => (await reading().flights()).find((f) => f.flightId === flightId);

const readable = async (flightId: string) => {
  const flight = await listed(flightId);
  if (flight?.active !== false) throw new Error("the flight is listed, and not active");
  return flight;
};

const flagsOf = async (flightId: string) => (await readable(flightId)).flags;

const asCopy = (event: FlightEvent, change: Record<string, unknown>) => FlightEvent.parse({ ...event, ...change });

describe("the back office lists every flight with where it stands; an active flight shows only its key facts (#177; MVP §1; IF-04)", () => {
  test.each<[Step, string]>([
    ["request", "preparing"],
    ["package flown", "active"],
    ["runtime", "active"],
    ["end flight", "ended"],
    ["debrief shown", "debriefed"],
  ])(
    "a flight up to %s stands %s, is active, and shows only its pilot, when it started and where it stands",
    async (step, stands) => {
      const { pilotId, flightId, events } = flown();
      await appended(upTo(events, step));
      expect(await listed(flightId)).toStrictEqual({
        flightId,
        pilotId,
        startedAt: events[0]?.at,
        stands,
        active: true,
      });
    },
  );

  test("a flight its pilot has left is debriefed and shows its aim, client, turns, model calls and flags", async () => {
    const { pilotId, flightId, events } = flown();
    await appended(events);
    expect(await listed(flightId)).toStrictEqual({
      flightId,
      pilotId,
      startedAt: events[0]?.at,
      stands: "debriefed",
      active: false,
      aim: "PC §9.4 Investigation",
      clientName: "Daniel Okafor",
      turns: 10,
      modelCalls: 21,
      flags: {
        refusals: [],
        sentBack: 0,
        missingDebrief: false,
        undeclaredHelp: [],
        packageProblems: 0,
        disputes: 4,
        feedback: 1,
      },
    });
  });

  test("a flight that could not be prepared is readable at once, with nothing of a conversation", async () => {
    const { pilotId, flightId, events } = flown();
    const [request, brief] = events;
    if (request === undefined || brief === undefined) throw new Error("the fixture starts with a request and a brief");
    await appended([request, brief, asCopy(request, { step: "preparation failed", at: at(), data: {} })]);
    expect(await listed(flightId)).toMatchObject({
      pilotId,
      stands: "no flight prepared",
      active: false,
      aim: "PC §9.4 Investigation",
      clientName: "Daniel Okafor",
      turns: null,
      modelCalls: 0,
    });
  });

  test("the Gate sending packages back is flagged, by how many it sent back", async () => {
    const { flightId, events } = flown();
    const [request, brief] = events;
    if (request === undefined || brief === undefined) throw new Error("the fixture starts with a request and a brief");
    const sentBack = (attempt: string) =>
      asCopy(request, {
        step: "quality gate report",
        attempt,
        at: at(),
        data: {
          producedWith: {
            qualityGateReportSchema: "fixture",
            packageQualityRubric: "fixture",
            packageQualityGateRoleContract: "fixture",
          },
          verdict: "revise",
          blockingReasons: [{ ruleId: "R1", reason: "BACK-OFFICE" }],
          recommendedChanges: [],
        },
      });
    await appended([
      request,
      brief,
      sentBack("1"),
      sentBack("2"),
      sentBack("3"),
      asCopy(request, { step: "package loop exhausted", at: at(), data: {} }),
    ]);
    expect(await flagsOf(flightId)).toMatchObject({ sentBack: 3 });
  });

  test("refusals and failures are flagged by component", async () => {
    const { flightId, events } = flown();
    const firstTurn = events.findIndex((e) => e.step === "runtime");
    const turn = events[firstTurn];
    if (turn?.step !== "runtime") throw new Error("the fixture has a Runtime turn");
    const refused = asCopy(turn, { data: { ...turn.data, outcome: "refused", reasons: ["BACK-OFFICE"] } });
    const failed = asCopy(turn, {
      retry: 1,
      data: {
        context: turn.data.context,
        outputSchema: turn.data.outputSchema,
        outcome: "failed",
        error: { message: "BACK-OFFICE", retryable: true },
        stamp: turn.data.stamp,
      },
    });
    await appended([
      ...events.slice(0, firstTurn),
      refused,
      failed,
      asCopy(turn, { retry: 2 }),
      ...events.slice(firstTurn + 1),
    ]);
    expect((await flagsOf(flightId)).refusals).toStrictEqual([{ component: "Runtime", refused: 1, failed: 1 }]);
    expect((await readable(flightId)).modelCalls).toBe(23);
  });

  test("a flight its pilot left with no debrief shown is ended, with its missing debrief flagged", async () => {
    const { flightId, events } = flown();
    const ending = upTo(events, "end flight");
    const last = ending.at(-1);
    if (last === undefined) throw new Error("the fixture ends a flight");
    await appended([
      ...ending,
      asCopy(last, { step: "debrief failed", at: at(), data: {} }),
      asCopy(last, { step: "debrief closed", at: at(), data: {} }),
    ]);
    expect(await listed(flightId)).toMatchObject({ stands: "ended", active: false, flags: { missingDebrief: true } });
  });

  test("help the Runtime did not declare is flagged by its turns", async () => {
    const { flightId, events } = flown("flight-02");
    await appended(events);
    expect((await flagsOf(flightId)).undeclaredHelp).toStrictEqual([4]);
  });

  test("a package problem the Evaluator recorded is flagged", async () => {
    const { flightId, events } = flown();
    await appended(
      events.map((e) =>
        e.step === "evaluator" && e.data.outcome === "accepted"
          ? asCopy(e, {
              data: {
                ...e.data,
                output: Object.assign({}, e.data.output, {
                  packageProblems: [{ what: "BACK-OFFICE", evidence: [{ from: "pilot", quote: "BACK-OFFICE" }] }],
                }),
              },
            })
          : e,
      ),
    );
    expect((await flagsOf(flightId)).packageProblems).toBe(1);
  });

  test("every pilot's flights are listed, newest first", async () => {
    const older = flown();
    const newer = flown();
    await appended(upTo(older.events, "request"));
    await appended(upTo(newer.events, "request"));
    const flightIds = (await reading().flights()).map((f) => f.flightId);
    expect(flightIds.indexOf(newer.flightId)).toBeLessThan(flightIds.indexOf(older.flightId));
    expect(older.pilotId).not.toBe(newer.pilotId);
  });
});
