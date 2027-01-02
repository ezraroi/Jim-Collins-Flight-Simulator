import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { beginConversation, conversationOf, sendPilotMessage, tryAgain } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import { CLAUDE_CODE_VERSION, claudeSubscription } from "./claude-subscription";
import {
  FAKE_SETTINGS,
  fakeAnthropic,
  FLIGHT_01_TURNS,
  type FakeAnthropic,
  type ScriptedReply,
} from "./fake-anthropic";
import { fakeClaudeCode, type ClaudeCodeReply } from "./fake-claude-code";
import { flightRecordStore } from "./flight-record-store";
import { endFlight } from "./end-flight";
import { modelClient } from "./generate";
import { jobQueue, queueSettings } from "./jobs";
import { loadModels } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { contextPartsOf, runPreparation } from "./preparation-test-kit";
import { runtimeTurn, type TurnSink } from "./runtime-turn";

const database = migratedTestDatabase();
const collins = loadCollins();
const TEXTS = loadAuthoredTexts();
const MODELS = loadModels();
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
  now: () => new Date(Date.UTC(2026, 11, 7, 16, 0, 0, ++seconds)).toISOString(),
  newId: () => `c0000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const newPilot = () => `d0000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;
const store = () => flightRecordStore(database().application);
const REPLY_TIMEOUT_MILLISECONDS = 5000;
const conversing = () => ({ store: store(), clockAndIds, replyTimeoutMilliseconds: REPLY_TIMEOUT_MILLISECONDS });

const TURNS = FLIGHT_01_TURNS.map((t) => RuntimeTurn.parse(t));
const turn = (k: number): RuntimeTurn => {
  const found = TURNS[k - 1];
  if (found === undefined) throw new Error(`flight 01 has no turn ${String(k)}`);
  return found;
};
const textOf = (t: unknown) => JSON.stringify(t);
const badTurn = (k: number) => ({ ...turn(k), move: { ...turn(k).move, revealedFactIds: ["no-such-fact"] } });
const badFact = (k: number): ScriptedReply => ({ text: textOf(badTurn(k)) });

const flown = async () => {
  const pilotId = newPilot();
  const asked = await askForFlight(
    { store: store(), queue: jobQueue(queue()), clockAndIds, texts: TEXTS, collins },
    pilotId,
    "english",
  );
  const [job] = await queue().fetch<unknown>("prepare-flight");
  if (job === undefined) throw new Error("no prepare-flight job was queued");
  await runPreparation(
    {
      store: store(),
      policy: practiceSelectionPolicy(store(), collins, TEXTS),
      collins,
      clockAndIds,
      client: fakeAnthropic().client,
      texts: TEXTS,
      models: MODELS,
    },
    job.data,
  );
  const begun = await beginConversation(conversing(), pilotId);
  if (!begun.ok) throw new Error(begun.reasons.join("; "));
  return { pilotId, flightId: asked.flightId };
};

type Shown = { voice: string } | { words: string } | { restart: true };

const recording = () => {
  const shown: Shown[] = [];
  const sink: TurnSink = {
    voice: (voice) => shown.push({ voice }),
    words: (words) => shown.push({ words }),
    restart: () => shown.push({ restart: true }),
  };
  const words = () => shown.flatMap((s) => ("words" in s ? [s.words] : [])).join("");
  return { shown, sink, words };
};

const servicesWith = (fake: Pick<FakeAnthropic, "client">) => ({
  store: store(),
  clockAndIds,
  client: fake.client,
  texts: TEXTS,
  models: MODELS,
});

type RuntimeEvent = Extract<FlightEvent, { step: "runtime" }>;
const runtimeCalls = (record: FlightRecord) => record.filter((e): e is RuntimeEvent => e.step === "runtime");
const runtimeRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "runtime");
const outcomes = async (pilotId: string, flightId: string) =>
  runtimeCalls(await store().flight(pilotId, flightId)).map((c) => [c.turnIndex, c.retry, c.data.outcome]);

const LATER = { now: "2026-12-08T00:00:00.000Z", replyTimeoutMilliseconds: 5000 };

