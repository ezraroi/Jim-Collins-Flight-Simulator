import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { EvaluatorOutput } from "@/authored/evaluation-report.schema";
import { ENGLISH_WORDS } from "@/authored/interface-words";
import { EVALUATOR_DEBRIEF_INPUT_CONTRACT } from "@/authored/evaluator-input-contract";
import { FlightEvent, keyOf, type FlightRecord } from "@/authored/flight-record.schema";
import { RuntimeMove, RuntimeTurn } from "@/authored/runtime-move.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { assembleContext } from "./context-assembler";
import { beginConversation, sendPilotMessage } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import { closeDebrief, debriefFailed, debriefOf, recordDebriefShown, tryAgainDebrief, writeDebrief } from "./debrief";
import { pilotView } from "./evaluation-report-checks";
import { endFlight } from "./end-flight";
import {
  designerTurnTexts,
  fakeAnthropic,
  FLIGHT_01_TURNS,
  type FakeAnthropic,
  type ScriptedReply,
} from "./fake-anthropic";
import { flightRecordStore } from "./flight-record-store";
import { DesignerTurn1Output } from "@/authored/designer-output.schema";
import { evaluationReports } from "./flight-record-views";
import { jobDataOf, jobQueue, queueSettings, type JobData } from "./jobs";
import { modelsOf, type Models } from "./models";
import { movesView } from "./post-flight-views";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import {
  briefFor,
  contextPartsOf,
  editedTexts,
  flownBy,
  insertAfter,
  markOtherAims,
  runPreparation,
} from "./preparation-test-kit";
import { runtimeTurn, type TurnSink } from "./runtime-turn";

const database = migratedTestDatabase();
const collins = loadCollins();
const TEXTS = loadAuthoredTexts();
const MODELS = modelsOf(TEXTS);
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
  now: () => new Date(Date.UTC(2026, 11, 7, 16, 0, 0, ++milliseconds)).toISOString(),
  newId: () => `c0000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const newPilot = () => `d0000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;
const store = () => flightRecordStore(database().application);
const now = () => clockAndIds.now();

const write = async (events: FlightEvent[]) => {
  for (const event of events) expect(await store().append(event)).toMatchObject({ ok: true });
};

const TURNS = FLIGHT_01_TURNS.map((t) => RuntimeTurn.parse(t));
const turn = (k: number): RuntimeTurn => {
  const found = TURNS[k - 1];
  if (found === undefined) throw new Error(`flight 01 has no turn ${String(k)}`);
  return found;
};

const silent: TurnSink = { voice: () => undefined, words: () => undefined, restart: () => undefined };

const pilotActs = () => ({
  store: store(),
  clockAndIds,
  pool: database().applicationPool,
  queue: jobQueue(queue()),
});

const servicesWith = (fake: FakeAnthropic, texts: AuthoredTexts = TEXTS, models: Models = MODELS) => ({
  store: store(),
  clockAndIds,
  client: fake.client,
  texts,
  models,
});

async function queuedDebrief(flightId: string): Promise<JobData<"debrief">[]> {
  const jobs = await queue().fetch<unknown>("debrief", { batchSize: 50 });
  return jobs.map((j) => jobDataOf("debrief", j.data)).filter((d) => d.flightId === flightId);
}

interface Flown {
  pilotId: string;
  flightId: string;
  job: JobData<"debrief">;
}

