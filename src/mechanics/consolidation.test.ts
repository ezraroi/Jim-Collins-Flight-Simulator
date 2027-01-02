import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { z } from "zod/v4";
import { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import { CONSOLIDATOR_INPUT_CONTRACT } from "@/authored/consolidator-input-contract";
import { ConsolidatorOutput } from "@/authored/consolidator-output.schema";
import type { Evidence } from "@/authored/evaluation-report.schema";
import { DesignerTurn1Output } from "@/authored/designer-output.schema";
import { DesignerPackageContent } from "@/authored/flight-package.schema";
import { FlightEvent, keyOf, type FlightRecord, type Step } from "@/authored/flight-record.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import { askForFlight } from "./ask-for-flight";
import { backOfficeReading, type NewNoteOn } from "./back-office-reading";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins } from "./collins";
import { recordedContext } from "./context-assembler";
import {
  closeConsolidation,
  collinsTextView,
  consolidationFailed,
  consolidationScreenOf,
  consolidationStands,
  tryAgainConsolidation,
  writeConsolidation,
  type CollinsTextView,
} from "./consolidation";
import { beginConversation, endedFlight, sendPilotMessage } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import { closeDebrief, debriefOf, recordDebriefShown, writeDebrief } from "./debrief";
import { endFlight } from "./end-flight";
import {
  designerTurnTexts,
  fakeAnthropic,
  FLIGHT_01_TURNS,
  partsOf,
  type FakeAnthropic,
  type ScriptedReply,
} from "./fake-anthropic";
import { flightRecordStore, type FlightRecordStore } from "./flight-record-store";
import { evaluationReports, flightTranscript, flownPackage } from "./flight-record-views";
import { jobDataOf, jobQueue, queueSettings, type JobData, type JobName } from "./jobs";
import { loadModels, type Models } from "./models";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { briefFor, contextPartsOf, editedTexts, flownBy, insertAfter, runPreparation } from "./preparation-test-kit";
import { runtimeTurn, type TurnSink } from "./runtime-turn";
import { analyzeSession } from "./session-analyzer";
import { OWES_SHARED_QUOTES_STEPS, owesSharedQuotes } from "./shared-quotes";
import { sweep } from "./sweep";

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
let milliseconds = 0;
const clockAndIds: ClockAndIds = {
  now: () => new Date(Date.UTC(2026, 11, 14, 16, 0, 0, ++milliseconds)).toISOString(),
  newId: () => `c1000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const newPilot = () => `d1000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;
const store = () => flightRecordStore(database().application);
const consolidationOf = async (from: FlightRecordStore, pilotId: string) => {
  const flight = await endedFlight(from, pilotId);
  return flight === undefined ? undefined : consolidationStands(flight.flightId, flight.record);
};
const now = () => clockAndIds.now();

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
  collins,
  models,
});

async function queued<N extends JobName>(name: N, flightId: string): Promise<JobData<N>[]> {
  const jobs = await queue().fetch<unknown>(name, { batchSize: 50 });
  return jobs.map((j) => jobDataOf(name, j.data)).filter((d) => "flightId" in d && d.flightId === flightId);
}

interface Flown {
  pilotId: string;
  flightId: string;
  job: JobData<"consolidation">;
  debrief: JobData<"debrief">;
}

// SG §1.8; CG-20
const modelledOnACase: ScriptedReply = {
  decision: (body) => {
    const bundle = CollinsEvidenceBundle.parse(
      partsOf(body).find((p) => p.artifact === "collins-evidence-bundle")?.content,
    );
    const found = bundle.entries.find((e) => e.nodeType === "Case Study");
    if (found === undefined) throw new Error("the bundle holds no case");
    const sceneSource = { kind: "simulated", modelledOn: [found.nodeId] };
    return z.record(z.string(), z.unknown()).parse(JSON.parse(designerTurnTexts((p) => ({ ...p, sceneSource })).first));
  },
};

