import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { FlightEvent } from "@/authored/flight-record.schema";
import { ENGLISH_WORDS } from "@/authored/interface-words";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { beginConversation, sendPilotMessage } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import { closeDebrief, recordDebriefShown, writeDebrief } from "./debrief";
import { endFlight } from "./end-flight";
import { experienceFeedbackOf, giveExperienceFeedback } from "./experience-feedback";
import { fakeAnthropic } from "./fake-anthropic";
import { flightRecordStore } from "./flight-record-store";
import { feedbackRecord } from "./flight-record-views";
import { jobDataOf, jobQueue, queueSettings } from "./jobs";
import { loadModels } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { briefFor, runPreparation } from "./preparation-test-kit";
import { runtimeTurn, type TurnSink } from "./runtime-turn";

const database = migratedTestDatabase();
const collins = loadCollins();
const texts = loadAuthoredTexts();
const models = loadModels();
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
let milliseconds = 0;
const clockAndIds: ClockAndIds = {
  now: () => new Date(Date.UTC(2026, 11, 7, 18, 0, 0, ++milliseconds)).toISOString(),
  newId: () => `e0000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const newPilot = () => `f0000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;
const store = () => flightRecordStore(database().application);
const acts = () => ({
  store: store(),
  clockAndIds,
  texts,
  collins,
  pool: database().applicationPool,
  queue: jobQueue(queue()),
});
const silent: TurnSink = { voice: () => undefined, words: () => undefined, restart: () => undefined };

async function flownTo(step: "end flight" | "debrief shown") {
  const pilotId = newPilot();
  const { flightId } = await askForFlight(acts(), pilotId, "english");
  const [prepare] = await queue().fetch<unknown>("prepare-flight");
  if (prepare === undefined) throw new Error("no prepare-flight job was queued");
  expect(await store().append(briefFor(collins, pilotId, flightId, clockAndIds.now(), "BRIEF"))).toMatchObject({
    ok: true,
  });
  const fake = fakeAnthropic();
  const services = { store: store(), clockAndIds, client: fake.client, texts, models };
  await runPreparation(
    { ...services, policy: practiceSelectionPolicy(store(), collins, texts), collins },
    prepare.data,
  );
  expect((await beginConversation(acts(), pilotId)).ok).toBe(true);
  await runtimeTurn(services, pilotId, flightId, 1, silent);
  expect((await sendPilotMessage(acts(), pilotId, "What changed in the last two years?")).ok).toBe(true);
  await runtimeTurn(services, pilotId, flightId, 2, silent);
  expect((await endFlight(acts(), pilotId)).ok).toBe(true);
  const jobs = await queue().fetch<unknown>("debrief", { batchSize: 50 });
  const job = jobs.map((j) => jobDataOf("debrief", j.data)).find((d) => d.flightId === flightId);
  if (step === "debrief shown") {
    await writeDebrief(services, job);
    expect((await recordDebriefShown(acts(), pilotId)).ok).toBe(true);
  }
  return { pilotId, flightId };
}

const feedbackEvents = async (pilotId: string, flightId: string) =>
  (await store().flight(pilotId, flightId)).filter((e) => e.step === "feedback opened" || e.step === "acknowledgment");

describe("below the debrief, an experience option is one tap with an optional sentence, its own feedback event, answered by code's acknowledgment and never argued (IF-27, IF-28; PC §20.2)", () => {
  test("a tap writes *feedback opened* about the flight, its category and type read from the option, with the sentence; then *acknowledgment* with `feedback.acknowledgment`, both at the feedback ID", async () => {
    const { pilotId, flightId } = await flownTo("debrief shown");
    const given = await giveExperienceFeedback(acts(), pilotId, {
      feedbackId: "fb-useful",
      option: "useful",
      pilotText: "The pricing turn was close to my week.",
    });
    expect(given).toEqual({ ok: true, value: { flightId } });
    expect(await feedbackEvents(pilotId, flightId)).toEqual([
      expect.objectContaining({
        step: "feedback opened",
        attempt: "fb-useful",
        turnIndex: 0,
        retry: 0,
        data: {
          option: "useful",
          category: "scenario relevance",
          disputeType: "experience authority",
          target: { kind: "flight" },
          pilotText: "The pricing turn was close to my week.",
        },
      }),
      expect.objectContaining({
        step: "acknowledgment",
        attempt: "fb-useful",
        data: { text: ENGLISH_WORDS["feedback.acknowledgment"] },
      }),
    ]);
    expect(await experienceFeedbackOf(store(), pilotId)).toEqual([
      { option: "useful", pilotText: "The pricing turn was close to my week." },
    ]);
  });

  test("with no sentence, the tap records none", async () => {
    const { pilotId, flightId } = await flownTo("debrief shown");
    expect((await giveExperienceFeedback(acts(), pilotId, { feedbackId: "fb-1", option: "too-heavy" })).ok).toBe(true);
    const [opened] = await feedbackEvents(pilotId, flightId);
    expect(opened?.data).toEqual({
      option: "too-heavy",
      category: "difficulty and burden",
      disputeType: "experience authority",
      target: { kind: "flight" },
    });
  });

  test("each option is its own feedback event, and the Feedback Record built from the record passes its checks", async () => {
    const { pilotId, flightId } = await flownTo("debrief shown");
    await giveExperienceFeedback(acts(), pilotId, { feedbackId: "fb-a", option: "too-light" });
    await giveExperienceFeedback(acts(), pilotId, { feedbackId: "fb-b", option: "not-useful" });
    expect(await experienceFeedbackOf(store(), pilotId)).toEqual([{ option: "too-light" }, { option: "not-useful" }]);
    const parts = feedbackRecord(await store().flight(pilotId, flightId));
    expect(parts.map((p) => [p.kind, p.feedbackId])).toEqual([
      ["opened", "fb-a"],
      ["acknowledgment", "fb-a"],
      ["opened", "fb-b"],
      ["acknowledgment", "fb-b"],
    ]);
  });

  test("a second tap at the same feedback ID — a double click — is written once (IF-23)", async () => {
    const { pilotId, flightId } = await flownTo("debrief shown");
    const tap = { feedbackId: "fb-twice", option: "useful" } as const;
    expect((await giveExperienceFeedback(acts(), pilotId, tap)).ok).toBe(true);
    expect((await giveExperienceFeedback(acts(), pilotId, tap)).ok).toBe(true);
    expect(await feedbackEvents(pilotId, flightId)).toHaveLength(2);
  });

  test("an option already given is given once: a tap under a new feedback ID adds nothing", async () => {
    const { pilotId, flightId } = await flownTo("debrief shown");
    await giveExperienceFeedback(acts(), pilotId, { feedbackId: "fb-first", option: "useful" });
    expect((await giveExperienceFeedback(acts(), pilotId, { feedbackId: "fb-again", option: "useful" })).ok).toBe(true);
    expect((await feedbackEvents(pilotId, flightId)).map((e) => e.attempt)).toEqual(["fb-first", "fb-first"]);
  });

  test("a tap with another sentence, after one whose answer was lost, is refused and leaves the sentence saved as it was; the same tap again is ok (IF-27)", async () => {
    const { pilotId, flightId } = await flownTo("debrief shown");
    const tap = { feedbackId: "fb-lost-answer", option: "useful", pilotText: "Close to my week." };
    expect((await giveExperienceFeedback(acts(), pilotId, tap)).ok).toBe(true);
    expect((await giveExperienceFeedback(acts(), pilotId, tap)).ok).toBe(true);
    expect((await giveExperienceFeedback(acts(), pilotId, { ...tap, pilotText: "Edited." })).ok).toBe(false);
    expect(await feedbackEvents(pilotId, flightId)).toHaveLength(2);
    expect(await experienceFeedbackOf(store(), pilotId)).toEqual([
      { option: "useful", pilotText: "Close to my week." },
    ]);
  });

  test("a tap whose acknowledgment a crash lost is acknowledged by the next tap, at its first feedback ID (L2)", async () => {
    const { pilotId, flightId } = await flownTo("debrief shown");
    const opened = FlightEvent.parse({
      flightId,
      pilotId,
      step: "feedback opened",
      attempt: "fb-lost",
      turnIndex: 0,
      retry: 0,
      at: clockAndIds.now(),
      data: {
        option: "useful",
        category: "scenario relevance",
        disputeType: "experience authority",
        target: { kind: "flight" },
      },
    });
    expect(await store().append(opened)).toMatchObject({ ok: true });
    expect(await experienceFeedbackOf(store(), pilotId)).toEqual([]);
    await giveExperienceFeedback(acts(), pilotId, { feedbackId: "fb-new", option: "useful" });
    expect((await feedbackEvents(pilotId, flightId)).map((e) => [e.step, e.attempt])).toEqual([
      ["feedback opened", "fb-lost"],
      ["acknowledgment", "fb-lost"],
    ]);
    expect(await experienceFeedbackOf(store(), pilotId)).toEqual([{ option: "useful" }]);
  });

  test("a dispute option is not experience feedback, and is refused here", async () => {
    const { pilotId, flightId } = await flownTo("debrief shown");
    expect((await giveExperienceFeedback(acts(), pilotId, { feedbackId: "fb-d", option: "factual" })).ok).toBe(false);
    expect(await feedbackEvents(pilotId, flightId)).toEqual([]);
  });

  test("no feedback is given before the debrief stands shown, or after the pilot left it (IF-19)", async () => {
    const writing = await flownTo("end flight");
    expect((await giveExperienceFeedback(acts(), writing.pilotId, { feedbackId: "fb-w", option: "useful" })).ok).toBe(
      false,
    );
    const left = await flownTo("debrief shown");
    expect((await closeDebrief(acts(), left.pilotId)).ok).toBe(true);
    expect((await giveExperienceFeedback(acts(), left.pilotId, { feedbackId: "fb-l", option: "useful" })).ok).toBe(
      false,
    );
    expect(await feedbackEvents(left.pilotId, left.flightId)).toEqual([]);
  });
});