describe("a turn refused on its Move shows nothing and is kept, and the Runtime is asked again at most twice (MVP §11, *The Run Harness*; IF-11, IF-12)", () => {
  test("three refused attempts call the model three times, show the pilot nothing, keep each whole, and the screen reads could-not-answer", async () => {
    const { pilotId, flightId } = await flown();
    const fake = fakeAnthropic({ runtime: [badFact(1), badFact(1), badFact(1), { text: textOf(turn(1)) }] });
    const sink = recording();
    const generation = await runtimeTurn(servicesWith(fake), pilotId, flightId, 1, sink.sink);
    expect(generation.outcome).toBe("refused");
    expect(runtimeRequests(fake)).toHaveLength(3);
    expect(sink.shown).toEqual([]);
    expect(await outcomes(pilotId, flightId)).toEqual([
      [1, 0, "refused"],
      [1, 1, "refused"],
      [1, 2, "refused"],
    ]);
    const kept = runtimeCalls(await store().flight(pilotId, flightId));
    expect(kept.every((c) => c.data.output !== undefined && c.data.firstWordAt === undefined)).toBe(true);
    expect((await conversationOf(store(), pilotId))?.awaiting).toBe("could-not-answer");
    expect(await sendPilotMessage(conversing(), pilotId, "Hello?")).toMatchObject({ ok: false });
  });
});

describe("no word depends on the order of a reply's fields: a turn whose message comes before its Move streams no word before the Move has passed its checks (MVP §11, *How the application runs*; #106)", () => {
  const messageFirst = (t: RuntimeTurn) => JSON.stringify({ message: t.message, move: t.move });

  test("a message-first turn whose Move fails shows the pilot nothing", async () => {
    const { pilotId, flightId } = await flown();
    const fake = fakeAnthropic({
      runtime: [
        { text: messageFirst(badTurn(1)) },
        { text: messageFirst(badTurn(1)) },
        { text: messageFirst(badTurn(1)) },
      ],
    });
    const sink = recording();
    const generation = await runtimeTurn(servicesWith(fake), pilotId, flightId, 1, sink.sink);
    expect(generation.outcome).toBe("refused");
    expect(sink.shown).toEqual([]);
  });

  test("a message-first turn whose Move passes is delivered whole", async () => {
    const { pilotId, flightId } = await flown();
    const fake = fakeAnthropic({ runtime: [{ text: messageFirst(turn(1)) }] });
    const sink = recording();
    const generation = await runtimeTurn(servicesWith(fake), pilotId, flightId, 1, sink.sink);
    expect(generation.outcome).toBe("accepted");
    expect(sink.words()).toBe(turn(1).message);
    expect(await outcomes(pilotId, flightId)).toEqual([[1, 0, "delivered"]]);
  });
});