async function flownAndEnded(
  pilotId = newPilot(),
  {
    messages = ["What changed in the last two years?"],
    designer = [],
    designerTwo = [],
    gate = [],
    texts = TEXTS,
    runtime = [],
    marker = "PLANTED-BRIEF-MARKER",
  }: {
    messages?: string[];
    designer?: ScriptedReply[];
    designerTwo?: ScriptedReply[];
    gate?: ScriptedReply[];
    texts?: AuthoredTexts;
    runtime?: ScriptedReply[];
    marker?: string;
  } = {},
): Promise<Flown> {
  const asked = await askForFlight(
    { store: store(), queue: jobQueue(queue()), clockAndIds, texts: TEXTS, collins },
    pilotId,
    "english",
  );
  const [prepare] = await queue().fetch<unknown>("prepare-flight");
  if (prepare === undefined) throw new Error("no prepare-flight job was queued");
  const event: FlightEvent = briefFor(collins, pilotId, asked.flightId, now(), marker);
  expect(await store().append(event)).toMatchObject({ ok: true });
  const fake = fakeAnthropic({ "designer turn 1": designer, "designer turn 2": designerTwo, gate, runtime });
  await runPreparation(
    {
      store: store(),
      policy: practiceSelectionPolicy(store(), collins, TEXTS),
      collins,
      clockAndIds,
      client: fake.client,
      texts,
      models: loadModels(),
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
  const [job, ...more] = await queued("consolidation", asked.flightId);
  if (job === undefined || more.length > 0) throw new Error("End flight queues one consolidation job");
  const [debrief] = await queued("debrief", asked.flightId);
  if (debrief === undefined) throw new Error("End flight queues the debrief job");
  return { pilotId, flightId: asked.flightId, job, debrief };
}

type ConsolidatorEvent = Extract<FlightEvent, { step: "consolidator" }>;
const consolidatorCalls = (record: FlightRecord) =>
  record.filter((e): e is ConsolidatorEvent => e.step === "consolidator").sort((a, b) => a.retry - b.retry);
const consolidatorRequests = (fake: FakeAnthropic) => fake.requests.filter((r) => r.role === "consolidator");

describe("End flight queues the consolidation, and its job writes a Consolidator Output the pilot is shown as a Consolidation (PC §12.10; SC §12.6, §8.18; IF-33, IF-34; MVP §11, *The Run Harness*)", () => {
  test("End flight queues one consolidation job for the flight, at retry 0, beside the debrief's; while it is written the consolidation stands writing", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    expect(job).toEqual({ flightId, retry: 0 });
    expect(debrief).toEqual({ flightId, retry: 0 });
    expect(await consolidationOf(store(), pilotId)).toEqual({ flightId, stands: "writing" });
  });

  test("the job's output is accepted under the Consolidator's model, effort and maximum output length, its event keeping the full assembled context and the stamp; it stands shown as a Consolidation built from that event, the drawn concept and each case the scene was modelled on, with the bundle's sections and their kinds", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const fake = fakeAnthropic();
    await writeConsolidation(servicesWith(fake), job);
    const record = await store().flight(pilotId, flightId);
    const [call, ...more] = consolidatorCalls(record);
    expect(more).toEqual([]);
    expect(call).toMatchObject({ retry: 0, attempt: "", turnIndex: 0, data: { outcome: "accepted" } });
    expect(call?.data.stamp).toMatchObject({
      component: "Consolidator",
      model: MODELS.Consolidator.model,
      effort: MODELS.Consolidator.effort,
    });
    const [request, ...moreRequests] = consolidatorRequests(fake);
    expect(moreRequests).toEqual([]);
    expect(request?.body).toMatchObject({
      model: MODELS.Consolidator.model,
      output_config: { effort: MODELS.Consolidator.effort },
      max_tokens: MODELS.Consolidator.maxOutputTokens,
    });
    if (call === undefined) throw new Error("a Consolidator call was expected");
    expect(request?.body).toMatchObject(recordedContext(call.data.context).request);

    const bundleEvent = record.find((e) => e.step === "bundle");
    const bundle = CollinsEvidenceBundle.parse(bundleEvent?.data);
    const entry = (nodeId: string) => {
      const found = bundle.entries.find((e) => e.nodeId === nodeId);
      if (found === undefined) throw new Error(`the bundle holds no ${nodeId}`);
      return { nodeId, name: found.nodeName, sections: found.sections };
    };
    const modelledOn = flownPackage(record)?.sceneSource.modelledOn ?? [];
    expect(await consolidationOf(store(), pilotId)).toEqual({
      flightId,
      stands: "shown",
      consolidation: {
        id: keyOf(call),
        flightId,
        output: ConsolidatorOutput.parse(call.data.output),
        concept: entry(bundle.drawnConceptId),
        cases: modelledOn.map(entry),
      },
    });
  });

  test("a scene modelled on a case shows that case beside the drawn concept, each with the bundle's sections and their kinds (CO-08; SC §8.18)", async () => {
    const { pilotId, flightId, job } = await flownAndEnded(newPilot(), { designer: [modelledOnACase] });
    const record = await store().flight(pilotId, flightId);
    const [caseId, ...moreCases] = flownPackage(record)?.sceneSource.modelledOn ?? [];
    expect(caseId).toBeDefined();
    expect(moreCases).toEqual([]);
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    const bundle = CollinsEvidenceBundle.parse(record.find((e) => e.step === "bundle")?.data);
    const entry = bundle.entries.find((e) => e.nodeId === caseId);
    const shown = await consolidationOf(store(), pilotId);
    if (shown?.stands !== "shown") throw new Error("the consolidation was expected to stand shown");
    expect(shown.consolidation.cases).toEqual([{ nodeId: caseId, name: entry?.nodeName, sections: entry?.sections }]);
    expect(shown.consolidation.output.modelledOn?.restsOn.map((r) => r.nodeId)).toEqual([caseId]);
    expect(shown.consolidation.cases[0]?.sections.map((s) => s.kind).length).toBeGreaterThan(0);
  });

  test("the concept's name and each case's open, on the pilot's screen, the text the bundle holds for it: each section's heading and text reach the screen as the bundle holds them, for the screen to render their Markdown (collins-markdown.ts), and its kind does not; a flight with no case opens the concept's only (IF-34)", async () => {
    const textOf = (record: FlightRecord, nodeId: string) => {
      const found = CollinsEvidenceBundle.parse(record.find((e) => e.step === "bundle")?.data).entries.find(
        (e) => e.nodeId === nodeId,
      );
      if (found === undefined) throw new Error(`the bundle holds no ${nodeId}`);
      return {
        name: found.nodeName,
        sections: found.sections.map(({ heading, text }) => ({ heading, text })),
      };
    };
    const opened = (view: CollinsTextView | undefined) =>
      view && {
        name: view.name,
        sections: view.sections.map((section) => ({ ...section, heading: section.heading?.text ?? null })),
      };
    const modelled = await flownAndEnded(newPilot(), { designer: [modelledOnACase] });
    await writeConsolidation(servicesWith(fakeAnthropic()), modelled.job);
    const record = await store().flight(modelled.pilotId, modelled.flightId);
    const bundle = CollinsEvidenceBundle.parse(record.find((e) => e.step === "bundle")?.data);
    const [caseId] = flownPackage(record)?.sceneSource.modelledOn ?? [];
    if (caseId === undefined) throw new Error("the scene was expected to be modelled on a case");
    const screen = await consolidationScreenOf(store(), modelled.pilotId);
    expect(opened(screen?.view?.concept)).toEqual(textOf(record, bundle.drawnConceptId));
    expect(screen?.view?.cases.map(opened)).toEqual([textOf(record, caseId)]);
    expect(screen?.view?.concept.sections.length).toBeGreaterThan(0);

    const plain = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), plain.job);
    const plainRecord = await store().flight(plain.pilotId, plain.flightId);
    expect(flownPackage(plainRecord)?.sceneSource.modelledOn).toBeUndefined();
    const plainScreen = await consolidationScreenOf(store(), plain.pilotId);
    const plainBundle = CollinsEvidenceBundle.parse(plainRecord.find((e) => e.step === "bundle")?.data);
    expect(opened(plainScreen?.view?.concept)).toEqual(textOf(plainRecord, plainBundle.drawnConceptId));
    expect(plainScreen?.view?.cases).toEqual([]);
    const shown = await consolidationOf(store(), plain.pilotId);
    expect(shown).toMatchObject({ stands: "shown", consolidation: { cases: [] } });
  });

  describe("a heading is a main heading where its level is the highest its own text uses (IF-34)", () => {
    const headingsOf = (name: string) => {
      const node = [...collins.list({ type: "Concept" }), ...collins.list({ type: "Case Study" })].find(
        (n) => n.name === name,
      );
      if (node === undefined) throw new Error(`the copy holds no ${name}`);
      return collinsTextView(node).sections.flatMap((s) => (s.heading === null ? [] : [s.heading]));
    };
    const mains = (name: string) => headingsOf(name).map((h) => h.main);

    test("in a text with two levels, the headings over the others are main and the rest are not", () => {
      const main = (text: string) => headingsOf("The Stockdale Paradox").find((h) => h.text.includes(text))?.main;
      expect(main("Anatomy")).toBe(true);
      expect(main("The Two Pillars")).toBe(false);
    });

    test("in a text whose headings are all at level 3, every heading is main", () => {
      expect(mains("Wal-Mart")).toEqual(Array(12).fill(true));
    });

    test("a text that skips a level has main headings and others", () => {
      expect(new Set(mains("BHAG"))).toEqual(new Set([true, false]));
    });
  });

  test("the job run again adds nothing and calls no model", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const fake = fakeAnthropic();
    await writeConsolidation(servicesWith(fake), job);
    const record = await store().flight(pilotId, flightId);
    await writeConsolidation(servicesWith(fake), job);
    expect(consolidatorRequests(fake)).toHaveLength(1);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  test("an output its schema refuses is kept whole with its reasons and retried; the pilot is shown only the output that passed", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const refused: ScriptedReply = { text: JSON.stringify({ concept: "PLANTED-REFUSED-OUTPUT" }) };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [refused] })), job);
    const calls = consolidatorCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    expect(calls[0]?.data.reasons?.length).toBeGreaterThan(0);
    expect(JSON.stringify(calls[0]?.data.output)).toContain("PLANTED-REFUSED-OUTPUT");
    const shown = await consolidationOf(store(), pilotId);
    expect(shown).toMatchObject({ stands: "shown" });
    expect(JSON.stringify(shown)).not.toContain("PLANTED-REFUSED-OUTPUT");
  });
});

