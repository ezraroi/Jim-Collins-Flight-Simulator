// #79, *The browser seam*; MVP §11, *The model*; designer-output.schema.ts; fixtures/flight-01.json
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const PORT = 8080;

const fixture: unknown = JSON.parse(readFileSync(process.argv[2] ?? "flight-01.json", "utf8"));
const content =
  typeof fixture === "object" && fixture !== null
    ? Object.fromEntries(Object.entries(fixture).filter(([key]) => key !== "id" && key !== "references"))
    : {};
const text = JSON.stringify({ package: content, collinsResponses: [] });

createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const body: unknown = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : null;
    const model: unknown = typeof body === "object" && body !== null ? Reflect.get(body, "model") : null;
    response.writeHead(200, { "content-type": "application/json" });
    response.end(
      JSON.stringify({
        id: "msg_fake",
        type: "message",
        role: "assistant",
        model,
        content: [{ type: "text", text }],
        stop_reason: "end_turn",
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    );
  });
}).listen(PORT);
