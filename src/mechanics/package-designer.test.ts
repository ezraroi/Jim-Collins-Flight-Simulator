import { readFileSync } from "node:fs";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { DesignerOutput } from "@/authored/designer-output.schema";
import { FlightEvent, FlightRecord, keyOf } from "@/authored/flight-record.schema";
import { PACKAGE_DESIGNER_INPUT_CONTRACT } from "@/authored/package-designer-input-contract";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { assembleContext } from "./context-assembler";
import { migratedTestDatabase } from "./database/test-database";
import {
  designerOutputText,
  FAKE_REQUEST_ID,
  FAKE_SETTINGS,
  FAKE_USAGE,
  fakeAnthropic,
  type FakeAnthropic,
  type ScriptedReply,
} from "./fake-anthropic";
import { field } from "./field";
import { flightRecordStore } from "./flight-record-store";
import { modelClient, outputFormatOf } from "./generate";
import { jobQueue, queueSettings } from "./jobs";
import { modelsOf } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { preparationFailed } from "./prepare-flight";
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
  models: modelsOf(texts),
  queue: heldJobs(),
});

const ask = async (pilotId: string) => {
  const asked = await askForFlight(
    { pool: database().applicationPool, queue: jobQueue(queue()), clockAndIds },
    pilotId,
  );
  const [job] = await queue().fetch<unknown>("prepare-flight");
  if (job === undefined) throw new Error("no prepare-flight job was queued");
  return { flightId: asked.flightId, data: job.data };
};

const prepared = async (script: ScriptedReply[] = [], pilotId = newPilot()) => {
  const fake = fakeAnthropic({ designer: script });
  const { flightId, data } = await ask(pilotId);
  await runPreparation(servicesWith(fake), data);
  return { pilotId, flightId, data, fake, record: await store().flight(pilotId, flightId) };
};

const designerRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "designer");

type DesignerEvent = Extract<FlightEvent, { step: "package designer" }>;
const designerCalls = (record: FlightRecord) => record.filter((e): e is DesignerEvent => e.step === "package designer");

const HEADER = /^\*\*Model:\*\* `([^`]+)` \*\*Effort:\*\* `([^`]+)` \*\*Maximum output tokens:\*\* `(\d+)`$/m.exec(
  readFileSync(new URL("../authored/package-designer-role-contract.md", import.meta.url), "utf8"),
);

describe("the preparation job calls the Package Designer through generate(), and the record holds its context, its whole output and its stamp (MVP §5, rows 2 and 5; MVP §11, *The model*)", () => {
  test("an accepted Designer Output is written once, at package 1, retry 0, stamped with the model and effort its Role Contract's header states", async () => {
    const { record } = await prepared();
    expect(record.map((e) => e.step).slice(0, 4)).toEqual(["request", "practice brief", "bundle", "package designer"]);
    const [call] = designerCalls(record);
    expect(call).toMatchObject({ attempt: "1", turnIndex: 0, retry: 0, data: { outcome: "accepted" } });
    expect(call?.data.stamp).toMatchObject({
      component: "Package Designer",
      model: HEADER?.[1],
      effort: HEADER?.[2],
    });
    expect(call?.data.output).toEqual(JSON.parse(designerOutputText()));
    expect(call?.data.outputSchema.name).toBe("DesignerOutput");
    expect(call?.data.stopReason).toBe("end_turn");
  });

  test("every call asks the API for its output schema's shape (structured outputs), and the record keeps why the reply ended, what it used and the API's request ID", async () => {
    const { record, fake } = await prepared();
    const [call] = designerCalls(record);
    const [sent] = designerRequests(fake);
    expect(field(field(sent?.body, "output_config"), "format")).toEqual(outputFormatOf(DesignerOutput));
    expect(Object.keys(outputFormatOf(DesignerOutput))).toEqual(["type", "schema"]);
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

  test("a reply the model refused is refused, saying so, its stop reason recorded, and retried", async () => {
    const { record } = await prepared([{ text: "", stopReason: "refusal" }]);
    const calls = designerCalls(record);
    expect(calls.map((c) => [c.retry, c.data.outcome, c.data.reasons, c.data.stopReason])).toEqual([
      [0, "refused", ["the model refused to answer"], "refusal"],
      [1, "accepted", undefined, "end_turn"],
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
      model: HEADER?.[1],
      output_config: { effort: HEADER?.[2] },
      max_tokens: Number(HEADER?.[3]),
    });
    expect(JSON.stringify(sent?.body)).not.toContain("fallback");
  });

  test("the SDK's transport retries are the SDK's: a 500 retried by the client is one model call in the record", async () => {
    const fake = fakeAnthropic({ designer: [{ status: 500 }] }, { transportRetries: 1 });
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
      { text: designerOutputText(), stopReason: "max_tokens" },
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

describe("the retry function: two retries for a call that fails or an output that fails its schema, and none for a request the API refuses outright (MVP §11, *The Run Harness*)", () => {
  test("three refused outputs write *preparation failed*, and the pilot is free to ask again (IF-04, IF-06; #79, story 15)", async () => {
    const bad = { text: "not json" };
    const { pilotId, flightId, record, fake } = await prepared([bad, bad, bad]);
    expect(designerRequests(fake)).toHaveLength(3);
    expect(record.map((e) => e.step)).toEqual([
      "request",
      "practice brief",
      "bundle",
      "package designer",
      "package designer",
      "package designer",
      "preparation failed",
    ]);
    expect(screenState(await store().pilotFlights(pilotId))).toEqual({
      current: null,
      entry: "entry.start",
      noFlight: true,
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
    const expected = PACKAGE_DESIGNER_INPUT_CONTRACT.required
      .filter((r) => r.when.startsWith("always") || r.artifact === "last-flown-package-on-aim")
      .map((r) => r.artifact);
    expect(partsOf(call).map((p) => p.artifact)).toEqual(expected);
  });

  test("a part with permitted fields holds those fields and no other", async () => {
    const { call } = await run();
    const brief = partsOf(call).find((p) => p.artifact === "practice-brief");
    const fields = PACKAGE_DESIGNER_INPUT_CONTRACT.required.find((r) => r.artifact === "practice-brief")?.fields;
    expect(Object.keys(z.record(z.string(), z.unknown()).parse(brief?.content))).toEqual(fields);
    const prompt = partsOf(call).find((p) => p.artifact === "role-contract");
    expect(String(prompt?.content)).toMatch(/^## Part 2\. /);
    expect(String(prompt?.content)).not.toMatch(/^## Part [13]\. /m);
  });

  test('a generated artifact "as recorded" is read from the record, at the version the record names: its event\'s key', async () => {
    const { call, brief, record } = await run();
    const parts = partsOf(call);
    expect(parts.find((p) => p.artifact === "practice-brief")?.version).toBe(keyOf(brief));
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
    const once = assembleContext(PACKAGE_DESIGNER_INPUT_CONTRACT, sources);
    const twice = assembleContext(PACKAGE_DESIGNER_INPUT_CONTRACT, sources);
    expect(once.ok).toBe(true);
    expect(twice).toStrictEqual(once);
  });
});