describe("the pilot moves on from the consolidation to the debrief, and only then is the debrief shown (IF-35, IF-16; the flight-record schema)", () => {
  test("to-debrief is not allowed while the consolidation is written, and records nothing", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    expect((await closeConsolidation(pilotActs(), pilotId)).ok).toBe(false);
    expect((await store().flight(pilotId, flightId)).some((e) => e.step === "consolidation closed")).toBe(false);
  });

  test("once it is shown, to-debrief records *consolidation closed* once, a second press writing nothing", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    expect(await closeConsolidation(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    const record = await store().flight(pilotId, flightId);
    expect(await closeConsolidation(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await store().flight(pilotId, flightId)).toEqual(record);
    expect(record.filter((e) => e.step === "consolidation closed")).toEqual([
      expect.objectContaining({ attempt: "", turnIndex: 0, retry: 0, data: {} }),
    ]);
  });

  test("*debrief shown* is refused before *consolidation closed*, though the debrief stands shown, and recorded after it", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    expect(await debriefOf(store(), pilotId)).toMatchObject({ stands: "shown" });
    expect((await recordDebriefShown(pilotActs(), pilotId)).ok).toBe(false);
    expect((await store().flight(pilotId, flightId)).some((e) => e.step === "debrief shown")).toBe(false);
    expect((await closeConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    expect(await recordDebriefShown(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    const steps = (await store().flight(pilotId, flightId)).map((e) => e.step);
    expect(steps.indexOf("consolidation closed")).toBeLessThan(steps.indexOf("debrief shown"));
  });
});

describe("a consolidation that cannot be written never locks the pilot in (IF-36, IF-35; MVP §11, *The Run Harness*)", () => {
  const failing: ScriptedReply = { status: 500 };

  test("after a call and its two retries fail, the consolidation stands failed; try again writes no event and queues the job at retry 3, whose output is shown", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [failing, failing, failing] })), job);
    const before = await store().flight(pilotId, flightId);
    expect(consolidatorCalls(before).map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "failed"],
      [1, "failed"],
      [2, "failed"],
    ]);
    expect(await consolidationOf(store(), pilotId)).toEqual({ flightId, stands: "failed" });
    expect(await tryAgainConsolidation(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    const [again, ...more] = await queued("consolidation", flightId);
    expect(more).toEqual([]);
    expect(again).toEqual({ flightId, retry: 3 });
    if (again === undefined) throw new Error("try again queues the job");
    await writeConsolidation(servicesWith(fakeAnthropic()), again);
    const calls = consolidatorCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome]).slice(3)).toEqual([[3, "accepted"]]);
    expect(await consolidationOf(store(), pilotId)).toMatchObject({ stands: "shown" });
  });

  test("try again is not allowed while the consolidation is written, and once it is shown", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(false);
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(false);
    expect(await queued("consolidation", flightId)).toEqual([]);
  });

  test("three outputs the schema refuses stand failed too, and try again is allowed", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const notJson: ScriptedReply = { text: "not a consolidation" };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [notJson, notJson, notJson] })), job);
    expect(consolidatorCalls(await store().flight(pilotId, flightId)).map((c) => c.data.outcome)).toEqual([
      "refused",
      "refused",
      "refused",
    ]);
    expect(await consolidationOf(store(), pilotId)).toEqual({ flightId, stands: "failed" });
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(true);
  });

  test("a call the API refuses outright is not retried: the consolidation stands cannot, and try again is not allowed", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const fake = fakeAnthropic({ consolidator: [{ status: 400 }] });
    await writeConsolidation(servicesWith(fake), job);
    expect(consolidatorRequests(fake)).toHaveLength(1);
    expect(await consolidationOf(store(), pilotId)).toEqual({ flightId, stands: "cannot" });
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(false);
    expect(await queued("consolidation", flightId)).toEqual([]);
  });

  test("a call at the Claude subscription's usage limit is made once: the consolidation stands failed, and try again queues the job at retry 3 (MVP §11, *The model*; #185)", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const fake = fakeAnthropic({ consolidator: [{ status: 429 }] });
    Object.assign(fake.client, { paidBy: "subscription" });
    await writeConsolidation(servicesWith(fake), job);
    expect(consolidatorRequests(fake)).toHaveLength(1);
    expect(await consolidationOf(store(), pilotId)).toEqual({ flightId, stands: "failed" });
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    expect(await queued("consolidation", flightId)).toMatchObject([{ retry: 3 }]);
  });

  test.each([
    ["failed", [failing, failing, failing]],
    ["cannot", [{ status: 400 }]],
  ] as const)(
    "to-debrief from %s records *consolidation closed* once, *debrief shown* then follows, and that flight has no consolidation: try again is not allowed",
    async (stands, replies) => {
      const { pilotId, flightId, job, debrief } = await flownAndEnded();
      await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [...replies] })), job);
      await writeDebrief(servicesWith(fakeAnthropic()), debrief);
      expect(await consolidationOf(store(), pilotId)).toEqual({ flightId, stands });
      expect((await recordDebriefShown(pilotActs(), pilotId)).ok).toBe(false);
      expect(await closeConsolidation(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
      expect(await closeConsolidation(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
      expect(await recordDebriefShown(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
      const steps = (await store().flight(pilotId, flightId)).map((e) => e.step);
      expect(steps.filter((s) => s === "consolidation closed")).toHaveLength(1);
      expect(steps.indexOf("consolidation closed")).toBeLessThan(steps.indexOf("debrief shown"));
      expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(false);
      expect(await queued("consolidation", flightId)).toEqual([]);
    },
  );

  test("a job try again queued, run after the pilot moved on, calls no model and adds nothing: that flight has no consolidation", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [failing, failing, failing] })), job);
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    const [again] = await queued("consolidation", flightId);
    if (again === undefined) throw new Error("try again queues the job");
    expect((await closeConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    const before = await store().flight(pilotId, flightId);
    const fake = fakeAnthropic();
    await writeConsolidation(servicesWith(fake), again);
    expect(consolidatorRequests(fake)).toEqual([]);
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    expect(await consolidationScreenOf(store(), pilotId)).toMatchObject({ movedOn: true, view: null });
  });
});

describe("an output accepted after the pilot moved on from the consolidation is never shown, and still counts in *shared quotes* (IF-35, IF-36; MVP §5, row 6a)", () => {
  test("a Consolidator call that returns accepted after *consolidation closed* is written, but the screen shows no consolidation, the debrief offers none to go back to, and *shared quotes* is recorded from it once", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    const notJson: ScriptedReply = { text: "not a consolidation" };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [notJson, notJson, notJson] })), job);
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    const [again] = await queued("consolidation", flightId);
    if (again === undefined) throw new Error("try again queues the job");
    let closed = false;
    const closesWhileTheCallRuns = {
      ...store(),
      append: async (event: FlightEvent) => {
        if (event.step === "consolidator" && !closed) {
          closed = true;
          expect((await closeConsolidation(pilotActs(), pilotId)).ok).toBe(true);
        }
        return store().append(event);
      },
    };
    await writeConsolidation({ ...servicesWith(fakeAnthropic()), store: closesWhileTheCallRuns }, again);
    const record = await store().flight(pilotId, flightId);
    const steps = record.map((e) => e.step);
    expect(consolidatorCalls(record).at(-1)?.data.outcome).toBe("accepted");
    expect(steps.indexOf("consolidation closed")).toBeLessThan(steps.lastIndexOf("consolidator"));
    expect(await consolidationScreenOf(store(), pilotId)).toMatchObject({ movedOn: true, view: null });
    expect(steps.filter((s) => s === "shared quotes")).toHaveLength(1);
    await writeConsolidation(servicesWith(fakeAnthropic()), again);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    expect((await store().flight(pilotId, flightId)).filter((e) => e.step === "shared quotes")).toHaveLength(1);
  });
});

describe("*consolidation failed*: each consolidation job that fails for good is recorded once, at the retry of its first attempt, and leaves the pilot free to try again or go on to the debrief (IF-36; MVP §11, *The Run Harness*)", () => {
  async function failedForGood(flightId: string, retry = 0): Promise<unknown> {
    await queue().send("consolidation", { flightId, retry }, { retryLimit: 0 });
    const jobs = await queue().fetch<unknown>("consolidation", { batchSize: 50 });
    const mine = jobs.find((j) => jobDataOf("consolidation", j.data).flightId === flightId);
    if (mine === undefined) throw new Error("no consolidation job was queued");
    await queue().fail("consolidation", mine.id);
    const dead = await queue().fetch<unknown>("consolidation-failed", { batchSize: 50 });
    const found = dead.find((j) => jobDataOf("consolidation-failed", j.data).flightId === flightId);
    if (found === undefined) throw new Error("the failed consolidation job reached no dead-letter queue");
    return found.data;
  }

  const failedRetries = async (pilotId: string, flightId: string) =>
    (await store().flight(pilotId, flightId)).filter((e) => e.step === "consolidation failed").map((e) => e.retry);

  test("the queue passes a consolidation that fails for good to *consolidation-failed*", async () => {
    expect(await queue().getQueue("consolidation")).toMatchObject({ deadLetter: "consolidation-failed" });
  });

  test("a consolidation job the queue fails for good reaches *consolidation-failed* with its key fields, which writes *consolidation failed* once, with no attempt or turn index, at its job's retry; the consolidation stands failed", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    const data = await failedForGood(flightId);
    expect(data).toEqual({ flightId, retry: 0 });
    await consolidationFailed(pilotActs(), data);
    await consolidationFailed(pilotActs(), data);
    const record = await store().flight(pilotId, flightId);
    expect(record.filter((e) => e.step === "consolidation failed")).toEqual([
      expect.objectContaining({ attempt: "", turnIndex: 0, retry: 0, data: {} }),
    ]);
    expect(await consolidationOf(store(), pilotId)).toEqual({ flightId, stands: "failed" });
  });

  test("to-debrief from *consolidation failed* records *consolidation closed*, and *debrief shown* follows", async () => {
    const { pilotId, flightId, debrief } = await flownAndEnded();
    await consolidationFailed(pilotActs(), await failedForGood(flightId));
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    expect((await recordDebriefShown(pilotActs(), pilotId)).ok).toBe(false);
    expect(await closeConsolidation(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await recordDebriefShown(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    const steps = (await store().flight(pilotId, flightId)).map((e) => e.step);
    expect(steps.indexOf("consolidation failed")).toBeLessThan(steps.indexOf("consolidation closed"));
    expect(steps.indexOf("consolidation closed")).toBeLessThan(steps.indexOf("debrief shown"));
  });

  test("try again after *consolidation failed* writes no event and queues a new consolidation job at the next retry, whose output is shown", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    await consolidationFailed(pilotActs(), await failedForGood(flightId));
    const before = await store().flight(pilotId, flightId);
    expect(await tryAgainConsolidation(pilotActs(), pilotId)).toEqual({ ok: true, value: { flightId } });
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    const [again, ...more] = await queued("consolidation", flightId);
    expect(more).toEqual([]);
    expect(again).toEqual({ flightId, retry: 3 });
    if (again === undefined) throw new Error("try again queues the job");
    await writeConsolidation(servicesWith(fakeAnthropic()), again);
    expect(await consolidationOf(store(), pilotId)).toMatchObject({ stands: "shown" });
    expect(await failedRetries(pilotId, flightId)).toEqual([0]);
  });

  test("a try again that fails again reads as a change on the screen, so the failure and its controls return without a reload: before any call, its job's death moves the next retry from 3 to 6, and so do three more failed calls (IF-36, IF-29)", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    await consolidationFailed(pilotActs(), await failedForGood(flightId));
    expect(await consolidationScreenOf(store(), pilotId)).toMatchObject({ stands: "failed", nextRetry: 3 });
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    const [again] = await queued("consolidation", flightId);
    expect(await consolidationScreenOf(store(), pilotId)).toMatchObject({ stands: "failed", nextRetry: 3 });
    await consolidationFailed(pilotActs(), await failedForGood(flightId, again?.retry));
    expect(await consolidationScreenOf(store(), pilotId)).toMatchObject({ stands: "failed", nextRetry: 6 });
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    const [third] = await queued("consolidation", flightId);
    if (third === undefined) throw new Error("try again queues the job");
    const failing: ScriptedReply = { status: 500 };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [failing, failing, failing] })), third);
    expect(await consolidationScreenOf(store(), pilotId)).toMatchObject({ stands: "failed", nextRetry: 9 });
  });

  test("a job that dies again after try again, before any call, records its own *consolidation failed* at its retry, and the consolidation stands failed again", async () => {
    const { pilotId, flightId } = await flownAndEnded();
    await consolidationFailed(pilotActs(), await failedForGood(flightId));
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    const [again] = await queued("consolidation", flightId);
    expect(again).toEqual({ flightId, retry: 3 });
    await consolidationFailed(pilotActs(), await failedForGood(flightId, again?.retry));
    expect(await failedRetries(pilotId, flightId)).toEqual([0, 3]);
    expect(await consolidationOf(store(), pilotId)).toEqual({ flightId, stands: "failed" });
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    expect(await queued("consolidation", flightId)).toEqual([{ flightId, retry: 6 }]);
  });

  test("a job that dies after its calls failed records *consolidation failed* after them, and try again continues the retry count", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const failing: ScriptedReply = { status: 500 };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [failing, failing, failing] })), job);
    await consolidationFailed(pilotActs(), await failedForGood(flightId));
    expect((await store().flight(pilotId, flightId)).at(-1)).toMatchObject({ step: "consolidation failed" });
    expect(await consolidationOf(store(), pilotId)).toEqual({ flightId, stands: "failed" });
    expect((await tryAgainConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    expect(await queued("consolidation", flightId)).toEqual([{ flightId, retry: 3 }]);
  });

  test("*consolidation failed* is never written once a Consolidator output was accepted", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    const before = await store().flight(pilotId, flightId);
    await consolidationFailed(pilotActs(), { flightId, retry: 0 });
    expect(await store().flight(pilotId, flightId)).toEqual(before);
    expect(await consolidationOf(store(), pilotId)).toMatchObject({ stands: "shown" });
  });

  test("*consolidation failed* is never written once the pilot moved on", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const failing: ScriptedReply = { status: 500 };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [failing, failing, failing] })), job);
    expect((await closeConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    const before = await store().flight(pilotId, flightId);
    await consolidationFailed(pilotActs(), { flightId, retry: 0 });
    expect(await store().flight(pilotId, flightId)).toEqual(before);
  });
});

