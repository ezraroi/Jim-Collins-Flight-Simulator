import { loadAuthoredTexts } from "./src/mechanics/authored-texts";
import { loadModelSettings } from "./src/mechanics/config";
import { modelClient, modelRequest } from "./src/mechanics/generate";
import { modelsOf } from "./src/mechanics/models";
import { LLM_OUTPUT_SCHEMAS } from "./src/mechanics/output-schemas";

// MVP §11, model rule 2; #106
const PROBE_TOKENS = 16;
const PROBE = "Reply with any output the schema allows.";
const client = modelClient(loadModelSettings());
const models = modelsOf(loadAuthoredTexts());

const results = await Promise.all(
  LLM_OUTPUT_SCHEMAS.map(async ({ name, component, schema }) => {
    const choice = models[component];
    const { model } = choice;
    const probe = {
      parts: [],
      request: { system: [], messages: [{ role: "user" as const, content: [{ type: "text" as const, text: PROBE }] }] },
    };
    try {
      await client.messages.create({ ...modelRequest(probe, choice, component, schema), max_tokens: PROBE_TOKENS });
      return { name, model, accepted: true, message: "" };
    } catch (error) {
      if (!(error instanceof Error) || typeof Reflect.get(error, "status") !== "number") throw error;
      return { name, model, accepted: false, message: error.message };
    }
  }),
);

for (const { name, model, accepted, message } of results)
  console.log(`${accepted ? "accepted" : "NOT TAKEN"}  ${name} on ${model}${accepted ? "" : `: ${message}`}`);
if (results.some((r) => !r.accepted)) process.exitCode = 1;