async function flownAndEnded(
  pilotId = newPilot(),
  {
    runtime = [],
    messages = ["What changed in the last two years?"],
    marker = "PLANTED-BRIEF-MARKER",
    texts = TEXTS,
    designer = [],
    gate = [],
  }: {
    runtime?: ScriptedReply[];
    messages?: string[];
    marker?: string;
    texts?: AuthoredTexts;
    designer?: ScriptedReply[];
    gate?: ScriptedReply[];
  } = {},
): Promise<Flown> {
  const asked = await askForFlight(
    { pool: database().applicationPool, queue: jobQueue(queue()), clockAndIds },
    pilotId,
    "english",
  );
  const [prepare] = await queue().fetch<unknown>("prepare-flight");
  if (prepare === undefined) throw new Error("no prepare-flight job was queued");
  await write([briefFor(collins, pilotId, asked.flightId, now(), marker)]);
  const fake = fakeAnthropic({ "designer turn 1": designer, gate, runtime });
  await runPreparation(
    {
      store: store(),
      policy: practiceSelectionPolicy(store(), collins, TEXTS),
      collins,
      clockAndIds,
      client: fake.client,
      texts,
      models: modelsOf(texts),
    },
    prepare.data,
  );
  const begun = await beginConversation(pilotActs(), pilotId);
  if (!begun.ok) throw new Error(begun.reasons.join("; "));
  const services = servicesWith(fake, texts);
  await runtimeTurn(services, pilotId, asked.flightId, 1, silent);
  for (const [i, message] of messages.entries()) {
    const sent = await sendPilotMessage(pilotActs(), pilotId, message);
    if (!sent.ok) throw new Error(sent.reasons.join("; "));
    await runtimeTurn(services, pilotId, asked.flightId, i + 2, silent);
  }
  const ended = await endFlight(pilotActs(), pilotId);
  if (!ended.ok) throw new Error(ended.reasons.join("; "));
  const [job, ...more] = await queuedDebrief(asked.flightId);
  if (job === undefined || more.length > 0) throw new Error("End flight queues one debrief job");
  return { pilotId, flightId: asked.flightId, job };
}

type EvaluatorEvent = Extract<FlightEvent, { step: "evaluator" }>;
const evaluatorCalls = (record: FlightRecord) =>
  record.filter((e): e is EvaluatorEvent => e.step === "evaluator").sort((a, b) => a.retry - b.retry);
const evaluatorRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "evaluator");

describe("End flight queues the debrief, and the job writes an Evaluation Report that passes its checks before the pilot sees it (IF-16; SC §12.3; EV-01; MVP §11, *How the application runs*)", () => {
  test("End flight queues one debrief job for the flight, at retry 0; the job's report is accepted under the Evaluator's model and effort, and the debrief stands shown with the pilot view of that report", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    expect(job).toEqual({ flightId, retry: 0 });
    expect(await debriefOf(store(), pilotId)).toMatchObject({ flightId, stands: "writing" });
    const fake = fakeAnthropic();
    await writeDebrief(servicesWith(fake), job);
    const record = await store().flight(pilotId, flightId);
    const [call, ...more] = evaluatorCalls(record);
    expect(more).toEqual([]);
    expect(call).toMatchObject({ retry: 0, data: { outcome: "accepted" } });
    expect(call?.data.stamp).toMatchObject({
      component: "Evaluator",
      model: MODELS.Evaluator.model,
      effort: MODELS.Evaluator.effort,
    });
    expect(evaluatorRequests(fake)[0]?.body).toMatchObject({
      model: MODELS.Evaluator.model,
      output_config: { effort: MODELS.Evaluator.effort },
      max_tokens: MODELS.Evaluator.maxOutputTokens,
    });
    const [report] = evaluationReports(record);
    if (report === undefined) throw new Error("a report was expected");
    expect(await debriefOf(store(), pilotId)).toEqual({
      flightId,
      stands: "shown",
      view: pilotView(report, ENGLISH_WORDS),
    });
  });

  test("the job run again adds nothing and calls no model", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const fake = fakeAnthropic();
    await writeDebrief(servicesWith(fake), job);
    const record = await store().flight(pilotId, flightId);
    await writeDebrief(servicesWith(fake), job);
    expect(evaluatorRequests(fake)).toHaveLength(1);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  test("a report whose quotation is not in the transcript is refused, kept whole with its reasons, and retried; the pilot sees only the report that passed (EV-03)", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const misquoted: ScriptedReply = {
      report: (o) => ({
        ...o,
        judgments: [
          {
            id: "j1",
            kind: "direct",
            claim: "A claim.",
            evidence: [{ from: "pilot", quote: "words the pilot never wrote" }],
          },
          { id: "j2", kind: "direct", claim: "Another.", evidence: [{ from: "pilot", quote: "nor these" }] },
        ],
      }),
    };
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [misquoted] })), job);
    const calls = evaluatorCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    expect(calls[0]?.data.reasons?.some((r) => r.startsWith("EV-03"))).toBe(true);
    expect(JSON.stringify(calls[0]?.data.output)).toContain("words the pilot never wrote");
    const shown = await debriefOf(store(), pilotId);
    expect(JSON.stringify(shown)).not.toContain("words the pilot never wrote");
    expect(shown).toMatchObject({ stands: "shown" });
  });

  test("a report whose quotes are blank is refused and retried (EV-03; #150)", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const blank: ScriptedReply = {
      report: (o) => ({
        ...o,
        judgments: ["j1", "j2"].map((id) => ({
          id,
          kind: "direct",
          claim: "A claim.",
          evidence: [{ from: "pilot", quote: " " }],
        })),
      }),
    };
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [blank] })), job);
    const calls = evaluatorCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    expect(calls[0]?.data.reasons).toEqual([
      expect.stringContaining("EV-03: judgment j1"),
      expect.stringContaining("EV-03: judgment j2"),
    ]);
  });
});