describe("try again continues the retry count at the same turn index, and the record refuses a second used output at one turn (IF-12)", () => {
  test("trying again runs retries 3, 4 and 5 at the same turn; each request carries only its own refused turns", async () => {
    const { pilotId, flightId } = await flown();
    const fake = fakeAnthropic({
      runtime: [badFact(1), badFact(1), badFact(1), badFact(1), { text: textOf(turn(1)) }],
    });
    await runtimeTurn(servicesWith(fake), pilotId, flightId, 1, recording().sink);
    const again = await tryAgain(conversing(), pilotId);
    expect(again).toEqual({ ok: true, value: { flightId, turnIndex: 1, retry: 3 } });
    const record = await store().flight(pilotId, flightId);
    expect(runtimeCalls(record)).toHaveLength(3);
    const sink = recording();
    const generation = await runtimeTurn(servicesWith(fake), pilotId, flightId, 1, sink.sink, 3);
    expect(generation.outcome).toBe("accepted");
    expect(sink.words()).toBe(turn(1).message);
    expect(await outcomes(pilotId, flightId)).toEqual([
      [1, 0, "refused"],
      [1, 1, "refused"],
      [1, 2, "refused"],
      [1, 3, "refused"],
      [1, 4, "delivered"],
    ]);
    const calls = runtimeCalls(await store().flight(pilotId, flightId));
    const refusedIn = (retry: number) => {
      const call = calls.find((c) => c.retry === retry);
      if (call === undefined) throw new Error(`no Runtime call at retry ${String(retry)}`);
      return contextPartsOf(call).find((p) => p.artifact === "refused-runtime-turn");
    };
    expect(refusedIn(3)).toBeUndefined();
    expect(refusedIn(4)?.content).toEqual([{ turn: badTurn(1), reasons: calls[3]?.data.reasons }]);
    expect(await conversationOf(store(), pilotId)).toMatchObject({ awaiting: "pilot" });
    expect(await tryAgain(conversing(), pilotId)).toMatchObject({ ok: false });
  });

  test("a second delivered output at one turn is refused by the record, at a new retry", async () => {
    const { pilotId, flightId } = await flown();
    await runtimeTurn(servicesWith(fakeAnthropic()), pilotId, flightId, 1, recording().sink);
    const [delivered] = runtimeCalls(await store().flight(pilotId, flightId));
    if (delivered === undefined) throw new Error("turn 1 was expected");
    const second = FlightEvent.parse({ ...delivered, retry: 3, at: clockAndIds.now() });
    expect(await store().append(second)).toMatchObject({ ok: false });
    expect(await outcomes(pilotId, flightId)).toEqual([[1, 0, "delivered"]]);
  });

  test("try again racing an attempt still running: both deliver, the first written stands, the second is kept as refused with why, no retry follows, and the screen shows the first (MVP §11, *The Run Harness*)", async () => {
    const { pilotId, flightId } = await flown();
    const slow = textOf(turn(1));
    let release = () => {};
    const until = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chunks = Array.from({ length: Math.ceil(slow.length / 7) }, (_, i) => slow.slice(i * 7, (i + 1) * 7));
    const wordsBegun = Math.floor((slow.indexOf('"message"') + 40) / 7);
    const other = { ...turn(1), message: "The words of the attempt that try again started." };
    const fake = fakeAnthropic({
      runtime: [badFact(1), { chunks, pauses: { before: wordsBegun, until } }, { text: textOf(other) }],
    });
    const first = recording();
    const running = runtimeTurn(servicesWith(fake), pilotId, flightId, 1, first.sink);
    await expect.poll(() => first.words().length).toBeGreaterThan(0);
    const later = { ...conversing(), clockAndIds: { ...clockAndIds, now: () => LATER.now } };
    const again = await tryAgain(later, pilotId);
    expect(again).toEqual({ ok: true, value: { flightId, turnIndex: 1, retry: 3 } });
    const second = recording();
    const delivered = await runtimeTurn(servicesWith(fake), pilotId, flightId, 1, second.sink, 3);
    expect(delivered.outcome).toBe("accepted");
    expect(second.words()).toBe(other.message);
    release();
    expect(await running).toMatchObject({ outcome: "refused", reasons: ["a second used output at this turn"] });
    expect(await outcomes(pilotId, flightId)).toEqual([
      [1, 0, "refused"],
      [1, 3, "delivered"],
      [1, 1, "refused"],
    ]);
    const kept = runtimeCalls(await store().flight(pilotId, flightId)).find((c) => c.retry === 1);
    expect(kept?.data.output).toEqual(turn(1));
    expect(kept?.data.reasons).toEqual(["a second used output at this turn"]);
    expect(kept?.data.firstWordAt).toBeDefined();
    expect(runtimeRequests(fake)).toHaveLength(3);
    expect(await conversationOf(store(), pilotId)).toMatchObject({
      turns: [{ from: turn(1).move.voice, turnIndex: 1, text: other.message }],
      awaiting: "pilot",
    });
  });
});

