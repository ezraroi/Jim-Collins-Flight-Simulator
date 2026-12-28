import { describe, expect, test } from "vitest";
import { FLIGHT_RECORD_SCHEMA_VERSION } from "@/authored/flight-record.schema";
import { UPGRADES, upgraded, type Upgrade } from "./flight-record-upgrades";

const message = (schemaVersion?: string) => ({
  step: "pilot message" as const,
  turnIndex: 1,
  ...(schemaVersion === undefined ? {} : { schemaVersion }),
  data: { text: "" },
});

const adding = (to: string): Upgrade => ({
  to,
  step: "pilot message",
  data: (data) => ({ text: `${String(Reflect.get(Object(data), "text"))}>${to}` }),
});
const THREE = [adding("0.9"), adding("0.10"), adding("1.0")];

describe("an event goes through every upgrade later than its own version, in order (MVP §11, *The flight record*; #163)", () => {
  test("an event with no version goes through all of them", () => {
    expect(upgraded(message(), THREE).data).toEqual({ text: ">0.9>0.10>1.0" });
  });

  test.each([
    ["0.8", ">0.9>0.10>1.0"],
    ["0.9", ">0.10>1.0"],
    ["0.10", ">1.0"],
    ["1.0", ""],
  ])("an event at version %s skips the upgrades at or before it, and 0.10 comes after 0.9", (version, text) => {
    expect(upgraded(message(version), THREE).data).toEqual({ text });
  });

  test("an upgrade changes only its own kind of event", () => {
    const event = { step: "scene shown" as const, turnIndex: 0, data: {} };
    expect(upgraded(event, THREE)).toEqual(event);
  });
});

const call = (data: object, turnIndex = 2) => ({
  step: "package designer" as const,
  turnIndex,
  data: {
    context: { parts: [], request: { runtimeBoundaries: ["sent"] } },
    reply: [{ type: "thinking", signature: "signed" }],
    ...data,
  },
});
const rewriting: Upgrade = { to: "0.9", step: "package designer", turnIndex: 2, output: () => "rewritten" };

test("the upgrades are listed in the order of their versions, and none leads past the present one", () => {
  const versions = [...UPGRADES.map(({ to }) => to), FLIGHT_RECORD_SCHEMA_VERSION];
  expect(versions).toEqual(versions.toSorted(new Intl.Collator("en", { numeric: true }).compare));
});

describe("only a used model output is upgraded (MVP §11, *The flight record*; #163)", () => {
  test.each(["accepted", "delivered"])(
    "an %s output is, and its context and reply come back as recorded",
    (outcome) => {
      const event = call({ outcome, output: "written" });
      expect(upgraded(event, [rewriting])).toEqual({ ...event, data: { ...event.data, output: "rewritten" } });
    },
  );

  test.each([{ outcome: "refused", output: "written" }, { outcome: "failed" }, { outcome: "stopped" }])(
    "a call with no used output comes back as recorded: %o",
    (data) => {
      expect(upgraded(call(data), [rewriting])).toEqual(call(data));
    },
  );

  test("an upgrade of one turn's output leaves the other turn's", () => {
    const first = call({ outcome: "accepted", output: "written" }, 1);
    expect(upgraded(first, [rewriting])).toEqual(first);
  });
});

describe("a request with no language reads as English (IF-38; #154)", () => {
  const request = (data: object) => ({ step: "request" as const, turnIndex: 0, data });

  test("an older request is given English", () => {
    expect(upgraded(request({}), UPGRADES).data).toEqual({ language: "english" });
  });

  test("a request that names its language is unchanged", () => {
    const chosen = request({ language: "hebrew-feminine" });
    expect(upgraded(chosen, UPGRADES)).toEqual(chosen);
  });
});

