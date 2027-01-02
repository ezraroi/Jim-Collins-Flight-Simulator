import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { DesignerOutput, DesignerTurn1Output, DesignerTurn2Output } from "@/authored/designer-output.schema";
import { FlightEvent, FlightRecord, keyOf } from "@/authored/flight-record.schema";
import { PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT } from "@/authored/package-designer-input-contract";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { assembleContext } from "./context-assembler";
import { migratedTestDatabase } from "./database/test-database";
import {
  designerTurnTexts,
  FAKE_REQUEST_ID,
  FAKE_THINKING,
  FAKE_SETTINGS,
  FAKE_USAGE,
  fakeAnthropic,
  type FakeAnthropic,
  type Script,
  type ScriptedReply,
} from "./fake-anthropic";
import { field } from "./field";
import { flightRecordStore } from "./flight-record-store";
import { upgraded } from "./flight-record-upgrades";
import { builtPackage, designerOutput, standingPreparation } from "./flight-record-views";
import { modelClient, outputFormatOf } from "./generate";
import { jobQueue, queueSettings } from "./jobs";
import { loadModels } from "./models";
import { openingCard } from "./opening-card";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { packageAttempt, preparationFailed } from "./prepare-flight";
import { screenState } from "./screen-state";
import {
  briefFor,
  contextPartsOf,
  editedTexts,
  flownBy,
  heldJobs,
  insertAfter,
  markOtherAims,
  runPreparation,
} from "./preparation-test-kit";

const database = migratedTestDatabase();
const collins = loadCollins();
const TEXTS = loadAuthoredTexts();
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

beforeEach(() => database().emptyPackageStore());

let ids = 0;
let seconds = 0;
const clockAndIds: ClockAndIds = {
  now: () => new Date(Date.UTC(2026, 11, 7, 11, 0, 0, ++seconds)).toISOString(),
  newId: () => `40000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const newPilot = () => `50000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;

const store = () => flightRecordStore(database().application);
const servicesWith = (fake: FakeAnthropic, texts: AuthoredTexts = TEXTS) => ({
  store: store(),
  policy: practiceSelectionPolicy(store(), collins, TEXTS),
  collins,
  clockAndIds,
  client: fake.client,
  texts,
  models: loadModels(),
  queue: heldJobs(),
});

const ask = async (pilotId: string) => {
  const asked = await askForFlight(
    { store: store(), queue: jobQueue(queue()), clockAndIds, texts: TEXTS, collins },
    pilotId,
    "english",
  );
  const [job] = await queue().fetch<unknown>("prepare-flight");
  if (job === undefined) throw new Error("no prepare-flight job was queued");
  return { flightId: asked.flightId, data: job.data };
};

const prepared = async (script: ScriptedReply[] = [], pilotId = newPilot()) => {
  const fake = fakeAnthropic({ "designer turn 1": script });
  const { flightId, data } = await ask(pilotId);
  await runPreparation(servicesWith(fake), data);
  return { pilotId, flightId, data, fake, record: await store().flight(pilotId, flightId) };
};

const designerRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "designer turn 1");
const secondTurnRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "designer turn 2");

type DesignerEvent = Extract<FlightEvent, { step: "package designer" }>;
const turnCalls = (record: FlightRecord, turn: number) =>
  record.filter((e): e is DesignerEvent => e.step === "package designer" && e.turnIndex === turn);
const designerCalls = (record: FlightRecord) => turnCalls(record, 1);

const CHOICE = loadModels()["Package Designer"];