describe("a request the model cannot take is not retried, and the conversation cannot continue (IF-13; MVP §9, §11)", () => {
  test("a context too long for the model is one failed call, not retried; the screen reads cannot-continue and try again is not ok", async () => {
    const { pilotId, flightId } = await flown();
    const fake = fakeAnthropic({ runtime: [{ status: 400 }, { text: textOf(turn(1)) }] });
    const sink = recording();
    const generation = await runtimeTurn(servicesWith(fake), pilotId, flightId, 1, sink.sink);
    expect(generation).toMatchObject({ outcome: "failed", error: { retryable: false } });
    expect(runtimeRequests(fake)).toHaveLength(1);
    expect(sink.shown).toEqual([]);
    expect(await outcomes(pilotId, flightId)).toEqual([[1, 0, "failed"]]);
    expect((await conversationOf(store(), pilotId, LATER))?.awaiting).toBe("cannot-continue");
    expect(await tryAgain(conversing(), pilotId)).toMatchObject({ ok: false });
  });
});

describe("a reply lost in a crash is offered again once the model call's timeout has passed, and code never restarts it on its own (IF-12, IF-29; MVP §11, *How the application runs*)", () => {
  const after = (at: string, milliseconds: number) => ({
    now: new Date(Date.parse(at) + milliseconds).toISOString(),
    replyTimeoutMilliseconds: REPLY_TIMEOUT_MILLISECONDS,
  });
  const latestAt = async (pilotId: string, flightId: string) => {
    const latest = (await store().flight(pilotId, flightId)).at(-1);
    if (latest === undefined) throw new Error("an event was expected");
    return latest.at;
  };

  test("a pilot message with no reply reads runtime until the timeout has passed since it, then could-not-answer; reading the screen calls no model", async () => {
    const { pilotId, flightId } = await flown();
    const fake = fakeAnthropic();
    await runtimeTurn(servicesWith(fake), pilotId, flightId, 1, recording().sink);
    expect(await sendPilotMessage(conversing(), pilotId, "What changed?")).toMatchObject({ ok: true });
    const sentAt = await latestAt(pilotId, flightId);
    const awaiting = async (milliseconds: number) =>
      (await conversationOf(store(), pilotId, after(sentAt, milliseconds)))?.awaiting;
    expect(await awaiting(REPLY_TIMEOUT_MILLISECONDS)).toBe("runtime");
    expect(await awaiting(REPLY_TIMEOUT_MILLISECONDS + 1)).toBe("could-not-answer");
    expect(runtimeRequests(fake)).toHaveLength(1);
    expect(await outcomes(pilotId, flightId)).toEqual([[1, 0, "delivered"]]);
  });

  test("the timeout runs from the turn's last attempt: a reply lost after one failed attempt is tried again from retry 3, and its words reach the pilot", async () => {
    const { pilotId, flightId } = await flown();
    await runtimeTurn(servicesWith(fakeAnthropic()), pilotId, flightId, 1, recording().sink);
    await sendPilotMessage(conversing(), pilotId, "What changed?");
    const [delivered] = runtimeCalls(await store().flight(pilotId, flightId));
    if (delivered === undefined) throw new Error("turn 1 was expected");
    const { output: _output, firstWordAt: _firstWordAt, ...call } = delivered.data;
    const failed = FlightEvent.parse({
      ...delivered,
      turnIndex: 2,
      at: clockAndIds.now(),
      data: { ...call, outcome: "failed", error: { message: "the server went away", retryable: true } },
    });
    expect(await store().append(failed)).toMatchObject({ ok: true });
    expect((await conversationOf(store(), pilotId, after(failed.at, REPLY_TIMEOUT_MILLISECONDS)))?.awaiting).toBe(
      "runtime",
    );
    const later = { ...conversing(), clockAndIds: { ...clockAndIds, now: () => LATER.now } };
    expect(await tryAgain(later, pilotId)).toEqual({ ok: true, value: { flightId, turnIndex: 2, retry: 3 } });
    const sink = recording();
    await runtimeTurn(servicesWith(fakeAnthropic()), pilotId, flightId, 2, sink.sink, 3);
    expect(sink.words()).toBe(turn(2).message);
    expect(await outcomes(pilotId, flightId)).toEqual([
      [1, 0, "delivered"],
      [2, 0, "failed"],
      [2, 3, "delivered"],
    ]);
    expect((await conversationOf(store(), pilotId, LATER))?.awaiting).toBe("pilot");
  });

  test("a first turn lost after the scene was shown is tried again from retry 0", async () => {
    const { pilotId, flightId } = await flown();
    const later = { ...conversing(), clockAndIds: { ...clockAndIds, now: () => LATER.now } };
    expect(await tryAgain(conversing(), pilotId)).toMatchObject({ ok: false });
    expect(await tryAgain(later, pilotId)).toEqual({ ok: true, value: { flightId, turnIndex: 1, retry: 0 } });
  });
});