describe("a package's second turn holds no runtime boundaries, and every perturbation names its facts (DR-0024; #114)", () => {
  const secondTurn = (pkg: object) => call({ outcome: "accepted", output: { package: pkg, collinsResponses: ["r"] } });
  const flat = (pkg: object) => call({ outcome: "accepted", output: { ...pkg, collinsResponses: ["r"] } });
  const fact = { id: "p2", kind: "fact", introducesFactIds: ["f1"] };
  const present = { validPerturbations: [{ id: "p1", kind: "pressure", introducesFactIds: [] }, fact], other: "kept" };

  test("an older second turn loses its boundaries, and a perturbation that names no facts names none", () => {
    const older = { ...present, validPerturbations: [{ id: "p1", kind: "pressure" }, fact], runtimeBoundaries: ["b"] };
    expect(upgraded(secondTurn(older), UPGRADES)).toEqual(flat(present));
  });

  test("a second turn already in the new shape is unchanged", () => {
    expect(upgraded(flat(present), UPGRADES)).toEqual(flat(present));
  });

  test("a first turn is unchanged", () => {
    const first = call({ outcome: "accepted", output: { initialScene: "s", collinsResponses: [] } }, 1);
    expect(upgraded(first, UPGRADES)).toEqual(first);
  });
});

describe("a client recorded with a role has it as its job title, and no organization's name is invented (IF-07; #157)", () => {
  const partWith = (client: object) => ({
    initialScene: "s",
    organization: { industry: "i", organizationalForm: "o" },
    scenarioWorld: { facts: [], simulatedClient: { ...client, permissibleBehavior: "b" } },
  });
  const firstTurn = (client: object) =>
    call({ outcome: "accepted", output: { package: partWith(client), collinsResponses: ["r"] } }, 1);
  const flat = (client: object) =>
    call({ outcome: "accepted", output: { ...partWith(client), collinsResponses: ["r"] } }, 1);
  const present = flat({ jobTitle: "A careful founder who built it all." });

  test.each([undefined, "0.9"])("an older first turn, at version %s", (schemaVersion) => {
    const older = { ...firstTurn({ role: "A careful founder who built it all." }), schemaVersion };
    expect(upgraded(older, UPGRADES)).toEqual({ ...present, schemaVersion });
  });

  test("a first turn already in the new shape is unchanged", () => {
    expect(upgraded(present, UPGRADES)).toEqual(present);
  });
});

describe("a turn of the Package Designer written before version 0.16 is read with its part of the package at the top level (DC-21; #194)", () => {
  const part = { initialScene: "s", collinsResponses: ["r"] };
  const wrapped = { package: { initialScene: "s" }, collinsResponses: ["r"] };

  test.each([1, 2])("turn %i, at version 0.15", (turnIndex) => {
    const older = { ...call({ outcome: "accepted", output: wrapped }, turnIndex), schemaVersion: "0.15" };
    expect(upgraded(older, UPGRADES).data).toEqual(call({ outcome: "accepted", output: part }, turnIndex).data);
  });

  test("a refused turn comes back as recorded", () => {
    const refused = { ...call({ outcome: "refused", output: wrapped }), schemaVersion: "0.15" };
    expect(upgraded(refused, UPGRADES)).toEqual(refused);
  });
});

describe("a report written before version 0.11 names its label in its route, and is marked so; a later one is not (EV-07, IF-18; #161)", () => {
  const report = { classification: { label: "scaffolded arrival", route: "So this counts as a scaffolded arrival." } };
  const marked = { classification: { ...report.classification, routeNamesLabel: true } };
  const used = (step: "evaluator" | "dispute decision", output: object, schemaVersion?: string) => ({
    ...{ step, turnIndex: 0, data: { outcome: "accepted", output } },
    ...(schemaVersion === undefined ? {} : { schemaVersion }),
  });
  const outputOf = (event: ReturnType<typeof used>) => upgraded(event, UPGRADES).data.output;

  test.each([undefined, "0.9", "0.10"])("at version %s, the debrief and a decision's corrected report", (version) => {
    expect(outputOf(used("evaluator", report, version))).toEqual(marked);
    expect(outputOf(used("dispute decision", { reason: "R.", correctedReport: report }, version))).toEqual({
      reason: "R.",
      correctedReport: marked,
    });
  });

  test("a decision with no corrected report is unchanged", () => {
    expect(outputOf(used("dispute decision", { reason: "R." }))).toEqual({ reason: "R." });
  });

  test("a report written at version 0.11 is unchanged", () => {
    expect(outputOf(used("evaluator", report, "0.11"))).toEqual(report);
  });
});

