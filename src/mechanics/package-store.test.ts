import { beforeEach, describe, expect, test } from "vitest";
import type { FlightLanguage } from "@/authored/flight-languages";
import type { FlightRecord } from "@/authored/flight-record.schema";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { askForFlight } from "./ask-for-flight";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import { backOfficeReading } from "./back-office-reading";
import type { ClockAndIds } from "./clock-and-ids";
import { loadCollins, type Collins } from "./collins";
import { beginConversation, sendPilotMessage } from "./conversation";
import { migratedTestDatabase } from "./database/test-database";
import { closeDebrief, recordDebriefShown, writeDebrief } from "./debrief";
import { closeConsolidation, writeConsolidation } from "./consolidation";
import { endFlight } from "./end-flight";
import { designerTurnTexts, fakeAnthropic, type FakeAnthropic, type Script } from "./fake-anthropic";
import { flightRecordStore } from "./flight-record-store";
import { eventsOf, flightHistory, flownPackage, standingPreparation } from "./flight-record-views";
import type { JobData, JobName, JobQueue } from "./jobs";
import { loadModels, type Models } from "./models";
import { neededBy, nextFlight, preparationStands, readyLanguage } from "./package-store";
import { practiceSelectionPolicy } from "./practice-selection-policy";
import { editedTexts, flownBy } from "./preparation-test-kit";
import { packageAttempt, preparationFailed, prepareFlight, prepareNextFlight } from "./prepare-flight";
import { runtimeTurn, type TurnSink } from "./runtime-turn";
import { SCREEN_STEPS, screenState } from "./screen-state";
import { selectPractice, strategyOf } from "./select-practice";
import { sweep } from "./sweep";

const database = migratedTestDatabase();
const collins = loadCollins();
const TEXTS = loadAuthoredTexts();
const store = () => flightRecordStore(database().application);

beforeEach(() => database().emptyFlightRecord());

