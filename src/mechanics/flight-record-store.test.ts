import { describe, expect, test } from "vitest";
import { FLIGHT_RECORD_SCHEMA_VERSION, type ENDINGS, type FlightEvent } from "@/authored/flight-record.schema";
import { migratedTestDatabase } from "./database/test-database";
import { flightRecordStore } from "./flight-record-store";

const database = migratedTestDatabase();
const store = () => flightRecordStore(database().application);

let flights = 0;
const newFlight = () => `00000000-0000-4000-8000-${String(++flights).padStart(12, "0")}`;
const PILOT = "10000000-0000-4000-8000-000000000001";
const OTHER_PILOT = "10000000-0000-4000-8000-000000000002";
const AT = "2026-12-07T10:00:00.000Z";

const request = (flightId: string, pilotId = PILOT): FlightEvent => ({
  flightId,
  step: "request",
  attempt: "",
  turnIndex: 0,
  retry: 0,
  pilotId,
  at: AT,
  data: { language: "english" },
});

const pilotMessage = (flightId: string, text: string): FlightEvent => ({
  flightId,
  step: "pilot message",
  attempt: "",
  turnIndex: 1,
  retry: 0,
  pilotId: PILOT,
  at: AT,
  data: { text },
});

const recorded = (event: FlightEvent): FlightEvent => ({ ...event, schemaVersion: FLIGHT_RECORD_SCHEMA_VERSION });

const PARTS = {
  parts: [
    { artifact: "role-contract", version: "0.9", content: "Part 2" },
    { artifact: "evaluation-report-schema", version: "0.7", content: "schema" },
    { artifact: "flight-transcript", version: "flight | session analyzer |  | 0 | 0", content: [] },
  ],
  request: {},
};

const evaluatorCall = (
  flightId: string,
  producedWith: Record<string, string>,
  context: object | string = PARTS,
): FlightEvent => ({
  flightId,
  step: "evaluator",
  attempt: "",
  turnIndex: 0,
  retry: 0,
  pilotId: PILOT,
  at: AT,
  data: {
    context,
    outputSchema: { name: "EvaluatorOutput", version: "0.7" },
    outcome: "failed",
    error: { message: "overloaded", retryable: true },
    stamp: { component: "Evaluator", model: "a-model", effort: "high", producedWith },
  },
});

describe("the record writer adds an event only where the whole flight still passes the flight-record schema (MVP §11, *The flight record*)", () => {
  test("an event written is read back as written, with the flight-record schema's version, which the store writes whatever the caller says", async () => {
    const flightId = newFlight();
    const written = await store().append({ ...request(flightId), schemaVersion: "0.1" });
    const stands = recorded(request(flightId));
    expect(written).toEqual({ ok: true, value: stands });
    expect(await store().flight(PILOT, flightId)).toEqual([stands]);
  });

  test("a write at a taken key is refused whatever it holds, and the first write stands", async () => {
    const flightId = newFlight();
    await store().append(request(flightId));
    await store().append(pilotMessage(flightId, "first"));
    const second = await store().append(pilotMessage(flightId, "second"));
    expect(second.ok).toBe(false);
    expect((await store().flight(PILOT, flightId)).at(-1)).toEqual(recorded(pilotMessage(flightId, "first")));
  });

  test("two simultaneous writes at one key are put in order: one stands, the other is refused", async () => {
    const flightId = newFlight();
    await store().append(request(flightId));
    const results = await Promise.all(
      ["one", "two", "three"].map((text) => store().append(pilotMessage(flightId, text))),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await store().flight(PILOT, flightId)).filter((e) => e.step === "pilot message")).toHaveLength(1);
  });

  test.each([
    ["package flown", "preparation failed"],
    ["package loop exhausted", "preparation failed"],
    ["preparation failed", "package flown"],
    ["preparation failed", "package loop exhausted"],
  ] as const)(
    "a second ending of one request is refused, and the first stands: %s, then %s (MVP §11, *The Run Harness*)",
    async (first, second) => {
      const flightId = newFlight();
      const ending = (step: (typeof ENDINGS)[number]): FlightEvent =>
        step === "package flown"
          ? { ...request(flightId), step, data: { packageAttempt: "1" } }
          : { ...request(flightId), step, data: {} };
      await store().append(request(flightId));
      expect((await store().append(ending(first))).ok).toBe(true);
      expect((await store().append(ending(second))).ok).toBe(false);
      expect((await store().flight(PILOT, flightId)).map((e) => e.step)).toEqual(["request", first]);
    },
  );

  test("an event of a second pilot in one flight is refused (SC §16.8)", async () => {
    const flightId = newFlight();
    await store().append(request(flightId));
    const other = await store().append({ ...pilotMessage(flightId, "planted"), pilotId: OTHER_PILOT });
    expect(other.ok).toBe(false);
    expect(await store().flight(OTHER_PILOT, flightId)).toEqual([]);
  });

  test("an event that fails its own schema is refused", async () => {
    const flightId = newFlight();
    const refused = await store().append({ ...request(flightId), turnIndex: 3 });
    expect(refused.ok).toBe(false);
    expect(await store().flight(PILOT, flightId)).toEqual([]);
  });

  test("a model call whose stamp names every versioned part of its context is written", async () => {
    const flightId = newFlight();
    await store().append(request(flightId));
    const call = evaluatorCall(flightId, {
      "role-contract": "0.9",
      "evaluation-report-schema": "0.7",
      "flight-transcript": "flight | session analyzer |  | 0 | 0",
    });
    expect((await store().append(call)).ok).toBe(true);
  });

  test.each([
    ["a part's version is missing", { "role-contract": "0.9", "evaluation-report-schema": "0.7" }],
    [
      "a part's version differs",
      {
        "role-contract": "0.9",
        "evaluation-report-schema": "0.6",
        "flight-transcript": "flight | session analyzer |  | 0 | 0",
      },
    ],
  ])("an event whose stamp is incomplete is refused: %s", async (_, producedWith) => {
    const flightId = newFlight();
    await store().append(request(flightId));
    const refused = await store().append(evaluatorCall(flightId, producedWith));
    expect(refused.ok).toBe(false);
    expect(await store().flight(PILOT, flightId)).toHaveLength(1);
  });

  test("a model call whose context holds a part with no version is refused (MVP §11, *The Run Harness*)", async () => {
    const flightId = newFlight();
    await store().append(request(flightId));
    const unversioned = { parts: [{ artifact: "role-contract", content: "Part 2" }], request: {} };
    expect((await store().append(evaluatorCall(flightId, { "role-contract": "0.9" }, unversioned))).ok).toBe(false);
  });

  test("a model call whose context is not built as named parts is refused", async () => {
    const flightId = newFlight();
    await store().append(request(flightId));
    const unnamed = evaluatorCall(flightId, { "role-contract": "0.9" }, "a prompt");
    expect((await store().append(unnamed)).ok).toBe(false);
  });

  test("a read is scoped by pilotId: another pilot's flight reads as empty", async () => {
    const flightId = newFlight();
    await store().append(request(flightId));
    expect(await store().flight(OTHER_PILOT, flightId)).toEqual([]);
  });

  test("a read of chosen steps of one flight holds only those steps of that flight, and is scoped by pilotId", async () => {
    const flightId = newFlight();
    const another = newFlight();
    await store().append(request(flightId));
    await store().append(pilotMessage(flightId, "first"));
    await store().append(request(another));
    await store().append(pilotMessage(another, "elsewhere"));
    expect(await store().flight(PILOT, flightId, ["pilot message"])).toEqual([
      recorded(pilotMessage(flightId, "first")),
    ]);
    expect(await store().flight(OTHER_PILOT, flightId, ["pilot message"])).toEqual([]);
  });
});