describe("SC AT-32 on the assembled contexts: the Consolidator's holds exactly what its Role Input Contract requires, in its order, and nothing it forbids; and no Evaluator or Session Analyzer context holds the consolidation (SC §6.9, §12.3, §12.4, §12.6; consolidator-input-contract.ts)", () => {
  const MARKER = "PLANTED-FORBIDDEN-MARKER";
  const REASON = "PLANTED-SCAFFOLD-REASON";
  const GAP = "PLANTED-SCAFFOLD-GAP";
  const STATEMENT = "PLANTED-END-STATEMENT";
  const REFUSED = "PLANTED-REFUSED-TURN";
  const PLANTED = [MARKER, REASON, GAP, STATEMENT, REFUSED];

  const markedTexts = (): AuthoredTexts =>
    editedTexts(TEXTS, {
      "consolidator-role-contract.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 1\. /, MARKER), /^## Part 3\. /, MARKER),
      "force-words.md": (t) => `${t}\n## Part 9. Planted\n\n${MARKER}\n`,
      "collins-grounding-policy.md": (t) =>
        insertAfter(insertAfter(t, /^## Part 2\. /, MARKER), /^## Part 5\. /, MARKER),
      "constitution-texts.md": (t) =>
        [
          /^## 9\.2 /,
          /^## 9\.3 /,
          /^## 9\.4 /,
          /^## 9\.5 /,
          /^## 9\.6 /,
          /^## 11\.2 /,
          /^## 12\.8 /,
          /^## 13\.1 /,
          /^## 14\.2 /,
          /^## 15\.1 /,
        ].reduce((text, heading) => insertAfter(text, heading, MARKER), t),
      "evaluator-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "runtime-role-contract.md": (t) => insertAfter(t, /^## Part 2\. /, MARKER),
      "package-designer-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-gate-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "session-analyzer-role-contract.md": (t) => `${t}\n${MARKER}\n`,
      "package-quality-rubric.md": (t) => `${t}\n${MARKER}\n`,
      "scenario-grammar.md": (t) => `${t}\n${MARKER}\n`,
      "variation-policy.md": (t) => `${t}\n${MARKER}\n`,
      "practice-selection-strategy.md": (t) => `${t}\n${MARKER}\n`,
    });

  // consolidator-input-contract.ts, `forbidden`
  const inForbiddenFields = (p: Record<string, unknown>): Record<string, unknown> => {
    const pkg = DesignerPackageContent.parse(p);
    return {
      ...p,
      strategicStructure: { ...pkg.strategicStructure, intended: `${pkg.strategicStructure.intended} ${MARKER}` },
      validPerturbations: [
        ...pkg.validPerturbations,
        { id: "p-planted", kind: "pressure", description: MARKER, introducesFactIds: [] },
      ],
      interactionRequirements: { ...pkg.interactionRequirements, requiredReperformance: MARKER },
      evaluationContract: {
        ...pkg.evaluationContract,
        observableEvidenceOfArrival: [...pkg.evaluationContract.observableEvidenceOfArrival, MARKER],
      },
    };
  };
  const withResponses = (text: string) =>
    JSON.stringify({
      ...z.record(z.string(), z.unknown()).parse(JSON.parse(text)),
      collinsResponses: [{ conceptNamed: MARKER, response: "withhold", where: MARKER }],
    });
  const rejected = designerTurnTexts((p) => ({ ...p, initialScene: `${String(p.initialScene)} ${MARKER}` }));
  const flown = designerTurnTexts(inForbiddenFields);
  const designer: ScriptedReply[] = [{ text: rejected.first }, { text: withResponses(flown.first) }];
  const designerTwo: ScriptedReply[] = [{ text: rejected.second }, { text: flown.second }];
  const gate: ScriptedReply[] = [{ findings: { "SG-01": { result: "fail", change: MARKER } } }];

  const scaffolded = {
    move: {
      ...turn(2).move,
      behavior: "coaching",
      voice: "simulator",
      scaffold: { rung: "2 point to the gap", gap: GAP, reason: REASON },
      endProposal: { ground: "the remaining gap is better tested later", statement: STATEMENT },
    },
    message: turn(2).message,
  };
  const refusedOnItsMove = { move: { ...turn(2).move, revealedFactIds: ["no-such-fact"] }, message: REFUSED };
  const runtime: ScriptedReply[] = [
    { text: JSON.stringify(turn(1)) },
    { text: JSON.stringify(refusedOnItsMove) },
    { text: JSON.stringify(scaffolded) },
    { text: JSON.stringify(turn(3)) },
  ];

  const write = async (events: FlightEvent[]) => {
    for (const event of events) expect(await store().append(event)).toMatchObject({ ok: true });
  };

  const lastFlownMarked = (events: FlightEvent[]): FlightEvent[] =>
    events.map((e) => {
      if (e.step !== "package designer" || e.turnIndex !== 1) return e;
      const turn = DesignerTurn1Output.parse(e.data.output);
      return FlightEvent.parse({
        ...e,
        data: { ...e.data, output: { ...turn, initialScene: `${turn.initialScene} ${MARKER}` } },
      });
    });

  const markedReport: ScriptedReply = {
    report: (o) => ({ ...o, debrief: { firstLayer: "You asked before you advised.", detail: MARKER } }),
  };

  const run = async () => {
    const pilotId = newPilot();
    const other = newPilot();
    const texts = markedTexts();
    await write([
      ...lastFlownMarked(flownBy(pilotId, clockAndIds.newId(), now, MARKER, false)),
      ...flownBy(other, clockAndIds.newId(), now, MARKER, true),
    ]);
    const flight = await flownAndEnded(pilotId, {
      messages: ["First reply.", "Second reply."],
      designer,
      designerTwo,
      gate,
      runtime,
      texts,
      marker: MARKER,
    });
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [markedReport] }), texts), flight.debrief);
    await write([
      ...flownBy(pilotId, flight.flightId, now, MARKER, true).filter((e) => e.step === "session analyzer"),
      ...flownBy(other, clockAndIds.newId(), now, MARKER, true),
    ]);
    const record = await store().flight(pilotId, flight.flightId);
    expect(record.some((e) => e.step === "package flown" && e.data.packageAttempt === "2")).toBe(true);
    expect(record.some((e) => e.step === "runtime" && e.data.outcome === "refused")).toBe(true);
    expect(JSON.stringify(evaluationReports(record))).toContain(MARKER);
    expect(JSON.stringify(flownPackage(record))).toContain(MARKER);
    const fake = fakeAnthropic({ consolidator: [{ status: 500 }] });
    await writeConsolidation(servicesWith(fake, texts), flight.job);
    const calls = consolidatorCalls(await store().flight(pilotId, flight.flightId));
    return { ...flight, fake, calls, record };
  };

  const part = (e: ConsolidatorEvent, artifact: string) =>
    contextPartsOf(e).find((p) => p.artifact === artifact)?.content;

  test("exactly the required parts are present, in the contract's order, each its permitted fields only: the package by its allowlist, the bundle unchanged", async () => {
    const { calls, record } = await run();
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "failed"],
      [1, "accepted"],
    ]);
    const [first] = calls;
    if (first === undefined) throw new Error("a Consolidator call was expected");
    expect(contextPartsOf(first).map((p) => p.artifact)).toEqual(
      CONSOLIDATOR_INPUT_CONTRACT.required.map((r) => r.artifact),
    );
    const prompt = String(part(first, "role-contract"));
    expect(prompt).toMatch(/^## Part 2\. /);
    expect(prompt).not.toMatch(/^## Part [13]\. /m);
    const force = String(part(first, "force-words"));
    expect(force).toMatch(/^## Part 1\. /);
    expect(force).not.toMatch(/^## Part [2-9]\. /m);
    const policy = String(part(first, "collins-grounding-policy"));
    expect(policy).toMatch(/^## Part 1\. [\s\S]*\n## Part 3\. [\s\S]*\n## Part 4\. /);
    expect(policy).not.toMatch(/^## Part [25]\. /m);
    const allowed = CONSOLIDATOR_INPUT_CONTRACT.required.find((r) => r.artifact === "flight-package")?.fields;
    expect(Object.keys(z.record(z.string(), z.unknown()).parse(part(first, "flight-package")))).toEqual(allowed);
    const bundle = record.find((e) => e.step === "bundle");
    expect(contextPartsOf(first).find((p) => p.artifact === "collins-evidence-bundle")).toEqual({
      artifact: "collins-evidence-bundle",
      version: bundle === undefined ? null : keyOf(bundle),
      content: bundle?.data,
    });
    expect(part(first, "consolidator-output-schema")).toEqual(z.toJSONSchema(ConsolidatorOutput));
    const end = record.find((e) => e.step === "end flight");
    expect(contextPartsOf(first).find((p) => p.artifact === "flight-transcript")?.version).toBe(
      end === undefined ? null : keyOf(end),
    );
    expect(first.data.stamp.producedWith).toMatchObject(
      Object.fromEntries(contextPartsOf(first).map((p) => [p.artifact, p.version])),
    );
    expect(calls[1]?.data.context).toEqual(first.data.context);
  });

  test("a marker planted in every input the contract forbids — the Evaluation Report, the package's Evaluation Contract, strategic structure, perturbations and Interaction Requirements, the Runtime's contexts, private reasons and Moves, a turn refused on its Move, the brief, the Gate's report, the rejected package, the Designer's record, the Session Analyzer's output, the Constitution's texts, and other flights' records — appears nowhere in any request or recorded context", async () => {
    const { fake, calls } = await run();
    expect(consolidatorRequests(fake)).toHaveLength(2);
    const sent = JSON.stringify([
      ...consolidatorRequests(fake).map((r) => r.body),
      ...calls.map((c) => c.data.context),
    ]);
    for (const planted of PLANTED) expect(sent).not.toContain(planted);
  });

  test("the transcript holds the delivered turns and the pilot's replies in order, up to end flight", async () => {
    const { calls } = await run();
    const [first] = calls;
    if (first === undefined) throw new Error("a Consolidator call was expected");
    const transcript = JSON.stringify(part(first, "flight-transcript"));
    const order = [turn(1).message, "First reply.", turn(2).message, "Second reply.", turn(3).message].map((t) =>
      transcript.indexOf(JSON.stringify(t).slice(1, -1)),
    );
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(transcript).toContain('"event":"end flight"');
  });

  test("a marker planted in an accepted Consolidator Output appears in neither the Evaluator's debrief context nor the Session Analyzer's context", async () => {
    const CONSOLIDATION_MARKER = "PLANTED-CONSOLIDATION-MARKER";
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    const marked: ScriptedReply = {
      report: (o) => ({
        ...o,
        concept: { ...z.record(z.string(), z.unknown()).parse(o.concept), meaning: CONSOLIDATION_MARKER },
      }),
    };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [marked] })), job);
    expect(JSON.stringify(await consolidationOf(store(), pilotId))).toContain(CONSOLIDATION_MARKER);
    const fake = fakeAnthropic();
    await writeDebrief(servicesWith(fake), debrief);
    await analyzeSession(servicesWith(fake), { flightId, retry: 0 });
    const record = await store().flight(pilotId, flightId);
    const judged = record.filter((e) => e.step === "evaluator" || e.step === "session analyzer");
    expect(judged.map((e) => e.step).sort()).toEqual(["evaluator", "session analyzer"]);
    expect(fake.requests.map((r) => r.role).sort()).toEqual(["evaluator", "session analyzer"]);
    const sent = JSON.stringify([
      ...fake.requests.map((r) => r.body),
      ...judged.map((e) => ("context" in e.data ? e.data.context : null)),
    ]);
    expect(sent).not.toContain(CONSOLIDATION_MARKER);
  });
});