describe("a debrief that cannot be written leaves the pilot free to leave (IF-17, IF-19; MVP §9)", () => {
  const failing: ScriptedReply = { status: 500 };

  test("after a call and its two retries fail, the debrief stands failed; try again writes no event and queues the job at retry 3, whose attempt is shown", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [failing, failing, failing] })), job);
    const before = await store().flight(pilotId, flightId);
    expect(evaluatorCalls(before).map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "failed"],
      [1, "failed"],
      [2, "failed"],
    ]);
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 3 });
    expect(await tryAgainDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    const [again, ...more] = await queuedDebrief(flightId);
    expect(more).toEqual([]);
    expect(again).toEqual({ flightId, retry: 3 });
    if (again === undefined) throw new Error("try again queues the job");
    await writeDebrief(servicesWith(fakeAnthropic()), again);
    const calls = evaluatorCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome]).slice(3)).toEqual([[3, "accepted"]]);
    expect(await debriefOf(store(), pilotId)).toMatchObject({ stands: "shown" });
  });

  test("try again is not ok while the debrief is being written, and once it is shown", async () => {
    const { pilotId, job } = await flownAndEnded();
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(false);
    await writeDebrief(servicesWith(fakeAnthropic()), job);
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(false);
  });

  test("a call the API refuses outright is not retried: the debrief cannot be written, and done leaves, recording debrief closed and ending the current flight", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const fake = fakeAnthropic({ evaluator: [{ status: 400 }] });
    await writeDebrief(servicesWith(fake), job);
    expect(evaluatorRequests(fake)).toHaveLength(1);
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "cannot" });
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(false);
    expect(await closeDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect((await store().flight(pilotId, flightId)).at(-1)).toMatchObject({ step: "debrief closed" });
    expect(await debriefOf(store(), pilotId)).toBeUndefined();
  });

  test("done leaves after three failed calls", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [failing, failing, failing] })), job);
    expect(await closeDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
  });

  test("after three refused reports the debrief stands failed, and try again is offered", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const notJson: ScriptedReply = { text: "not a report" };
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [notJson, notJson, notJson] })), job);
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 3 });
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(true);
  });

  test("done leaves after three refused reports, recording debrief closed and ending the current flight", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const notJson: ScriptedReply = { text: "not a report" };
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [notJson, notJson, notJson] })), job);
    expect(await closeDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect((await store().flight(pilotId, flightId)).at(-1)).toMatchObject({ step: "debrief closed" });
    expect(await debriefOf(store(), pilotId)).toBeUndefined();
  });
});