describe("a stream that stalls after its words began is bounded by the model call's timeout, recorded as a failed call, and restarted (MVP §11, *How the application runs*; IF-11; #91)", () => {
  test("a stalled stream ends at the timeout as a failed, retryable call with when its first word reached the pilot, and the retry's words replace it", async () => {
    const { pilotId, flightId } = await flown();
    const text = textOf(turn(1));
    const chunks = [text.slice(0, text.indexOf('"message"') + 40)];
    const fake = fakeAnthropic({ runtime: [{ chunks, breaks: "by stalling" }] }, { timeoutMilliseconds: 300 });
    const sink = recording();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const generation = await (async () => {
      try {
        const running = runtimeTurn(servicesWith(fake), pilotId, flightId, 1, sink.sink);
        await expect.poll(() => sink.words().length).toBeGreaterThan(0);
        vi.advanceTimersByTime(300);
        return await running;
      } finally {
        vi.useRealTimers();
      }
    })();
    expect(generation.outcome).toBe("accepted");
    const [stalled] = runtimeCalls(await store().flight(pilotId, flightId));
    expect(stalled?.data).toMatchObject({ outcome: "failed", error: { retryable: true } });
    expect(stalled?.data.firstWordAt).toBeDefined();
    expect(await outcomes(pilotId, flightId)).toEqual([
      [1, 0, "failed"],
      [1, 1, "delivered"],
    ]);
    const restart = sink.shown.findIndex((s) => "restart" in s);
    expect(restart).toBeGreaterThan(0);
    expect(
      sink.shown
        .slice(restart + 1)
        .flatMap((s) => ("words" in s ? [s.words] : []))
        .join(""),
    ).toBe(turn(1).message);
  });
});

describe("a double submit of a pilot message is written once (MVP §11, *The Run Harness*; IF-10)", () => {
  test("two sends of one message at once write one pilot message, and only one of them asks for the next turn", async () => {
    const { pilotId, flightId } = await flown();
    await runtimeTurn(servicesWith(fakeAnthropic()), pilotId, flightId, 1, recording().sink);
    const sent = await Promise.all([
      sendPilotMessage(conversing(), pilotId, "Once."),
      sendPilotMessage(conversing(), pilotId, "Once."),
    ]);
    expect(sent.filter((s) => s.ok)).toHaveLength(1);
    const messages = (await store().flight(pilotId, flightId)).filter((e) => e.step === "pilot message");
    expect(messages).toEqual([expect.objectContaining({ turnIndex: 1, data: { text: "Once." } })]);
  });
});

