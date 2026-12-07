import { readFileSync } from "node:fs";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { FlightEvent, FlightRecord, keyOf, MODEL_CALL_STEPS } from "@/authored/flight-record.schema";
import { PACKAGE_DESIGNER_INPUT_CONTRACT } from "@/authored/package-designer-input-contract";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { assembleContext } from "./context-assembler";
import { migratedTestDatabase } from "./database/test-database";
import {
  designerOutputText,
  FAKE_SETTINGS,
  fakeAnthropic,
  type FakeAnthropic,
  type ScriptedReply,
} from "./fake-anthropic";
import { field } from "./field";
import { flightRecordStore } from "./flight-record-store";
import { modelClient } from "./generate";
import { jobQueue, queueSettings } from "./jobs";
import { modelsOf } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { preparationFailed, prepareFlight } from "./prepare-flight";
import { screenState } from "./screen-state";
import { selectPractice } from "./select-practice";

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
  policy: practiceSelectionPolicy(store(), collins),
  collins,
  clockAndIds,
  client: fake.client,
  texts,
  models: modelsOf(texts),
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
  const fake = fakeAnthropic(script);
  const { flightId, data } = await ask(pilotId);
  await prepareFlight(servicesWith(fake), data);
  return { pilotId, flightId, data, fake, record: await store().flight(pilotId, flightId) };
};

type DesignerEvent = Extract<FlightEvent, { step: "package designer" }>;
const designerCalls = (record: FlightRecord) => record.filter((e): e is DesignerEvent => e.step === "package designer");

// package-designer-role-contract.md; MVP §11, *The model*
const HEADER = /^\*\*Model:\*\* `([^`]+)` \*\*Effort:\*\* `([^`]+)`$/m.exec(
  readFileSync(new URL("../authored/package-designer-role-contract.md", import.meta.url), "utf8"),
);

describe("the preparation job calls the Package Designer through generate(), and the record holds its context, its whole output and its stamp (MVP §5, rows 2 and 5; MVP §11, *The model*)", () => {
  test("an accepted Designer Output is written once, at package 1, retry 0, stamped with the model and effort its Role Contract's header states", async () => {
    const { record } = await prepared();
    expect(record.map((e) => e.step)).toEqual(["request", "practice brief", "bundle", "package designer"]);
    const [call] = designerCalls(record);
    expect(call).toMatchObject({ attempt: "1", turnIndex: 0, retry: 0, data: { outcome: "accepted" } });
    expect(call?.data.stamp).toMatchObject({
      component: "Package Designer",
      model: HEADER?.[1],
      effort: HEADER?.[2],
    });
    expect(call?.data.output).toEqual(JSON.parse(designerOutputText()));
    expect(call?.data.outputSchema.name).toBe("DesignerOutput");
  });

  test("the record keeps the request exactly as the client sent it: the effort sent explicitly, and no server-side fallback", async () => {
    const { record, fake } = await prepared();
    const [call] = designerCalls(record);
    const [sent] = fake.requests;
    expect(fake.requests).toHaveLength(1);
    expect(sent?.url).toBe(`${FAKE_SETTINGS.baseUrl}/v1/messages`);
    expect(sent?.body).toEqual(field(call?.data.context, "request"));
    expect(sent?.body).toMatchObject({ model: HEADER?.[1], output_config: { effort: HEADER?.[2] } });
    expect(JSON.stringify(sent?.body)).not.toContain("fallback");
  });

  test("the SDK's transport retries are the SDK's: a 500 retried by the client is one model call in the record", async () => {
    const fake = fakeAnthropic([{ status: 500 }], { transportRetries: 1 });
    const pilotId = newPilot();
    const { flightId, data } = await ask(pilotId);
    await prepareFlight(servicesWith(fake), data);
    expect(fake.requests).toHaveLength(2);
    const calls = designerCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([[0, "accepted"]]);
  });

  test("an output that is not JSON, and one that fails its schema, are each refused and kept whole, and the next retry is accepted", async () => {
    const { record } = await prepared([{ text: "```json\n{}\n```" }, { text: '{"package":{}}' }]);
    const calls = designerCalls(record);
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "refused"],
      [2, "accepted"],
    ]);
    expect(calls[0]?.data).toMatchObject({ output: "```json\n{}\n```", reasons: ["the output is not JSON"] });
    expect(calls[1]?.data.output).toEqual({ package: {} });
    expect(calls[1]?.data.context).toEqual(calls[0]?.data.context);
    expect(calls[2]?.data.context).toEqual(calls[0]?.data.context);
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
    await prepareFlight({ ...servicesWith(fakeAnthropic()), client: slow }, data);
    const calls = designerCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.data.outcome, c.data.error?.retryable])).toEqual([
      ["failed", true],
      ["failed", true],
      ["failed", true],
    ]);
  });

  test("a job run twice adds nothing and calls no model again", async () => {
    const { pilotId, flightId, data, fake, record } = await prepared([{ text: "not json" }]);
    await prepareFlight(servicesWith(fake), data);
    expect(fake.requests).toHaveLength(2);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });
});

