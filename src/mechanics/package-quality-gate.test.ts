import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { FlightEvent, keyOf, type FlightRecord } from "@/authored/flight-record.schema";
import { PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT } from "@/authored/package-designer-input-contract";
import { PACKAGE_QUALITY_GATE_INPUT_CONTRACT } from "@/authored/package-quality-gate-input-contract";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { GateFindings } from "@/authored/quality-gate-report.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { assembleContext } from "./context-assembler";
import { migratedTestDatabase } from "./database/test-database";
import { designerTurnTexts, fakeAnthropic, partsOf, type FakeAnthropic, type Script } from "./fake-anthropic";
import { flightRecordStore } from "./flight-record-store";
import { builtPackage, designerOutput, qualityGateReport, standingPreparation } from "./flight-record-views";
import { jobQueue, queueSettings } from "./jobs";
import { loadModels, type Models } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { packageAttempt, prepareFlight, preparationFailed } from "./prepare-flight";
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
import { screenState } from "./screen-state";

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

beforeEach(() => database().emptyFlightRecord());

let ids = 0;
let seconds = 0;
const clockAndIds: ClockAndIds = {
  now: () => new Date(Date.UTC(2026, 11, 7, 12, 0, 0, ++seconds)).toISOString(),
  newId: () => `60000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
const now = () => clockAndIds.now();
let pilots = 0;
const newPilot = () => `70000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;

const store = () => flightRecordStore(database().application);
const servicesWith = (fake: FakeAnthropic, texts: AuthoredTexts = TEXTS, models: Models = loadModels()) => ({
  store: store(),
  policy: practiceSelectionPolicy(store(), collins, TEXTS),
  collins,
  clockAndIds,
  client: fake.client,
  texts,
  models,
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

const write = async (events: FlightEvent[]) => {
  for (const event of events) expect(await store().append(event)).toMatchObject({ ok: true });
};

const AVOID_THE_FIXTURE: Partial<PracticeBrief> = {
  patternsToAvoid: { industries: ["food and beverage manufacturing"], organizationalForms: [] },
};

const prepared = async (script: Script = {}, brief?: Partial<PracticeBrief>) => {
  const pilotId = newPilot();
  const fake = fakeAnthropic(script);
  const { flightId, data } = await ask(pilotId);
  if (brief !== undefined) await write([briefFor(collins, pilotId, flightId, now(), "rationale", brief)]);
  const sent = await runPreparation(servicesWith(fake), data);
  return { pilotId, flightId, data, fake, sent, record: await store().flight(pilotId, flightId) };
};

const stepsOf = (record: FlightRecord) =>
  record.map((e) =>
    [e.step === "package designer" ? `package designer turn ${String(e.turnIndex)}` : e.step, e.attempt, e.retry].join(
      " ",
    ),
  );

type GateEvent = Extract<FlightEvent, { step: "package quality gate" }>;
const gateCalls = (record: FlightRecord) => record.filter((e): e is GateEvent => e.step === "package quality gate");
const designerCalls = (record: FlightRecord) => record.filter((e) => e.step === "package designer");

const GATE_CHOICE = loadModels()["Package Quality Gate"];

const failSg01 = { findings: { "SG-01": { result: "fail" as const, change: "Give the client a decision to make." } } };

describe("each Flight Package is checked by code and by the Gate's LLM, and code derives the verdict (SC §15.1 to §15.4; GC-07; MVP §5, row 2)", () => {
  test("an approved first package: the code checks, the Gate's call and the report are recorded at package 1, and the package is flown", async () => {
    const { record, pilotId } = await prepared();
    expect(stepsOf(record)).toEqual([
      "request  0",
      "practice brief  0",
      "preparation chosen 1 0",
      "preparation opened  0",
      "practice brief  0",
      "bundle  0",
      "package designer turn 1 1 0",
      "package designer turn 2 1 0",
      "code checks 1 0",
      "package quality gate 1 0",
      "quality gate report 1 0",
      "package flown  0",
    ]);
    expect(record.at(-1)).toMatchObject({ step: "package flown", data: { packageAttempt: "1" } });
    const [gate] = gateCalls(record);
    expect(gate?.data).toMatchObject({
      outcome: "accepted",
      outputSchema: { name: "GateFindings" },
      stamp: { component: "Package Quality Gate", model: GATE_CHOICE.model, effort: GATE_CHOICE.effort },
    });
    const report = qualityGateReport(record, "1");
    expect(report).toMatchObject({
      verdict: "approve",
      blockingReasons: [],
      flightPackageId: builtPackage(record, "1").id,
      codeChecks: [
        { check: "schema", passed: true },
        { check: "VP-02", passed: true },
        { check: "CG-20", passed: true },
        { check: "DC-22", passed: true },
      ],
    });
    expect(screenState(await store().pilotFlights(pilotId))).toMatchObject({
      active: { stands: "ready" },
      entry: "entry.ready",
    });
  });

  test("the Gate's LLM gives findings and no verdict: its output has no field for one", async () => {
    const { record } = await prepared();
    const [gate] = gateCalls(record);
    expect(Object.keys(z.record(z.string(), z.unknown()).parse(gate?.data.output))).toEqual(["findings"]);
    expect(GateFindings.safeParse({ ...Object(gate?.data.output), verdict: "approve" }).success).toBe(false);
  });

  test("a failed code check sends the package back though every finding passes, and the Gate still reviews it (GC-07; role contract Part 1)", async () => {
    const { record } = await prepared({ gate: [failSg01] }, AVOID_THE_FIXTURE);
    expect(gateCalls(record).filter((g) => g.attempt === "1")).toHaveLength(1);
    const report = qualityGateReport(record, "2");
    expect(report.codeChecks.find((c) => c.check === "VP-02")?.passed).toBe(false);
    expect(report.findings.every((f) => f.result !== "fail")).toBe(true);
    expect(report.verdict).toBe("revise");
    expect(report.blockingReasons.map((r) => r.ruleId)).toEqual(["VP-02"]);
  });

  test("a failed MUST rule sends the package back with that rule as its blocking reason, and the second package is approved and flown", async () => {
    const { record } = await prepared({ gate: [failSg01] });
    expect(qualityGateReport(record, "1")).toMatchObject({
      verdict: "revise",
      blockingReasons: [{ ruleId: "SG-01", reason: "Give the client a decision to make." }],
    });
    expect(qualityGateReport(record, "2").verdict).toBe("approve");
    expect(stepsOf(record).slice(-6)).toEqual([
      "package designer turn 1 2 0",
      "package designer turn 2 2 0",
      "code checks 2 0",
      "package quality gate 2 0",
      "quality gate report 2 0",
      "package flown  0",
    ]);
    expect(record.at(-1)).toMatchObject({ data: { packageAttempt: "2" } });
  });

  test("findings that quote words not in the input, or leave a rule unjudged, are refused and kept, and the retry is assembled the same", async () => {
    const { record } = await prepared({
      gate: [
        { findings: { "SG-01": { result: "pass", quote: "words the package never holds" } } },
        { text: JSON.stringify({ findings: [{ ruleId: "SG-01", result: "pass", evidence: [] }] }) },
      ],
    });
    const calls = gateCalls(record);
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "refused"],
      [2, "accepted"],
    ]);
    expect(calls[0]?.data.reasons).toEqual([
      'SG-01 quotes words that are not in the package: "words the package never holds"',
    ]);
    expect(calls[1]?.data.context).toEqual(calls[0]?.data.context);
    expect(calls[2]?.data.context).toEqual(calls[0]?.data.context);
    expect(record.at(-1)?.step).toBe("package flown");
  });

  test("a finding that rests on a blank quote is refused, and the Gate is called again (GC-01; #150)", async () => {
    const { record } = await prepared({ gate: [{ findings: { "SG-01": { result: "pass", quote: " " } } }] });
    const calls = gateCalls(record);
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    expect(calls[0]?.data.reasons).toEqual(['SG-01 quotes words that are not in the package: " "']);
  });

  test("a quotation of the JSON as the Gate was sent it, a field and its value, is the input's words (GC-01)", async () => {
    const { record } = await prepared({
      gate: [
        {
          findings: {
            "SG-07": { result: "pass", quote: '"kind": "simulated"' },
            "SG-01": { result: "pass", from: "brief", quote: '"minimumStructuralDifferences": 0' },
          },
        },
      ],
    });
    expect(gateCalls(record).map((c) => [c.retry, c.data.outcome])).toEqual([[0, "accepted"]]);
  });

  test.each(['"kind":"simulated"', '{ "kind" : "simulated" }'])(
    "a quotation of the JSON spaced another way, %s, is still the input's words (GC-01)",
    async (quote) => {
      const { record } = await prepared({ gate: [{ findings: { "SG-07": { result: "pass", quote } } }] });
      expect(gateCalls(record).map((c) => [c.retry, c.data.outcome])).toEqual([[0, "accepted"]]);
    },
  );

  test("a quotation from the Brief is checked against the five fields the Gate was given, so words of a withheld field are refused (GC-01; role contract Part 1)", async () => {
    const quoted = {
      "SG-01": { result: "pass" as const, from: "brief" as const, quote: "drawn by a planted rationale" },
    };
    const { record } = await prepared(
      { gate: [{ findings: quoted }] },
      { selectionRationale: "drawn by a planted rationale" },
    );
    const [first] = gateCalls(record);
    expect(first?.data).toMatchObject({
      outcome: "refused",
      reasons: ['SG-01 quotes words that are not in the brief: "drawn by a planted rationale"'],
    });
    expect(record.at(-1)?.step).toBe("package flown");
  });

  test("a Gate with no usable output after its two retries writes *preparation failed*, and no verdict", async () => {
    const { record, pilotId } = await prepared({ gate: [{ status: 503 }, { status: 503 }, { status: 503 }] });
    expect(stepsOf(record).slice(-4)).toEqual([
      "package quality gate 1 0",
      "package quality gate 1 1",
      "package quality gate 1 2",
      "preparation failed  0",
    ]);
    expect(screenState(await store().pilotFlights(pilotId)).noFlight).toBe(true);
  });

  test("a job run twice adds nothing and calls no model again", async () => {
    const { pilotId, flightId, data, fake, record } = await prepared({ gate: [failSg01] });
    const calls = fake.requests.length;
    await runPreparation(servicesWith(fake), data);
    expect(fake.requests).toHaveLength(calls);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  test("*preparation failed* is not written for a request whose package was flown", async () => {
    const { pilotId, flightId, record } = await prepared();
    await preparationFailed(servicesWith(fakeAnthropic()), { flightId });
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });
});

describe("the package loop: three Flight Packages at most for one request (MVP §11, *The Run Harness*; IF-04, IF-06)", () => {
  test("when the Gate sends back the third package, *package loop exhausted* is recorded, nothing is flown, and `reject` is never produced", async () => {
    const { record, pilotId } = await prepared({}, AVOID_THE_FIXTURE);
    expect(designerCalls(record).map((e) => [e.attempt, e.turnIndex])).toEqual([
      ["1", 1],
      ["1", 2],
      ["2", 1],
      ["2", 2],
      ["3", 1],
      ["3", 2],
    ]);
    expect(gateCalls(record).map((e) => e.attempt)).toEqual(["1", "2", "3"]);
    expect(["1", "2", "3"].map((a) => qualityGateReport(record, a).verdict)).toEqual(["revise", "revise", "revise"]);
    expect(record.at(-1)?.step).toBe("package loop exhausted");
    expect(record.some((e) => e.step === "package flown")).toBe(false);
    expect(screenState(await store().pilotFlights(pilotId))).toEqual({
      active: null,
      entry: "entry.start",
      noFlight: true,
      language: "english",
    });
  });

  test("each package is a job of its own: preparing queues package 1, and each package the Gate sends back queues the next, by its key fields alone", async () => {
    const { flightId, sent, record } = await prepared({}, AVOID_THE_FIXTURE);
    const preparationId = standingPreparation(record);
    expect(sent).toEqual(
      ["1", "2", "3"].map((attempt) => ({ name: "package-attempt", data: { flightId, preparationId, attempt } })),
    );
  });

  test("each package job is queued in the transaction that writes the bundle or the Gate's verdict, and a re-run of either job queues nothing", async () => {
    const pilotId = newPilot();
    const fake = fakeAnthropic({ gate: [failSg01] });
    const { flightId, data } = await ask(pilotId);
    const first = servicesWith(fake);
    await prepareFlight(first, data);
    const preparationId = standingPreparation(await store().flight(pilotId, flightId));
    await packageAttempt(first, { flightId, preparationId, attempt: "1" });
    expect(first.queue.sent.map((j) => j.data)).toEqual([
      { flightId, preparationId, attempt: "1" },
      { flightId, preparationId, attempt: "2" },
    ]);
    expect(first.queue.inTransaction).toEqual([true, true]);
    const again = servicesWith(fake);
    await prepareFlight(again, data);
    await packageAttempt(again, { flightId, preparationId, attempt: "1" });
    expect(again.queue.sent).toEqual([]);
  });

  test("a package attempt run after the request ended adds nothing and calls no model", async () => {
    const { pilotId, flightId, fake, record } = await prepared({ gate: [failSg01] });
    const calls = fake.requests.length;
    const preparationId = standingPreparation(record);
    await packageAttempt(servicesWith(fake), { flightId, preparationId, attempt: "1" });
    await packageAttempt(servicesWith(fake), { flightId, preparationId, attempt: "3" });
    expect(fake.requests).toHaveLength(calls);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  test("a package attempt the queue fails for good reaches *preparation-failed* with its key fields, which ends the request", async () => {
    const pilotId = newPilot();
    const { flightId } = await ask(pilotId);
    await queue().send("package-attempt", { flightId, attempt: "2" }, { retryLimit: 0 });
    const [attempt] = await queue().fetch("package-attempt");
    if (attempt === undefined) throw new Error("no package-attempt job was queued");
    await queue().fail("package-attempt", attempt.id);
    const [failed] = await queue().fetch<unknown>("preparation-failed");
    expect(failed?.data).toEqual({ flightId, attempt: "2" });
    await preparationFailed(servicesWith(fakeAnthropic()), failed?.data);
    expect((await store().flight(pilotId, flightId)).map((e) => e.step)).toEqual(["request", "preparation failed"]);
  });

  test("asking again starts a new request with its own Practice Brief", async () => {
    const { pilotId, flightId, record } = await prepared({}, AVOID_THE_FIXTURE);
    const again = await ask(pilotId);
    expect(again.flightId).not.toBe(flightId);
    await runPreparation(servicesWith(fakeAnthropic()), again.data);
    const next = await store().flight(pilotId, again.flightId);
    const [first] = record.filter((e) => e.step === "practice brief");
    const [second] = next.filter((e) => e.step === "practice brief");
    expect(second?.flightId).toBe(again.flightId);
    expect(second && keyOf(second)).not.toBe(first && keyOf(first));
    expect(next.at(-1)?.step).toBe("package flown");
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });
});

describe("the Package Quality Gate's context, and the Package Designer's later attempts, hold exactly what their Role Input Contracts require and nothing they forbid (SC §6.9, §11.2, §11.3, §11.4)", () => {
  const TO_BOTH = "PLANTED-FORBIDDEN-TO-BOTH";
  const TO_GATE = "PLANTED-FORBIDDEN-TO-GATE";
  const TO_DESIGNER = "PLANTED-FORBIDDEN-TO-DESIGNER";
  const OTHER_PILOT = "PLANTED-OTHER-PILOT";
  const PACKAGE_ONE = "PLANTED-PACKAGE-ONE";
  const PACKAGE_TWO = "PLANTED-PACKAGE-TWO";
  const REASONING = "PLANTED-DESIGNER-REFUSED-ATTEMPT";
  const FINDINGS_ONLY = "PLANTED-FINDINGS-ONLY";
  const RECOMMENDED = "PLANTED-RECOMMENDED-CHANGE";
  const GATE_MODEL = "planted-gate-model-in-the-stamp";
  const GATE_PROMPT = "PLANTED-IN-THE-GATE-PART-2";
  const DESIGNER_PROMPT = "PLANTED-IN-THE-DESIGNER-PART-2";
  const VP02_DETAIL = "is among the Brief's patterns to avoid";

  const markedTexts = (): AuthoredTexts =>
    editedTexts(TEXTS, {
      "package-quality-gate-role-contract.md": (t) =>
        insertAfter(
          insertAfter(insertAfter(t, /^## Part 1\. /, `${TO_GATE} ${TO_DESIGNER}`), /^## Part 2\. /, GATE_PROMPT),
          /^## Part 3\. /,
          TO_GATE,
        ),
      "package-quality-rubric.md": (t) => insertAfter(t, /^## Part 3\. /, TO_DESIGNER),
      "package-designer-role-contract.md": (t) =>
        insertAfter(
          insertAfter(insertAfter(t, /^## Part 1\. /, TO_BOTH), /^## Part 2\. /, DESIGNER_PROMPT),
          /^## Part 3\. /,
          TO_BOTH,
        ),
      "collins-grounding-policy.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 2\. /, TO_BOTH), /^## Part 5\. /, TO_BOTH),
      "constitution-texts.md": (t) => markOtherAims(t, TO_BOTH),
    });

  const withScene = (marker: string) =>
    designerTurnTexts((pkg) => ({ ...pkg, initialScene: `${String(pkg.initialScene)} ${marker}` })).first;

  const sentBack = (change: string) => ({
    findings: {
      "SG-01": { result: "fail" as const, change },
      "SG-02": { result: "pass" as const, change: FINDINGS_ONLY },
    },
  });

  const run = async (minimum: number) => {
    const pilotId = newPilot();
    const other = newPilot();
    await write([
      ...flownBy(pilotId, clockAndIds.newId(), now, TO_BOTH, false),
      ...flownBy(other, clockAndIds.newId(), now, OTHER_PILOT, true),
    ]);
    const { flightId, data } = await ask(pilotId);
    await write(flownBy(other, clockAndIds.newId(), now, OTHER_PILOT, true));
    await write([
      briefFor(collins, pilotId, flightId, now(), `${TO_BOTH} ${TO_GATE}`, {
        ...AVOID_THE_FIXTURE,
        scenarioVariationConstraints: { minimumStructuralDifferences: minimum, simulatedClientName: "Ewa Nowak" },
      }),
    ]);
    const fake = fakeAnthropic({
      "designer turn 1": [
        { text: withScene(PACKAGE_ONE) },
        { text: `not JSON ${REASONING}` },
        { text: withScene(PACKAGE_TWO) },
        { text: designerTurnTexts().first },
      ],
      gate: [
        { text: `not JSON ${TO_DESIGNER}` },
        sentBack(`${RECOMMENDED} one`),
        sentBack(`${RECOMMENDED} two`),
        sentBack(`${RECOMMENDED} three`),
      ],
    });
    const texts = markedTexts();
    const models = loadModels();
    const gateModels = { ...models, "Package Quality Gate": { ...models["Package Quality Gate"], model: GATE_MODEL } };
    await runPreparation(servicesWith(fake, texts, gateModels), data);
    const record = await store().flight(pilotId, flightId);
    const used = (step: string, attempt: string) => {
      const found = record.find(
        (e) =>
          e.step === step &&
          e.attempt === attempt &&
          (step !== "package designer" || e.turnIndex === 1) &&
          "outcome" in e.data &&
          e.data.outcome === "accepted",
      );
      if (found === undefined) throw new Error(`no used ${step} at ${attempt}`);
      return found;
    };
    return { record, fake, used };
  };

  const gateRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "gate");
  const designerRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "designer turn 1");
  const textOf = (value: unknown) => JSON.stringify(value);

  test("the Gate's context holds exactly the required parts, in the contract's order, with and without the last flown package (the Brief's minimum above 0, and 0)", async () => {
    for (const minimum of [1, 0]) {
      const { used } = await run(minimum);
      const expected = PACKAGE_QUALITY_GATE_INPUT_CONTRACT.required
        .filter((r) => r.when.startsWith("always") || (minimum > 0 && r.artifact === "last-flown-package-on-aim"))
        .map((r) => r.artifact);
      for (const attempt of ["1", "2", "3"])
        expect(contextPartsOf(used("package quality gate", attempt)).map((p) => p.artifact)).toEqual(expected);
    }
  });

  test("the Gate's Brief part holds exactly the five permitted fields, and its prompt is Part 2 of its Role Contract alone", async () => {
    const { used } = await run(1);
    const parts = contextPartsOf(used("package quality gate", "1"));
    const brief = parts.find((p) => p.artifact === "practice-brief");
    const fields = PACKAGE_QUALITY_GATE_INPUT_CONTRACT.required.find((r) => r.artifact === "practice-brief")?.fields;
    expect(Object.keys(z.record(z.string(), z.unknown()).parse(brief?.content))).toEqual(fields);
    const prompt = String(parts.find((p) => p.artifact === "role-contract")?.content);
    expect(prompt).toMatch(/^## Part 2\. /);
    expect(prompt).not.toMatch(/^## Part [13]\. /m);
  });

  test("the package under review is read \"as recorded\": the Designer Output code joined from the same attempt's two turns, at its second turn's key", async () => {
    const { used, record } = await run(1);
    for (const attempt of ["1", "2", "3"]) {
      const second = record.find((e) => e.step === "package designer" && e.attempt === attempt && e.turnIndex === 2);
      const part = contextPartsOf(used("package quality gate", attempt)).find((p) => p.artifact === "designer-output");
      expect(part?.version).toBe(second === undefined ? null : keyOf(second));
      expect(part?.content).toEqual(designerOutput(record, attempt).output);
    }
  });

  test("no marker planted in an input the Gate's contract forbids, or in another pilot's records, reaches any Gate request: the Designer's reasoning and refused output, an earlier package, an earlier report, the code checks' results, the Brief's withheld fields, and how a pilot performed", async () => {
    for (const minimum of [1, 0]) {
      const { fake, record } = await run(minimum);
      const requests = gateRequests(fake);
      expect(requests).toHaveLength(4);
      const sent = textOf(requests.map((r) => r.body));
      for (const marker of [
        TO_GATE,
        TO_BOTH,
        OTHER_PILOT,
        REASONING,
        FINDINGS_ONLY,
        RECOMMENDED,
        VP02_DETAIL,
        DESIGNER_PROMPT,
      ])
        expect(sent).not.toContain(marker);
      for (const request of requests) {
        expect(textOf(request.body)).toContain(GATE_PROMPT);
        expect(textOf(request.body)).toContain(TO_DESIGNER);
      }
      const [, second, third, fourth] = requests.map((r) => textOf(r.body));
      expect(second).toContain(PACKAGE_ONE);
      expect(third).toContain(PACKAGE_TWO);
      expect(third).not.toContain(PACKAGE_ONE);
      expect(fourth).not.toContain(PACKAGE_ONE);
      expect(fourth).not.toContain(PACKAGE_TWO);
      for (const call of gateCalls(record))
        expect(contextPartsOf(call).map((p) => p.artifact)).not.toContain("code-check-results");
      expect(requests.map((r) => partsOf(r.body).map((p) => p.artifact))).toEqual(
        gateCalls(record).map((call) =>
          contextPartsOf(call).flatMap((p) => (p.artifact === "role-contract" ? [] : [p.artifact])),
        ),
      );
    }
  });

  test("the Designer's later attempt receives the sent-back package and only the report's blocking reasons and recommended changes, both as recorded", async () => {
    const { used, record } = await run(1);
    for (const [attempt, previous] of [
      ["2", "1"],
      ["3", "2"],
    ] as const) {
      const parts = contextPartsOf(used("package designer", attempt));
      const expected = PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT.required
        .filter(
          (r) =>
            r.when.startsWith("always") || r.when.startsWith("a retry") || r.artifact === "last-flown-package-on-aim",
        )
        .map((r) => r.artifact);
      expect(parts.map((p) => p.artifact)).toEqual(expected);
      const rejected = designerOutput(record, previous);
      expect(parts.find((p) => p.artifact === "rejected-package")).toEqual({
        artifact: "rejected-package",
        version: rejected.key,
        content: rejected.output,
      });
      const report = qualityGateReport(record, previous);
      expect(parts.find((p) => p.artifact === "quality-gate-report")).toEqual({
        artifact: "quality-gate-report",
        version: report.id,
        content: { blockingReasons: report.blockingReasons, recommendedChanges: report.recommendedChanges },
      });
    }
    expect(contextPartsOf(used("package designer", "1")).map((p) => p.artifact)).not.toContain("rejected-package");
  });

  test("no marker planted in an input the Designer's contract forbids reaches a later attempt: the Rubric, the Gate's Role Contract, the report's findings and stamp, a package two attempts back, a refused output", async () => {
    const { fake } = await run(1);
    const requests = designerRequests(fake);
    expect(requests).toHaveLength(4);
    const sent = textOf(requests.map((r) => r.body));
    for (const marker of [TO_DESIGNER, TO_BOTH, OTHER_PILOT, FINDINGS_ONLY, GATE_MODEL, REASONING, GATE_PROMPT])
      expect(sent).not.toContain(marker);
    for (const request of requests) expect(textOf(request.body)).toContain(DESIGNER_PROMPT);
    const [, secondTry, thirdTry, fourth] = requests.map((r) => textOf(r.body));
    expect(secondTry).toContain(PACKAGE_ONE);
    expect(secondTry).toContain(`${RECOMMENDED} one`);
    expect(thirdTry).toEqual(secondTry);
    expect(fourth).toContain(PACKAGE_TWO);
    expect(fourth).toContain(`${RECOMMENDED} two`);
    expect(fourth).not.toContain(PACKAGE_ONE);
    expect(fourth).not.toContain(`${RECOMMENDED} one`);
    const secondTurns = fake.requests.filter((r) => r.role === "designer turn 2");
    expect(secondTurns).toHaveLength(3);
    const sentSecond = textOf(secondTurns.map((r) => r.body));
    for (const marker of [TO_DESIGNER, TO_BOTH, OTHER_PILOT, FINDINGS_ONLY, GATE_MODEL, REASONING, GATE_PROMPT])
      expect(sentSecond).not.toContain(marker);
  });

  test("assembling the Gate's context twice from the same inputs gives the same context", async () => {
    const { used } = await run(1);
    const sources = Object.fromEntries(
      contextPartsOf(used("package quality gate", "2")).map((p) => [
        p.artifact,
        { version: p.version, content: p.content },
      ]),
    );
    const once = assembleContext(PACKAGE_QUALITY_GATE_INPUT_CONTRACT, sources);
    expect(once.ok).toBe(true);
    expect(assembleContext(PACKAGE_QUALITY_GATE_INPUT_CONTRACT, sources)).toStrictEqual(once);
  });
});
