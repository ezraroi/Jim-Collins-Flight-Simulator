import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { ConsolidatorOutput } from "@/authored/consolidator-output.schema";
import { CONSOLIDATOR_INPUT_CONTRACT } from "@/authored/consolidator-input-contract";
import { FlightRecord, keyOf } from "@/authored/flight-record.schema";
import { loadAuthoredTexts } from "./authored-texts";
import { assembleContext } from "./context-assembler";
import { FAKE_SETTINGS, fakeAnthropic } from "./fake-anthropic";
import { flightTranscript, flownPackage } from "./flight-record-views";
import { modelClient, modelRequest, type ModelClient } from "./generate";
import { modelsOf } from "./models";
import { file, flightLanguageText, roleContract } from "./preparation-sources";
import { SCHEMA_SOURCES } from "./schema-sources";
import { holdsSection } from "./session-evidence-checks";

const TEXTS = loadAuthoredTexts();
const MODELS = modelsOf(TEXTS);
const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const recordOf = (name: string) => FlightRecord.parse(JSON.parse(readFileSync(fixture(name), "utf8")));

const REFUSED_CONSOLIDATION = "PLANTED-CONSOLIDATION-REFUSAL";

interface Flight {
  record: FlightRecord;
  modelledOn?: string[];
  pilotSays?: string;
}

function consolidatorRequest({ record, modelledOn, pilotSays }: Flight) {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  const end = record.find((e) => e.step === "end flight");
  if (pkg === null || bundle?.step !== "bundle" || end === undefined) throw new Error("the fixture is no ended flight");
  const said = flightTranscript(record).map((e) =>
    pilotSays !== undefined && "from" in e && e.from === "pilot" ? { ...e, text: `${pilotSays} ${e.text}` } : e,
  );
  const flown = modelledOn === undefined ? pkg : { ...pkg, sceneSource: { kind: "simulated" as const, modelledOn } };
  const context = assembleContext(CONSOLIDATOR_INPUT_CONTRACT, {
    "role-contract": roleContract(TEXTS, "Consolidator"),
    "force-words": file(TEXTS, "force-words.md"),
    "flight-language-text": flightLanguageText(TEXTS, "english"),
    "flight-package": { version: pkg.id, content: flown },
    "collins-evidence-bundle": { version: keyOf(bundle), content: bundle.data },
    "collins-grounding-policy": file(TEXTS, "collins-grounding-policy.md"),
    "flight-transcript": { version: keyOf(end), content: said },
    "consolidator-output-schema": SCHEMA_SOURCES["consolidator-output-schema"],
  });
  if (!context.ok) throw new Error(context.reasons.join("; "));
  return {
    request: modelRequest(context.value, MODELS.Consolidator, "Consolidator", ConsolidatorOutput),
    bundle: bundle.data,
    pilotTexts: said.flatMap((e) => ("from" in e && e.from === "pilot" ? [e.text] : [])),
  };
}

async function replyOf(client: ModelClient, request: ReturnType<typeof consolidatorRequest>["request"]) {
  const reply = await client.messages.create(request);
  const parsed: unknown = JSON.parse(reply.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""));
  return parsed;
}

const FLIGHT_01: Flight = { record: recordOf("flight-01-record.json") };
const FLIGHT_02: Flight = { record: recordOf("flight-02-record.json") };

function groundedIn(output: ConsolidatorOutput, flight: ReturnType<typeof consolidatorRequest>) {
  const restsOn = [
    ...output.concept.restsOn,
    ...(output.modelledOn?.restsOn ?? []),
    ...output.contrasts.flatMap((c) => c.restsOn),
  ];
  const unheld = restsOn.filter(
    (r) => !flight.bundle.entries.some((e) => e.nodeId === r.nodeId && holdsSection(e.sections, r.section)),
  );
  const unquoted = output.appearances
    .flatMap((a) => a.evidence)
    .filter((e) => e.from === "pilot" && !flight.pilotTexts.some((t) => t.includes(e.quote)));
  return { unheld, unquoted };
}

const caseIn = (flight: Flight) => {
  const bundle = flight.record.find((e) => e.step === "bundle");
  const found = bundle?.step === "bundle" ? bundle.data.entries.find((e) => e.nodeType === "Case Study") : undefined;
  if (found === undefined) throw new Error("the fixture's bundle holds no case");
  return found.nodeId;
};