describe("the preparation job calls the Package Designer through generate(), and the record holds its context, its whole output and its stamp (MVP §5, rows 2 and 5; MVP §11, *The model*)", () => {
  test("an accepted Designer Output is written once, at package 1, retry 0, stamped with the model and effort the config file gives it", async () => {
    const { record } = await prepared();
    expect(record.map((e) => e.step).slice(0, 8)).toEqual([
      "request",
      "practice brief",
      "preparation chosen",
      "preparation opened",
      "practice brief",
      "bundle",
      "package designer",
      "package designer",
    ]);
    const [call] = designerCalls(record);
    expect(call).toMatchObject({ attempt: "1", turnIndex: 1, retry: 0, data: { outcome: "accepted" } });
    expect(call?.data.stamp).toMatchObject({
      component: "Package Designer",
      model: CHOICE.model,
      effort: CHOICE.effort,
    });
    expect(call?.data.output).toEqual(JSON.parse(designerTurnTexts().first));
    expect(call?.data.outputSchema.name).toBe("DesignerTurn1Output");
    expect(call?.data.stopReason).toBe("end_turn");
  });

  test("every call asks the API for its output schema's shape (structured outputs), and the record keeps why the reply ended, what it used and the API's request ID", async () => {
    const { record, fake } = await prepared();
    const [call] = designerCalls(record);
    const [sent] = designerRequests(fake);
    const [second] = secondTurnRequests(fake);
    expect(field(field(sent?.body, "output_config"), "format")).toEqual(outputFormatOf(DesignerTurn1Output));
    expect(field(field(second?.body, "output_config"), "format")).toEqual(outputFormatOf(DesignerTurn2Output));
    expect(Object.keys(outputFormatOf(DesignerTurn1Output))).toEqual(["type", "schema"]);
    expect(call?.data).toMatchObject({
      stopReason: "end_turn",
      usage: {
        input: FAKE_USAGE.input_tokens,
        output: FAKE_USAGE.output_tokens,
        cacheRead: FAKE_USAGE.cache_read_input_tokens,
        cacheWrite: FAKE_USAGE.cache_creation_input_tokens,
      },
      requestId: FAKE_REQUEST_ID,
    });
  });

  test("a reply the model declined to give is refused, saying so, its stop reason recorded, and retried", async () => {
    const { record } = await prepared([{ text: "", stopReason: "refusal" }]);
    const calls = designerCalls(record);
    expect(calls.map((c) => [c.retry, c.data.outcome, c.data.reasons, c.data.stopReason])).toEqual([
      [0, "refused", ["the model declined to answer"], "refusal"],
      [1, "accepted", undefined, "end_turn"],
    ]);
  });

  test("a reply the API says never matched its schema is refused, saying so, even when what came is a whole output, and retried", async () => {
    const { record } = await prepared([
      { text: "", stopReason: "schema_enforcement_failed" },
      { text: designerTurnTexts().first, stopReason: "schema_enforcement_failed" },
    ]);
    const calls = designerCalls(record);
    expect(calls.map((c) => [c.retry, c.data.outcome, c.data.reasons, c.data.stopReason])).toEqual([
      [0, "refused", ["the reply never matched its schema"], "schema_enforcement_failed"],
      [1, "refused", ["the reply never matched its schema"], "schema_enforcement_failed"],
      [2, "accepted", undefined, "end_turn"],
    ]);
  });

  test("a failed call keeps the API's request ID where the API answered", async () => {
    const { record } = await prepared([{ status: 400 }]);
    const [call] = designerCalls(record);
    expect(call?.data).toMatchObject({ outcome: "failed", requestId: FAKE_REQUEST_ID });
    expect(call?.data.usage).toBeUndefined();
  });

  test("the record keeps the request exactly as the client sent it: the effort sent explicitly, and no server-side fallback", async () => {
    const { record, fake } = await prepared();
    const [call] = designerCalls(record);
    const [sent] = designerRequests(fake);
    expect(designerRequests(fake)).toHaveLength(1);
    expect(sent?.url).toBe(`${FAKE_SETTINGS.baseUrl}/v1/messages`);
    expect(sent?.body).toEqual(field(call?.data.context, "request"));
    expect(sent?.body).toMatchObject({
      model: CHOICE.model,
      output_config: { effort: CHOICE.effort },
      max_tokens: CHOICE.maxOutputTokens,
    });
    expect(JSON.stringify(sent?.body)).not.toContain("fallback");
  });

  test("the SDK's transport retries are the SDK's: a 500 retried by the client is one model call in the record", async () => {
    const fake = fakeAnthropic({ "designer turn 1": [{ status: 500 }] }, { transportRetries: 1 });
    const pilotId = newPilot();
    const { flightId, data } = await ask(pilotId);
    await runPreparation(servicesWith(fake), data);
    expect(designerRequests(fake)).toHaveLength(2);
    const calls = designerCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([[0, "accepted"]]);
  });

  test("an output that is not JSON, and one that fails its schema, are each refused and kept whole, and the next retry is accepted", async () => {
    const { record } = await prepared([{ text: "Here is the package: {}" }, { text: '{"package":{}}' }]);
    const calls = designerCalls(record);
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "refused"],
      [2, "accepted"],
    ]);
    expect(calls[0]?.data).toMatchObject({ output: "Here is the package: {}", reasons: ["the output is not JSON"] });
    expect(calls[1]?.data.output).toEqual({ package: {} });
    expect(calls[1]?.data.context).toEqual(calls[0]?.data.context);
    expect(calls[2]?.data.context).toEqual(calls[0]?.data.context);
  });

  test("a reply the API cut off at its maximum output length is refused, saying so, even when what came is JSON", async () => {
    const { record } = await prepared([
      { text: "", stopReason: "max_tokens" },
      { text: designerTurnTexts().first, stopReason: "max_tokens" },
    ]);
    const calls = designerCalls(record);
    expect(calls.map((c) => [c.retry, c.data.outcome, c.data.reasons, c.data.stopReason])).toEqual([
      [0, "refused", ["the reply hit its output limit"], "max_tokens"],
      [1, "refused", ["the reply hit its output limit"], "max_tokens"],
      [2, "accepted", undefined, "end_turn"],
    ]);
  });

  test("the model call's timeout is a setting: a reply slower than it is one failed call, which the retry function may retry", async () => {
    const pilotId = newPilot();
    const { flightId, data } = await ask(pilotId);
    const slow = modelClient({ ...FAKE_SETTINGS, timeoutMilliseconds: 50 }, (_input, init) => {
      const { promise, reject } = Promise.withResolvers<Response>();
      init?.signal?.addEventListener("abort", () => {
        reject(new Error("aborted"));
      });
      return promise;
    });
    await runPreparation({ ...servicesWith(fakeAnthropic()), client: slow }, data);
    const calls = designerCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.data.outcome, c.data.error?.retryable])).toEqual([
      ["failed", true],
      ["failed", true],
      ["failed", true],
    ]);
  });

  test("a job run twice adds nothing and calls no model again", async () => {
    const { pilotId, flightId, data, fake, record } = await prepared([{ text: "not json" }]);
    await runPreparation(servicesWith(fake), data);
    expect(designerRequests(fake)).toHaveLength(2);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });
});

