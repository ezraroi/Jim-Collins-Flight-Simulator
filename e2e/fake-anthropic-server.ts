// #79, *The browser seam*; MVP §11, *The model*; designer-output.schema.ts; quality-gate-report.schema.ts; fixtures/flight-01.json
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { setTimeout } from "node:timers/promises";

const PORT = 8080;
// IF-05
const REPLY_DELAY_MILLISECONDS = 1500;

const fixture: unknown = JSON.parse(readFileSync(process.argv[2] ?? "flight-01.json", "utf8"));
const content =
  typeof fixture === "object" && fixture !== null
    ? Object.fromEntries(Object.entries(fixture).filter(([key]) => key !== "id" && key !== "references"))
    : {};
const designerOutput = JSON.stringify({ package: content, collinsResponses: [] });

const get = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null ? Reflect.get(value, key) : undefined;

// #79, *Context Assembler*
function partsOf(body: unknown): Map<string, unknown> {
  const parts = new Map<string, unknown>();
  const [message] = [get(body, "messages")].flat();
  const blocks = get(message, "content");
  for (const block of Array.isArray(blocks) ? blocks : []) {
    const text = get(block, "text");
    if (typeof text !== "string") continue;
    const part: unknown = JSON.parse(text);
    const artifact = get(part, "artifact");
    if (typeof artifact === "string") parts.set(artifact, get(part, "content"));
  }
  return parts;
}

// GC-01, GC-03; package-quality-rubric.md, *Blocks*
function passingFindings(parts: Map<string, unknown>): string {
  const rubric = String(parts.get("package-quality-rubric"));
  const ruleIds = rubric.split("\n").flatMap((line) => {
    const ids = /^\| ([A-Z]{2}-\d\d(?:, [A-Z]{2}-\d\d)*) \|/.exec(line)?.[1];
    const cells = line.split("|").map((c) => c.trim());
    const last = cells[cells.length - 2];
    return ids === undefined || (last !== "yes" && last !== "no") ? [] : ids.split(", ");
  });
  const scene = String(get(get(parts.get("designer-output"), "package"), "initialScene"));
  const minimum = get(get(parts.get("practice-brief"), "scenarioVariationConstraints"), "minimumStructuralDifferences");
  const findings = ruleIds.map((ruleId) =>
    minimum === 0 && (ruleId === "VP-03" || ruleId === "VP-04")
      ? { ruleId, result: "not applicable", evidence: [] }
      : { ruleId, result: "pass", evidence: [{ from: "package", quote: scene.slice(0, 40) }] },
  );
  return JSON.stringify({ findings });
}

createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const body: unknown = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : null;
    const parts = partsOf(body);
    const text = parts.has("gate-findings-schema") ? passingFindings(parts) : designerOutput;
    void setTimeout(REPLY_DELAY_MILLISECONDS).then(() => {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(
        JSON.stringify({
          id: "msg_fake",
          type: "message",
          role: "assistant",
          model: get(body, "model"),
          content: [{ type: "text", text }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      );
    });
  });
}).listen(PORT);
