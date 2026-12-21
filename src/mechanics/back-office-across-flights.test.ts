import { describe, expect, test } from "vitest";
import { FlightEvent, MODEL_CALL_STEPS, type Step } from "@/authored/flight-record.schema";
import { loadAuthoredTexts, ROLE_CONTRACT_FILES } from "./authored-texts";
import { fakeAnthropic } from "./fake-anthropic";
import type { JobQueue } from "./jobs";
import { modelsOf } from "./models";
import { sweep } from "./sweep";
import { acrossFlights, type Count } from "./back-office-across-flights";
import { migratedTestDatabase } from "./database/test-database";
import { flightRecordStore } from "./flight-record-store";
import { fixtureFlownBy } from "./preparation-test-kit";

const database = migratedTestDatabase();
const store = () => flightRecordStore(database().application);
const TEXTS = loadAuthoredTexts();
const PILOT_NAMES = new Map<string, string>();
const MODELS = modelsOf(TEXTS);
const PILOTS: string[] = [];
const NOW = new Date(Date.UTC(2026, 11, 22, 9, 0, 0)).toISOString();
const clockAndIds = { now: () => NOW, newId: () => newId("62000000") };
const sent: { name: string; data: unknown }[] = [];
const queue: JobQueue = {
  send: (name, data) => {
    sent.push({ name, data });
    return Promise.resolve();
  },
};
const services = () => ({
  store: store(),
  shownPilots: () => Promise.resolve(PILOT_NAMES),
  texts: TEXTS,
  models: MODELS,
  clockAndIds,
  pilots: { pilotIds: () => Promise.resolve([...PILOTS]) },
  queue: () => Promise.resolve(queue),
});
const across = () => acrossFlights(services());

let ids = 0;
const newId = (prefix: string) => `${prefix}-0000-4000-8000-${String(++ids).padStart(12, "0")}`;
let seconds = 0;
const at = () => new Date(Date.UTC(2026, 11, 21, 10, 0, ++seconds)).toISOString();

const appended = async (events: readonly FlightEvent[]) => {
  for (const event of events) {
    const written = await store().append(event);
    expect(written.ok, JSON.stringify(written)).toBe(true);
  }
};

const asCopy = (event: FlightEvent, change: Record<string, unknown>) => FlightEvent.parse({ ...event, ...change });

const isModelCall = (e: FlightEvent) => e.step in MODEL_CALL_STEPS;

// Every model call of the flight ran under the given Role Contract version.
const underVersion = (events: readonly FlightEvent[], version: string) =>
  events.map((e) =>
    isModelCall(e) && "stamp" in e.data
      ? asCopy(e, {
          data: {
            ...e.data,
            context: { parts: [{ artifact: "role-contract", version, content: version }], request: {} },
            stamp: { ...e.data.stamp, producedWith: { "role-contract": version } },
          },
        })
      : e,
  );

const flown = (pilotId = newId("52000000"), fixture: "flight-01" | "flight-02" = "flight-01") => {
  if (!PILOTS.includes(pilotId)) PILOTS.push(pilotId);
  const flightId = newId("42000000");
  return { pilotId, flightId, events: fixtureFlownBy(pilotId, flightId, at, fixture) };
};

// The first used call of a step is refused at its first attempt, then used at its second.
const refusedFirst = (events: readonly FlightEvent[], step: Step, reasons = ["BACK-OFFICE"]) => {
  const index = events.findIndex((e) => e.step === step && e.retry === 0);
  const call = events[index];
  if (call === undefined || !("outcome" in call.data)) throw new Error(`the fixture holds a ${step} call`);
  return [
    ...events.slice(0, index),
    asCopy(call, { data: { ...call.data, outcome: "refused", reasons } }),
    asCopy(call, { retry: 1 }),
    ...events.slice(index + 1),
  ];
};

// The flight with one step's data changed.
const changed = (events: readonly FlightEvent[], step: Step, data: (data: Record<string, unknown>) => unknown) =>
  events.map((e) => (e.step === step ? asCopy(e, { data: data({ ...e.data }) }) : e));

