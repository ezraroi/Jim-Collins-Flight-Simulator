import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  FLIGHT_RECORD_SCHEMA_VERSION,
  FlightEvent,
  FlightRecord,
  MODEL_CALL_STEPS,
  type Step,
} from "@/authored/flight-record.schema";
import type { ClockAndIds } from "./clock-and-ids";
import { migratedTestDatabase } from "./database/test-database";
import { recordDesignTeamRead } from "./design-team-read";
import { flightRecordStore } from "./flight-record-store";
import { conversationOf } from "./conversation";
import { SCREEN_STEPS, screenState } from "./screen-state";

const database = migratedTestDatabase();
const store = () => flightRecordStore(database().application);
const AT = "2026-12-07T12:00:00.000Z";
const clockAndIds: ClockAndIds = {
  now: () => AT,
  newId: () => {
    throw new Error("a design-team read creates no ID");
  },
};
const services = () => ({ store: store(), clockAndIds });

let flights = 0;
const newFlight = () => `40000000-0000-4000-8000-${String(++flights).padStart(12, "0")}`;
const PILOT = "50000000-0000-4000-8000-000000000001";

const asked = async (pilotId = PILOT) => {
  const flightId = newFlight();
  const written = await store().append({
    flightId,
    step: "request",
    attempt: "",
    turnIndex: 0,
    retry: 0,
    pilotId,
    at: AT,
    data: { language: "english" },
  });
  expect(written.ok).toBe(true);
  return flightId;
};

const read = (flightId: string, more: Partial<Parameters<typeof recordDesignTeamRead>[1]> = {}) => ({
  flightId,
  read: "1",
  readBy: "Roi",
  why: "a flight visibly went wrong",
  findings: "The temptation never tempted.",
  ...more,
});

describe("a developer command writes a design-team read event with who read, why and the findings, keyed by its read number, carrying the flight's pilotId (MVP §1, §5 row 10, §9)", () => {
  test("the read is written under its read number, with the pilotId of the pilot who flew the flight", async () => {
    const flightId = await asked();
    const written = await recordDesignTeamRead(services(), read(flightId));
    expect(written.ok).toBe(true);
    expect((await store().flight(PILOT, flightId)).at(-1)).toEqual({
      flightId,
      step: "design-team read",
      attempt: "1",
      turnIndex: 0,
      retry: 0,
      pilotId: PILOT,
      at: AT,
      data: { readBy: "Roi", why: "a flight visibly went wrong", findings: "The temptation never tempted." },
      schemaVersion: FLIGHT_RECORD_SCHEMA_VERSION,
    });
  });

  test("a second read of one flight is written under its own number", async () => {
    const flightId = await asked();
    await recordDesignTeamRead(services(), read(flightId));
    const second = await recordDesignTeamRead(services(), read(flightId, { read: "2", why: "a criterion dispute" }));
    expect(second.ok).toBe(true);
    expect((await store().flight(PILOT, flightId)).filter((e) => e.step === "design-team read")).toHaveLength(2);
  });

  test("the command run twice with one read number is refused, and the first read stands", async () => {
    const flightId = await asked();
    await recordDesignTeamRead(services(), read(flightId));
    const again = await recordDesignTeamRead(services(), read(flightId, { findings: "A second thought." }));
    expect(again.ok).toBe(false);
    const reads = (await store().flight(PILOT, flightId)).filter((e) => e.step === "design-team read");
    expect(reads.map((e) => e.data)).toEqual([
      { readBy: "Roi", why: "a flight visibly went wrong", findings: "The temptation never tempted." },
    ]);
  });

  test("a read of a flight the record does not hold is not ok, and nothing is written", async () => {
    const flightId = newFlight();
    const notRecorded = await recordDesignTeamRead(services(), read(flightId));
    expect(notRecorded.ok).toBe(false);
    expect(await store().requestOf(flightId)).toBeUndefined();
  });

  test.each([
    ["a reason the schema does not name", { why: "curiosity" }],
    ["a read number that is not a positive whole number", { read: "0" }],
    ["no reader", { readBy: "" }],
    ["no findings", { findings: "" }],
  ])("a read with %s is not ok, and its reasons do not repeat the findings", async (_, more) => {
    const flightId = await asked();
    const notRecorded = await recordDesignTeamRead(services(), read(flightId, more));
    expect(notRecorded.ok).toBe(false);
    expect(JSON.stringify(notRecorded)).not.toContain("The temptation never tempted.");
    expect((await store().flight(PILOT, flightId)).map((e) => e.step)).toEqual(["request"]);
  });
});