describe("code records each pilot quote the consolidation and the debrief both cite, once both exist, and the sweep owes it (#121's forks; MVP §5, row 6a; MVP §9, §11)", () => {
  const sharedQuotesOf = (record: FlightRecord) => record.filter((e) => e.step === "shared quotes");
  // fake-anthropic.ts
  const FIRST_PILOT_QUOTE = "What changed in the last two y";

  test("with the consolidation accepted first and the debrief second, *shared quotes* is written once, holding each pilot quote both cite with the appearances' indexes and the judgments' IDs", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    expect(sharedQuotesOf(await store().flight(pilotId, flightId))).toEqual([]);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    const [written, ...more] = sharedQuotesOf(await store().flight(pilotId, flightId));
    expect(more).toEqual([]);
    expect(written).toMatchObject({
      attempt: "",
      retry: 0,
      turnIndex: 0,
      data: { shared: [{ quote: FIRST_PILOT_QUOTE, appearanceIndexes: [0], judgmentIds: ["j1", "j2"] }] },
    });
  });

  test("with the debrief accepted first and the consolidation second, *shared quotes* is written once; a re-run of either job adds nothing", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    expect(sharedQuotesOf(await store().flight(pilotId, flightId))).toEqual([]);
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    const record = await store().flight(pilotId, flightId);
    expect(sharedQuotesOf(record).map((e) => e.data)).toMatchObject([
      { shared: [{ quote: FIRST_PILOT_QUOTE, appearanceIndexes: [0], judgmentIds: ["j1", "j2"] }] },
    ]);
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    expect(await store().flight(pilotId, flightId)).toEqual(record);
  });

  test("where the two cite no pilot quote in common, *shared quotes* is still written, with an empty list", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    const otherSpan: ScriptedReply = {
      report: (o) => ({
        ...o,
        appearances: [
          {
            kind: "followed",
            part: "its mechanism",
            statement: "Your question reads as close to the concept's mechanism.",
            evidence: [{ from: "pilot", quote: "changed in the last two years" }],
          },
        ],
      }),
    };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [otherSpan] })), job);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    expect(sharedQuotesOf(await store().flight(pilotId, flightId)).map((e) => e.data.shared)).toEqual([[]]);
  });

  test("with either output missing, nothing is written: the consolidation alone, the debrief alone, or a debrief beside a consolidation refused on every try", async () => {
    const alone = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), alone.job);
    expect(sharedQuotesOf(await store().flight(alone.pilotId, alone.flightId))).toEqual([]);
    const debriefAlone = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic()), debriefAlone.debrief);
    expect(sharedQuotesOf(await store().flight(debriefAlone.pilotId, debriefAlone.flightId))).toEqual([]);
    const refusedEveryTry = await flownAndEnded();
    const refused: ScriptedReply = { text: JSON.stringify({ concept: "PLANTED-REFUSED-OUTPUT" }) };
    await writeConsolidation(
      servicesWith(fakeAnthropic({ consolidator: [refused, refused, refused] })),
      refusedEveryTry.job,
    );
    await writeDebrief(servicesWith(fakeAnthropic()), refusedEveryTry.debrief);
    const record = await store().flight(refusedEveryTry.pilotId, refusedEveryTry.flightId);
    expect(consolidatorCalls(record).map((c) => c.data.outcome)).toEqual(["refused", "refused", "refused"]);
    expect(sharedQuotesOf(record)).toEqual([]);
  });

  const swept = async (fake: FakeAnthropic, ...pilotIds: string[]) => {
    await sweep(
      { ...servicesWith(fake), queue: jobQueue(queue()), pilots: { pilotIds: () => Promise.resolve(pilotIds) } },
      () => undefined,
    );
  };

  test("a flight whose *shared quotes* was lost in a crash owes it: the sweep queues the consolidation job, whose re-run writes it and calls no model, and the next sweep queues nothing", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    const crashesBeforeSharedQuotes = {
      ...store(),
      append: async (event: FlightEvent) => {
        if (event.step === "shared quotes") throw new Error("planted crash");
        return store().append(event);
      },
    };
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    await expect(
      writeDebrief({ ...servicesWith(fakeAnthropic()), store: crashesBeforeSharedQuotes }, debrief),
    ).rejects.toThrow("planted crash");
    expect(sharedQuotesOf(await store().flight(pilotId, flightId))).toEqual([]);
    await swept(fakeAnthropic(), pilotId);
    const [owed, ...more] = await queued("consolidation", flightId);
    expect(more).toEqual([]);
    expect(owed).toEqual({ flightId, retry: 0 });
    if (owed === undefined) throw new Error("the sweep queues the consolidation job");
    const fake = fakeAnthropic();
    await writeConsolidation(servicesWith(fake), owed);
    expect(fake.requests).toEqual([]);
    expect(sharedQuotesOf(await store().flight(pilotId, flightId))).toHaveLength(1);
    await swept(fakeAnthropic(), pilotId);
    expect(await queued("consolidation", flightId)).toEqual([]);
  });

  test("the sweep queues no consolidation job for a flight that owes no *shared quotes*: one without an accepted Consolidator output, or without an accepted Evaluator output", async () => {
    const debriefOnly = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic()), debriefOnly.debrief);
    const consolidationOnly = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), consolidationOnly.job);
    await swept(fakeAnthropic(), debriefOnly.pilotId, consolidationOnly.pilotId);
    expect(await queued("consolidation", debriefOnly.flightId)).toEqual([]);
    expect(await queued("consolidation", consolidationOnly.flightId)).toEqual([]);
  });
});

