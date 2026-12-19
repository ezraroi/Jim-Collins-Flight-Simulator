import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { FlightEvent, FlightRecord, keyOf } from "@/authored/flight-record.schema";
import { RUNTIME_INPUT_CONTRACT } from "@/authored/runtime-input-contract";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { askForFlight } from "./ask-for-flight";
import { authoredText, loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { assembleContext } from "./context-assembler";
import { beginConversation, conversationOf, sendPilotMessage } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import {
  designerTurnTexts,
  fakeAnthropic,
  FLIGHT_01_TURNS,
  type FakeAnthropic,
  type ScriptedReply,
} from "./fake-anthropic";
import { endFlight } from "./end-flight";
import { field } from "./field";
import { flightRecordStore } from "./flight-record-store";
import { jobQueue, queueSettings } from "./jobs";
import { modelsOf, type Models } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import {
  briefFor,
  contextPartsOf,
  contextRequestOf,
  RenderedRequest,
  turnsIn,
  editedTexts,
  flownBy,
  insertAfter,
  markOtherAims,
  runPreparation,
} from "./preparation-test-kit";
import { runtimeContext, runtimeTurn, type TurnSink } from "./runtime-turn";
import { streamedFields } from "./streamed-fields";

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
let seconds = 0;
const clockAndIds: ClockAndIds = {
  now: () => new Date(Date.UTC(2026, 11, 7, 15, 0, 0, ++seconds)).toISOString(),
  newId: () => `a0000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const newPilot = () => `b0000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;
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
const textOf = (t: unknown) => JSON.stringify(t);

interface Prepared {
  pilotId: string;
  flightId: string;
}

const flown = async (
  pilotId = newPilot(),
  {
    designer = [],
    gate = [],
    texts = TEXTS,
    marker,
  }: { designer?: ScriptedReply[]; gate?: ScriptedReply[]; texts?: AuthoredTexts; marker?: string } = {},
): Promise<Prepared> => {
  const asked = await askForFlight(
    { pool: database().applicationPool, queue: jobQueue(queue()), clockAndIds },
    pilotId,
    "english",
  );
  const [job] = await queue().fetch<unknown>("prepare-flight");
  if (job === undefined) throw new Error("no prepare-flight job was queued");
  if (marker !== undefined) await write([briefFor(collins, pilotId, asked.flightId, now(), marker)]);
  const fake = fakeAnthropic({ "designer turn 1": designer, gate });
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
    job.data,
  );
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

const servicesWith = (fake: FakeAnthropic, texts: AuthoredTexts = TEXTS, models: Models = MODELS) => ({
  store: store(),
  clockAndIds,
  client: fake.client,
  texts,
  models,
});

type RuntimeEvent = Extract<FlightEvent, { step: "runtime" }>;
const runtimeCalls = (record: FlightRecord) => record.filter((e): e is RuntimeEvent => e.step === "runtime");
const runtimeRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "runtime");

const begun = async (prepared: Prepared) => {
  const begin = await beginConversation({ store: store(), clockAndIds }, prepared.pilotId);
  if (!begin.ok) throw new Error(begin.reasons.join("; "));
  return begin.value;
};

const throughTurnOne = async (fake: FakeAnthropic = fakeAnthropic(), prepared?: Prepared) => {
  const flight = prepared ?? (await flown());
  const { flightId, turnIndex } = await begun(flight);
  const sink = recording();
  const generation = await runtimeTurn(servicesWith(fake), flight.pilotId, flightId, turnIndex, sink.sink);
  return { ...flight, fake, sink, generation };
};

describe("the first Runtime turn is the client speaking, after the card (RC-02; MVP §4; IF-07)", () => {
  test("beginning the conversation runs turn 1: its voice reaches the screen before its words, the words are the message, and the record holds it delivered with when its first word reached the pilot", async () => {
    const { pilotId, flightId, sink, generation } = await throughTurnOne();
    expect(generation.outcome).toBe("accepted");
    expect(sink.shown[0]).toEqual({ voice: "client" });
    expect(sink.shown.slice(1).every((s) => "words" in s)).toBe(true);
    expect(sink.shown.length).toBeGreaterThan(2);
    expect(sink.words()).toBe(turn(1).message);
    const record = await store().flight(pilotId, flightId);
    const [call] = runtimeCalls(record);
    expect(call).toMatchObject({ turnIndex: 1, retry: 0, data: { outcome: "delivered", output: turn(1) } });
    expect(call?.data.firstWordAt).toBeDefined();
    expect(Date.parse(call?.data.firstWordAt ?? "")).toBeLessThan(Date.parse(call?.at ?? ""));
    expect(call?.data.stamp).toMatchObject({
      component: "Runtime",
      model: MODELS.Runtime.model,
      effort: MODELS.Runtime.effort,
    });
    expect(await conversationOf(store(), pilotId)).toMatchObject({
      turns: [{ from: "client", turnIndex: 1, text: turn(1).message }],
      awaiting: "pilot",
    });
  });

  test("the request is kept exactly as it was sent, streamed, with the effort sent explicitly", async () => {
    const { pilotId, flightId, fake } = await throughTurnOne();
    const [call] = runtimeCalls(await store().flight(pilotId, flightId));
    const [sent] = runtimeRequests(fake);
    expect(sent?.body).toEqual(field(call?.data.context, "request"));
    expect(sent?.body).toMatchObject({
      stream: true,
      model: MODELS.Runtime.model,
      output_config: { effort: MODELS.Runtime.effort },
      max_tokens: MODELS.Runtime.maxOutputTokens,
    });
  });

  test("a turn already in the record is not called again: a re-run after a crash adds nothing", async () => {
    const { pilotId, flightId, fake } = await throughTurnOne();
    const record = await store().flight(pilotId, flightId);
    const again = recording();
    const generation = await runtimeTurn(servicesWith(fake), pilotId, flightId, 1, again.sink);
    expect(generation.outcome).toBe("accepted");
    expect(runtimeRequests(fake)).toHaveLength(1);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });
});

describe("a pilot message is written once, on the pilot's turn, and the Runtime turn it asks for streams (IF-10; MVP §11)", () => {
  test("pilot message 1 answers turn 1 and asks for turn 2; a second send before turn 2 is not ok and writes nothing", async () => {
    const { pilotId, flightId, fake } = await throughTurnOne();
    const services = { store: store(), clockAndIds };
    expect(await sendPilotMessage(services, pilotId, "What changed in the last two years?")).toEqual({
      ok: true,
      value: { flightId, turnIndex: 2, text: "What changed in the last two years?" },
    });
    const record = await store().flight(pilotId, flightId);
    expect(record.at(-1)).toMatchObject({ step: "pilot message", turnIndex: 1 });
    expect((await sendPilotMessage(services, pilotId, "What changed in the last two years?")).ok).toBe(false);
    expect((await sendPilotMessage(services, pilotId, "Another")).ok).toBe(false);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
    expect((await conversationOf(store(), pilotId))?.awaiting).toBe("runtime");

    const sink = recording();
    await runtimeTurn(servicesWith(fake), pilotId, flightId, 2, sink.sink);
    expect(sink.words()).toBe(turn(2).message);
    expect(await conversationOf(store(), pilotId)).toMatchObject({
      turns: [
        { from: "client", turnIndex: 1 },
        { from: "pilot", turnIndex: 1, text: "What changed in the last two years?" },
        { from: "client", turnIndex: 2, text: turn(2).message },
      ],
      awaiting: "pilot",
    });
  });

  test("no message is taken before the first turn is delivered, nor a blank one", async () => {
    const prepared = await flown();
    const services = { store: store(), clockAndIds };
    expect((await sendPilotMessage(services, prepared.pilotId, "Hello")).ok).toBe(false);
    await begun(prepared);
    expect((await sendPilotMessage(services, prepared.pilotId, "Hello")).ok).toBe(false);
    await runtimeTurn(servicesWith(fakeAnthropic()), prepared.pilotId, prepared.flightId, 1, recording().sink);
    expect((await sendPilotMessage(services, prepared.pilotId, "   ")).ok).toBe(false);
    expect((await store().flight(prepared.pilotId, prepared.flightId)).some((e) => e.step === "pilot message")).toBe(
      false,
    );
  });

  test("a simulator turn reaches the screen under the simulator's voice (IF-09)", async () => {
    const simulator = {
      ...turn(4),
      move: { ...turn(4).move, scaffold: { ...turn(4).move.scaffold, rung: "1 request precision" } },
    };
    const { pilotId, flightId } = await throughTurnOne();
    await sendPilotMessage({ store: store(), clockAndIds }, pilotId, "Tell me more.");
    const sink = recording();
    await runtimeTurn(
      servicesWith(fakeAnthropic({ runtime: [{ text: textOf(simulator) }] })),
      pilotId,
      flightId,
      2,
      sink.sink,
    );
    expect(sink.shown[0]).toEqual({ voice: "simulator" });
    expect((await conversationOf(store(), pilotId))?.turns.at(-1)).toEqual({
      from: "simulator",
      turnIndex: 2,
      text: simulator.message,
    });
  });
});

describe("checkRuntimeMove runs as soon as the Move has closed and before any word streams; the turn checks run when the turn ends (MVP §4; MVP §11, *How the application runs*)", () => {
  test("a message written before its Move streams nothing until the Move has closed and passed", async () => {
    const t = turn(1);
    const text = `{"message":${JSON.stringify(t.message)},"move":${JSON.stringify(t.move)}}`;
    const { sink, generation } = await throughTurnOne(fakeAnthropic({ runtime: [{ text }] }));
    expect(generation.outcome).toBe("accepted");
    expect(sink.shown).toEqual([{ voice: "client" }, { words: t.message }]);
  });

  test("an end proposal in the client's voice, arriving last in the Move, refuses the turn: nothing reaches the screen, the whole output is kept, and the next attempt is delivered", async () => {
    const t = turn(1);
    const refused = {
      move: {
        ...t.move,
        endProposal: { ground: "the target capability appears demonstrated", statement: "We could stop." },
      },
      message: t.message,
    };
    const { pilotId, flightId, sink } = await throughTurnOne(fakeAnthropic({ runtime: [{ text: textOf(refused) }] }));
    const calls = runtimeCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "delivered"],
    ]);
    expect(calls[0]?.data.output).toEqual(refused);
    expect(calls[0]?.data.reasons?.join(" ")).toContain("RC-16");
    expect(calls[0]?.data.firstWordAt).toBeUndefined();
    expect(sink.shown[0]).toEqual({ voice: "client" });
    expect(sink.shown.some((s) => "restart" in s)).toBe(false);
    expect(sink.words()).toBe(t.message);
  });

  test("a fact outside the Scenario World refuses the turn on its Move (RC-03)", async () => {
    const t = turn(1);
    const refused = { ...t, move: { ...t.move, revealedFactIds: ["no-such-fact"] } };
    const { pilotId, flightId, sink } = await throughTurnOne(fakeAnthropic({ runtime: [{ text: textOf(refused) }] }));
    const [first] = runtimeCalls(await store().flight(pilotId, flightId));
    expect(first?.data.reasons?.join(" ")).toContain("RC-03");
    expect(sink.words()).toBe(t.message);
  });

  test("a turn that fails its schema when it ends, after its words streamed, is refused with when its first word reached the pilot, and the next attempt restarts the words", async () => {
    const t = turn(1);
    const text = `${textOf(t).slice(0, -1)},"extra":"not in the schema"}`;
    const { pilotId, flightId, sink } = await throughTurnOne(fakeAnthropic({ runtime: [{ text }] }));
    const calls = runtimeCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "delivered"],
    ]);
    expect(calls[0]?.data.firstWordAt).toBeDefined();
    const restart = sink.shown.findIndex((s) => "restart" in s);
    expect(restart).toBeGreaterThan(0);
    const after = sink.shown.slice(restart + 1).flatMap((s) => ("words" in s ? [s.words] : []));
    expect(after.join("")).toBe(t.message);
  });

  test("what streamed of a turn refused after its words began reaches the Runtime as today's transcript entry, marked as replaced: in the final user turn on its retry, and before the delivered turn in that turn afterwards", async () => {
    const t = turn(1);
    const text = `${textOf(t).slice(0, -1)},"extra":"not in the schema"}`;
    const { pilotId, flightId, fake } = await throughTurnOne(fakeAnthropic({ runtime: [{ text }] }));
    await sendPilotMessage({ store: store(), clockAndIds }, pilotId, "Go on.");
    await runtimeTurn(servicesWith(fake), pilotId, flightId, 2, recording().sink);
    const [refused, retried, second] = runtimeCalls(await store().flight(pilotId, flightId));
    const entry = JSON.stringify({ from: "runtime", turnIndex: 1, at: refused?.at, text: t.message, replaced: true });
    const messagesOf = (e: RuntimeEvent | undefined) => (e === undefined ? [] : turnsIn(contextRequestOf(e)));
    expect(messagesOf(retried)).toEqual([["user", [entry]]]);
    expect(messagesOf(second)).toEqual([
      ["user", []],
      ["assistant", [entry, textOf(t)]],
      ["user", ["Go on."]],
    ]);
  });

  test("escapes split across chunks reach the screen whole", async () => {
    const t = { ...turn(1), message: 'He said "now" — then\nleft é 😀 done' };
    const text = textOf(t).replace("é", "\\u00e9").replace("😀", "\\ud83d\\ude00");
    const cut = (at: string, offset: number) => {
      const found = text.indexOf(at);
      if (found === -1) throw new Error(`${at} is not in the text`);
      return found + offset;
    };
    const points = [cut('\\"now', 1), cut("\\n", 1), cut("\\u00e9", 3), cut("\\ud83d", 4), cut("\\ude00", 0)];
    const chunks = [0, ...points, text.length].slice(1).map((end, i, all) => text.slice(i === 0 ? 0 : all[i - 1], end));
    expect(chunks.join("")).toBe(text);
    expect(JSON.parse(text)).toEqual(t);
    const { sink } = await throughTurnOne(fakeAnthropic({ runtime: [{ chunks }] }));
    expect(sink.words()).toBe(t.message);
  });

  test.each(["with an error event", "with the connection"] as const)(
    "a stream that breaks %s after its words began is kept as a failed call with when its first word reached the pilot, and the retry restarts the words",
    async (breaks) => {
      const t = turn(1);
      const text = textOf(t);
      const chunks = [text.slice(0, text.indexOf('"message"') + 40)];
      const { pilotId, flightId, sink } = await throughTurnOne(fakeAnthropic({ runtime: [{ chunks, breaks }] }));
      const calls = runtimeCalls(await store().flight(pilotId, flightId));
      expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
        [0, "failed"],
        [1, "delivered"],
      ]);
      expect(calls[0]?.data.firstWordAt).toBeDefined();
      expect(calls[0]?.data.output).toBeUndefined();
      const restart = sink.shown.findIndex((s) => "restart" in s);
      expect(restart).toBeGreaterThan(0);
      expect(
        sink.shown
          .slice(restart + 1)
          .flatMap((s) => ("words" in s ? [s.words] : []))
          .join(""),
      ).toBe(t.message);
    },
  );
});