const FIXTURE = FlightRecord.parse(
  JSON.parse(readFileSync(new URL("./fixtures/flight-01-record.json", import.meta.url), "utf8")),
);
const fixtureUntil = (pilotId: string, flightId: string, last?: Step): FlightEvent[] =>
  (last === undefined ? FIXTURE : FIXTURE.slice(0, FIXTURE.findIndex((e) => e.step === last) + 1)).map((event) => {
    const moved = { ...event, pilotId, flightId };
    if (!(moved.step in MODEL_CALL_STEPS) || !("stamp" in moved.data)) return moved;
    return FlightEvent.parse({
      ...moved,
      data: {
        ...moved.data,
        context: { parts: [{ artifact: "role-contract", version: "fixture" }], request: {} },
        stamp: { ...moved.data.stamp, producedWith: { "role-contract": "fixture" } },
      },
    });
  });
const ended = (pilotId: string, flightId: string, step: Step): FlightEvent =>
  FlightEvent.parse({ flightId, pilotId, step, attempt: "", turnIndex: 0, retry: 0, at: AT, data: {} });

let pilots = 1;
const newPilot = () => `50000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;
const FINDINGS = "Planted findings: the package's attractive failure was weak.";

const STANDS: [string, (pilotId: string, flightId: string) => FlightEvent[]][] = [
  ["preparing", (p, f) => fixtureUntil(p, f, "request")],
  ["ready", (p, f) => fixtureUntil(p, f, "package flown")],
  ["begun", (p, f) => fixtureUntil(p, f, "scene shown")],
  ["no flight could be prepared", (p, f) => [...fixtureUntil(p, f, "request"), ended(p, f, "package loop exhausted")]],
  ["closed", (p, f) => [...fixtureUntil(p, f), ended(p, f, "debrief closed")]],
];

describe("nothing of a design-team read reaches any pilot's screen (MVP §1, §8; IF-04)", () => {
  const screens = async (pilotId: string) => ({
    whole: screenState(await store().pilotFlights(pilotId)),
    shown: screenState(await store().pilotFlights(pilotId, SCREEN_STEPS)),
  });

  test.each(STANDS)(
    "a read of a flight that stands %s leaves its pilot's screen state as it was",
    async (_, events) => {
      const pilotId = newPilot();
      const flightId = newFlight();
      for (const event of events(pilotId, flightId)) expect((await store().append(event)).ok).toBe(true);
      const before = await screens(pilotId);
      const written = await recordDesignTeamRead(services(), { ...read(flightId), findings: FINDINGS });
      expect(written.ok).toBe(true);
      const after = await screens(pilotId);
      expect(after).toEqual(before);
      expect(JSON.stringify(after)).not.toContain(FINDINGS);
    },
  );

  test("a read of a closed past flight does not make it current again, nor change the current one", async () => {
    const pilotId = newPilot();
    const past = newFlight();
    for (const event of STANDS[4]?.[1](pilotId, past) ?? []) expect((await store().append(event)).ok).toBe(true);
    const current = newFlight();
    for (const event of fixtureUntil(pilotId, current, "scene shown"))
      expect((await store().append(event)).ok).toBe(true);
    const before = await screens(pilotId);
    expect((await recordDesignTeamRead(services(), { ...read(past), findings: FINDINGS })).ok).toBe(true);
    expect(await screens(pilotId)).toEqual(before);
    expect(before.shown.current).toEqual({ flightId: current, stands: "begun" });
  });

  test("a read of the flight under way leaves its opening card as it was", async () => {
    const pilotId = newPilot();
    const flightId = newFlight();
    for (const event of fixtureUntil(pilotId, flightId, "scene shown"))
      expect((await store().append(event)).ok).toBe(true);
    const before = await conversationOf(store(), pilotId);
    expect(before?.card).toBeDefined();
    expect((await recordDesignTeamRead(services(), { ...read(flightId), findings: FINDINGS })).ok).toBe(true);
    const after = await conversationOf(store(), pilotId);
    expect(after).toEqual(before);
    expect(JSON.stringify(after)).not.toContain(FINDINGS);
  });

  test("a read of another pilot's flight never reaches this pilot", async () => {
    const pilotId = newPilot();
    const other = newPilot();
    const flightId = newFlight();
    for (const event of fixtureUntil(other, flightId, "scene shown"))
      expect((await store().append(event)).ok).toBe(true);
    expect((await recordDesignTeamRead(services(), { ...read(flightId), findings: FINDINGS })).ok).toBe(true);
    expect(await store().pilotFlights(pilotId)).toEqual([]);
    expect((await store().flight(other, flightId)).at(-1)).toMatchObject({ step: "design-team read", pilotId: other });
  });
});