describe("the unit fake plays the Consolidator, as it does the Evaluator and the Session Analyzer (#137)", () => {
  test.each([
    ["flight 01", FLIGHT_01],
    ["flight 02", FLIGHT_02],
  ])(
    "its default reply to %s parses as a Consolidator Output resting on the bundle and quoting the pilot's own words, with no modelledOn where the scene names no case",
    async (_flight, flight) => {
      const fake = fakeAnthropic();
      const built = consolidatorRequest(flight);
      const output = ConsolidatorOutput.parse(await replyOf(fake.client, built.request));
      expect(fake.requests.map((r) => r.role)).toEqual(["consolidator"]);
      expect(groundedIn(output, built)).toEqual({ unheld: [], unquoted: [] });
      expect(output.modelledOn).toBeUndefined();
    },
  );

  test("where the scene names a case, its default reply's modelledOn rests on that case", async () => {
    const modelledOn = [caseIn(FLIGHT_01)];
    const built = consolidatorRequest({ ...FLIGHT_01, modelledOn });
    const output = ConsolidatorOutput.parse(await replyOf(fakeAnthropic().client, built.request));
    expect(output.modelledOn?.restsOn.map((r) => r.nodeId)).toEqual(modelledOn);
    expect(groundedIn(output, built)).toEqual({ unheld: [], unquoted: [] });
  });

  test("a test scripts its replies: a status, a text, or a change to the default", async () => {
    const { request } = consolidatorRequest(FLIGHT_01);
    const fake = fakeAnthropic({
      consolidator: [
        { status: 500 },
        { text: "not JSON" },
        { report: (output) => ({ ...output, contrasts: "planted" }) },
      ],
    });
    await expect(fake.client.messages.create(request)).rejects.toMatchObject({ status: 500 });
    const text = await fake.client.messages.create(request);
    expect(text.content).toEqual([{ type: "text", text: "not JSON" }]);
    const plain = ConsolidatorOutput.parse(await replyOf(fakeAnthropic().client, request));
    expect(await replyOf(fake.client, request)).toEqual({ ...plain, contrasts: "planted" });
    expect(fake.requests.map((r) => r.role)).toEqual(["consolidator", "consolidator", "consolidator"]);
  });
});

describe("the e2e fake server plays the Consolidator (#137), and holds a role's replies while a test holds them (#145)", () => {
  let server: ChildProcess | undefined;
  let client: ModelClient | undefined;
  let origin = "";
  const control = async (method: "GET" | "POST", path: string) => {
    const response = await fetch(`${origin}${path}`, { method });
    return { status: response.status, text: await response.text() };
  };
  const served = () => {
    if (client === undefined) throw new Error("the fake server is not started");
    return client;
  };

  beforeAll(async () => {
    const started = spawn(
      process.execPath,
      [
        fileURLToPath(new URL("../../e2e/fake-anthropic-server.ts", import.meta.url)),
        fixture("flight-01.json"),
        fixture("flight-01-turns.json"),
        "0",
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    server = started;
    const port = await new Promise<string>((resolve, reject) => {
      started.once("exit", (code) => {
        reject(new Error(`the fake server exited with ${String(code)}`));
      });
      started.stdout.on("data", (chunk: Buffer) => {
        const listening = /listening on (\d+)/.exec(chunk.toString("utf8"));
        if (listening?.[1] !== undefined) resolve(listening[1]);
      });
    });
    origin = `http://127.0.0.1:${port}`;
    client = modelClient({ ...FAKE_SETTINGS, baseUrl: origin, timeoutMilliseconds: 10_000 });
  });

  afterAll(() => {
    server?.kill();
  });

  test.each([
    ["flight 01", FLIGHT_01],
    ["flight 02", FLIGHT_02],
    ["flight 01 modelled on a case", { ...FLIGHT_01, modelledOn: [caseIn(FLIGHT_01)] }],
  ])(
    "its default reply to %s parses as a Consolidator Output resting on the bundle and quoting the pilot's own words, with modelledOn exactly where the scene names a case",
    async (_flight, flight) => {
      const built = consolidatorRequest(flight);
      const output = ConsolidatorOutput.parse(await replyOf(served(), built.request));
      expect(groundedIn(output, built)).toEqual({ unheld: [], unquoted: [] });
      expect(output.modelledOn?.restsOn.map((r) => r.nodeId)).toEqual(flight.modelledOn);
    },
  );

  test(`a flight whose pilot wrote ${REFUSED_CONSOLIDATION} is answered three times with an output its schema refuses, then with the default`, async () => {
    const { request } = consolidatorRequest({ ...FLIGHT_02, pilotSays: REFUSED_CONSOLIDATION });
    const replies = [];
    for (let call = 0; call < 4; call++) replies.push(ConsolidatorOutput.safeParse(await replyOf(served(), request)));
    expect(replies.map((r) => r.success)).toEqual([false, false, false, true]);
  });

  test("a held role's call is answered only when the test releases it, and a call of a role not held is answered at once", async () => {
    const { request } = consolidatorRequest(FLIGHT_01);
    expect(await control("POST", "/hold/runtime")).toEqual({ status: 204, text: "" });
    ConsolidatorOutput.parse(await replyOf(served(), request));
    expect(await control("POST", "/hold/consolidator")).toEqual({ status: 204, text: "" });
    let answered = false;
    const reply = replyOf(served(), request).then((parsed) => {
      answered = true;
      return parsed;
    });
    await expect.poll(async () => (await control("GET", "/parked/consolidator")).text).toBe("1");
    expect(answered).toBe(false);
    expect(await control("POST", "/release/consolidator")).toEqual({ status: 204, text: "" });
    ConsolidatorOutput.parse(await reply);
    expect(await control("GET", "/parked/consolidator")).toEqual({ status: 200, text: "0" });
    ConsolidatorOutput.parse(await replyOf(served(), request));
  });

  test("release with no role releases every held role, and a role the server does not play is refused", async () => {
    const { request } = consolidatorRequest(FLIGHT_01);
    await control("POST", "/hold/consolidator");
    const reply = replyOf(served(), request);
    await expect.poll(async () => (await control("GET", "/parked/consolidator")).text).toBe("1");
    expect(await control("POST", "/release")).toEqual({ status: 204, text: "" });
    ConsolidatorOutput.parse(await reply);
    expect((await control("POST", "/hold/pilot")).status).toBe(404);
  });
});
