// #79, *The browser seam*; MVP §11, *The model*, *How the application runs*; VP-02; designer-output.schema.ts; quality-gate-report.schema.ts; runtime-move.schema.ts; session-analyzer-output.schema.ts; fixtures/flight-01.json; fixtures/flight-01-turns.json
import { readFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { setTimeout } from "node:timers/promises";

const PORT = 8080;
// IF-05
const REPLY_DELAY_MILLISECONDS = 1500;
// IF-10: a turn's words arrive as they are written
const CHUNK = 8;
const CHUNK_EVERY_MILLISECONDS = 25;
// #91: a Move field the pilot's screen must never show
const MOVE_MARKER = "PLANTED-MOVE-MARKER";
// IF-18: an Evaluation Report field the pilot view leaves out
const REPORT_MARKER = "PLANTED-REPORT-MARKER";
// IF-25: a decision's fields the pilot never sees
const DECISION_MARKER = "PLANTED-DECISION-MARKER";
// EV-15: the Evaluator's talk turn, and the decision's explanation
const TALK_TEXT = "Tell me which part of the judgment you read differently.";
const DECISION_REASON = "Your reading and mine are both kept.";

const fixture: unknown = JSON.parse(readFileSync(process.argv[2] ?? "flight-01.json", "utf8"));
const content =
  typeof fixture === "object" && fixture !== null
    ? Object.fromEntries(Object.entries(fixture).filter(([key]) => key !== "id" && key !== "references"))
    : {};
const turnsFile: unknown = JSON.parse(readFileSync(process.argv[3] ?? "flight-01-turns.json", "utf8"));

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

// VP-01, VP-02: the fixture's package, its industry and organizational form the first of the policy's lists the Brief does not ask to avoid
function designerOutput(parts: Map<string, unknown>): string {
  const lists = parts.get("variation-policy");
  const avoid = get(parts.get("practice-brief"), "patternsToAvoid");
  const first = (list: unknown, avoided: unknown): unknown => {
    const skipped = [avoided].flat();
    return [list].flat().find((item) => !skipped.includes(item));
  };
  const industry = first(get(lists, "industries"), get(avoid, "industries"));
  const organizationalForm = first(get(lists, "organizationalForms"), get(avoid, "organizationalForms"));
  const organization =
    industry === undefined || organizationalForm === undefined
      ? get(content, "organization")
      : { industry, organizationalForm };
  return JSON.stringify({ package: { ...content, organization }, collinsResponses: [] });
}

// RC-01; runtime-turn-checks.ts, `RunState`: flight 01's turn at the run state's turn, its Move carrying a marker
function runtimeTurn(parts: Map<string, unknown>): string {
  const turns = [get(turnsFile, "turns")].flat();
  const next = Number(get(parts.get("run-state"), "nextTurnIndex"));
  const turn: unknown = turns[Math.min(Math.max(next, 1), turns.length) - 1];
  const move = get(turn, "move");
  const marked = {
    ...(typeof move === "object" ? move : {}),
    collinsResponses: [{ conceptNamed: MOVE_MARKER, response: "withhold", where: MOVE_MARKER }],
  };
  return JSON.stringify({ move: marked, message: get(turn, "message") });
}

// evaluation-report.schema.ts, `EvaluatorOutput`; EV-03, EV-07, EV-09: a report quoting the request's own transcript, with a marker in each field pilotView leaves out
function evaluatorOutput(parts: Map<string, unknown>): string {
  const said = [parts.get("flight-transcript")].flat();
  const textFrom = (from: string) => {
    const entry: unknown = said.find((e) => get(e, "from") === from);
    const text = get(entry, "text");
    return typeof text === "string" ? text.slice(0, 30) : "";
  };
  const pkg = parts.get("flight-package");
  const evidence = [get(get(pkg, "evaluationContract"), "observableEvidenceOfArrival")].flat().slice(0, 1);
  return JSON.stringify({
    debrief: { firstLayer: "You asked before you advised.", detail: "What the flight showed, at more length." },
    classification: {
      label: "not yet arrived",
      route: "The flight ended before a defensible move, so this counts as not yet arrived.",
      judgmentIds: ["j1"],
    },
    criteriaStated: {
      aim: get(get(pkg, "references"), "capability"),
      evidenceOfArrival: evidence,
      attractiveFailuresFallenInto: [],
    },
    judgments: [
      {
        id: "j1",
        kind: "contestable",
        claim: "Your first question went to what changed.",
        rationale: "Plausibly the decisive unknown, given the available evidence.",
        evidence: [
          { from: "pilot", quote: textFrom("pilot") },
          { from: "runtime", quote: textFrom("runtime") },
        ],
      },
    ],
    undeclaredHelp: [{ turnIndex: 1, quote: textFrom("runtime"), what: REPORT_MARKER }],
    packageProblems: [{ what: REPORT_MARKER, evidence: [{ from: "pilot", quote: textFrom("pilot") }] }],
    collinsResponses: [{ conceptNamed: REPORT_MARKER, response: "withhold", where: REPORT_MARKER }],
  });
}

// feedback-record.schema.ts, `DisputeDecisionOutput`, `DECISION_OUTCOMES`: an outcome the dispute's type allows, its unseen fields marked
function decisionOutput(parts: Map<string, unknown>): string {
  const conversation = [parts.get("dispute-conversation")].flat();
  const opened: unknown = conversation.find((p) => get(p, "kind") === "opened");
  const type = get(opened, "disputeType");
  const reason = DECISION_REASON;
  const decision =
    type === "professional-judgment dispute"
      ? {
          outcome: "contested",
          reason,
          rationales: { evaluator: DECISION_MARKER, pilot: DECISION_MARKER },
          retestWouldTest: DECISION_MARKER,
        }
      : type === "criterion or product-design dispute"
        ? { outcome: "routed to the design-team read", reason }
        : type === "Collins/content correction"
          ? { outcome: "to the design team by hand", reason }
          : { outcome: "not upheld", reason };
  return JSON.stringify(decision);
}

// session-analyzer-output.schema.ts, `SessionAnalyzerOutput`; SA-03 to SA-05: an output quoting the request's own transcript, weighing each declared scaffold once
function sessionAnalyzerOutput(parts: Map<string, unknown>): string {
  const said = [parts.get("flight-transcript")].flat();
  const pilotAt = (k: number) => {
    const text = get(
      said.find((e) => get(e, "from") === "pilot" && get(e, "turnIndex") === k),
      "text",
    );
    return typeof text === "string" ? text.slice(0, 30) : undefined;
  };
  const first = said.find((e) => get(e, "from") === "pilot") ?? said.find((e) => get(e, "from") === "runtime");
  const declaredScaffolds = [parts.get("runtime-moves-view")]
    .flat()
    .filter((m) => get(m, "scaffold") !== null)
    .map((m) => {
      const turnIndex = Number(get(m, "turnIndex"));
      const reply = pilotAt(turnIndex);
      return {
        turnIndex,
        source: "declared and confirmed",
        kind: "attention-directing support",
        supplied: "It pointed the pilot at the gap.",
        followingReply:
          reply === undefined
            ? { contributed: "no reply followed", evidence: [] }
            : { contributed: "cannot tell", evidence: [{ from: "pilot", quote: reply }] },
      };
    });
  return JSON.stringify({
    declaredScaffolds,
    detectedHelp: [],
    factFindings: [],
    observations: [
      {
        id: "o1",
        statement: "The pilot spoke.",
        evidence: [{ from: get(first, "from"), quote: [get(first, "text")].join("").slice(0, 30) }],
      },
    ],
    interpretations: [],
    transferTests: [],
    unknowable: ["What the pilot weighed between turns."],
    collinsClaims: [],
    collinsResponses: [],
  });
}

// Anthropic's Messages API, streaming: its server-sent events
async function stream(response: ServerResponse, text: string, model: unknown): Promise<void> {
  const send = (type: string, data: object) => {
    response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  };
  response.writeHead(200, { "content-type": "text/event-stream" });
  send("message_start", {
    message: {
      id: "msg_fake",
      type: "message",
      role: "assistant",
      model,
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    },
  });
  send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
  for (let at = 0; at < text.length; at += CHUNK) {
    send("content_block_delta", { index: 0, delta: { type: "text_delta", text: text.slice(at, at + CHUNK) } });
    await setTimeout(CHUNK_EVERY_MILLISECONDS);
  }
  send("content_block_stop", { index: 0 });
  send("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } });
  send("message_stop", {});
  response.end();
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
    if (parts.has("dispute-conversation") && get(body, "stream") === true) {
      void setTimeout(REPLY_DELAY_MILLISECONDS).then(() =>
        stream(response, JSON.stringify({ text: TALK_TEXT }), get(body, "model")),
      );
      return;
    }
    if (parts.has("runtime-move-schema")) {
      void setTimeout(REPLY_DELAY_MILLISECONDS).then(() => stream(response, runtimeTurn(parts), get(body, "model")));
      return;
    }
    const text = parts.has("dispute-conversation")
      ? decisionOutput(parts)
      : parts.has("evaluation-report-schema")
        ? evaluatorOutput(parts)
        : parts.has("session-analyzer-output-schema")
          ? sessionAnalyzerOutput(parts)
          : parts.has("gate-findings-schema")
            ? passingFindings(parts)
            : designerOutput(parts);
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