describe("an open flight keeps the texts, model, effort and maximum output length of its first Runtime call (MVP §11, *How the application runs*; K40)", () => {
  test("a later turn, under changed texts and another model, runs on the first call's texts, model, effort and maximum output length", async () => {
    const { pilotId, flightId } = await throughTurnOne();
    await sendPilotMessage({ store: store(), clockAndIds }, pilotId, "Go on.");
    const changed = editedTexts(TEXTS, {
      "runtime-role-contract.md": (t) => insertAfter(t, /^## Part 2\. /, "A CHANGED PROMPT"),
      "collins-grounding-policy.md": (t) => insertAfter(t, /^## Part 1\. /, "A CHANGED POLICY"),
      "flight-language-english.md": (t) => insertAfter(t, /^## Part 1\. /, "A CHANGED LANGUAGE"),
      "constitution-texts.md": (t) =>
        insertAfter(insertAfter(t, /^## 14\.2 /, "A CHANGED LADDER"), /^## 9\.4 /, "A CHANGED AIM"),
    });
    const other: Models = { ...MODELS, Runtime: { model: "another-model", effort: "low", maxOutputTokens: 77 } };
    const fake = fakeAnthropic();
    await runtimeTurn(servicesWith(fake, changed, other), pilotId, flightId, 2, recording().sink);
    const [first, second] = runtimeCalls(await store().flight(pilotId, flightId));
    if (first === undefined || second === undefined) throw new Error("two Runtime calls were expected");
    const kept = [
      "role-contract",
      "flight-language-text",
      "capability-text",
      "scaffold-ladder-text",
      "collins-grounding-policy",
    ];
    const keptOf = (e: RuntimeEvent) => contextPartsOf(e).filter((p) => kept.includes(p.artifact));
    expect(keptOf(second)).toEqual(keptOf(first));
    expect(keptOf(first)).toHaveLength(5);
    expect(JSON.stringify(second.data.context)).not.toContain("A CHANGED");
    expect(second.data.stamp).toMatchObject({ model: first.data.stamp.model, effort: first.data.stamp.effort });
    expect(runtimeRequests(fake)[0]?.body).toMatchObject({
      model: MODELS.Runtime.model,
      max_tokens: MODELS.Runtime.maxOutputTokens,
    });
  });

  test("a flight begun before the choice of language existed goes on: its next turn gets the English text, which its first call never held (IF-38)", async () => {
    const { pilotId, flightId } = await throughTurnOne();
    await sendPilotMessage({ store: store(), clockAndIds }, pilotId, "Go on.");
    const older = (await store().flight(pilotId, flightId)).map((e) => {
      if (e.step === "request") return { ...e, data: {} };
      if (e.step !== "runtime") return e;
      const parts = contextPartsOf(e).filter((p) => p.artifact !== "flight-language-text");
      return { ...e, data: { ...e.data, context: { parts, request: { max_tokens: MODELS.Runtime.maxOutputTokens } } } };
    });
    const { context } = runtimeContext(TEXTS, MODELS, older, 2, 0);
    expect(context.parts.find((p) => p.artifact === "flight-language-text")).toMatchObject({
      version: `${String(authoredText(TEXTS, "flight-language-english.md")?.version)} english`,
    });
  });
});

describe("the Runtime's context holds exactly what its Role Input Contract requires, the messages it attaches in order, and nothing it forbids (SC §6.9, §11.4; runtime-input-contract.ts)", () => {
  const MARKER = "PLANTED-FORBIDDEN-MARKER";
  const REASON = "PLANTED-SCAFFOLD-REASON";

  const markedTexts = (): AuthoredTexts =>
    editedTexts(TEXTS, {
      "runtime-role-contract.md": (t) => insertAfter(insertAfter(t, /^## Part 1\. /, MARKER), /^## Part 3\. /, MARKER),
      "collins-grounding-policy.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 2\. /, MARKER), /^## Part 5\. /, MARKER),
      "package-quality-rubric.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-gate-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-designer-role-contract.md": (t) => `${t}\n${MARKER}\n`,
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

  const scaffolded = (k: number) => {
    const t = turn(k);
    return {
      move: {
        ...t.move,
        behavior: "coaching",
        voice: "simulator",
        scaffold: { rung: "2 point to the gap", gap: "The diagnosis is untested.", reason: REASON },
      },
      message: t.message,
    };
  };
  const badFact = (k: number) => ({ ...turn(k), move: { ...turn(k).move, revealedFactIds: ["no-such-fact"] } });

  const run = async () => {
    const pilotId = newPilot();
    const other = newPilot();
    const texts = markedTexts();
    await write([
      ...flownBy(pilotId, clockAndIds.newId(), now, MARKER, false),
      ...flownBy(other, clockAndIds.newId(), now, MARKER, true),
    ]);
    const prepared = await flown(pilotId, { designer, gate, texts, marker: MARKER });
    await write(flownBy(other, clockAndIds.newId(), now, MARKER, true));
    const record = await store().flight(pilotId, prepared.flightId);
    expect(record.some((e) => e.step === "package flown" && e.data.packageAttempt === "2")).toBe(true);
    const fake = fakeAnthropic({
      runtime: [
        { text: textOf(turn(1)) },
        { text: textOf(badFact(2)) },
        { text: textOf(scaffolded(2)) },
        { text: textOf(badFact(3)) },
        { text: textOf(turn(3)) },
      ],
    });
    const services = servicesWith(fake, texts);
    const { flightId } = await begun(prepared);
    await runtimeTurn(services, pilotId, flightId, 1, recording().sink);
    await sendPilotMessage({ store: store(), clockAndIds }, pilotId, "First reply.");
    await runtimeTurn(services, pilotId, flightId, 2, recording().sink);
    await sendPilotMessage({ store: store(), clockAndIds }, pilotId, "Second reply.");
    await runtimeTurn(services, pilotId, flightId, 3, recording().sink);
    return { pilotId, flightId, fake, calls: runtimeCalls(await store().flight(pilotId, flightId)) };
  };

  const call = (calls: RuntimeEvent[], turnIndex: number, retry: number) => {
    const found = calls.find((c) => c.turnIndex === turnIndex && c.retry === retry);
    if (found === undefined) throw new Error(`no Runtime call at turn ${String(turnIndex)}, retry ${String(retry)}`);
    return found;
  };
  const part = (e: RuntimeEvent, artifact: string) => contextPartsOf(e).find((p) => p.artifact === artifact)?.content;

  test("exactly the required parts are present, in the contract's order; the refused turn only on a retry", async () => {
    const { calls } = await run();
    const always = RUNTIME_INPUT_CONTRACT.required.filter((r) => r.when.startsWith("always")).map((r) => r.artifact);
    expect(contextPartsOf(call(calls, 1, 0)).map((p) => p.artifact)).toEqual(always);
    expect(contextPartsOf(call(calls, 3, 0)).map((p) => p.artifact)).toEqual(always);
    expect(contextPartsOf(call(calls, 3, 1)).map((p) => p.artifact)).toEqual([...always, "refused-runtime-turn"]);
    const prompt = String(part(call(calls, 1, 0), "role-contract"));
    expect(prompt).toMatch(/^## Part 2\. /);
    expect(prompt).not.toMatch(/^## Part [13]\. /m);
    expect(String(part(call(calls, 1, 0), "scaffold-ladder-text"))).toMatch(
      /^## 14\.2 Scaffold ladder[\s\S]*\n## 14\.3 Scaffolding rules/,
    );
    expect(String(part(call(calls, 1, 0), "capability-text"))).toMatch(/^## 9\.4 Investigation/);
  });

  test("a marker planted in every input the contract forbids, and in another flight's and another pilot's records, appears nowhere in any request", async () => {
    const { fake, calls } = await run();
    expect(runtimeRequests(fake)).toHaveLength(5);
    expect(JSON.stringify(runtimeRequests(fake).map((r) => r.body))).not.toContain(MARKER);
    expect(JSON.stringify(calls.map((c) => c.data.context))).not.toContain(MARKER);
  });

  const requestOf = contextRequestOf;
  const turnsOf = (e: RuntimeEvent) => turnsIn(requestOf(e)).slice(1);

  test("turn 3 holds the conversation as real turns: each delivered turn whole, Move and message, as the Runtime's own turn, and each pilot message as the pilot's, in order, then the run state; a scaffold's reason reaches the Runtime's own turn, and a refused turn reaches no turn", async () => {
    const { calls } = await run();
    const third = call(calls, 3, 0);
    expect(turnsOf(third)).toEqual([
      ["assistant", [textOf(turn(1))]],
      ["user", ["First reply."]],
      ["assistant", [textOf(scaffolded(2))]],
      ["user", ["Second reply."]],
    ]);
    expect(JSON.stringify(turnsOf(third))).toContain(REASON);
    expect(JSON.stringify(requestOf(third))).not.toContain("no-such-fact");
    expect(part(third, "run-state")).toEqual({ nextTurnIndex: 3, pilotRepliesSoFar: 2 });
    expect(requestOf(third).messages.at(-1)?.content.at(-1)?.text).toMatch(/^<artifact name="run-state" /);
    expect(requestOf(call(calls, 1, 0)).messages).toHaveLength(1);
  });

  test("every request has at most four cache breakpoints, each block nothing but its text and its breakpoint, alternates user and Runtime turns from a user turn to a user turn, and holds no empty block", async () => {
    const { fake } = await run();
    for (const sent of runtimeRequests(fake)) {
      const request = RenderedRequest.parse(sent.body);
      const blocks = [...request.system, ...request.messages.flatMap((m) => m.content)];
      expect(blocks.filter((b) => b.cache_control !== undefined).length).toBeLessThanOrEqual(4);
      expect(blocks.every((b) => b.text !== "")).toBe(true);
      const roles = request.messages.map((m) => m.role);
      expect(roles.every((r, i) => r === (i % 2 === 0 ? "user" : "assistant"))).toBe(true);
      expect(roles.at(-1)).toBe("user");
    }
  });

  test("the next turn's request repeats this turn's, block for block, up to this turn's last breakpoint, so each turn reads the conversation so far from the cache", async () => {
    const { calls } = await run();
    const upToLastBreakpoint = (e: RuntimeEvent) => {
      const { system, messages } = requestOf(e);
      const blocks = [...system, ...messages.flatMap((m) => m.content.map((b) => ({ ...b, role: m.role })))];
      const last = blocks.findLastIndex((b) => b.cache_control !== undefined);
      return blocks.slice(0, last + 1).map(({ cache_control: _cached, ...b }) => b);
    };
    const prefixOf = (e: RuntimeEvent, length: number) =>
      [...requestOf(e).system, ...requestOf(e).messages.flatMap((m) => m.content.map((b) => ({ ...b, role: m.role })))]
        .slice(0, length)
        .map(({ cache_control: _cached, ...b }) => b);
    for (const [earlier, later] of [
      [call(calls, 1, 0), call(calls, 2, 0)],
      [call(calls, 2, 1), call(calls, 3, 0)],
      [call(calls, 3, 0), call(calls, 3, 1)],
    ] as const) {
      const cached = upToLastBreakpoint(earlier);
      expect(cached.length).toBeGreaterThan(1);
      expect(prefixOf(later, cached.length)).toEqual(cached);
    }
    const [, second, third] = requestOf(call(calls, 3, 0)).messages;
    expect(second?.content.at(-1)?.cache_control).toBeUndefined();
    expect(third?.content.at(-1)?.cache_control).toBeUndefined();
    expect(requestOf(call(calls, 3, 0)).messages[4]?.content[0]).toMatchObject({
      text: "Second reply.",
      cache_control: { type: "ephemeral", ttl: "1h" },
    });
  });

  test("a retry carries the refused turn at its own turn index and the reasons, and no other turn's", async () => {
    const { calls } = await run();
    const refused = part(call(calls, 3, 1), "refused-runtime-turn");
    expect(refused).toEqual([{ turn: badFact(3), reasons: call(calls, 3, 0).data.reasons }]);
    expect(part(call(calls, 2, 1), "refused-runtime-turn")).toEqual([
      { turn: badFact(2), reasons: call(calls, 2, 0).data.reasons },
    ]);
  });

  test("the flown package and the bundle are the ones the record holds, at the versions it names", async () => {
    const { pilotId, flightId, calls } = await run();
    const record = await store().flight(pilotId, flightId);
    const bundle = record.find((e) => e.step === "bundle");
    const parts = contextPartsOf(call(calls, 1, 0));
    expect(parts.find((p) => p.artifact === "collins-evidence-bundle")).toMatchObject({
      version: bundle === undefined ? null : keyOf(bundle),
      content: bundle?.data,
    });
    const designerTwo = record.find((e) => e.step === "package designer" && e.attempt === "2" && e.turnIndex === 2);
    expect(parts.find((p) => p.artifact === "flight-package")?.version).toBe(
      designerTwo === undefined ? null : keyOf(designerTwo),
    );
    expect(call(calls, 1, 0).data.stamp.producedWith).toMatchObject(
      Object.fromEntries(parts.map((p) => [p.artifact, p.version])),
    );
  });

  test("assembling twice from the same inputs gives the same context", async () => {
    const { calls } = await run();
    const sources = Object.fromEntries(
      contextPartsOf(call(calls, 3, 1)).map((p) => [p.artifact, { version: p.version, content: p.content }]),
    );
    const once = assembleContext(RUNTIME_INPUT_CONTRACT, sources);
    expect(once.ok).toBe(true);
    expect(assembleContext(RUNTIME_INPUT_CONTRACT, sources)).toStrictEqual(once);
  });
});

describe("only the pilot ends a flight, with End flight, and nothing runs after it (IF-14, IF-15; MVP §8; MVP §11, *The Run Harness*)", () => {
  const services = () => ({
    store: store(),
    clockAndIds,
    pool: database().applicationPool,
    queue: jobQueue(queue()),
  });

  const held = (text: string, before: number) => {
    let release = () => {};
    const until = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chunks = Array.from({ length: Math.ceil(text.length / 7) }, (_, i) => text.slice(i * 7, (i + 1) * 7));
    return { reply: { chunks, pauses: { before, until } }, release };
  };
  const wordsBegun = (text: string) => Math.floor((text.indexOf('"message"') + 40) / 7);
  const wordsBeforeHold = (chunks: string[], before: number) =>
    streamedFields().push(chunks.slice(0, before).join("")).text.get("message") ?? "";

  test("End flight after a delivered turn records end flight once; the conversation stays as it was, awaiting nothing; a message, a beginning or a second end writes nothing", async () => {
    const { pilotId, flightId } = await throughTurnOne();
    expect(await endFlight(services(), pilotId)).toEqual({ ok: true, value: { flightId } });
    const record = await store().flight(pilotId, flightId);
    expect(record.filter((e) => e.step === "end flight")).toHaveLength(1);
    expect(record.at(-1)).toMatchObject({ step: "end flight", turnIndex: 0, retry: 0, attempt: "" });
    expect(await conversationOf(store(), pilotId)).toMatchObject({
      turns: [{ from: "client", turnIndex: 1, text: turn(1).message }],
      awaiting: "ended",
    });
    expect((await endFlight(services(), pilotId)).ok).toBe(true);
    expect((await sendPilotMessage(services(), pilotId, "One more thing.")).ok).toBe(false);
    expect((await beginConversation(services(), pilotId)).ok).toBe(false);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  test("a flight whose scene is not yet shown is not ended", async () => {
    const prepared = await flown();
    expect((await endFlight(services(), prepared.pilotId)).ok).toBe(false);
    expect((await store().flight(prepared.pilotId, prepared.flightId)).some((e) => e.step === "end flight")).toBe(
      false,
    );
  });

  test("End flight while a turn streams stops it: the call is kept as stopped, with when its first word reached the pilot and no output; no more words reach the screen, and no retry runs", async () => {
    const prepared = await flown();
    const text = textOf(turn(1));
    const { reply, release } = held(text, wordsBegun(text));
    const fake = fakeAnthropic({ runtime: [reply] });
    const { flightId, turnIndex } = await begun(prepared);
    const sink = recording();
    const running = runtimeTurn(servicesWith(fake), prepared.pilotId, flightId, turnIndex, sink.sink);
    const shownBeforeHold = wordsBeforeHold(reply.chunks, wordsBegun(text));
    expect(shownBeforeHold).not.toBe("");
    await expect.poll(() => sink.words()).toBe(shownBeforeHold);
    const before = sink.shown.length;
    expect((await endFlight(services(), prepared.pilotId)).ok).toBe(true);
    release();
    await running;
    expect(sink.shown.slice(before)).toEqual([]);
    const calls = runtimeCalls(await store().flight(prepared.pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([[0, "stopped"]]);
    expect(calls[0]?.data.firstWordAt).toBeDefined();
    expect(calls[0]?.data.output).toBeUndefined();
    expect(runtimeRequests(fake)).toHaveLength(1);
    expect(await conversationOf(store(), prepared.pilotId)).toMatchObject({ turns: [], awaiting: "ended" });
  });

  test("a turn whose Move was still being written when the flight ended is kept as refused, since it arrived after the flight ended; nothing of it reaches the screen, and no retry runs", async () => {
    const prepared = await flown();
    const text = textOf(turn(1));
    const { reply, release } = held(text, 2);
    const fake = fakeAnthropic({ runtime: [reply] });
    const { flightId, turnIndex } = await begun(prepared);
    const sink = recording();
    const running = runtimeTurn(servicesWith(fake), prepared.pilotId, flightId, turnIndex, sink.sink);
    await expect.poll(() => runtimeRequests(fake).length).toBe(1);
    expect((await endFlight(services(), prepared.pilotId)).ok).toBe(true);
    release();
    await running;
    expect(sink.shown).toEqual([]);
    const calls = runtimeCalls(await store().flight(prepared.pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([[0, "refused"]]);
    expect(calls[0]?.data.output).toEqual(turn(1));
    expect(calls[0]?.data.reasons).toEqual(["the turn arrived after the flight ended (IF-14)"]);
    expect(calls[0]?.data.firstWordAt).toBeUndefined();
    expect(runtimeRequests(fake)).toHaveLength(1);
    expect((await conversationOf(store(), prepared.pilotId))?.turns).toEqual([]);
  });

  test("the record refuses a delivered Runtime turn written after end flight", async () => {
    const { pilotId, flightId } = await throughTurnOne();
    await sendPilotMessage(services(), pilotId, "Go on.");
    const [delivered] = runtimeCalls(await store().flight(pilotId, flightId));
    if (delivered === undefined) throw new Error("turn 1 was expected");
    await endFlight(services(), pilotId);
    const late = FlightEvent.parse({ ...delivered, turnIndex: 2, at: now() });
    expect((await store().append(late)).ok).toBe(false);
  });

  test("the record refuses a pilot message written after end flight", async () => {
    const { pilotId, flightId } = await throughTurnOne();
    await endFlight(services(), pilotId);
    const late = FlightEvent.parse({
      flightId,
      step: "pilot message",
      attempt: "",
      turnIndex: 1,
      retry: 0,
      pilotId,
      at: now(),
      data: { text: "After the end." },
    });
    expect((await store().append(late)).ok).toBe(false);
  });
});