const named = async (name: string): Promise<Count> => {
  const found = (await across().counts()).find((c) => c.name === name);
  if (found === undefined) throw new Error(`no count named ${name}`);
  return found;
};

const rowsOf = async (name: string, what: string, pilotId: string) =>
  ((await named(name)).groups.find((g) => g.what === what)?.rows ?? []).filter((r) => r.pilotId === pilotId);

describe("the back office counts across flights what code can make from the record, each count linked to the flights it counts and split by pilot and by Role Contract version (#182; MVP §1)", () => {
  test("first attempts refused are counted for each model step, out of the first attempts, with the flights they come from", async () => {
    const pilotId = newId("52000000");
    const one = flown(pilotId);
    const two = flown(pilotId);
    const clean = flown(pilotId);
    await appended(refusedFirst(one.events, "evaluator"));
    await appended(refusedFirst(two.events, "evaluator"));
    await appended(clean.events);
    expect(await rowsOf("First attempts refused", "Evaluator", pilotId)).toStrictEqual([
      {
        pilotId,
        pilot: pilotId,
        versions: { Evaluator: "fixture" },
        count: 2,
        outOf: 3,
        flights: [one.flightId, two.flightId],
      },
    ]);
  });

  test("a count splits by pilot and by the Role Contract version each flight ran under", async () => {
    const first = newId("52000000");
    const second = newId("52000000");
    PILOT_NAMES.set(second, "Dana Levi");
    const early = flown(first);
    const later = flown(first);
    const other = flown(second);
    await appended(underVersion(refusedFirst(early.events, "runtime"), "0.12"));
    await appended(underVersion(refusedFirst(later.events, "runtime"), "0.13"));
    await appended(underVersion(other.events, "0.13"));
    const rows = (await named("First attempts refused")).groups
      .find((g) => g.what === "Runtime")
      ?.rows.filter((r) => r.pilotId === first || r.pilotId === second);
    expect(rows).toStrictEqual([
      { pilotId: first, pilot: first, versions: { Runtime: "0.12" }, count: 1, outOf: 10, flights: [early.flightId] },
      { pilotId: first, pilot: first, versions: { Runtime: "0.13" }, count: 1, outOf: 10, flights: [later.flightId] },
      { pilotId: second, pilot: "Dana Levi", versions: { Runtime: "0.13" }, count: 0, outOf: 10, flights: [] },
    ]);
  });

  test("a criterion's threshold is quoted beside its count from its Role Contract, with the contract's version, and nothing says whether it is met", async () => {
    const group = (await named("First attempts refused")).groups.find((g) => g.what === "Runtime");
    const contract = TEXTS.get("runtime-role-contract.md") ?? "";
    const [criterion, ...more] = group?.criteria ?? [];
    expect(more).toStrictEqual([]);
    const line = contract.split("\n").find((l) => l.startsWith("- **More than 1 in 10 Runtime Moves fail"));
    expect(criterion).toStrictEqual({
      component: "Runtime",
      version: /^\*\*Version:\*\* ([0-9.]+)/m.exec(contract)?.[1],
      text: line?.slice(2),
    });
  });

  test("every criterion a count quotes is a bullet of its Role Contract as the contract stands", async () => {
    const criteria = (await across().counts()).flatMap((c) => c.groups.flatMap((g) => g.criteria));
    expect(new Set(criteria.map((c) => c.component)).size).toBe(6);
    for (const { component, version, text } of criteria) {
      const contract = TEXTS.get(ROLE_CONTRACT_FILES[component]) ?? "";
      expect(contract).toContain(`- ${text}`);
      expect(contract).toContain(`**Version:** ${String(version)} `);
    }
  });

  test("an active flight is not counted", async () => {
    const pilotId = newId("52000000");
    const { events } = flown(pilotId);
    await appended(refusedFirst(events, "runtime").slice(0, 12));
    expect(await rowsOf("First attempts refused", "Runtime", pilotId)).toStrictEqual([]);
  });

  test("refused outputs are counted by component and by each rule their reasons cite, a reason that cites none counted apart", async () => {
    const pilotId = newId("52000000");
    const { flightId, events } = flown(pilotId);
    await appended(
      refusedFirst(events, "evaluator", [
        "EV-21: the debrief names a rule ID (EV-21)",
        "SA-15: Collins claim 0: node is not in the bundle (CG-12)",
        "schema: classification: required",
      ]),
    );
    const row = {
      pilotId,
      pilot: pilotId,
      versions: { Evaluator: "fixture" },
      count: 1,
      outOf: null,
      flights: [flightId],
    };
    for (const what of ["Evaluator: EV-21", "Evaluator: SA-15", "Evaluator: CG-12", "Evaluator: no rule cited"])
      expect(await rowsOf("Refused outputs, by the rule their reasons cite", what, pilotId)).toStrictEqual([row]);
  });

  test("the packages the Gate sent back are counted out of its verdicts, and the first packages it approved out of the flights it judged", async () => {
    const pilotId = newId("52000000");
    const approved = flown(pilotId);
    const exhausted = flown(pilotId);
    const verdict = (request: FlightEvent, attempt: string, verdict: "approve" | "revise") =>
      asCopy(request, {
        step: "quality gate report",
        attempt,
        at: at(),
        data: {
          producedWith: {
            qualityGateReportSchema: "fixture",
            packageQualityRubric: "fixture",
            packageQualityGateRoleContract: "0.7",
          },
          verdict,
          blockingReasons: verdict === "approve" ? [] : [{ ruleId: "R1", reason: "BACK-OFFICE" }],
          recommendedChanges: [],
        },
      });
    const flownAt = approved.events.findIndex((e) => e.step === "package flown");
    const [request, brief] = exhausted.events;
    if (request === undefined || brief === undefined || approved.events[0] === undefined)
      throw new Error("the fixture starts with a request and a brief");
    await appended([
      ...approved.events.slice(0, flownAt),
      verdict(approved.events[0], "1", "approve"),
      ...approved.events.slice(flownAt),
    ]);
    await appended([
      request,
      brief,
      verdict(request, "1", "revise"),
      verdict(request, "2", "revise"),
      verdict(request, "3", "revise"),
      asCopy(request, { step: "package loop exhausted", at: at(), data: {} }),
    ]);
    expect(await rowsOf("Packages the Gate sent back", "Package Quality Gate", pilotId)).toStrictEqual([
      {
        pilotId,
        pilot: pilotId,
        versions: { "Package Quality Gate": "0.7" },
        count: 3,
        outOf: 4,
        flights: [exhausted.flightId],
      },
    ]);
    expect(await rowsOf("First packages the Gate approved", "Package Designer", pilotId)).toStrictEqual([
      {
        pilotId,
        pilot: pilotId,
        versions: { "Package Designer": "fixture" },
        count: 1,
        outOf: 1,
        flights: [approved.flightId],
      },
      { pilotId, pilot: pilotId, versions: {}, count: 0, outOf: 1, flights: [] },
    ]);
  });

  test("Evaluation Reports with package problems are counted by flight, out of the flights with a report", async () => {
    const pilotId = newId("52000000");
    const problem = flown(pilotId);
    const none = flown(pilotId);
    await appended(
      changed(problem.events, "evaluator", (data) => ({
        ...data,
        output: Object.assign({}, data.output, {
          packageProblems: [{ what: "BACK-OFFICE", evidence: [{ from: "pilot", quote: "BACK-OFFICE" }] }],
        }),
      })),
    );
    await appended(none.events);
    expect(await rowsOf("Evaluation Reports with package problems", "Evaluator", pilotId)).toStrictEqual([
      { pilotId, pilot: pilotId, versions: { Evaluator: "fixture" }, count: 1, outOf: 2, flights: [problem.flightId] },
    ]);
  });

  test("the comparison of undeclared help counts the flights where the two roles disagree, and those where only the Session Analyzer found help", async () => {
    const pilotId = newId("52000000");
    const agreed = flown(pilotId, "flight-02");
    const analyzerOnly = flown(pilotId, "flight-02");
    const evaluatorOnly = flown(pilotId, "flight-02");
    await appended(agreed.events);
    await appended(
      changed(analyzerOnly.events, "undeclared-help comparison", (data) => ({ ...data, both: [], analyzerOnly: [4] })),
    );
    await appended(
      changed(evaluatorOnly.events, "undeclared-help comparison", (data) => ({
        ...data,
        both: [],
        evaluatorOnly: [4],
      })),
    );
    const versions = { Evaluator: "fixture", "Session Analyzer": "fixture" };
    expect(
      await rowsOf("Undeclared help the Evaluator and the Session Analyzer disagree on", "Session Analyzer", pilotId),
    ).toStrictEqual([
      {
        pilotId,
        pilot: pilotId,
        versions,
        count: 2,
        outOf: 3,
        flights: [analyzerOnly.flightId, evaluatorOnly.flightId],
      },
    ]);
    expect(
      await rowsOf("Help the Session Analyzer found that the report did not record", "Evaluator", pilotId),
    ).toStrictEqual([{ pilotId, pilot: pilotId, versions, count: 1, outOf: 3, flights: [analyzerOnly.flightId] }]);
  });

  test("the Session Analyzer's findings are counted: help nobody declared, facts stated that the package does not hold, and rung mismatches out of the declared scaffolds", async () => {
    const pilotId = newId("52000000");
    const one = flown(pilotId, "flight-01");
    const two = flown(pilotId, "flight-02");
    await appended(one.events);
    await appended(two.events);
    const both = { Runtime: "fixture", "Session Analyzer": "fixture" };
    expect(await rowsOf("Help nobody declared, as the Session Analyzer found it", "Runtime", pilotId)).toStrictEqual([
      { pilotId, pilot: pilotId, versions: both, count: 1, outOf: 2, flights: [two.flightId] },
    ]);
    expect(
      await rowsOf(
        "Facts the Runtime stated that the package does not hold, as the Session Analyzer records them",
        "Runtime",
        pilotId,
      ),
    ).toStrictEqual([{ pilotId, pilot: pilotId, versions: both, count: 1, outOf: null, flights: [two.flightId] }]);
    expect(await rowsOf("Rung mismatches the Session Analyzer recorded", "Session Analyzer", pilotId)).toStrictEqual([
      {
        pilotId,
        pilot: pilotId,
        versions: { "Session Analyzer": "fixture" },
        count: 1,
        outOf: 3,
        flights: [one.flightId],
      },
    ]);
  });

  test("a dropped declaration is counted where the Session Analyzer detected no help at its turn", async () => {
    const pilotId = newId("52000000");
    const noHelp = flown(pilotId, "flight-01");
    const helped = flown(pilotId, "flight-02");
    const dropped = (turnIndex: number) => (data: Record<string, unknown>) => ({
      ...data,
      dropped: [{ turnIndex, refusedRung: "BACK-OFFICE" }],
    });
    await appended(changed(noHelp.events, "dropped declarations", dropped(2)));
    await appended(changed(helped.events, "dropped declarations", dropped(4)));
    expect(
      await rowsOf(
        "Dropped declarations at a turn where the Session Analyzer detected no help",
        "Session Analyzer",
        pilotId,
      ),
    ).toStrictEqual([
      {
        pilotId,
        pilot: pilotId,
        versions: { "Session Analyzer": "fixture" },
        count: 1,
        outOf: 2,
        flights: [noHelp.flightId],
      },
    ]);
  });

  test("the pilot quotes the consolidation and the debrief both cite are counted", async () => {
    const pilotId = newId("52000000");
    const { flightId, events } = flown(pilotId);
    const last = events.at(-1);
    if (last === undefined) throw new Error("the fixture holds events");
    const shared = (quotes: string[]) =>
      asCopy(last, {
        step: "shared quotes",
        at: at(),
        data: {
          producedWith: { consolidatorOutputSchema: "fixture", evaluationReportSchema: "fixture" },
          shared: quotes.map((quote) => ({ quote, appearanceIndexes: [0], judgmentIds: ["J1"] })),
        },
      });
    await appended([...events, shared(["BACK-OFFICE one", "BACK-OFFICE two"])]);
    expect(
      await rowsOf("Pilot quotes the consolidation and the debrief both cite", "Consolidator and Evaluator", pilotId),
    ).toStrictEqual([
      { pilotId, pilot: pilotId, versions: { Evaluator: "fixture" }, count: 2, outOf: null, flights: [flightId] },
    ]);
  });

  test("disputes are counted by their type and their outcome, experience feedback on the flight left out", async () => {
    const pilotId = newId("52000000");
    const { flightId, events } = flown(pilotId);
    await appended(events);
    const row = {
      pilotId,
      pilot: pilotId,
      versions: { Evaluator: "fixture" },
      count: 1,
      outOf: null,
      flights: [flightId],
    };
    for (const what of [
      "professional-judgment dispute: contested",
      "factual or transcript correction: not upheld",
      "Collins/content correction: not upheld",
      "criterion or product-design dispute: routed to the design-team read",
    ])
      expect(await rowsOf("Disputes, by type and outcome", what, pilotId)).toStrictEqual([row]);
    const groups = (await named("Disputes, by type and outcome")).groups;
    expect(groups.filter((g) => g.rows.some((r) => r.pilotId === pilotId))).toHaveLength(4);
    const upheld = groups.find((g) => g.what === "factual or transcript correction: corrected report")?.criteria;
    expect(upheld?.map((c) => [c.component, c.text.startsWith("**A factual dispute is upheld")])).toStrictEqual([
      ["Evaluator", true],
    ]);
  });
});