describe("the retry function: two retries for a call that fails or an output that fails its schema, and none for a request the API refuses outright (MVP §11, *The Run Harness*)", () => {
  test("three refused outputs write *preparation failed*, and the pilot is free to ask again (IF-04, IF-06; #79, story 15)", async () => {
    const bad = { text: "not json" };
    const { pilotId, flightId, record, fake } = await prepared([bad, bad, bad]);
    expect(fake.requests).toHaveLength(3);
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
    expect(fake.requests).toHaveLength(1);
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

// #79, *The context each model receives*
describe("the Package Designer's context holds exactly what its Role Input Contract requires, and nothing it forbids (SC §6.9, §11.4; MVP §11, *The guardrails*)", () => {
  const MARKER = "PLANTED-FORBIDDEN-MARKER";
  const FIXTURE: unknown = JSON.parse(
    readFileSync(new URL("./fixtures/flight-01-record.json", import.meta.url), "utf8"),
  );

  const marked = (value: unknown): unknown =>
    typeof value === "string"
      ? `${value} ${MARKER}`
      : Array.isArray(value)
        ? value.map(marked)
        : typeof value === "object" && value !== null
          ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, marked(v)]))
          : value;

  // package-designer-input-contract.ts; SC §16.8; fixtures/flight-01-record.json
  const flownBy = (pilotId: string, flightId: string, markPackage: boolean): FlightEvent[] =>
    FlightRecord.parse(FIXTURE).map((event) => {
      const moved = { ...event, pilotId, flightId, at: clockAndIds.now() };
      if (moved.step === "pilot message" || moved.step === "pilot dispute turn" || moved.step === "acknowledgment")
        return FlightEvent.parse({ ...moved, data: { ...moved.data, text: marked(moved.data.text) } });
      if (moved.step === "feedback opened" && moved.data.pilotText !== undefined)
        return FlightEvent.parse({ ...moved, data: { ...moved.data, pilotText: marked(moved.data.pilotText) } });
      if (!(moved.step in MODEL_CALL_STEPS) || !("stamp" in moved.data)) return FlightEvent.parse(moved);
      const output: unknown =
        moved.step === "package designer" && !markPackage
          ? {
              ...Object(moved.data.output),
              collinsResponses: [{ conceptNamed: MARKER, response: "withhold", where: MARKER }],
            }
          : marked(moved.data.output);
      return FlightEvent.parse({
        ...moved,
        data: {
          ...moved.data,
          output,
          context: { parts: [{ artifact: "role-contract", version: "fixture", content: MARKER }], request: {} },
          stamp: { ...moved.data.stamp, producedWith: { "role-contract": "fixture" } },
        },
      });
    });

  const closed = (events: FlightEvent[]): FlightEvent[] => {
    const [first] = events;
    if (first === undefined) throw new Error("the fixture holds no events");
    return [...events, FlightEvent.parse({ ...first, step: "debrief closed", at: clockAndIds.now(), data: {} })];
  };

  const write = async (events: FlightEvent[]) => {
    for (const event of events) expect(await store().append(event)).toMatchObject({ ok: true });
  };

  const insertAfter = (text: string, heading: RegExp) => {
    const lines = text.split("\n");
    const at = lines.findIndex((l) => heading.test(l));
    expect(at).toBeGreaterThan(-1);
    lines.splice(at + 1, 0, "", MARKER);
    return lines.join("\n");
  };

  // package-designer-input-contract.ts; MVP §11, *The model*
  const markedTexts = (): AuthoredTexts => {
    const texts = new Map(TEXTS);
    const edit = (name: string, change: (text: string) => string) => {
      texts.set(name, change(texts.get(name) ?? ""));
    };
    edit("package-designer-role-contract.md", (t) => insertAfter(insertAfter(t, /^## Part 1\. /), /^## Part 3\. /));
    edit("collins-grounding-policy.md", (t) => insertAfter(insertAfter(t, /^## Part 2\. /), /^## Part 5\. /));
    edit("package-quality-rubric.md", (t) => `${t}\n${MARKER}\n`);
    edit("package-quality-gate-role-contract.md", (t) => `${t}\n${MARKER}\n`);
    edit("constitution-texts.md", (t) =>
      insertAfter(insertAfter(insertAfter(insertAfter(t, /^## 9\.2 /), /^## 9\.3 /), /^## 9\.5 /), /^## 9\.6 /),
    );
    return texts;
  };

  // VP-03; SC §9.1; package-designer-input-contract.ts
  const briefFor = (pilotId: string, flightId: string): FlightEvent => {
    const drawn: PracticeBrief = selectPractice(collins, [], flightId);
    return FlightEvent.parse({
      flightId,
      pilotId,
      step: "practice brief",
      attempt: "",
      turnIndex: 0,
      retry: 0,
      at: clockAndIds.now(),
      data: {
        ...drawn,
        aim: "PC §9.4 Investigation",
        scenarioVariationConstraints: { minimumStructuralDifferences: 1 },
        selectionRationale: MARKER,
        producedWith: { ...drawn.producedWith, planted: MARKER },
      },
    });
  };

  const run = async () => {
    const pilotId = newPilot();
    const other = newPilot();
    await write([
      ...closed(flownBy(pilotId, clockAndIds.newId(), false)),
      ...closed(flownBy(other, clockAndIds.newId(), true)),
    ]);
    const { flightId, data } = await ask(pilotId);
    await write(closed(flownBy(other, clockAndIds.newId(), true)));
    const brief = briefFor(pilotId, flightId);
    await write([brief]);
    const fake = fakeAnthropic();
    await prepareFlight(servicesWith(fake, markedTexts()), data);
    const [call] = designerCalls(await store().flight(pilotId, flightId));
    if (call === undefined) throw new Error("no Package Designer call was written");
    return { call, fake, brief, record: await store().flight(pilotId, flightId) };
  };

  const Parts = z.array(z.object({ artifact: z.string(), version: z.string(), content: z.unknown() }));
  const partsOf = (call: DesignerEvent) => Parts.parse(field(call.data.context, "parts"));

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
    const sent = JSON.stringify(fake.requests.map((r) => r.body));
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
