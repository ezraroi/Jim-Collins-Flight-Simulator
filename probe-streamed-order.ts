// MVP §11, *How the application runs*: the call made while the application is built; #79, *The one real call*; #91
import { readFileSync } from "node:fs";
import { FlightRecord } from "./src/authored/flight-record.schema";
import { RuntimeMove, RuntimeTurn } from "./src/authored/runtime-move.schema";
import { loadAuthoredTexts } from "./src/mechanics/authored-texts";
import { loadModelSettings } from "./src/mechanics/config";
import { modelClient, modelRequest } from "./src/mechanics/generate";
import { modelsOf } from "./src/mechanics/models";
import { runtimeContext } from "./src/mechanics/runtime-turn";
import { streamedFields } from "./src/mechanics/streamed-fields";

// fixtures/flight-01-record.json; runtime-input-contract.ts; RC-02
const events = FlightRecord.parse(JSON.parse(readFileSync("src/mechanics/fixtures/flight-01-record.json", "utf8")));
const record = events.slice(0, events.findIndex((e) => e.step === "scene shown") + 1);
const texts = loadAuthoredTexts();
const { context, model } = runtimeContext(texts, modelsOf(texts), record, 1, 0);
const client = modelClient(loadModelSettings());
const stream = await client.messages.create({ ...modelRequest(context, model, "Runtime"), stream: true });

const fields = streamedFields();
let raw = "";
let moveClosedFirst: boolean | undefined;
for await (const event of stream) {
  if (event.type !== "content_block_delta" || event.delta.type !== "text_delta") continue;
  raw += event.delta.text;
  const { closed, text } = fields.push(event.delta.text);
  if (moveClosedFirst === undefined && (closed.has("move") || (text.get("message") ?? "") !== ""))
    moveClosedFirst = closed.has("move") && (text.get("message") ?? "") === "";
}

// ECMA-262, JSON.parse
const output: unknown = JSON.parse(raw);
const keysOf = (value: unknown) => (typeof value === "object" && value !== null ? Object.keys(value) : []);
const required = (shape: Record<string, { isOptional(): boolean }>) =>
  Object.keys(shape).filter((key) => !(shape[key]?.isOptional() ?? true));
const inOrder = (seen: string[], schema: string[]) => {
  const present = seen.filter((key) => schema.includes(key));
  return present.length === schema.length && present.every((key, i) => key === schema[i]);
};
const turnKeys = keysOf(output);
const moveKeys = keysOf(Reflect.get(Object(output), "move"));
const report = {
  model: model.model,
  effort: model.effort,
  turnKeys: { emitted: turnKeys, required: required(RuntimeTurn.shape) },
  moveKeys: { emitted: moveKeys, required: required(RuntimeMove.shape) },
  moveClosedBeforeFirstWord: moveClosedFirst ?? false,
  requiredInSchemaOrder:
    inOrder(turnKeys, required(RuntimeTurn.shape)) && inOrder(moveKeys, required(RuntimeMove.shape)),
  turnParses: RuntimeTurn.safeParse(output).success,
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