let ids = 0;
let milliseconds = 0;
const clockAndIds: ClockAndIds = {
  now: () => new Date(Date.UTC(2027, 0, 2, 9, 0, 0, ++milliseconds)).toISOString(),
  newId: () => `a5000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
};
let pilots = 0;
const newPilot = () => `b5000000-0000-4000-8000-${String(++pilots).padStart(12, "0")}`;

const AIM = "PC §9.4 Investigation";
const FIRST: PracticeBrief = selectPractice(collins, strategyOf(TEXTS), [], "one-need");
const need = (minimumStructuralDifferences: number, change: Partial<PracticeBrief> = {}): PracticeBrief => ({
  ...FIRST,
  aim: AIM,
  patternsToAvoid: { industries: [], organizationalForms: [] },
  scenarioVariationConstraints: { ...FIRST.scenarioVariationConstraints, minimumStructuralDifferences },
  ...change,
});

const silent: TurnSink = { voice: () => undefined, words: () => undefined, restart: () => undefined };

interface World {
  fake: FakeAnthropic;
  texts: AuthoredTexts;
  collins: Collins;
  models: Models;
  needs: PracticeBrief[];
}

function world(script: Script = {}, change: Partial<World> = {}) {
  const held: { name: JobName; data: JobData<JobName> }[] = [];
  const queue: JobQueue = {
    send(name, data) {
      held.push({ name, data });
      return Promise.resolve();
    },
  };
  const w: World = { fake: fakeAnthropic(script), texts: TEXTS, collins, models: loadModels(), needs: [], ...change };
  const real = practiceSelectionPolicy(store(), collins, TEXTS);
  const services = () => ({
    store: store(),
    pool: database().applicationPool,
    policy: { briefFor: async (p: string, seed: string) => w.needs.shift() ?? (await real.briefFor(p, seed)) },
    collins: w.collins,
    clockAndIds,
    client: w.fake.client,
    texts: w.texts,
    models: w.models,
    queue,
  });
  const take = (...names: JobName[]) => {
    const at = held.findIndex((j) => names.includes(j.name));
    return at === -1 ? undefined : held.splice(at, 1)[0];
  };
  const prepare = async () => {
    for (;;) {
      const job = take("prepare-next-flight", "prepare-flight", "package-attempt");
      if (job === undefined) return;
      if (job.name === "prepare-next-flight") await prepareNextFlight(services(), job.data);
      else if (job.name === "prepare-flight") await prepareFlight(services(), job.data);
      else await packageAttempt(services(), job.data);
    }
  };
  const ask = (pilotId: string, language: FlightLanguage = "english") => askForFlight(services(), pilotId, language);
  const fly = async (pilotId: string, flightId: string, message = "What changed?") => {
    expect((await beginConversation(services(), pilotId)).ok).toBe(true);
    await runtimeTurn(services(), pilotId, flightId, 1, silent);
    expect((await sendPilotMessage(services(), pilotId, message)).ok).toBe(true);
    await runtimeTurn(services(), pilotId, flightId, 2, silent);
    expect((await endFlight(services(), pilotId)).ok).toBe(true);
  };
  const leave = async (pilotId: string) => {
    for (const name of ["consolidation", "debrief"] as const) {
      const job = take(name);
      if (job === undefined) throw new Error(`no ${name} job was queued`);
      await (name === "consolidation" ? writeConsolidation : writeDebrief)(services(), job.data);
    }
    expect((await closeConsolidation(services(), pilotId)).ok).toBe(true);
    expect((await recordDebriefShown(services(), pilotId)).ok).toBe(true);
    expect((await closeDebrief(services(), pilotId)).ok).toBe(true);
  };
  const flown = async (pilotId: string, language: FlightLanguage = "english") => {
    const { flightId } = await ask(pilotId, language);
    await prepare();
    await fly(pilotId, flightId);
    await leave(pilotId);
    return flightId;
  };
  const designed = () => w.fake.requests.filter((r) => r.role === "designer turn 1").length;
  const next = async (pilotId: string) => {
    const found = await nextFlight(services(), await store().pilotFlights(pilotId, SCREEN_STEPS));
    if (found === undefined) throw new Error("the pilot has no next flight");
    return found;
  };
  return { w, held, services, take, prepare, ask, fly, leave, flown, designed, next };
}

const recordOf = (pilotId: string, flightId: string) => store().flight(pilotId, flightId);
const chosenFrom = (record: FlightRecord) => eventsOf(record, "preparation chosen").map((e) => e.data.from);

const ANOTHER_ORGANIZATION = {
  name: "Lind & Co",
  industry: "professional services",
  organizationalForm: "professional partnership",
};
const BAD = { text: "not json" };
const another = { text: designerTurnTexts((p) => ({ ...p, organization: ANOTHER_ORGANIZATION })).first };

describe("the next flight is prepared in the background when a flight ends, from that pilot's flights alone (MVP §8; ADR 0003; #165)", () => {
  test("after a flight ends, the pilot's next request in the same language opens with no preparation", async () => {
    const pilotId = newPilot();
    const it = world({ "designer turn 1": [{ text: designerTurnTexts().first }, another] });
    await it.flown(pilotId);
    await it.prepare();
    const waiting = await it.next(pilotId);
    expect(waiting.standing).toMatchObject({ stands: "ready", language: "english" });
    expect(await readyLanguage(it.services(), pilotId)).toBe("english");
    const calls = it.w.fake.requests.length;
    expect(await it.ask(pilotId)).toEqual({ kind: "asked", flightId: waiting.flightId });
    expect(it.held.filter((j) => j.name !== "session-analyzer")).toEqual([]);
    expect(it.w.fake.requests).toHaveLength(calls);
    expect(screenState(await store().pilotFlights(pilotId)).active?.stands).toBe("ready");
    await it.fly(pilotId, waiting.flightId);
  });

  test("a pilot's history and need are the same whatever the package store holds", async () => {
    const pilotId = newPilot();
    const it = world();
    await it.flown(pilotId);
    const policy = practiceSelectionPolicy(store(), collins, TEXTS);
    const before = await policy.briefFor(pilotId, "a-seed");
    for (const aim of ["PC §9.2 Conceptual accuracy", "PC §9.3 Discrimination", AIM] as const)
      await world({}, { needs: [need(0, { aim })] }).flown(newPilot());
    await world({}, { needs: [before] }).ask(newPilot());
    expect(await policy.briefFor(pilotId, "a-seed")).toEqual(before);
  });

  test("the need is written before the package store is read, and a stored package does not change it", async () => {
    await world({}, { needs: [need(0)] }).flown(newPilot());
    const pilotId = newPilot();
    const it = world({}, { needs: [need(0)] });
    const { flightId } = await it.ask(pilotId);
    await it.prepare();
    const record = await recordOf(pilotId, flightId);
    expect(record.map((e) => e.step).slice(0, 3)).toEqual(["request", "practice brief", "preparation chosen"]);
    expect(neededBy(record)?.data).toEqual(need(0));
  });

  test("the job that draws the next need, run twice, draws one; run after the pilot asked again, it draws none", async () => {
    const pilotId = newPilot();
    const it = world();
    const flightId = await it.flown(pilotId);
    await prepareNextFlight(it.services(), { flightId });
    await prepareNextFlight(it.services(), { flightId });
    expect(await store().pilotFlights(pilotId)).toHaveLength(2);
    const quick = newPilot();
    const again = world();
    const first = await again.flown(quick);
    await again.ask(quick);
    await prepareNextFlight(again.services(), { flightId: first });
    expect(await store().pilotFlights(quick)).toHaveLength(2);
  });

  test("a request made while the next flight is prepared waits for that preparation and starts no second", async () => {
    const pilotId = newPilot();
    const it = world({ "designer turn 1": [{ text: designerTurnTexts().first }, another] });
    const last = await it.flown(pilotId);
    await prepareNextFlight(it.services(), { flightId: last });
    const job = it.take("prepare-flight");
    await prepareFlight(it.services(), job?.data);
    const waiting = await it.next(pilotId);
    expect(waiting.standing.stands).toBe("in preparation");
    expect(await readyLanguage(it.services(), pilotId)).toBeUndefined();
    const asked = await it.ask(pilotId);
    expect(asked.flightId).toBe(waiting.flightId);
    it.take("prepare-next-flight");
    expect(it.held.some((j) => j.name === "prepare-flight")).toBe(false);
    expect(screenState(await store().pilotFlights(pilotId)).active?.stands).toBe("preparing");
    await it.prepare();
    expect(it.designed()).toBe(2);
    const record = await recordOf(pilotId, asked.flightId);
    expect(chosenFrom(record)).toEqual(["generation"]);
    expect(record.at(-1)?.step).toBe("package flown");
  });

  test("a request in another language keeps the need, and only the package is made again; the first stays in the package store", async () => {
    const pilotId = newPilot();
    const it = world({ "designer turn 1": [{ text: designerTurnTexts().first }, another, another] });
    await it.flown(pilotId);
    await it.prepare();
    const waiting = await it.next(pilotId);
    const before = await recordOf(pilotId, waiting.flightId);
    const unused = standingPreparation(before);
    const asked = await it.ask(pilotId, "hebrew-feminine");
    expect(asked.flightId).toBe(waiting.flightId);
    await it.prepare();
    const record = await recordOf(pilotId, asked.flightId);
    expect(neededBy(record)).toEqual(neededBy(before));
    expect(eventsOf(record, "preparation opened")[0]?.data.language).toBe("hebrew-feminine");
    expect(standingPreparation(record)).not.toBe(unused);
    expect(record.at(-1)?.step).toBe("package flown");
    const kept = await store().storedPreparations(
      { pilotId, flightId: asked.flightId },
      neededBy(record)?.data ?? need(0),
    );
    expect(kept.map((p) => p[0]?.preparationId)).toContain(unused);
  });

  test("a background preparation still running in the first language, once the pilot asks in another, never decides the flight", async () => {
    const pilotId = newPilot();
    const it = world({ "designer turn 1": [{ text: designerTurnTexts().first }, another, another] });
    const last = await it.flown(pilotId);
    await prepareNextFlight(it.services(), { flightId: last });
    await prepareFlight(it.services(), it.take("prepare-flight")?.data);
    const abandoned = it.take("package-attempt");
    const { flightId } = await it.ask(pilotId, "hebrew-masculine");
    await prepareFlight(it.services(), it.take("prepare-flight")?.data);
    await preparationFailed(it.services(), abandoned?.data);
    await packageAttempt(it.services(), abandoned?.data);
    expect((await recordOf(pilotId, flightId)).some((e) => e.step === "package flown")).toBe(false);
    await it.prepare();
    const record = await recordOf(pilotId, flightId);
    expect(eventsOf(record, "preparation opened")[0]?.data.language).toBe("hebrew-masculine");
    expect(record.at(-1)?.step).toBe("package flown");
  });

  test.each([
    ["approved", [another]],
    ["failed", [BAD, BAD, BAD]],
  ])(
    "a background preparation %s after the pilot asked in another language, and before code met the need again, neither gives the pilot its package nor ends the request",
    async (_how, replies) => {
      const pilotId = newPilot();
      const first = { text: designerTurnTexts().first };
      const it = world({ "designer turn 1": [first, ...replies, another] });
      const last = await it.flown(pilotId);
      await prepareNextFlight(it.services(), { flightId: last });
      await prepareFlight(it.services(), it.take("prepare-flight")?.data);
      const attempt = it.take("package-attempt");
      const { flightId } = await it.ask(pilotId, "hebrew-feminine");
      await packageAttempt(it.services(), attempt?.data);
      expect(screenState(await store().pilotFlights(pilotId)).active?.stands).toBe("preparing");
      await it.prepare();
      const record = await recordOf(pilotId, flightId);
      expect(eventsOf(record, "preparation opened")[0]?.data.language).toBe("hebrew-feminine");
      expect(record.at(-1)?.step).toBe("package flown");
    },
  );

  test("a late failure of the job that prepares a flight ends no preparation that another run of it began", async () => {
    const pilotId = newPilot();
    const it = world();
    const { flightId } = await it.ask(pilotId);
    await prepareFlight(it.services(), it.take("prepare-flight")?.data);
    await preparationFailed(it.services(), { flightId });
    await it.prepare();
    expect((await recordOf(pilotId, flightId)).at(-1)?.step).toBe("package flown");
  });

  test("a background preparation that fails shows the pilot nothing, and the next request is prepared as a first one is", async () => {
    const bad = { text: "not json" };
    const pilotId = newPilot();
    const it = world({ "designer turn 1": [{ text: designerTurnTexts().first }, bad, bad, bad, another] });
    await it.flown(pilotId);
    await it.prepare();
    expect(screenState(await store().pilotFlights(pilotId))).toMatchObject({ active: null, noFlight: false });
    expect(await readyLanguage(it.services(), pilotId)).toBeUndefined();
    const { flightId } = await it.ask(pilotId);
    await it.prepare();
    expect((await recordOf(pilotId, flightId)).at(-1)?.step).toBe("package flown");
  });

  test("entry.preparation: a pilot with no flight yet has no package ready in any language (IF-02)", async () => {
    expect(await readyLanguage(world().services(), newPilot())).toBeUndefined();
  });

  test("a package prepared and never opened counts for nothing in the pilot's history (PS-03)", async () => {
    const pilotId = newPilot();
    const it = world({ "designer turn 1": [{ text: designerTurnTexts().first }, another] });
    await it.flown(pilotId);
    const history = async () => flightHistory(await store().pilotFlights(pilotId), pilotId);
    const before = await history();
    await it.prepare();
    expect((await it.next(pilotId)).standing.stands).toBe("ready");
    expect(await history()).toEqual(before);
    await it.ask(pilotId);
    expect(await history()).toEqual(before);
    expect(before).toHaveLength(1);
  });
});

describe("a stored package is used only when it meets the whole need; else one is generated (MVP §8; VP-02, VP-03; ADR 0003; #165)", () => {
  const stocked = async (language: FlightLanguage = "english", brief = need(0)) => {
    const it = world({}, { needs: [brief] });
    const pilotId = newPilot();
    const { flightId } = await it.ask(pilotId, language);
    await it.prepare();
    return { pilotId, flightId, preparationId: standingPreparation(await recordOf(pilotId, flightId)) };
  };
  const askedFor = async (brief: PracticeBrief, language: FlightLanguage = "english", change: Partial<World> = {}) => {
    const it = world({}, { needs: [brief], ...change });
    const pilotId = newPilot();
    const { flightId } = await it.ask(pilotId, language);
    await it.prepare();
    return { it, record: await recordOf(pilotId, flightId) };
  };

  test("a full match is flown with no model call", async () => {
    const { preparationId } = await stocked();
    const { it, record } = await askedFor(need(0));
    expect(it.w.fake.requests).toEqual([]);
    expect(chosenFrom(record)).toEqual(["the package store"]);
    expect(standingPreparation(record)).toBe(preparationId);
    expect(record.at(-1)).toMatchObject({ step: "package flown", data: { packageAttempt: "1" } });
  });

  test("the flight's need and the Practice Brief its package was made for can differ, and both are read from its record", async () => {
    await stocked("english", need(0, { selectionRationale: "the first need" }));
    const { record } = await askedFor(need(0, { selectionRationale: "another need" }));
    expect(eventsOf(record, "practice brief").map((e) => e.data.selectionRationale)).toEqual([
      "another need",
      "the first need",
    ]);
  });

  const otherConcept = Array.from(
    { length: 50 },
    (_, seed) => selectPractice(collins, strategyOf(TEXTS), [], String(seed)).collinsRetrievalDirection.conceptId,
  ).find((id) => id !== FIRST.collinsRetrievalDirection.conceptId);
  const concept = (brief: PracticeBrief): PracticeBrief => ({
    ...brief,
    collinsRetrievalDirection: { ...brief.collinsRetrievalDirection, conceptId: otherConcept ?? "" },
  });

  test.each<[string, PracticeBrief, FlightLanguage]>([
    ["another aim", need(0, { aim: "PC §9.3 Discrimination" }), "english"],
    ["another Collins concept", concept(need(0)), "english"],
    ["another language", need(0), "hebrew-feminine"],
    [
      "an industry to avoid",
      need(0, { patternsToAvoid: { industries: ["food and beverage manufacturing"], organizationalForms: [] } }),
      "english",
    ],
    [
      "an organizational form to avoid",
      need(0, { patternsToAvoid: { industries: [], organizationalForms: ["family-owned business"] } }),
      "english",
    ],
    ["structural differences the Gate never compared", need(1), "english"],
  ])("%s: the stored package is not used, and one is generated", async (_why, brief, language) => {
    await stocked();
    const { it, record } = await askedFor(brief, language);
    expect(chosenFrom(record)).toEqual(["generation"]);
    expect(it.designed()).toBeGreaterThan(0);
  });

  test("where the need asks for structural differences, a package the Gate compared with this pilot's last flown package is used; the same package, for a pilot whose last flown package is another, is not", async () => {
    const pilotId = newPilot();
    const other = newPilot();
    const it = world({}, { needs: [need(0), need(1), need(1)] });
    await it.flown(pilotId);
    await it.prepare();
    const waiting = await it.next(pilotId);
    const compared = standingPreparation(await recordOf(pilotId, waiting.flightId));
    expect(waiting.standing.stands).toBe("ready");
    const shared = world({}, { needs: [need(0), need(1)] });
    const first = await shared.flown(other);
    await shared.prepare();
    expect(chosenFrom(await recordOf(other, first))).toEqual(["the package store"]);
    const next = await shared.next(other);
    const record = await recordOf(other, next.flightId);
    expect(chosenFrom(record)).toEqual(["the package store"]);
    expect(standingPreparation(record)).toBe(compared);

    const elsewhere = newPilot();
    const apart = world({ "designer turn 1": [another] }, { needs: [need(0, { ...AVOID_THE_FIXTURE }), need(1)] });
    await apart.flown(elsewhere);
    await apart.prepare();
    expect(chosenFrom(await recordOf(elsewhere, (await apart.next(elsewhere)).flightId))).toEqual(["generation"]);
  });

  test("no pilot is given a package they have flown", async () => {
    const pilotId = newPilot();
    const it = world({}, { needs: [need(0), need(0), need(0)] });
    const first = await it.flown(pilotId);
    await it.prepare();
    const { flightId } = await it.ask(pilotId);
    await it.prepare();
    const flown = await Promise.all([first, flightId].map((f) => recordOf(pilotId, f)));
    expect(chosenFrom(flown[1] ?? [])).toEqual(["generation"]);
    expect(new Set(flown.map((r) => flownPackage(r)?.id)).size).toBe(2);
  });

  test("two pilots fly the same package; each flight keeps its own record, and no role's context holds the other pilot's flight", async () => {
    const MARKER = "PLANTED-OTHER-PILOT";
    const one = newPilot();
    const two = newPilot();
    const first = world({}, { needs: [need(0)] });
    const a = (await first.ask(one)).flightId;
    await first.prepare();
    await first.fly(one, a, MARKER);
    await first.leave(one);
    const second = world({}, { needs: [need(0)] });
    const b = (await second.ask(two)).flightId;
    await second.prepare();
    await second.fly(two, b, "My own question.");
    await second.leave(two);
    const [ofOne, ofTwo] = await Promise.all([recordOf(one, a), recordOf(two, b)]);
    expect(standingPreparation(ofTwo)).toBe(standingPreparation(ofOne));
    expect(flownPackage(ofTwo)).toEqual(flownPackage(ofOne));
    expect(JSON.stringify(ofOne)).toContain(MARKER);
    const sent = JSON.stringify(second.w.fake.requests);
    expect(new Set(second.w.fake.requests.map((r) => r.role))).toEqual(
      new Set(["runtime", "consolidator", "evaluator"]),
    );
    for (const planted of [MARKER, one, a]) {
      expect(sent).not.toContain(planted);
      expect(JSON.stringify(ofTwo)).not.toContain(planted);
    }
  });

  test("a package prepared for one pilot, who never opened it, is flown by another", async () => {
    const unopened = await stocked();
    const { record } = await askedFor(need(0));
    expect((await recordOf(unopened.pilotId, unopened.flightId)).some((e) => e.step === "scene shown")).toBe(false);
    expect(standingPreparation(record)).toBe(unopened.preparationId);
  });

  test("a flight recorded before the package store stays readable and counts in its pilot's history, and its package is offered to nobody", async () => {
    const pilotId = newPilot();
    const flightId = clockAndIds.newId();
    for (const e of flownBy(pilotId, flightId, () => clockAndIds.now(), "", false))
      expect(await store().append(e)).toMatchObject({ ok: true });
    const record = await recordOf(pilotId, flightId);
    expect(flownPackage(record)).not.toBeNull();
    expect(flightHistory([record], pilotId)).toHaveLength(1);
    const brief = eventsOf(record, "practice brief")[0]?.data;
    if (brief === undefined) throw new Error("the fixture holds no Practice Brief");
    expect(await store().storedPreparations({ pilotId, flightId }, brief)).toEqual([]);
  });
});

const AVOID_THE_FIXTURE: Partial<PracticeBrief> = {
  patternsToAvoid: { industries: ["food and beverage manufacturing"], organizationalForms: [] },
};

describe("a retired package: an authored text that shaped it has a new version (MVP §8; ADR 0003; #165)", () => {
  const bumped = (name: string): AuthoredTexts =>
    editedTexts(TEXTS, { [name]: (t) => t.replace(/^\*\*Version:\*\*\s*[0-9][0-9.]*/m, "**Version:** 99.0") });
  const waiting = async (texts = TEXTS) => {
    const pilotId = newPilot();
    const it = world({}, { needs: [need(0), need(0)], texts });
    await it.flown(pilotId);
    await it.prepare();
    const next = await it.next(pilotId);
    return { it, pilotId, ...next };
  };

  test("a new version of any authored text the Package Designer or the Package Quality Gate received retires it, and so does a new version of the Collins copy", async () => {
    const { pilotId, flightId } = await waiting();
    const record = await recordOf(pilotId, flightId);
    const stands = (texts: AuthoredTexts, copy: Collins = collins) =>
      preparationStands({ texts, collins: copy }, record).stands;
    expect(stands(TEXTS)).toBe("ready");
    for (const name of [
      "force-words.md",
      "flight-language-english.md",
      "scenario-grammar.md",
      "variation-policy.md",
      "collins-grounding-policy.md",
      "package-designer-role-contract.md",
      "package-quality-rubric.md",
      "package-quality-gate-role-contract.md",
      "constitution-texts.md",
    ]) {
      expect(bumped(name).get(name), name).not.toBe(TEXTS.get(name));
      expect(stands(bumped(name)), name).toBe("retired");
    }
    for (const name of ["evaluator-role-contract.md", "runtime-role-contract.md", "flight-language-hebrew-feminine.md"])
      expect(stands(bumped(name)), name).toBe("ready");
    const newer = { ...collins, manifest: { ...collins.manifest, version: collins.manifest.version + 1 } };
    expect(stands(TEXTS, newer)).toBe("retired");
  });

  test("a change of model or effort alone retires nothing", async () => {
    const { it, pilotId } = await waiting();
    const models = loadModels();
    const changed = { ...models["Package Designer"], model: "another-model" };
    it.w.models = { ...models, "Package Designer": changed, "Package Quality Gate": changed };
    expect(await readyLanguage(it.services(), pilotId)).toBe("english");
  });

  test("the sweep has a retired waiting package replaced in the background, for the same need", async () => {
    const { it, pilotId, flightId } = await waiting();
    const before = await recordOf(pilotId, flightId);
    it.w.texts = bumped("package-designer-role-contract.md");
    const swept = () =>
      sweep({ ...it.services(), pilots: { pilotIds: () => Promise.resolve([pilotId]) } }, () => undefined);
    await swept();
    await it.prepare();
    const after = await recordOf(pilotId, flightId);
    expect(standingPreparation(after)).not.toBe(standingPreparation(before));
    expect(neededBy(after)).toEqual(neededBy(before));
    expect(await readyLanguage(it.services(), pilotId)).toBe("english");
    await swept();
    expect(it.held.some((j) => j.name === "prepare-flight")).toBe(false);
  });

  test("a package retired before the pilot asks is not flown: the pilot waits for a new one", async () => {
    const { it, pilotId, flightId } = await waiting();
    const before = await recordOf(pilotId, flightId);
    it.w.texts = bumped("scenario-grammar.md");
    expect(await readyLanguage(it.services(), pilotId)).toBeUndefined();
    expect((await it.ask(pilotId)).flightId).toBe(flightId);
    expect(screenState(await store().pilotFlights(pilotId)).active?.stands).toBe("preparing");
    await it.prepare();
    const after = await recordOf(pilotId, flightId);
    expect(standingPreparation(after)).not.toBe(standingPreparation(before));
    expect(after.at(-1)?.step).toBe("package flown");
  });

  test("a retired package is used for no other need, and is still in the package store", async () => {
    const { pilotId, flightId } = await waiting();
    const other = newPilot();
    const it = world({}, { needs: [need(0)], texts: bumped("package-quality-rubric.md") });
    const asked = await it.ask(other);
    await it.prepare();
    expect(chosenFrom(await recordOf(other, asked.flightId))).toEqual(["generation"]);
    expect(flownPackage(await recordOf(pilotId, flightId))).toBeNull();
    expect(standingPreparation(await recordOf(pilotId, flightId))).toBeDefined();
  });

  test("a flight already begun on a package that is retired goes on with it", async () => {
    const pilotId = newPilot();
    const it = world({}, { needs: [need(0)] });
    const { flightId } = await it.ask(pilotId);
    await it.prepare();
    const pkg = flownPackage(await recordOf(pilotId, flightId));
    expect((await beginConversation(it.services(), pilotId)).ok).toBe(true);
    it.w.texts = bumped("package-designer-role-contract.md");
    await runtimeTurn(it.services(), pilotId, flightId, 1, silent);
    expect((await sendPilotMessage(it.services(), pilotId, "Go on.")).ok).toBe(true);
    expect(flownPackage(await recordOf(pilotId, flightId))).toEqual(pkg);
  });
});

describe("the back office reads a flight on a package from the package store as the flight's own record, and counts the preparation once (ADR 0002, 0003; #165)", () => {
  test("a stored package's model calls and refusals are its first flight's, never counted again for a later one; each flight shows the package it flew", async () => {
    const reading = backOfficeReading({
      store: store(),
      clockAndIds,
      shownPilots: () => Promise.resolve(new Map()),
      texts: loadAuthoredTexts(),
      models: loadModels(),
    });
    const [one, two] = [newPilot(), newPilot()];
    const first = world({ "designer turn 1": [{ text: "not json" }] }, { needs: [need(0)] });
    const a = await first.flown(one);
    const second = world({}, { needs: [need(0)] });
    const b = await second.flown(two);
    const [ofOne, ofTwo] = await Promise.all([a, b].map((f) => reading.flight(f, { openAnyway: true })));
    if (ofOne?.kind !== "open" || ofTwo?.kind !== "open") throw new Error("a flight did not open");
    expect(ofOne.flight.packages.map((p) => [p.number, p.result])).toEqual([[1, "flown"]]);
    expect(ofTwo.flight.packages.map((p) => [p.number, p.result])).toEqual([[1, "flown"]]);
    expect(ofTwo.flight.views.flightPackage).toEqual(ofOne.flight.views.flightPackage);
    expect(ofTwo.flight.views.qualityGateReports).toEqual(ofOne.flight.views.qualityGateReports);
    const listed = await reading.flights();
    const at = (flightId: string) => {
      const found = listed.find((f) => f.flightId === flightId);
      if (found === undefined || found.closed) throw new Error("a left flight is listed as closed");
      return found;
    };
    expect(at(a).modelCalls - at(b).modelCalls).toBe(4);
    expect(at(a).flags.refusals).toHaveLength(1);
    expect(at(b).flags.refusals).toEqual([]);
  });

  test("a flight whose first package was set aside for its language shows both, each once, and only the second as flown", async () => {
    const reading = backOfficeReading({
      store: store(),
      clockAndIds,
      shownPilots: () => Promise.resolve(new Map()),
      texts: loadAuthoredTexts(),
      models: loadModels(),
    });
    const pilotId = newPilot();
    const it = world({ "designer turn 1": [{ text: designerTurnTexts().first }, another, another] });
    await it.flown(pilotId);
    await it.prepare();
    const { flightId } = await it.ask(pilotId, "hebrew-feminine");
    await it.prepare();
    const read = await reading.flight(flightId, { openAnyway: true });
    if (read.kind !== "open") throw new Error("the flight did not open");
    expect(read.flight.packages.map((p) => [p.number, p.result])).toEqual([
      [1, "approved"],
      [2, "flown"],
    ]);
    expect(new Set(read.flight.steps.map((s) => s.key)).size).toBe(read.flight.steps.length);
  });
});

describe("the back office and a flight that waits for its pilot (MVP §1; ADR 0002, 0003; #165)", () => {
  const reading = () =>
    backOfficeReading({
      store: store(),
      clockAndIds,
      shownPilots: () => Promise.resolve(new Map()),
      texts: loadAuthoredTexts(),
      models: loadModels(),
    });

  test("it is closed until it is opened anyway, and opening it or writing a note on it changes nothing about what the pilot is given", async () => {
    const pilotId = newPilot();
    const it = world({ "designer turn 1": [{ text: designerTurnTexts().first }, another] });
    await it.flown(pilotId);
    await it.prepare();
    const waiting = await it.next(pilotId);
    const given = async () => [await it.next(pilotId), await readyLanguage(it.services(), pilotId)];
    const before = await given();
    const closed = await reading().flight(waiting.flightId, { openAnyway: false });
    expect(closed.kind).toBe("closed");
    const opened = await reading().flight(waiting.flightId, { openAnyway: true });
    if (opened.kind !== "open") throw new Error("the flight did not open");
    expect(opened.flight.facts.stands).toBe("waiting for its pilot");
    const noted = await reading().addNote(
      waiting.flightId,
      { writtenBy: "the reader", text: "A note.", on: { kind: "a step", step: 1 } },
      { openAnyway: true },
    );
    expect(noted.kind).toBe("written");
    expect(await given()).toEqual(before);
    expect((await it.ask(pilotId)).flightId).toBe(waiting.flightId);
  });
});