describe("the Package Designer writes one package in two turns of one conversation, each with its own schema, and code joins them (#106; MVP §11, *How a request is built*)", () => {
  const qualify = { conceptNamed: "Flywheel Effect", response: "qualify", where: "scenarioWorld" };
  const withhold = { conceptNamed: "Hedgehog Concept", response: "withhold", where: "evaluationContract" };
  const responding = (text: string, response: object) =>
    JSON.stringify({ ...z.record(z.string(), z.unknown()).parse(JSON.parse(text)), collinsResponses: [response] });
  const { first, second } = designerTurnTexts();
  const fakeFact = {
    id: "p-planted",
    kind: "fact",
    description: "A fact arrives.",
    introducesFactIds: ["no-such-fact"],
  };
  const seamBreaking = designerTurnTexts((pkg) => ({ ...pkg, validPerturbations: [fakeFact] })).second;

  const preparedWith = async (script: Script, services = (fake: FakeAnthropic) => servicesWith(fake)) => {
    const fake = fakeAnthropic(script);
    const pilotId = newPilot();
    const { flightId, data } = await ask(pilotId);
    await runPreparation(services(fake), data);
    return { pilotId, flightId, data, fake, record: await store().flight(pilotId, flightId) };
  };

  test("the second turn is the same conversation: turn 1's system prompt and messages byte for byte, then turn 1's reply whole, its signed thinking unchanged, then the second turn's schema", async () => {
    const { fake, record } = await preparedWith({});
    const [firstSent] = designerRequests(fake);
    const [secondSent] = secondTurnRequests(fake);
    expect(field(secondSent?.body, "system")).toEqual(field(firstSent?.body, "system"));
    const firstMessages = z.array(z.unknown()).parse(field(firstSent?.body, "messages"));
    const secondMessages = z.array(z.unknown()).parse(field(secondSent?.body, "messages"));
    expect(secondMessages.slice(0, firstMessages.length)).toEqual(firstMessages);
    const [reply, last, ...more] = secondMessages.slice(firstMessages.length);
    expect(more).toEqual([]);
    expect(reply).toEqual({ role: "assistant", content: [FAKE_THINKING, { type: "text", text: first }] });
    expect(field(last, "role")).toBe("user");
    expect(JSON.stringify(field(last, "content"))).toMatch(
      /^\[\{"type":"text","text":"<artifact name=\\"designer-turn-2-schema\\" version=/,
    );
    expect(field(secondSent?.body, "max_tokens")).toBe(field(firstSent?.body, "max_tokens"));
    const [turn1] = turnCalls(record, 1);
    const [turn2] = turnCalls(record, 2);
    expect(turn1?.data.reply).toEqual([FAKE_THINKING, { type: "text", text: first }]);
    expect(turn2?.data.reply).toBeUndefined();
    expect(field(turn2?.data.context, "request")).toEqual(secondSent?.body);
    expect(turn2?.data.stamp.producedWith).toMatchObject({
      "designer-conversation-turns": turn1 === undefined ? null : keyOf(turn1),
    });
  });

  test("code joins the two turns into one Designer Output, both turns' Collins responses kept, which names the package by the second turn's key", async () => {
    const { record } = await preparedWith({
      "designer turn 1": [{ text: responding(first, qualify) }],
      "designer turn 2": [{ text: responding(second, withhold) }],
    });
    const joined = designerOutput(record, "1");
    const [turn2] = turnCalls(record, 2);
    expect(joined.key).toBe(turn2 === undefined ? null : keyOf(turn2));
    expect(joined.output.collinsResponses).toEqual([qualify, withhold]);
    expect(DesignerOutput.safeParse(joined.output).success).toBe(true);
    expect(record.at(-1)?.step).toBe("package flown");
  });

  test("a refused second turn re-runs only itself: turn 1 is asked once, and its accepted event is kept", async () => {
    const { fake, record } = await preparedWith({ "designer turn 2": [{ text: "not json" }] });
    expect(designerRequests(fake)).toHaveLength(1);
    expect(secondTurnRequests(fake)).toHaveLength(2);
    expect(turnCalls(record, 1).map((c) => [c.retry, c.data.outcome])).toEqual([[0, "accepted"]]);
    expect(turnCalls(record, 2).map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
  });

  test("a rule that crosses the seam is the second turn's refusal: a perturbation introducing a fact turn 1's Scenario World lacks", async () => {
    const { record } = await preparedWith({ "designer turn 2": [{ text: seamBreaking }] });
    const [refused, accepted] = turnCalls(record, 2);
    expect(refused?.data).toMatchObject({ outcome: "refused" });
    expect(refused?.data.reasons).toContain(
      'package.validPerturbations.0.introducesFactIds.0: introduced fact "no-such-fact" is not in the Scenario World',
    );
    expect(accepted?.data.outcome).toBe("accepted");
    expect(turnCalls(record, 1)).toHaveLength(1);
  });

  test("a separating fact no question reaches is the first turn's refusal, and the second turn is not asked (DC-25)", async () => {
    const unreachable = designerTurnTexts((pkg) => ({
      ...pkg,
      strategicStructure: { ...Object(pkg["strategicStructure"]), separatingFactIds: ["f14"] },
    })).first;
    const { record, fake } = await prepared([{ text: unreachable }]);
    expect(turnCalls(record, 1).map((c) => c.data.outcome)).toEqual(["refused", "accepted"]);
    expect(turnCalls(record, 1)[0]?.data.reasons).toEqual([
      'separating fact "f14" is unavailable-to-client, so no question reaches it',
    ]);
    expect(secondTurnRequests(fake)).toHaveLength(1);
  });

  const packageOf = (output: unknown) => {
    const { collinsResponses: _, ...pkg } = z.looseObject({}).parse(output);
    return pkg;
  };

  test("a package recorded with runtime boundaries, and with perturbations that name no facts, is still read (MVP §11, L8; DR-0024)", async () => {
    const { record } = await prepared();
    const older = record.map(({ schemaVersion: _, ...e }) =>
      e.step === "package designer" && e.turnIndex === 2
        ? {
            ...e,
            data: {
              ...e.data,
              output: {
                package: {
                  ...packageOf(e.data.output),
                  validPerturbations: [{ id: "p1", kind: "pressure", description: "The client presses." }],
                  runtimeBoundaries: ["The client never names the buyer."],
                },
                collinsResponses: [],
              },
            },
          }
        : e,
    );
    const pkg = builtPackage(
      older.map((e) => FlightEvent.parse(upgraded(e))),
      "1",
    );
    expect(pkg.validPerturbations).toEqual([
      { id: "p1", kind: "pressure", description: "The client presses.", introducesFactIds: [] },
    ]);
    expect(pkg).not.toHaveProperty("runtimeBoundaries");
  });

  test("a flight recorded with the client's role and no organization's name shows the recorded text as its label, and its pilot is prepared a new flight (IF-07; #157)", async () => {
    const RECORDED = "Founder and CEO, fifties, warm but guarded, who built the firm from one van.";
    const FirstTurn = z.looseObject({
      output: z.looseObject({
        organization: z.looseObject({ name: z.string() }),
        scenarioWorld: z.looseObject({ simulatedClient: z.looseObject({ jobTitle: z.string() }) }),
        collinsResponses: z.array(z.unknown()),
      }),
    });
    const asRecordedBefore = (data: unknown) => {
      const { output, ...call } = FirstTurn.parse(data);
      const { collinsResponses, ...pkg } = output;
      const { name: _, ...organization } = pkg.organization;
      const { jobTitle: __, ...client } = pkg.scenarioWorld.simulatedClient;
      const scenarioWorld = { ...pkg.scenarioWorld, simulatedClient: { ...client, role: RECORDED } };
      return { ...call, output: { package: { ...pkg, organization, scenarioWorld }, collinsResponses } };
    };
    const pilotId = newPilot();
    const flown = clockAndIds.newId();
    for (const e of flownBy(pilotId, flown, () => clockAndIds.now(), "", false)) {
      const data = e.step === "package designer" && e.turnIndex === 1 ? asRecordedBefore(e.data) : e.data;
      await database().applicationPool.query(
        "INSERT INTO flight_events (flight_id, step, attempt, turn_index, retry, pilot_id, at, data, schema_version) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '0.9')",
        [flown, e.step, e.attempt, e.turnIndex, e.retry, pilotId, e.at, JSON.stringify(data)],
      );
    }
    expect(openingCard(builtPackage(await store().flight(pilotId, flown), "1")).client.label).toBe(RECORDED);

    // VP-02
    const another = {
      name: "Lind & Co",
      industry: "professional services",
      organizationalForm: "professional partnership",
    };
    const { record } = await prepared(
      [{ text: designerTurnTexts((p) => ({ ...p, organization: another })).first }],
      pilotId,
    );
    expect(record.at(-1)?.step).toBe("package flown");
  });

  test("a second turn with no usable output after its two retries writes *preparation failed*", async () => {
    const bad = { text: "not json" };
    const { record } = await preparedWith({ "designer turn 2": [bad, bad, bad] });
    expect(turnCalls(record, 2).map((c) => c.data.outcome)).toEqual(["refused", "refused", "refused"]);
    expect(record.at(-1)?.step).toBe("preparation failed");
  });

  test("a package the Gate sends back is designed again in a fresh conversation: package 2's first turn holds no earlier reply", async () => {
    const failSg01 = { findings: { "SG-01": { result: "fail" as const, change: "Give the client a decision." } } };
    const { fake } = await preparedWith({ gate: [failSg01] });
    const [, again] = designerRequests(fake);
    const messages = z.array(z.object({ role: z.string() }).loose()).parse(field(again?.body, "messages"));
    expect(messages.map((m) => m.role)).toEqual(["user"]);
    expect(JSON.stringify(again?.body)).toContain("rejected-package");
    expect(secondTurnRequests(fake)).toHaveLength(2);
  });

  test("a crash between the two turns, run again, writes no second turn-1 event, asks turn 1 nothing, and sends turn 1's reply as the record keeps it", async () => {
    let crashed = false;
    const crashing = (fake: FakeAnthropic) => {
      const base = store();
      const services = servicesWith(fake);
      return {
        ...services,
        store: {
          ...base,
          append: (event: FlightEvent, andThen?: Parameters<typeof base.append>[1]) => {
            if (!crashed && event.step === "package designer" && event.turnIndex === 2) {
              crashed = true;
              return Promise.reject(new Error("planted crash"));
            }
            return base.append(event, andThen);
          },
        },
      };
    };
    const fake = fakeAnthropic();
    const pilotId = newPilot();
    const { flightId, data } = await ask(pilotId);
    await expect(runPreparation(crashing(fake), data)).rejects.toThrow("planted crash");
    expect(turnCalls(await store().flight(pilotId, flightId), 1)).toHaveLength(1);
    await packageAttempt(crashing(fake), {
      flightId,
      preparationId: standingPreparation(await store().flight(pilotId, flightId)),
      attempt: "1",
    });
    const record = await store().flight(pilotId, flightId);
    expect(turnCalls(record, 1)).toHaveLength(1);
    expect(designerRequests(fake)).toHaveLength(1);
    const [lost, sent] = secondTurnRequests(fake);
    expect(sent?.body).toEqual(lost?.body);
    expect(turnCalls(record, 2).map((c) => [c.retry, c.data.outcome])).toEqual([[0, "accepted"]]);
    expect(record.at(-1)?.step).toBe("package flown");
  });
});

describe("the retry function: two retries for a call that fails or an output that fails its schema, and none for a request the API refuses outright (MVP §11, *The Run Harness*)", () => {
  test("three refused outputs write *preparation failed*, and the pilot is free to ask again (IF-04, IF-06; #79, story 15)", async () => {
    const bad = { text: "not json" };
    const { pilotId, flightId, record, fake } = await prepared([bad, bad, bad]);
    expect(designerRequests(fake)).toHaveLength(3);
    expect(record.map((e) => e.step)).toEqual([
      "request",
      "practice brief",
      "preparation chosen",
      "preparation opened",
      "practice brief",
      "bundle",
      "package designer",
      "package designer",
      "package designer",
      "preparation failed",
    ]);
    expect(screenState(await store().pilotFlights(pilotId))).toEqual({
      active: null,
      entry: "entry.start",
      noFlight: true,
      language: "english",
    });
    const again = await ask(pilotId);
    expect(again.flightId).not.toBe(flightId);
  });

  test("a call that fails three times is kept as three failed calls, each with its error", async () => {
    const { record } = await prepared([{ status: 503 }, { status: 503 }, { status: 503 }]);
    expect(designerCalls(record).map((c) => [c.data.outcome, c.data.error?.retryable])).toEqual([
      ["failed", true],
      ["failed", true],
      ["failed", true],
    ]);
    expect(record.at(-1)?.step).toBe("preparation failed");
  });

  test("a request the API refuses outright is not retried", async () => {
    const { record, fake } = await prepared([{ status: 400 }]);
    expect(designerRequests(fake)).toHaveLength(1);
    expect(designerCalls(record).map((c) => [c.data.outcome, c.data.error?.retryable])).toEqual([["failed", false]]);
    expect(record.at(-1)?.step).toBe("preparation failed");
  });
});

describe("*preparation failed*: a preparation whose last attempt failed ends the request, once (IF-04, IF-06; MVP §11, *The Run Harness*)", () => {
  test("the queue passes a preparation that fails for good to *preparation-failed*", async () => {
    expect(await queue().getQueue("prepare-flight")).toMatchObject({ deadLetter: "preparation-failed" });
  });

  test("the failure handler run twice writes one event, and the pilot may ask again", async () => {
    const pilotId = newPilot();
    const { flightId } = await ask(pilotId);
    const services = servicesWith(fakeAnthropic());
    await preparationFailed(services, { flightId });
    await preparationFailed(services, { flightId });
    const record = await store().flight(pilotId, flightId);
    expect(record.map((e) => e.step)).toEqual(["request", "preparation failed"]);
    expect(screenState(await store().pilotFlights(pilotId)).noFlight).toBe(true);
    expect((await ask(pilotId)).flightId).not.toBe(flightId);
  });
});

describe("the Package Designer's context holds exactly what its Role Input Contract requires, and nothing it forbids (SC §6.9, §11.4; MVP §11, *The guardrails*)", () => {
  const MARKER = "PLANTED-FORBIDDEN-MARKER";
  const now = () => clockAndIds.now();

  const write = async (events: FlightEvent[]) => {
    for (const event of events) expect(await store().append(event)).toMatchObject({ ok: true });
  };

  const markedTexts = (): AuthoredTexts =>
    editedTexts(TEXTS, {
      "package-designer-role-contract.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 1\. /, MARKER), /^## Part 3\. /, MARKER),
      "collins-grounding-policy.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 2\. /, MARKER), /^## Part 5\. /, MARKER),
      "package-quality-rubric.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-gate-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "constitution-texts.md": (t) => markOtherAims(t, MARKER),
    });

  const run = async () => {
    const pilotId = newPilot();
    const other = newPilot();
    await write([
      ...flownBy(pilotId, clockAndIds.newId(), now, MARKER, false),
      ...flownBy(other, clockAndIds.newId(), now, MARKER, true),
    ]);
    const { flightId, data } = await ask(pilotId);
    await write(flownBy(other, clockAndIds.newId(), now, MARKER, true));
    const brief = briefFor(collins, pilotId, flightId, now(), MARKER);
    await write([brief]);
    const fake = fakeAnthropic();
    await runPreparation(servicesWith(fake, markedTexts()), data);
    const [call] = designerCalls(await store().flight(pilotId, flightId));
    if (call === undefined) throw new Error("no Package Designer call was written");
    return { call, fake, brief, record: await store().flight(pilotId, flightId) };
  };

  const partsOf = (call: DesignerEvent) => contextPartsOf(call);

  test("exactly the required parts are present, in the contract's order, and nothing else", async () => {
    const { call } = await run();
    const expected = PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT.required
      .filter((r) => r.when.startsWith("always") || r.artifact === "last-flown-package-on-aim")
      .map((r) => r.artifact);
    expect(partsOf(call).map((p) => p.artifact)).toEqual(expected);
  });

  test("a part with permitted fields holds those fields and no other", async () => {
    const { call } = await run();
    const brief = partsOf(call).find((p) => p.artifact === "practice-brief");
    const fields = PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT.required.find((r) => r.artifact === "practice-brief")?.fields;
    expect(Object.keys(z.record(z.string(), z.unknown()).parse(brief?.content))).toEqual(fields);
    const prompt = partsOf(call).find((p) => p.artifact === "role-contract");
    expect(String(prompt?.content)).toMatch(/^## Part 2\. /);
    expect(String(prompt?.content)).not.toMatch(/^## Part [13]\. /m);
  });

  test('a generated artifact "as recorded" is read from the record, at the version the record names: its event\'s key', async () => {
    const { call, brief, record } = await run();
    const parts = partsOf(call);
    const askedFor = record.find((e) => e.step === "practice brief" && e.preparationId !== undefined);
    expect(askedFor?.data).toEqual(brief.data);
    expect(parts.find((p) => p.artifact === "practice-brief")?.version).toBe(
      askedFor === undefined ? null : keyOf(askedFor),
    );
    const bundle = record.find((e) => e.step === "bundle");
    expect(parts.find((p) => p.artifact === "collins-evidence-bundle")).toMatchObject({
      version: bundle === undefined ? null : keyOf(bundle),
      content: bundle?.data,
    });
    expect(call.data.stamp.producedWith).toMatchObject(Object.fromEntries(parts.map((p) => [p.artifact, p.version])));
  });

  test("a marker planted in every input the contract forbids, and in another pilot's records, appears nowhere in the request", async () => {
    const { call, fake } = await run();
    const sent = JSON.stringify(designerRequests(fake).map((r) => r.body));
    const stored = JSON.stringify(call.data.context);
    expect(sent).not.toContain(MARKER);
    expect(stored).not.toContain(MARKER);
    const lastFlown = partsOf(call).find((p) => p.artifact === "last-flown-package-on-aim");
    expect(JSON.stringify(lastFlown?.content)).toContain("Brookline Provisions");
    expect(sent).toContain("Brookline Provisions");
  });

  test("assembling twice from the same inputs gives the same context", async () => {
    const { call } = await run();
    const sources = Object.fromEntries(
      partsOf(call).map((p) => [p.artifact, { version: p.version, content: p.content }]),
    );
    const once = assembleContext(PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, sources);
    const twice = assembleContext(PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, sources);
    expect(once.ok).toBe(true);
    expect(twice).toStrictEqual(once);
  });
});