describe("the back office reads every pilot's flights, each model call's context only as its parts' names, versions and sizes (#177, #178; ADR 0002)", () => {
  test("every pilot's flights are read, grouped by flight in the order they were asked for, a model call's context holding no part's content", async () => {
    const flightId = newFlight();
    const another = newFlight();
    await store().append(request(flightId));
    await store().append(request(another, OTHER_PILOT));
    const call = evaluatorCall(flightId, {
      "role-contract": "0.9",
      "evaluation-report-schema": "0.7",
      "flight-transcript": "flight | session analyzer |  | 0 | 0",
    });
    await store().append(call);
    const flights = (await store().summarizedFlights({ steps: ["request", "evaluator"] })).filter((f) =>
      [flightId, another].includes(f[0]?.flightId ?? ""),
    );
    expect(flights).toEqual([
      [
        recorded(request(flightId)),
        {
          ...recorded(call),
          data: {
            ...call.data,
            context: {
              parts: [
                { artifact: "role-contract", version: "0.9", size: 6 },
                { artifact: "evaluation-report-schema", version: "0.7", size: 6 },
                { artifact: "flight-transcript", version: "flight | session analyzer |  | 0 | 0", size: 2 },
              ],
            },
          },
        },
      ],
      [recorded(request(another, OTHER_PILOT))],
    ]);
  });

  test("one flight is read whatever its pilot, every step of it, and nothing of another flight", async () => {
    const flightId = newFlight();
    await store().append(request(flightId, OTHER_PILOT));
    await store().append(request(newFlight()));
    expect(await store().summarizedFlights({ flightId })).toEqual([[recorded(request(flightId, OTHER_PILOT))]]);
  });
});

describe("an event an older release wrote is read in the present shape, and its stored row never changes (MVP §11, *The flight record*; #163)", () => {
  const rowsOf = async (flightId: string) =>
    (
      await database().applicationPool.query<Record<string, unknown>>(
        "SELECT * FROM flight_events WHERE flight_id = $1",
        [flightId],
      )
    ).rows;

  const olderRequest = async (flightId: string) => {
    await database().applicationPool.query(
      "INSERT INTO flight_events (flight_id, step, attempt, turn_index, retry, pilot_id, at, data) VALUES ($1, 'request', '', 0, 0, $2, $3, '{}')",
      [flightId, PILOT, AT],
    );
  };

  test("every read of the store upgrades it, and an event is added beside it", async () => {
    const flightId = newFlight();
    await olderRequest(flightId);
    const [row] = await rowsOf(flightId);
    expect(row).toMatchObject({ data: {}, schema_version: null });

    const upgraded = request(flightId);
    expect(await store().flight(PILOT, flightId)).toEqual([upgraded]);
    expect(await store().pilotFlights(PILOT, ["request"])).toContainEqual([upgraded]);
    expect(await store().eventAt(PILOT, upgraded)).toEqual(upgraded);
    expect(await store().requestOf(flightId)).toEqual(upgraded);

    expect((await store().append(pilotMessage(flightId, "first"))).ok).toBe(true);
    expect(await store().flight(PILOT, flightId)).toEqual([upgraded, recorded(pilotMessage(flightId, "first"))]);
    expect((await rowsOf(flightId))[0]).toEqual(row);
  });
});