describe("an older design-team read event reads as a note on the whole flight: its findings the text, its reason the text's first line, its reader who wrote it (MVP §5, row 10; #181)", () => {
  const older = (schemaVersion?: string) => ({
    step: "design-team read",
    attempt: "2",
    turnIndex: 0,
    ...(schemaVersion === undefined ? {} : { schemaVersion }),
    data: {
      readBy: "Roi",
      why: "a criterion dispute",
      findings: "The arrival criterion asked for a quote.\nThe scene gave none.",
    },
  });

  test.each([undefined, "0.9", "0.11"])("a read written at version %s", (schemaVersion) => {
    expect(upgraded(older(schemaVersion), UPGRADES)).toEqual({
      step: "note",
      attempt: "2",
      turnIndex: 0,
      ...(schemaVersion === undefined ? {} : { schemaVersion }),
      data: {
        writtenBy: "Roi",
        text: "a criterion dispute\nThe arrival criterion asked for a quote.\nThe scene gave none.",
        on: "the flight",
      },
    });
  });

  test("a note written at version 0.12 is unchanged", () => {
    const note = {
      step: "note",
      turnIndex: 0,
      schemaVersion: "0.12",
      data: { writtenBy: "Roi", text: "Read it.", on: "the flight" },
    };
    expect(upgraded(note, UPGRADES)).toEqual(note);
  });
});

describe("an older Session Analyzer Output's fact findings read as the facts it recorded as given (SA-07; #153)", () => {
  const UNDECLARED = "given and not declared";
  const TOO_EARLY = "given before its reveal condition was met";
  const NOT_IN_THE_PACKAGE = "stated as fact and not in the package";
  const analyzed = (output: object, outcome = "accepted") => ({
    step: "session analyzer" as const,
    turnIndex: 0,
    schemaVersion: "0.14",
    data: { outcome, output },
  });
  const finding = (turnIndex: number, factId: string, kind: string, quote = "Q.") => ({
    turnIndex,
    factId,
    finding: kind,
    quote,
  });
  const given = (turnIndex: number, factId: string, revealCondition: string, quote = "Q.") => ({
    turnIndex,
    factId,
    revealCondition,
    quote,
  });
  const statement = { turnIndex: 4, quote: "Said." };

  test.each<[string, object[], object[]]>([
    ["given and not declared", [finding(2, "f1", UNDECLARED)], [given(2, "f1", "met")]],
    ["given before its condition", [finding(2, "f1", TOO_EARLY)], [given(2, "f1", "not met")]],
    [
      "not in the package",
      [{ ...statement, finding: NOT_IN_THE_PACKAGE }],
      [{ ...statement, revealCondition: "not in the package" }],
    ],
    [
      "both for one fact at one turn",
      [finding(2, "f1", UNDECLARED), finding(2, "f1", TOO_EARLY, "Early.")],
      [given(2, "f1", "not met", "Early.")],
    ],
    [
      "both for one fact at two turns",
      [finding(2, "f1", UNDECLARED), finding(3, "f1", TOO_EARLY)],
      [given(2, "f1", "met"), given(3, "f1", "not met")],
    ],
    [
      "both at one turn for two facts",
      [finding(2, "f1", UNDECLARED), finding(2, "f2", TOO_EARLY)],
      [given(2, "f1", "met"), given(2, "f2", "not met")],
    ],
    ["none", [], []],
  ])("%s", (_name, factFindings, givenFacts) => {
    expect(upgraded(analyzed({ factFindings, unknowable: ["kept"] }), UPGRADES)).toEqual(
      analyzed({ givenFacts, unknowable: ["kept"] }),
    );
  });

  test("a refused older output, and an output already in the new shape, are unchanged", () => {
    const refused = analyzed({ factFindings: [finding(2, "f1", UNDECLARED)] }, "refused");
    const present = analyzed({ givenFacts: [given(2, "f1", "met")] });
    expect(upgraded(refused, UPGRADES)).toEqual(refused);
    expect(upgraded(present, UPGRADES)).toEqual(present);
  });
});