describe("the sweep reads a flight that can never get *shared quotes* as owing nothing, and loads no record for it whole (MVP §11, *The Run Harness*; MVP §9)", () => {
  const notJson: ScriptedReply = { text: "not a consolidation" };
  test.each([
    ["a consolidation that stands cannot", { consolidator: [{ status: 400 }] }],
    ["a consolidation refused on every try", { consolidator: [notJson, notJson, notJson] }],
    [
      "a consolidation the pilot moved on from before an output was accepted",
      { consolidator: [notJson, notJson, notJson], movedOn: true },
    ],
  ] as const)(
    "%s, its Session Analyzer work done: the sweep queues nothing, counts no flight and loads no record whole",
    async (_, { consolidator, movedOn = false }: { consolidator: readonly ScriptedReply[]; movedOn?: boolean }) => {
      const { pilotId, flightId, job, debrief } = await flownAndEnded();
      await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [...consolidator] })), job);
      if (movedOn) expect((await closeConsolidation(pilotActs(), pilotId)).ok).toBe(true);
      await analyzeSession(servicesWith(fakeAnthropic()), { flightId, retry: 0 });
      await writeDebrief(servicesWith(fakeAnthropic()), debrief);
      const steps = (await store().flight(pilotId, flightId)).map((e) => e.step);
      expect(steps).toEqual(
        expect.arrayContaining(["session evidence package", "dropped declarations", "undeclared-help comparison"]),
      );
      expect(steps).not.toContain("shared quotes");
      const loaded: string[] = [];
      const counting = {
        ...store(),
        flight: (p: string, f: string, chosen?: readonly Step[]) => {
          if (chosen === undefined) loaded.push(f);
          return store().flight(p, f, chosen);
        },
      };
      const lines: string[] = [];
      await sweep(
        {
          ...servicesWith(fakeAnthropic()),
          store: counting,
          queue: jobQueue(queue()),
          pilots: { pilotIds: () => Promise.resolve([pilotId]) },
        },
        (line) => lines.push(line),
      );
      expect(loaded).toEqual([]);
      const SweepLine = z.object({ event: z.literal("sweep"), flights: z.number(), due: z.number() });
      expect(lines.map((l) => SweepLine.parse(JSON.parse(l)))).toEqual([{ event: "sweep", flights: 0, due: 0 }]);
      expect(await queued("consolidation", flightId)).toEqual([]);
    },
  );

  test("a debrief that stands cannot, beside an accepted consolidation: the sweep queues no consolidation job and loads no record whole", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    await analyzeSession(servicesWith(fakeAnthropic()), { flightId, retry: 0 });
    await writeDebrief(servicesWith(fakeAnthropic({ evaluator: [{ status: 400 }] })), debrief);
    expect((await debriefOf(store(), pilotId))?.stands).toBe("cannot");
    const loaded: string[] = [];
    const counting = {
      ...store(),
      flight: (p: string, f: string, chosen?: readonly Step[]) => {
        if (chosen === undefined) loaded.push(f);
        return store().flight(p, f, chosen);
      },
    };
    await sweep(
      {
        ...servicesWith(fakeAnthropic()),
        store: counting,
        queue: jobQueue(queue()),
        pilots: { pilotIds: () => Promise.resolve([pilotId]) },
      },
      () => undefined,
    );
    expect(loaded).toEqual([]);
    expect(await queued("consolidation", flightId)).toEqual([]);
  });
});

describe("whether a flight owes *shared quotes* is read from OWES_SHARED_QUOTES_STEPS alone, so the sweep's read of those steps answers as the whole record does (MVP §11, *The Run Harness*; MVP §9)", () => {
  test("a flight that owes it, one that holds it, one with no accepted report, and one closed before its consolidation was accepted each answer the same from those steps as from the whole record", async () => {
    const crashesBeforeSharedQuotes = {
      ...store(),
      append: async (event: FlightEvent) => {
        if (event.step === "shared quotes") throw new Error("planted crash");
        return store().append(event);
      },
    };
    const owes = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), owes.job);
    await expect(
      writeDebrief({ ...servicesWith(fakeAnthropic()), store: crashesBeforeSharedQuotes }, owes.debrief),
    ).rejects.toThrow("planted crash");
    const holds = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), holds.job);
    await writeDebrief(servicesWith(fakeAnthropic()), holds.debrief);
    const noReport = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), noReport.job);
    const closedFirst = await flownAndEnded();
    await writeDebrief(servicesWith(fakeAnthropic()), closedFirst.debrief);
    const notJson: ScriptedReply = { text: "not a consolidation" };
    await writeConsolidation(
      servicesWith(fakeAnthropic({ consolidator: [notJson, notJson, notJson] })),
      closedFirst.job,
    );
    expect((await tryAgainConsolidation(pilotActs(), closedFirst.pilotId)).ok).toBe(true);
    const closesWhileTheCallRuns = {
      ...store(),
      append: async (event: FlightEvent) => {
        if (event.step === "consolidator")
          expect((await closeConsolidation(pilotActs(), closedFirst.pilotId)).ok).toBe(true);
        return store().append(event);
      },
    };
    await writeConsolidation(
      { ...servicesWith(fakeAnthropic()), store: closesWhileTheCallRuns },
      {
        flightId: closedFirst.flightId,
        retry: 3,
      },
    );
    const steps: readonly string[] = OWES_SHARED_QUOTES_STEPS;
    const records = await Promise.all(
      [owes, holds, noReport, closedFirst].map((f) => store().flight(f.pilotId, f.flightId)),
    );
    const [, , , closed] = records;
    expect(closed?.findLastIndex((e) => e.step === "consolidator" && e.data.outcome === "accepted")).toBeGreaterThan(
      closed?.findIndex((e) => e.step === "consolidation closed") ?? Infinity,
    );
    expect(records.map(owesSharedQuotes)).toEqual([true, false, false, false]);
    expect(records.map((r) => owesSharedQuotes(r.filter((e) => steps.includes(e.step))))).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });
});