describe("*debrief failed*: each debrief job that fails for good is recorded once, at the retry of its first attempt, and leaves the pilot free to try again or leave (IF-17, IF-19; MVP §11, *The Run Harness*)", () => {
  async function failedForGood(flightId: string, retry = 0): Promise<unknown> {
    await queue().send("debrief", { flightId, retry }, { retryLimit: 0 });
    const jobs = await queue().fetch<unknown>("debrief", { batchSize: 50 });
    const mine = jobs.find((j) => jobDataOf("debrief", j.data).flightId === flightId);
    if (mine === undefined) throw new Error("no debrief job was queued");
    await queue().fail("debrief", mine.id);
    const dead = await queue().fetch<unknown>("debrief-failed", { batchSize: 50 });
    const found = dead.find((j) => jobDataOf("debrief-failed", j.data).flightId === flightId);
    if (found === undefined) throw new Error("the failed debrief job reached no dead-letter queue");
    return found.data;
  }

  const steps = async (pilotId: string, flightId: string) =>
    (await store().flight(pilotId, flightId)).map((e) => e.step);
  const failedRetries = async (pilotId: string, flightId: string) =>
    (await store().flight(pilotId, flightId)).filter((e) => e.step === "debrief failed").map((e) => e.retry);

  test("the queue passes a debrief that fails for good to *debrief-failed*", async () => {
    expect(await queue().getQueue("debrief")).toMatchObject({ deadLetter: "debrief-failed" });
  });

  test("a debrief job the queue fails for good reaches *debrief-failed* with its key fields, which writes *debrief failed* once, with no attempt or turn index, at its job's retry; the debrief stands failed", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    const data = await failedForGood(flightId);
    expect(data).toEqual({ flightId, retry: 0 });
    await debriefFailed(servicesWith(fakeAnthropic()), data);
    await debriefFailed(servicesWith(fakeAnthropic()), data);
    const record = await store().flight(pilotId, flightId);
    expect(record.filter((e) => e.step === "debrief failed")).toEqual([
      expect.objectContaining({ attempt: "", turnIndex: 0, retry: 0, data: {} }),
    ]);
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 3 });
  });

  test("done leaves after *debrief failed*, recording debrief closed and ending the current flight", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    await debriefFailed(servicesWith(fakeAnthropic()), await failedForGood(flightId));
    expect(await closeDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect((await steps(pilotId, flightId)).slice(-2)).toEqual(["debrief failed", "debrief closed"]);
    expect(await debriefOf(store(), pilotId)).toBeUndefined();
  });

  test("try again after *debrief failed* writes no event and queues a new debrief job at the next retry, whose report is shown", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    await debriefFailed(servicesWith(fakeAnthropic()), await failedForGood(flightId));
    const before = await store().flight(pilotId, flightId);
    expect(await tryAgainDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    const [again, ...more] = await queuedDebrief(flightId);
    expect(more).toEqual([]);
    expect(again).toEqual({ flightId, retry: 3 });
    if (again === undefined) throw new Error("try again queues the job");
    await writeDebrief(servicesWith(fakeAnthropic()), again);
    expect(await debriefOf(store(), pilotId)).toMatchObject({ stands: "shown" });
    expect(await recordDebriefShown(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await closeDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await failedRetries(pilotId, flightId)).toEqual([0]);
  });

  test("a try again that fails again reads as a change on the screen, so the failure and its controls return without a reload: before any call, its job's death moves the next retry from 3 to 6, and so do three more failed calls (IF-17, IF-29)", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    await debriefFailed(servicesWith(fakeAnthropic()), await failedForGood(flightId));
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 3 });
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(true);
    const [again] = await queuedDebrief(flightId);
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 3 });
    await debriefFailed(servicesWith(fakeAnthropic()), await failedForGood(flightId, again?.retry));
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 6 });
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(true);
    const [third] = await queuedDebrief(flightId);
    if (third === undefined) throw new Error("try again queues the job");
    const failing: ScriptedReply = { status: 500 };
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [failing, failing, failing] })), third);
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 9 });
  });

  test("a job that dies again after try again, before any call, records *debrief failed* at its own retry, and the debrief stands failed again", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    await debriefFailed(servicesWith(fakeAnthropic()), await failedForGood(flightId));
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(true);
    const [again] = await queuedDebrief(flightId);
    expect(again).toEqual({ flightId, retry: 3 });
    await debriefFailed(servicesWith(fakeAnthropic()), await failedForGood(flightId, again?.retry));
    expect(await failedRetries(pilotId, flightId)).toEqual([0, 3]);
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 6 });
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(true);
    expect(await queuedDebrief(flightId)).toEqual([{ flightId, retry: 6 }]);
  });

  test("a job that dies after try again, once its call at retry 3 is written, records *debrief failed* after that call, and the debrief stands failed, not writing", async () => {
    const failing: ScriptedReply = { status: 500 };
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [failing, failing, failing] })), job);
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(true);
    const [again] = await queuedDebrief(flightId);
    expect(again).toEqual({ flightId, retry: 3 });
    const [first] = evaluatorCalls(await store().flight(pilotId, flightId));
    if (first === undefined) throw new Error("the first call was written");
    await write([{ ...first, retry: 3, at: now() }]);
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "writing" });
    await debriefFailed(servicesWith(fakeAnthropic()), await failedForGood(flightId, 3));
    expect(await failedRetries(pilotId, flightId)).toEqual([3]);
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 6 });
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(true);
    expect(await queuedDebrief(flightId)).toEqual([{ flightId, retry: 6 }]);
  });

  test("a job that dies after its calls failed records *debrief failed* after them, and try again continues the retry count", async () => {
    const failing: ScriptedReply = { status: 500 };
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [failing, failing, failing] })), job);
    await debriefFailed(servicesWith(fakeAnthropic()), await failedForGood(flightId));
    expect((await steps(pilotId, flightId)).at(-1)).toBe("debrief failed");
    expect(await debriefOf(store(), pilotId)).toEqual({ flightId, stands: "failed", nextRetry: 3 });
    expect((await tryAgainDebrief(pilotActs(), pilotId)).ok).toBe(true);
    expect(await queuedDebrief(flightId)).toEqual([{ flightId, retry: 3 }]);
  });

  test.each([
    ["once an Evaluation Report is accepted, though the comparison its job runs may throw after it (#98)", false],
    ["once the debrief is shown", true],
  ] as const)("*debrief failed* is never written %s", async (_when, shown) => {
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic()), job);
    if (shown) expect((await recordDebriefShown(pilotActs(), pilotId)).ok).toBe(true);
    const before = await store().flight(pilotId, flightId);
    await debriefFailed(servicesWith(fakeAnthropic()), { flightId, retry: 0 });
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    expect(await debriefOf(store(), pilotId)).toMatchObject({ stands: "shown" });
  });
});

