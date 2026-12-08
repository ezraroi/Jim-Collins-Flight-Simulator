import { loadAuthoredTexts } from "./src/mechanics/authored-texts";
import { loadModelSettings } from "./src/mechanics/config";
import { modelClient, outputFormatOf } from "./src/mechanics/generate";
import { modelsOf } from "./src/mechanics/models";
import { LLM_OUTPUT_SCHEMAS } from "./src/mechanics/output-schemas";

// MVP §11, model rule 2; #106: the API's limit on a compiled grammar is not documented, so each output schema is sent to
// the model its Role Contract names, and the API says whether it takes it. Not part of CI: run it when a schema changes.
const PROBE_TOKENS = 16;
const client = modelClient(loadModelSettings());
const models = modelsOf(loadAuthoredTexts());

const results = await Promise.all(
  LLM_OUTPUT_SCHEMAS.map(async ({ name, component, schema }) => {
    const { model } = models[component];
    try {
      await client.messages.create({
        model,
        max_tokens: PROBE_TOKENS,
        messages: [{ role: "user", content: "Reply with any output the schema allows." }],
        output_config: { format: outputFormatOf(schema) },
      });
      return { name, model, accepted: true, message: "" };
    } catch (error) {
      if (!(error instanceof Error) || typeof Reflect.get(error, "status") !== "number") throw error;
      return { name, model, accepted: false, message: error.message };
    }
  }),
);

for (const { name, model, accepted, message } of results)
  console.log(`${accepted ? "accepted" : "REFUSED "}  ${name} on ${model}${accepted ? "" : `: ${message}`}`);
if (results.some((r) => !r.accepted)) process.exitCode = 1;