describe("the sweep reads the light steps of every flight first, and a flight's Consolidator and Evaluator calls, for that flight only, only where it might owe *shared quotes*; it reads no flight twice (MVP §11, *The Run Harness*; MVP §9)", () => {
  const reading = () => {
    const reads: (readonly Step[] | undefined)[] = [];
    const flightReads: [string, readonly Step[] | undefined][] = [];
    const counting: FlightRecordStore = {
      ...store(),
      pilotFlights: (p: string, steps?: readonly Step[]) => {
        reads.push(steps);
        return store().pilotFlights(p, steps);
      },
      flight: (p: string, f: string, steps?: readonly Step[]) => {
        flightReads.push([f, steps]);
        return store().flight(p, f, steps);
      },
    };
    return { reads, flightReads, counting };
  };

  const sweptWith = async (counting: FlightRecordStore, pilotId: string, fake = fakeAnthropic()) => {
    await sweep(
      {
        ...servicesWith(fake),
        store: counting,
        queue: jobQueue(queue()),
        pilots: { pilotIds: () => Promise.resolve([pilotId]) },
      },
      () => undefined,
    );
  };

  const CALLS: readonly Step[] = ["consolidator", "evaluator"];

  const crashesBeforeSharedQuotes = () => ({
    ...store(),
    append: async (event: FlightEvent) => {
      if (event.step === "shared quotes") throw new Error("planted crash");
      return store().append(event);
    },
  });

  test("a flight that owes nothing is read for its light steps only: one read, holding no Consolidator or Evaluator call, and no flight read", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    await analyzeSession(servicesWith(fakeAnthropic()), { flightId, retry: 0 });
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    expect((await store().flight(pilotId, flightId)).some((e) => e.step === "shared quotes")).toBe(true);
    const { reads, flightReads, counting } = reading();
    await sweptWith(counting, pilotId);
    expect(reads).toHaveLength(1);
    expect(reads[0]).toBeDefined();
    expect(reads[0]?.filter((step) => CALLS.includes(step))).toEqual([]);
    expect(flightReads).toEqual([]);
  });

  test("a flight that owes *shared quotes* has its Consolidator and Evaluator calls read once, for that flight alone, after the light steps, and no record loaded whole; the sweep queues its consolidation job", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    await analyzeSession(servicesWith(fakeAnthropic()), { flightId, retry: 0 });
    await expect(
      writeDebrief({ ...servicesWith(fakeAnthropic()), store: crashesBeforeSharedQuotes() }, debrief),
    ).rejects.toThrow("planted crash");
    const { reads, flightReads, counting } = reading();
    await sweptWith(counting, pilotId);
    expect(reads).toHaveLength(1);
    expect(reads[0]?.filter((step) => CALLS.includes(step))).toEqual([]);
    expect(flightReads).toEqual([[flightId, expect.arrayContaining([...CALLS])]]);
    expect(await queued("consolidation", flightId)).toEqual([{ flightId, retry: 0 }]);
  });

  test("of a pilot's two ended flights, one holding *shared quotes* and one owing it, only the second has its calls read", async () => {
    const holds = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), holds.job);
    await analyzeSession(servicesWith(fakeAnthropic()), { flightId: holds.flightId, retry: 0 });
    await writeDebrief(servicesWith(fakeAnthropic()), holds.debrief);
    expect((await closeConsolidation(pilotActs(), holds.pilotId)).ok).toBe(true);
    expect((await recordDebriefShown(pilotActs(), holds.pilotId)).ok).toBe(true);
    expect((await closeDebrief(pilotActs(), holds.pilotId)).ok).toBe(true);
    const owes = await flownAndEnded(holds.pilotId);
    await writeConsolidation(servicesWith(fakeAnthropic()), owes.job);
    await analyzeSession(servicesWith(fakeAnthropic()), { flightId: owes.flightId, retry: 0 });
    await expect(
      writeDebrief({ ...servicesWith(fakeAnthropic()), store: crashesBeforeSharedQuotes() }, owes.debrief),
    ).rejects.toThrow("planted crash");
    const { reads, flightReads, counting } = reading();
    await sweptWith(counting, holds.pilotId);
    expect(reads).toHaveLength(1);
    expect(flightReads).toEqual([[owes.flightId, expect.arrayContaining([...CALLS])]]);
    expect(await queued("consolidation", owes.flightId)).toEqual([{ flightId: owes.flightId, retry: 0 }]);
  });

  test("a flight whose Session Analyzer work stands failed for good, and which might owe *shared quotes*, is read once, whole, and its calls are not read apart", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    const cutOff: ScriptedReply = { text: '{"declaredScaffolds": [', stopReason: "max_tokens" };
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    await analyzeSession(servicesWith(fakeAnthropic({ "session analyzer": [cutOff, cutOff, cutOff] })), {
      flightId,
      retry: 0,
    });
    await expect(
      writeDebrief({ ...servicesWith(fakeAnthropic()), store: crashesBeforeSharedQuotes() }, debrief),
    ).rejects.toThrow("planted crash");
    const { reads, flightReads, counting } = reading();
    await sweptWith(counting, pilotId);
    expect(reads).toHaveLength(1);
    expect(flightReads).toEqual([[flightId, undefined]]);
    expect(await queued("consolidation", flightId)).toEqual([{ flightId, retry: 0 }]);
  });
});