describe("the Evaluator's debrief context holds exactly what its Role Input Contract requires, the messages it attaches in order, and nothing it forbids (SC §6.9, §11.4, §12.3; SC AT-02; evaluator-input-contract.ts)", () => {
  const MARKER = "PLANTED-FORBIDDEN-MARKER";
  const REASON = "PLANTED-SCAFFOLD-REASON";
  const STATEMENT = "PLANTED-END-STATEMENT";
  const REFUSED = "PLANTED-REFUSED-TURN";

  const markedTexts = (): AuthoredTexts =>
    editedTexts(TEXTS, {
      "evaluator-role-contract.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 1\. /, MARKER), /^## Part 3\. /, MARKER),
      "collins-grounding-policy.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 2\. /, MARKER), /^## Part 5\. /, MARKER),
      "runtime-role-contract.md": (t) => insertAfter(t, /^## Part 2\. /, MARKER),
      "package-designer-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-gate-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "session-analyzer-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-rubric.md": (t) => `${t}\n${MARKER}\n`,
      "scenario-grammar.md": (t) => `${t}\n${MARKER}\n`,
      "variation-policy.md": (t) => `${t}\n${MARKER}\n`,
      "practice-selection-strategy.md": (t) => `${t}\n${MARKER}\n`,
      "constitution-texts.md": (t) => insertAfter(markOtherAims(t, MARKER), /^## 11\.2 /, MARKER),
    });

  const designer: ScriptedReply[] = [
    { text: designerTurnTexts((p) => ({ ...p, initialScene: `${String(p.initialScene)} ${MARKER}` })).first },
    {
      text: JSON.stringify({
        ...JSON.parse(designerTurnTexts().first),
        collinsResponses: [{ conceptNamed: MARKER, response: "withhold", where: MARKER }],
      }),
    },
  ];
  const gate: ScriptedReply[] = [{ findings: { "SG-01": { result: "fail", change: MARKER } } }];

  const scaffolded = {
    move: {
      ...turn(2).move,
      behavior: "coaching",
      voice: "simulator",
      scaffold: { rung: "2 point to the gap", gap: "The diagnosis is untested.", reason: REASON },
      endProposal: { ground: "the remaining gap is better tested later", statement: STATEMENT },
    },
    message: turn(2).message,
  };
  const refusedOnItsMove = {
    move: { ...turn(2).move, revealedFactIds: ["no-such-fact"] },
    message: REFUSED,
  };
  const runtime: ScriptedReply[] = [
    { text: JSON.stringify(turn(1)) },
    { text: JSON.stringify(refusedOnItsMove) },
    { text: JSON.stringify(scaffolded) },
    { text: JSON.stringify(turn(3)) },
  ];

  const sessionAnalyzerOf = (pilotId: string, flightId: string): FlightEvent[] =>
    flownBy(pilotId, flightId, now, MARKER, true).filter((e) => e.step === "session analyzer");

  const lastFlownMarked = (events: FlightEvent[]): FlightEvent[] =>
    events.map((e) => {
      if (e.step !== "package designer" || e.turnIndex !== 1) return e;
      const { package: pkg, ...rest } = DesignerTurn1Output.parse(e.data.output);
      return FlightEvent.parse({
        ...e,
        data: { ...e.data, output: { ...rest, package: { ...pkg, initialScene: `${pkg.initialScene} ${MARKER}` } } },
      });
    });

  const run = async () => {
    const pilotId = newPilot();
    const other = newPilot();
    const texts = markedTexts();
    await write([
      ...lastFlownMarked(flownBy(pilotId, clockAndIds.newId(), now, MARKER, false)),
      ...flownBy(other, clockAndIds.newId(), now, MARKER, true),
    ]);
    const flight = await flownAndEnded(pilotId, {
      runtime,
      messages: ["First reply.", "Second reply."],
      marker: MARKER,
      texts,
      designer,
      gate,
    });
    await write([
      ...sessionAnalyzerOf(pilotId, flight.flightId),
      ...flownBy(other, clockAndIds.newId(), now, MARKER, true),
    ]);
    const record = await store().flight(pilotId, flight.flightId);
    expect(record.some((e) => e.step === "package flown" && e.data.packageAttempt === "2")).toBe(true);
    expect(record.some((e) => e.step === "runtime" && e.data.outcome === "refused")).toBe(true);
    const fake = fakeAnthropic({ evaluator: [{ status: 500 }] });
    await writeDebrief(servicesWith(fake, texts), flight.job);
    const calls = evaluatorCalls(await store().flight(pilotId, flight.flightId));
    return { ...flight, fake, calls, record };
  };

  const call = (calls: EvaluatorEvent[], retry: number) => {
    const found = calls.find((c) => c.retry === retry);
    if (found === undefined) throw new Error(`no Evaluator call at retry ${String(retry)}`);
    return found;
  };
  const part = (e: EvaluatorEvent, artifact: string) => contextPartsOf(e).find((p) => p.artifact === artifact)?.content;

  test("exactly the required parts are present, in the contract's order, each its permitted fields only", async () => {
    const { calls } = await run();
    const first = call(calls, 1);
    expect(contextPartsOf(first).map((p) => p.artifact)).toEqual(
      EVALUATOR_DEBRIEF_INPUT_CONTRACT.required.map((r) => r.artifact),
    );
    const prompt = String(part(first, "role-contract"));
    expect(prompt).toMatch(/^## Part 2\. /);
    expect(prompt).not.toMatch(/^## Part [13]\. /m);
    expect(String(part(first, "capability-text"))).toMatch(/^## 9\.4 Investigation/);
    expect(String(part(first, "scaffold-ladder-text"))).toMatch(
      /^## 14\.2 Scaffold ladder[\s\S]*\n## 14\.3 Scaffolding rules/,
    );
    expect(String(part(first, "evaluation-authority-text"))).toMatch(
      /^## 12\.8 Debrief[\s\S]*\n## 13\.1 [\s\S]*\n## 13\.3 [\s\S]*\n## 13\.4 [\s\S]*\n## 15\.1 [\s\S]*\n## 15\.5 Rubric principles/,
    );
    const policy = String(part(first, "collins-grounding-policy"));
    expect(policy).toMatch(/^## Part 1\. [\s\S]*\n## Part 3\. [\s\S]*\n## Part 4\. /);
    expect(policy).not.toMatch(/^## Part [25]\. /m);
    expect(part(first, "evaluation-report-schema")).toEqual(z.toJSONSchema(EvaluatorOutput));
  });

  test("a marker planted in every input the contract forbids, in the Runtime's contexts and private reasons, in a turn refused on its Move, in this flight's Session Analyzer output, and in another flight's and another pilot's records, appears nowhere in any request", async () => {
    const { fake, calls } = await run();
    expect(evaluatorRequests(fake)).toHaveLength(2);
    const sent = JSON.stringify([...evaluatorRequests(fake).map((r) => r.body), ...calls.map((c) => c.data.context)]);
    for (const planted of [MARKER, REASON, STATEMENT, REFUSED]) expect(sent).not.toContain(planted);
  });

  test("the transcript attaches the delivered turns and the pilot's replies in order, up to end flight; the Moves view and the declared route are the flight's", async () => {
    const { calls, record } = await run();
    const first = call(calls, 0);
    const transcript = JSON.stringify(part(first, "flight-transcript"));
    const order = [turn(1).message, "First reply.", turn(2).message, "Second reply.", turn(3).message].map((t) =>
      transcript.indexOf(JSON.stringify(t).slice(1, -1)),
    );
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(transcript).toContain('"event":"end flight"');
    expect(part(first, "runtime-moves-view")).toEqual(
      movesView([turn(1).move, RuntimeMove.parse(scaffolded.move), turn(3).move]),
    );
    expect(part(first, "declared-route")).toMatchObject({ pilotReplies: ["independent", "scaffolded"] });
    const end = record.find((e) => e.step === "end flight");
    const asRecorded = end === undefined ? null : keyOf(end);
    for (const artifact of ["flight-transcript", "runtime-moves-view", "declared-route"])
      expect(contextPartsOf(first).find((p) => p.artifact === artifact)?.version).toBe(asRecorded);
  });

  test("the flown package and the bundle are the ones the record holds, at the versions it names, and the stamp names every part's version", async () => {
    const { calls, record } = await run();
    const first = call(calls, 0);
    const parts = contextPartsOf(first);
    const bundle = record.find((e) => e.step === "bundle");
    expect(parts.find((p) => p.artifact === "collins-evidence-bundle")).toMatchObject({
      version: bundle === undefined ? null : keyOf(bundle),
      content: bundle?.data,
    });
    const designerTwo = record.find((e) => e.step === "package designer" && e.attempt === "2" && e.turnIndex === 2);
    expect(parts.find((p) => p.artifact === "flight-package")?.version).toBe(
      designerTwo === undefined ? null : keyOf(designerTwo),
    );
    expect(first.data.stamp.producedWith).toMatchObject(Object.fromEntries(parts.map((p) => [p.artifact, p.version])));
  });

  test("each retry is sent the same context, and assembling twice from the same inputs gives the same context", async () => {
    const { calls } = await run();
    expect(call(calls, 1).data.context).toEqual(call(calls, 0).data.context);
    const sources = Object.fromEntries(
      contextPartsOf(call(calls, 0)).map((p) => [p.artifact, { version: p.version, content: p.content }]),
    );
    const once = assembleContext(EVALUATOR_DEBRIEF_INPUT_CONTRACT, sources);
    expect(once.ok).toBe(true);
    expect(assembleContext(EVALUATOR_DEBRIEF_INPUT_CONTRACT, sources)).toStrictEqual(once);
  });
});

describe("the pilot reads the debrief, then leaves it (IF-18, IF-19; MVP §11, *The Run Harness*)", () => {
  test("debrief shown is recorded once the debrief stands shown, once only; done then records debrief closed, and the pilot has no current flight", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    expect((await recordDebriefShown(pilotActs(), pilotId)).ok).toBe(false);
    await writeDebrief(servicesWith(fakeAnthropic()), job);
    expect(await recordDebriefShown(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await recordDebriefShown(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    const record = await store().flight(pilotId, flightId);
    expect(record.filter((e) => e.step === "debrief shown")).toEqual([
      expect.objectContaining({ attempt: "", turnIndex: 0, retry: 0 }),
    ]);
    expect(await closeDebrief(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect((await store().flight(pilotId, flightId)).at(-1)).toMatchObject({ step: "debrief closed" });
    expect(await debriefOf(store(), pilotId)).toBeUndefined();
    expect((await closeDebrief(pilotActs(), pilotId)).ok).toBe(false);
  });

  test("done while the debrief is still being written, with no failed call, is refused by the record", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    expect((await closeDebrief(pilotActs(), pilotId)).ok).toBe(false);
    expect((await store().flight(pilotId, flightId)).some((e) => e.step === "debrief closed")).toBe(false);
  });

  test("the debrief does not wait for the Session Analyzer: it stands shown with no Session Analyzer event in the record (IF-16)", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic()), job);
    const record = await store().flight(pilotId, flightId);
    expect(record.some((e) => e.step === "session analyzer")).toBe(false);
    expect(await debriefOf(store(), pilotId)).toMatchObject({ stands: "shown" });
  });
});