const SESSION_ANALYZER_WORK: readonly Step[] = [
  "session analyzer",
  "session evidence package",
  "undeclared-help comparison",
];

// An ended flight whose Session Analyzer work never ran.
const owing = (events: readonly FlightEvent[]) => events.filter((e) => !SESSION_ANALYZER_WORK.includes(e.step));

// An ended flight whose Session Analyzer job failed for good before any call.
const failedForGood = (events: readonly FlightEvent[]) => {
  const last = events.at(-1);
  if (last === undefined) throw new Error("the fixture holds events");
  return [
    ...owing(events),
    asCopy(last, { step: "session analyzer failed", at: at(), data: { reason: "BACK-OFFICE: the job expired" } }),
  ];
};

const outstandingOf = async (pilotId: string) =>
  (await across().sessionAnalyzerOutstanding()).filter((o) => o.pilotId === pilotId);

describe("the back office lists every ended flight whose Session Analyzer work is owed or failed for good, and runs it again through the sweep's reopening (#182; MVP §9; MVP §11, *The Run Harness*)", () => {
  test("the outstanding list holds each owed and failed flight with its reason as the sweep reads it, never a done one, and the sweep queues the owed one", async () => {
    const pilotId = newId("52000000");
    PILOT_NAMES.set(pilotId, "Dana Levi");
    const owed = flown(pilotId);
    const failed = flown(pilotId);
    const done = flown(pilotId);
    await appended(owing(owed.events));
    await appended(failedForGood(failed.events));
    await appended(done.events);
    expect(await outstandingOf(pilotId)).toStrictEqual([
      {
        flightId: owed.flightId,
        pilotId,
        pilot: "Dana Levi",
        active: false,
        stands: { stands: "owed", due: owing(owed.events).find((e) => e.step === "end flight")?.at, retry: 0 },
      },
      {
        flightId: failed.flightId,
        pilotId,
        pilot: "Dana Levi",
        active: false,
        stands: { stands: "failed for good", reason: "BACK-OFFICE: the job expired" },
      },
    ]);
    sent.length = 0;
    await sweep({ ...services(), queue, client: fakeAnthropic().client }, () => undefined);
    const queued = sent.filter((s) => s.name === "session-analyzer").map((s) => s.data);
    expect(queued).toContainEqual({ flightId: owed.flightId, retry: 0 });
    expect(queued).not.toContainEqual(expect.objectContaining({ flightId: failed.flightId }));
    expect(queued).not.toContainEqual(expect.objectContaining({ flightId: done.flightId }));
  });

  test("an active flight is listed marked active with its reason withheld, as the flights list shows it, and is still run again when asked (IF-04)", async () => {
    const pilotId = newId("52000000");
    const failed = flown(pilotId);
    await appended(failedForGood(failed.events).filter((e) => e.step !== "debrief closed"));
    expect(await outstandingOf(pilotId)).toStrictEqual([
      { flightId: failed.flightId, pilotId, pilot: pilotId, active: true, stands: { stands: "failed for good" } },
    ]);
    sent.length = 0;
    expect(await across().reopenSessionAnalyzer({ flightId: failed.flightId }, "Roi")).toStrictEqual([
      { flightId: failed.flightId, reopened: { ok: true, value: { flightId: failed.flightId, retry: 3 } } },
    ]);
    expect(sent).toStrictEqual([{ name: "session-analyzer", data: { flightId: failed.flightId, retry: 3 } }]);
  });

  test("running one failed flight again writes session analyzer reopened with who asked, and queues one job", async () => {
    const pilotId = newId("52000000");
    const failed = flown(pilotId);
    await appended(failedForGood(failed.events));
    sent.length = 0;
    expect(await across().reopenSessionAnalyzer({ flightId: failed.flightId }, "  Roi  ")).toStrictEqual([
      { flightId: failed.flightId, reopened: { ok: true, value: { flightId: failed.flightId, retry: 3 } } },
    ]);
    const record = await store().flight(pilotId, failed.flightId);
    expect(record.filter((e) => e.step === "session analyzer reopened")).toStrictEqual([
      expect.objectContaining({ retry: 3, at: NOW, data: { reopenedBy: "Roi" } }),
    ]);
    expect(sent).toStrictEqual([{ name: "session-analyzer", data: { flightId: failed.flightId, retry: 3 } }]);
    expect((await outstandingOf(pilotId))[0]?.stands).toStrictEqual({ stands: "owed", due: NOW, retry: 3 });
  });

  test("running every failed flight again reopens each failed for good, never an owed one", async () => {
    const pilotId = newId("52000000");
    const one = flown(pilotId);
    const two = flown(pilotId);
    const owed = flown(pilotId);
    await appended(failedForGood(one.events));
    await appended(failedForGood(two.events));
    await appended(owing(owed.events));
    sent.length = 0;
    const reopened = await across().reopenSessionAnalyzer({ everyFailedForGood: true }, "Roi");
    expect(reopened.map((r) => r.flightId)).toEqual(expect.arrayContaining([one.flightId, two.flightId]));
    expect(reopened.map((r) => r.flightId)).not.toContain(owed.flightId);
    expect(reopened.every((r) => r.reopened.ok)).toBe(true);
    const mine = sent.filter((s) =>
      [one.flightId, two.flightId].some((flightId) => JSON.stringify(s.data).includes(flightId)),
    );
    expect(mine).toHaveLength(2);
  });

  test("a reopening with no one named, or of a flight not failed for good, is not reopened and writes nothing", async () => {
    const pilotId = newId("52000000");
    const failed = flown(pilotId);
    const owed = flown(pilotId);
    await appended(failedForGood(failed.events));
    await appended(owing(owed.events));
    sent.length = 0;
    const [nobody] = await across().reopenSessionAnalyzer({ flightId: failed.flightId }, "   ");
    expect(nobody?.reopened.ok).toBe(false);
    const [notFailed] = await across().reopenSessionAnalyzer({ flightId: owed.flightId }, "Roi");
    expect(notFailed?.reopened.ok).toBe(false);
    expect(sent).toStrictEqual([]);
    const steps = (await store().flight(pilotId, failed.flightId)).map((e) => e.step);
    expect(steps).not.toContain("session analyzer reopened");
  });
});