describe("the consolidation's checks refuse an output before the pilot sees any of it, keep it whole with its reasons, and retry; the pilot sees only an output that passed (CO-03, CO-06 to CO-09, CO-12; CG-12; MVP §11, *The Run Harness*)", () => {
  type Change = (output: ConsolidatorOutput) => object;

  async function refusedThenAccepted(change: Change, rule: string, flight?: Flown) {
    const { pilotId, flightId, job } = flight ?? (await flownAndEnded());
    const scripted: ScriptedReply = { report: (o) => change(ConsolidatorOutput.parse(o)) };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [scripted] })), job);
    const calls = consolidatorCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([
      [0, "refused"],
      [1, "accepted"],
    ]);
    expect(calls[0]?.data.reasons).toEqual([expect.stringMatching(new RegExp(`^${rule}: `))]);
    const shown = await consolidationOf(store(), pilotId);
    expect(shown).toMatchObject({ stands: "shown" });
    return { refused: calls[0]?.data.output, shown };
  }

  async function refusedThenShown(change: Change, rule: string, planted: string, flight?: Flown): Promise<void> {
    const { refused, shown } = await refusedThenAccepted(change, rule, flight);
    expect(JSON.stringify(refused)).toContain(planted);
    expect(JSON.stringify(shown)).not.toContain(planted);
  }

  const PLANTED = "PLANTED-CHECKED-OUTPUT";

  test("an entry the bundle does not hold, in the concept, is refused (CO-03; CG-12)", async () => {
    await refusedThenShown(
      (o) => ({ ...o, concept: { ...o.concept, restsOn: [{ nodeId: PLANTED, section: "position 1" }] } }),
      "CO-03",
      PLANTED,
    );
  });

  test("a section the bundle's entry does not hold, in a contrast, is refused (CO-09; CG-12)", async () => {
    await refusedThenShown(
      (o) => ({
        ...o,
        contrasts: [
          {
            conceptNamed: "Another concept",
            statement: "It differs from the flight's concept.",
            restsOn: [{ nodeId: o.concept.restsOn[0]?.nodeId, section: PLANTED }],
          },
        ],
      }),
      "CO-09",
      PLANTED,
    );
  });

  const said = async ({ pilotId, flightId }: Flown, from: "pilot" | "runtime") =>
    flightTranscript(await store().flight(pilotId, flightId)).flatMap((e) =>
      "from" in e && e.from === from && !("replaced" in e) ? [e.text] : [],
    );

  const withQuote = (o: ConsolidatorOutput, from: Evidence["from"], quote: string) => ({
    ...o,
    appearances: [
      ...o.appearances,
      { kind: "passed by", part: "its mechanism", statement: "The conversation held it.", evidence: [{ from, quote }] },
    ],
  });

  test("a quote that occurs nowhere in its source is refused (CO-06)", async () => {
    await refusedThenShown((o) => withQuote(o, "runtime", PLANTED), "CO-06", PLANTED);
  });

  test.each([
    ["pilot", "a space", " ", "CO-06"],
    ["runtime", "a newline with a tab", "\n\t", "CO-06"],
    ["flight-package", "a non-breaking space", "\u00a0", "CO-07"],
  ] as const)("a %s quote that is only %s is refused (CO-06, CO-07; #150)", async (from, _name, blank, rule) => {
    await refusedThenAccepted((o) => withQuote(o, from, blank), rule);
  });

  test("a runtime quote from a Runtime turn refused after its words reached the pilot is accepted, as EV-03 accepts it (CO-06; MVP §11)", async () => {
    const REPLACED = "PLANTED-REPLACED-RUNTIME-WORDS reached the pilot before the turn was refused.";
    const refused = JSON.stringify({ ...turn(1), message: REPLACED, extra: "not in the schema" });
    const { pilotId, flightId, job } = await flownAndEnded(newPilot(), { runtime: [{ text: refused }] });
    expect(flightTranscript(await store().flight(pilotId, flightId))).toContainEqual(
      expect.objectContaining({ from: "runtime", text: REPLACED, replaced: true }),
    );
    const quoted: ScriptedReply = {
      report: (o) => withQuote(ConsolidatorOutput.parse(o), "runtime", REPLACED.slice(0, 40)),
    };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [quoted] })), job);
    const calls = consolidatorCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome, c.data.reasons])).toEqual([[0, "accepted", undefined]]);
  });

  test("a pilot quote outside the pilot's messages is refused, though the words were said in a Runtime turn (CO-06)", async () => {
    const flight = await flownAndEnded();
    const [runtime] = await said(flight, "runtime");
    if (runtime === undefined) throw new Error("the flight holds no delivered Runtime turn");
    const quote = runtime.slice(0, 40);
    await refusedThenShown((o) => withQuote(o, "pilot", quote), "CO-06", quote, flight);
  });

  test("a pilot quote that runs across two of the pilot's messages is refused: each quote sits in one message (CO-06)", async () => {
    const flight = await flownAndEnded(newPilot(), {
      messages: ["The first reply ends here.", "Second reply starts here."],
    });
    const quote = "ends here. Second reply";
    await refusedThenShown((o) => withQuote(o, "pilot", quote), "CO-06", quote, flight);
  });

  const FORBIDDEN_QUOTE = "PLANTED-FORBIDDEN-FIELD-QUOTE";
  // consolidator-input-contract.ts, `forbidden`
  const inStrategicStructure = designerTurnTexts((p) => {
    const pkg = DesignerPackageContent.parse(p);
    return {
      ...p,
      strategicStructure: {
        ...pkg.strategicStructure,
        intended: `${pkg.strategicStructure.intended} ${FORBIDDEN_QUOTE}`,
      },
    };
  });

  test("a package quote from a field the Role Input Contract forbids is refused, though the text occurs in the flown package (CO-07)", async () => {
    const flight = await flownAndEnded(newPilot(), {
      designer: [{ text: inStrategicStructure.first }],
      designerTwo: [{ text: inStrategicStructure.second }],
    });
    expect(JSON.stringify(flownPackage(await store().flight(flight.pilotId, flight.flightId)))).toContain(
      FORBIDDEN_QUOTE,
    );
    await refusedThenShown((o) => withQuote(o, "flight-package", FORBIDDEN_QUOTE), "CO-07", FORBIDDEN_QUOTE, flight);
  });

  test("a package quote from a field the Consolidator was given passes, a fact a question would have opened (CO-07)", async () => {
    const { pilotId, flightId, job } = await flownAndEnded();
    const fact = flownPackage(await store().flight(pilotId, flightId))?.scenarioWorld.facts.find(
      (f) => f.status === "revealable",
    )?.statement;
    if (fact === undefined) throw new Error("the flown package holds no fact");
    const quote = fact.slice(0, 40);
    const scripted: ScriptedReply = {
      report: (o) => withQuote(ConsolidatorOutput.parse(o), "flight-package", quote),
    };
    await writeConsolidation(servicesWith(fakeAnthropic({ consolidator: [scripted] })), job);
    const calls = consolidatorCalls(await store().flight(pilotId, flightId));
    expect(calls.map((c) => [c.retry, c.data.outcome])).toEqual([[0, "accepted"]]);
  });

  test("modelledOn missing where the scene names a case is refused (CO-08)", async () => {
    const flight = await flownAndEnded(newPilot(), { designer: [modelledOnACase] });
    await refusedThenShown(
      ({ modelledOn: _dropped, ...o }) => ({ ...o, concept: { ...o.concept, meaning: PLANTED } }),
      "CO-08",
      PLANTED,
      flight,
    );
  });

  test("modelledOn present where the scene names no case is refused (CO-08)", async () => {
    await refusedThenShown(
      (o) => ({ ...o, modelledOn: { statement: PLANTED, restsOn: o.concept.restsOn } }),
      "CO-08",
      PLANTED,
    );
  });

  test("modelledOn that does not rest on each case the scene names is refused (CO-08)", async () => {
    const flight = await flownAndEnded(newPilot(), { designer: [modelledOnACase] });
    await refusedThenShown(
      (o) => ({ ...o, modelledOn: { statement: PLANTED, restsOn: o.concept.restsOn } }),
      "CO-08",
      PLANTED,
      flight,
    );
  });

  test("an ID the package defines, in text the pilot reads, is refused (CO-12)", async () => {
    const flight = await flownAndEnded();
    const factId = flownPackage(await store().flight(flight.pilotId, flight.flightId))?.scenarioWorld.facts[0]?.id;
    if (factId === undefined) throw new Error("the flown package holds no fact");
    const statement = `${PLANTED}: the client named it in ${factId}.`;
    await refusedThenShown(
      (o) => ({ ...o, appearances: o.appearances.map((a) => ({ ...a, statement })) }),
      "CO-12",
      PLANTED,
      flight,
    );
  });

  test("an ID the bundle defines or a rule's ID, in text the pilot reads, is refused (CO-12)", async () => {
    await refusedThenShown(
      (o) => ({
        ...o,
        concept: { ...o.concept, meaning: `${PLANTED}, as ${o.concept.restsOn[0]?.nodeId ?? ""} and CO-05 hold.` },
      }),
      "CO-12",
      PLANTED,
    );
  });
});

describe("no note reaches the pilot's consolidation or debrief (#181; MVP §1, §8)", () => {
  const PLANTED = "PLANTED-NOTE: the consolidation named the concept too early.";

  test("notes on the flight, on its Consolidator call and on its Evaluator call leave both screens as they were, shown and after the pilot moved on", async () => {
    const { pilotId, flightId, job, debrief } = await flownAndEnded();
    await writeConsolidation(servicesWith(fakeAnthropic()), job);
    await writeDebrief(servicesWith(fakeAnthropic()), debrief);
    const reading = backOfficeReading({
      store: store(),
      shownPilots: () => Promise.resolve(new Map()),
      clockAndIds,
      texts: loadAuthoredTexts(),
      models: loadModels(),
    });
    const screens = async () => ({
      consolidation: await consolidationScreenOf(store(), pilotId),
      debrief: await debriefOf(store(), pilotId),
    });
    const noted = async () => {
      const record = await store().flight(pilotId, flightId);
      const places: NewNoteOn[] = [
        { kind: "the flight" },
        ...record
          .filter((e) => e.step === "consolidator" || e.step === "evaluator")
          .map((e) => ({ kind: "a step" as const, step: keyOf(e) })),
      ];
      for (const on of places)
        expect(
          (await reading.addNote(flightId, { writtenBy: "Roi", text: PLANTED, on }, { openAnyway: true })).kind,
        ).toBe("written");
    };
    const shown = await screens();
    expect(shown).toMatchObject({ consolidation: { stands: "shown" }, debrief: { stands: "shown" } });
    await noted();
    expect(await screens()).toEqual(shown);
    expect((await closeConsolidation(pilotActs(), pilotId)).ok).toBe(true);
    const movedOn = await screens();
    await noted();
    const after = await screens();
    expect(after).toEqual(movedOn);
    expect(JSON.stringify(after)).not.toContain(PLANTED);
  });
});
