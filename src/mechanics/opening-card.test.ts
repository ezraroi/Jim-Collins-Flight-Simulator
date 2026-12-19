import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { FlightPackage } from "@/authored/flight-package.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { migratedTestDatabase } from "./database/test-database";
import { fakeAnthropic } from "./fake-anthropic";
import { wordsOf } from "./gate-verdict";
import { flightRecordStore } from "./flight-record-store";
import { jobQueue, queueSettings } from "./jobs";
import { modelsOf } from "./models";
import { beginConversation, conversationOf } from "./conversation";
import { openingCard } from "./opening-card";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { runPreparation } from "./preparation-test-kit";
import { SCREEN_STEPS, screenState } from "./screen-state";

const database = migratedTestDatabase();
const collins = loadCollins();
const texts = loadAuthoredTexts();
let boss: PgBoss | undefined;
const queue = () => {
  if (boss === undefined) throw new Error("the queue is not started");
  return boss;
};

beforeAll(async () => {
  boss = new PgBoss(queueSettings(database().applicationUrl, false));
  await boss.start();
});

afterAll(async () => {
  await boss?.stop({ graceful: false });
});

let ids = 0;
let seconds = 0;
const clockAndIds: ClockAndIds = {
  now: () => new Date(Date.UTC(2026, 11, 7, 13, 0, 0, ++seconds)).toISOString(),
  newId: () => `80000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const newPilot = () => `90000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;
const store = () => flightRecordStore(database().application);

const flown = async (pilotId: string) => {
  const asked = await askForFlight(
    { pool: database().applicationPool, queue: jobQueue(queue()), clockAndIds },
    pilotId,
    "english",
  );
  const [job] = await queue().fetch<unknown>("prepare-flight");
  if (job === undefined) throw new Error("no prepare-flight job was queued");
  const fake = fakeAnthropic();
  await runPreparation(
    {
      store: store(),
      policy: practiceSelectionPolicy(store(), collins, texts),
      collins,
      clockAndIds,
      client: fake.client,
      texts,
      models: modelsOf(texts),
    },
    job.data,
  );
  return asked.flightId;
};

const FIXTURE = FlightPackage.parse(
  JSON.parse(readFileSync(new URL("./fixtures/flight-01.json", import.meta.url), "utf8")),
);

describe("the opening card shows exactly what IF-07 lists from the Flight Package, and nothing IF-08 bars", () => {
  const withCardFields = (constraint?: string) =>
    FlightPackage.parse({
      ...FIXTURE,
      initialScene: "The scene.",
      pilotRole: "The role.",
      organization: { ...FIXTURE.organization, name: "Harlan Freight" },
      scenarioWorld: {
        ...FIXTURE.scenarioWorld,
        simulatedClient: {
          ...FIXTURE.scenarioWorld.simulatedClient,
          name: "The client",
          jobTitle: "Operations director",
        },
      },
      requestedResponse: { request: "The request.", ...(constraint === undefined ? {} : { constraint }) },
    });

  test("with a constraint, the card holds the five things IF-07 lists and nothing else", () => {
    const card = openingCard(withCardFields("The constraint."));
    expect(card).toStrictEqual({
      scene: "The scene.",
      pilotRole: "The role.",
      client: { name: "The client", label: "Operations director, Harlan Freight" },
      requested: "The request.",
      constraint: "The constraint.",
    });
  });

  test("without a constraint, the card has none", () => {
    expect(openingCard(withCardFields())).toStrictEqual({
      scene: "The scene.",
      pilotRole: "The role.",
      client: { name: "The client", label: "Operations director, Harlan Freight" },
      requested: "The request.",
    });
  });

  test("the client's permissible behaviour, the case it is modelled on, the strategic structure and the Evaluation Contract stay off the card", () => {
    const onCard = wordsOf(openingCard(FIXTURE));
    const { references, sceneSource, strategicStructure, evaluationContract, scenarioWorld } = FIXTURE;
    const barred = wordsOf([
      references,
      sceneSource,
      strategicStructure,
      evaluationContract,
      scenarioWorld.simulatedClient.permissibleBehavior,
    ])
      .split("\n")
      .filter((words) => words.length > 30);
    expect(barred.length).toBeGreaterThan(10);
    for (const words of barred) expect(onCard).not.toContain(words);
    expect(onCard).toContain(FIXTURE.initialScene);
  });
});

describe("beginning the conversation records *scene shown* once, and the flight is then begun (IF-07, IF-29; MVP §11, *The Run Harness*)", () => {
  test("the first begin writes *scene shown* and runs turn 1; a second writes nothing and runs no turn; the screen shows the same card", async () => {
    const pilotId = newPilot();
    const flightId = await flown(pilotId);
    const services = { store: store(), clockAndIds };
    const before = await conversationOf(store(), pilotId);
    const brief = (await store().flight(pilotId, flightId)).find((e) => e.step === "practice brief");
    assert(brief?.step === "practice brief");
    const fixtureCard = openingCard(FIXTURE);
    // PS-13
    const card = {
      ...fixtureCard,
      client: { ...fixtureCard.client, name: brief.data.scenarioVariationConstraints.simulatedClientName },
    };
    expect(before).toMatchObject({ flightId, awaiting: "scene", turns: [], card });
    expect(await beginConversation(services, pilotId)).toEqual({ ok: true, value: { flightId, turnIndex: 1 } });
    const record = await store().flight(pilotId, flightId);
    expect(record.filter((e) => e.step === "scene shown")).toHaveLength(1);
    expect(record.at(-1)?.step).toBe("scene shown");
    expect((await beginConversation(services, pilotId)).ok).toBe(false);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
    expect(await conversationOf(store(), pilotId)).toMatchObject({ card, awaiting: "runtime" });
    expect(screenState(await store().pilotFlights(pilotId, SCREEN_STEPS))).toEqual({
      current: { flightId, stands: "begun" },
      entry: "entry.continue",
      noFlight: false,
      language: "english",
    });
  });

  test("a pilot whose flight is still prepared, or who has none, is shown no card and nothing is written", async () => {
    const pilotId = newPilot();
    const services = { store: store(), clockAndIds };
    expect(await conversationOf(store(), pilotId)).toBeUndefined();
    expect((await beginConversation(services, pilotId)).ok).toBe(false);
    const other = newPilot();
    await flown(other);
    expect((await beginConversation(services, pilotId)).ok).toBe(false);
    expect(await store().pilotFlights(pilotId)).toEqual([]);

    const asked = await askForFlight(
      { pool: database().applicationPool, queue: jobQueue(queue()), clockAndIds },
      pilotId,
      "english",
    );
    const before = await store().flight(pilotId, asked.flightId);
    expect((await beginConversation(services, pilotId)).ok).toBe(false);
    expect(await store().flight(pilotId, asked.flightId)).toEqual(before);
    await queue().fetch<unknown>("prepare-flight");
  });
});