describe("a Runtime turn on the Claude subscription meets the same rules as one on the API (MVP §11, *The model*, *The Run Harness*; #185)", () => {
  const flownOn = async (...runs: ClaudeCodeReply[][]) => {
    const { pilotId, flightId } = await flown();
    const fake = fakeClaudeCode(...runs);
    const client = modelClient(
      { ...FAKE_SETTINGS, timeoutMilliseconds: 1000, subscriptionToken: "planted-token" },
      claudeSubscription("planted-token", fake.run),
    );
    const sink = recording();
    const generation = await runtimeTurn(servicesWith({ client }), pilotId, flightId, 1, sink.sink);
    const calls = runtimeCalls(await store().flight(pilotId, flightId));
    return { pilotId, fake, sink, generation, calls };
  };

  test("a turn that passes is delivered, and its call records the subscription and the version of Claude Code, and never the token", async () => {
    const { sink, generation, calls } = await flownOn([{ plain: "Well." }, { output: [textOf(turn(1))] }]);
    expect(generation.outcome).toBe("accepted");
    expect(sink.words()).toBe(turn(1).message);
    expect(calls.map((c) => c.data)).toMatchObject([
      {
        outcome: "delivered",
        paidBy: "subscription",
        claudeCodeVersion: CLAUDE_CODE_VERSION,
        requestId: "msg_fake_1_2",
      },
    ]);
    expect(JSON.stringify(calls)).not.toContain("planted-token");
  });

  test("a turn refused on its Move shows nothing, and the Runtime is asked again", async () => {
    const { sink, calls } = await flownOn([{ output: [textOf(badTurn(1))] }], [{ output: [textOf(turn(1))] }]);
    expect(calls.map((c) => c.data.outcome)).toEqual(["refused", "delivered"]);
    expect(sink.words()).toBe(turn(1).message);
  });

  test("at the usage limit the call fails once and is not retried, and the screen reads could-not-answer with the flight still open", async () => {
    const { pilotId, fake, sink, calls } = await flownOn([
      { message: { type: "rate_limit_event", rate_limit_info: { status: "rejected" } } },
    ]);
    expect(fake.calls).toHaveLength(1);
    expect(calls.map((c) => c.data)).toMatchObject([
      { outcome: "failed", paidBy: "subscription", error: { retryable: true, atUsageLimit: true } },
    ]);
    expect(sink.shown).toEqual([]);
    expect((await conversationOf(store(), pilotId))?.awaiting).toBe("could-not-answer");
  });

  const half = (stop: { stalls: true } | { breaks: true } | { cut: true }): ClaudeCodeReply => {
    const said = textOf(turn(1));
    return { output: [said.slice(0, said.indexOf('"message"') + 40)], ...stop };
  };

  test("a turn that runs past the timeout or breaks after its words began is one failed call, and the Runtime is asked again", async () => {
    for (const stop of [{ stalls: true }, { breaks: true }] as const) {
      const { sink, calls } = await flownOn([half(stop)], [{ output: [textOf(turn(1))] }]);
      expect(calls.map((c) => c.data)).toMatchObject([
        { outcome: "failed", error: { retryable: true } },
        { outcome: "delivered" },
      ]);
      expect(calls[0]?.data.firstWordAt).toBeDefined();
      expect(sink.shown.some((s) => "restart" in s)).toBe(true);
    }
  });

  test("the usage limit met after a turn's words began is not retried either", async () => {
    const { fake, calls } = await flownOn([
      half({ cut: true }),
      { message: { type: "rate_limit_event", rate_limit_info: { status: "rejected" } } },
    ]);
    expect(fake.calls).toHaveLength(1);
    expect(calls.map((c) => c.data)).toMatchObject([{ outcome: "failed", error: { atUsageLimit: true } }]);
  });

  test("End flight while a turn streams stops Claude Code, and the call is kept as stopped", async () => {
    const { pilotId, flightId } = await flown();
    const said = textOf(turn(1));
    const half = said.indexOf('"message"') + 40;
    const fake = fakeClaudeCode([{ output: [said.slice(0, half), said.slice(half)] }]);
    const client = modelClient(
      { ...FAKE_SETTINGS, subscriptionToken: "planted-token" },
      claudeSubscription("planted-token", fake.run),
    );
    const sink = recording();
    let ending: Promise<unknown> | undefined;
    const record = store();
    const eventAt: typeof record.eventAt = async (...asked) => {
      await ending;
      return record.eventAt(...asked);
    };
    await runtimeTurn({ ...servicesWith({ client }), store: { ...record, eventAt } }, pilotId, flightId, 1, {
      ...sink.sink,
      words: (more) => {
        sink.sink.words(more);
        ending ??= endFlight({ pool: database().applicationPool, queue: jobQueue(queue()), clockAndIds }, pilotId);
      },
    });
    const calls = runtimeCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => c.data)).toMatchObject([{ outcome: "stopped", paidBy: "subscription" }]);
    expect(fake.calls[0]?.options.abortController?.signal.aborted).toBe(true);
    expect(turn(1).message.startsWith(sink.words())).toBe(true);
    expect(sink.words()).not.toBe(turn(1).message);
  });
});
