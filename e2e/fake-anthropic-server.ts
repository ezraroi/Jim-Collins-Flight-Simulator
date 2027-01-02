import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

const PORT = Number(process.argv[4] ?? 8080);
const CHUNK = 8;
const MOVE_MARKER = "PLANTED-MOVE-MARKER";
const REPORT_MARKER = "PLANTED-REPORT-MARKER";
const DECISION_MARKER = "PLANTED-DECISION-MARKER";
const TALK_TEXT = "Tell me which part of the judgment you read differently.";
const DECISION_REASON = "Your reading and mine are both kept.";
const REFUSED_CONSOLIDATION = "PLANTED-CONSOLIDATION-REFUSAL";
const REFUSED_AGAIN = "PLANTED-CONSOLIDATION-REFUSAL-AGAIN";
const TALK_ENDING_TEXT = "Both readings stand on the same words. A decision follows.";
const ENDED_TALK = "PLANTED-TALK-ENDING";
const REFUSED_DECISION = "PLANTED-DECISION-REFUSAL";
const ROUND = 3;
const REQUEST_ID = "req_fake";
const USAGE = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const SECOND_TURN_FIELDS = ["validPerturbations", "interactionRequirements", "evaluationContract"];
const THINKING = { type: "thinking", thinking: "", signature: "fake-signature" };

const fixture: unknown = JSON.parse(readFileSync(process.argv[2] ?? "flight-01.json", "utf8"));
const turnsFile: unknown = JSON.parse(readFileSync(process.argv[3] ?? "flight-01-turns.json", "utf8"));

const get = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null ? Reflect.get(value, key) : undefined;

const without = (value: unknown, keys: readonly string[]) =>
  Object.fromEntries(
    (typeof value === "object" && value !== null ? Object.entries(value) : []).filter(([key]) => !keys.includes(key)),
  );

// PS-13
const world = get(fixture, "scenarioWorld");
const content = {
  ...without(fixture, ["id", "references"]),
  scenarioWorld: {
    ...without(world, ["simulatedClient"]),
    simulatedClient: without(get(world, "simulatedClient"), ["name"]),
  },
};

const TAG = /^<artifact name="([^"]+)" version="[^"]*">\n([\s\S]*)\n<\/artifact>$/;

const contentIn = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

function partsOf(body: unknown): Map<string, unknown> {
  const parts = new Map<string, unknown>();
  for (const message of [get(body, "messages")].flat()) {
    const blocks = get(message, "content");
    if (get(message, "role") !== "user" || !Array.isArray(blocks)) continue;
    for (const block of blocks) {
      const tag = TAG.exec(String(get(block, "text")));
      if (tag?.[1] !== undefined) parts.set(tag[1], contentIn(tag[2] ?? ""));
    }
  }
  return parts;
}

const refusedBundles = new Set<string>();
const refusedAnalyses = new Set<string>();

function designerOutput(parts: Map<string, unknown>): string {
  // IF-06
  if (refusedBundles.has(String(get(parts.get("collins-evidence-bundle"), "id")))) return JSON.stringify({});
  const lists = parts.get("variation-policy");
  const avoid = get(parts.get("practice-brief"), "patternsToAvoid");
  const first = (list: unknown, avoided: unknown): unknown => {
    const skipped = [avoided].flat();
    return [list].flat().find((item) => !skipped.includes(item));
  };
  const industry = first(get(lists, "industries"), get(avoid, "industries"));
  const organizationalForm = first(get(lists, "organizationalForms"), get(avoid, "organizationalForms"));
  const named = get(content, "organization");
  const organization =
    industry === undefined || organizationalForm === undefined
      ? named
      : { ...without(named, []), industry, organizationalForm };
  // SG §1.8; CG-20; IF-34
  const firstCase: unknown = [get(parts.get("collins-evidence-bundle"), "entries")]
    .flat()
    .find((e) => get(e, "nodeType") === "Case Study");
  const caseId = get(firstCase, "nodeId");
  const sceneSource =
    typeof caseId === "string" ? { kind: "simulated", modelledOn: [caseId] } : get(content, "sceneSource");
  const pkg: Record<string, unknown> = { ...content, organization, sceneSource };
  const second = parts.has("designer-turn-2-schema");
  const half = Object.fromEntries(Object.entries(pkg).filter(([key]) => SECOND_TURN_FIELDS.includes(key) === second));
  return JSON.stringify({ ...half, collinsResponses: [] });
}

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

function evaluatorOutput(parts: Map<string, unknown>): string {
  const said = [parts.get("flight-transcript")].flat();
  const textFrom = (from: string) => {
    const entry: unknown = said.find((e) => get(e, "from") === from);
    const text = get(entry, "text");
    return typeof text === "string" ? text.slice(0, 30) : "";
  };
  const pkg = parts.get("flight-package");
  const collinsText = [get(parts.get("collins-evidence-bundle"), "entries")]
    .flat()
    .flatMap((e) => [get(e, "sections")].flat())
    .map((section) => get(section, "text"))
    .find((text) => typeof text === "string" && text !== "");
  const evidence = [get(get(pkg, "evaluationContract"), "observableEvidenceOfArrival")].flat().slice(0, 1);
  return JSON.stringify({
    debrief: { firstLayer: "You asked before you advised.", detail: "What the flight showed, at more length." },
    classification: {
      label: "not yet arrived",
      route: "The flight ended before a defensible move.",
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
      {
        id: "j2",
        kind: "direct",
        claim: "You used the Collins idea as a question.",
        evidence: [
          { from: "pilot", quote: textFrom("pilot") },
          { from: "bundle", quote: String(collinsText).slice(0, 30) },
        ],
      },
    ],
    undeclaredHelp: [{ turnIndex: 1, quote: textFrom("runtime"), what: REPORT_MARKER }],
    packageProblems: [{ what: REPORT_MARKER, evidence: [{ from: "pilot", quote: textFrom("pilot") }] }],
    collinsResponses: [{ conceptNamed: REPORT_MARKER, response: "withhold", where: REPORT_MARKER }],
  });
}

const openedOf = (parts: Map<string, unknown>): unknown =>
  [parts.get("dispute-conversation")].flat().find((p) => get(p, "kind") === "opened");

function decisionOutput(parts: Map<string, unknown>, refused: boolean): string {
  if (refused) return JSON.stringify({ outcome: REFUSED_DECISION });
  const opened = openedOf(parts);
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

function sessionAnalyzerOutput(parts: Map<string, unknown>): string {
  // #182
  if (refusedAnalyses.has(String(get(parts.get("collins-evidence-bundle"), "id")))) return JSON.stringify({});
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
        judgmentReason: "Its words named the gap and no answer to it.",
        followingReply:
          reply === undefined
            ? { contributed: "no reply followed", evidence: [] }
            : { contributed: "cannot tell", evidence: [{ from: "pilot", quote: reply }] },
      };
    });
  const firstAsked = [get(first, "text")].join("").slice(0, 30);
  const givenFacts = said
    .filter((e) => get(e, "from") === "runtime")
    .flatMap((e) => {
      const turnIndex = get(e, "turnIndex");
      const move = [parts.get("runtime-moves-view")].flat().find((m) => get(m, "turnIndex") === turnIndex);
      return [get(move, "revealedFactIds") ?? []].flat().map((factId) => ({
        turnIndex,
        factId,
        revealCondition: "met",
        quote: [get(e, "text")].join("").slice(0, 30),
        judgmentReason: `“${firstAsked}” came first. The pilot had asked for it.`,
      }));
    });
  return JSON.stringify({
    declaredScaffolds,
    detectedHelp: [],
    givenFacts,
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

const pilotTextsOf = (parts: Map<string, unknown>): string[] =>
  [parts.get("flight-transcript")].flat().flatMap((e) => (get(e, "from") === "pilot" ? [String(get(e, "text"))] : []));

// IF-25, IF-36
function plantedOf(parts: Map<string, unknown>): { key: string; rounds: number } | undefined {
  if (parts.has("consolidator-output-schema")) {
    const pilotTexts = pilotTextsOf(parts);
    if (!pilotTexts.some((t) => t.includes(REFUSED_CONSOLIDATION))) return undefined;
    const rounds = pilotTexts.some((t) => t.includes(REFUSED_AGAIN)) ? 2 : 1;
    return { key: `consolidator ${String(get(parts.get("collins-evidence-bundle"), "id"))}`, rounds };
  }
  const opened = openedOf(parts);
  if (!parts.has("dispute-conversation") || !String(get(opened, "pilotText")).includes(REFUSED_DECISION))
    return undefined;
  return { key: `decision ${String(get(opened, "feedbackId"))}`, rounds: 2 };
}

const plantedCalls = new Map<string, number>();

// IF-29
function plantedRefusal(parts: Map<string, unknown>): boolean {
  const planted = plantedOf(parts);
  if (planted === undefined) return false;
  const calls = (plantedCalls.get(planted.key) ?? 0) + 1;
  plantedCalls.set(planted.key, calls);
  return calls <= planted.rounds * ROUND;
}

// consolidator-output.schema.ts; CO-03, CO-04, CO-06, CO-08
function consolidatorOutput(parts: Map<string, unknown>, refused: boolean): string {
  if (refused) return JSON.stringify({ concept: REFUSED_CONSOLIDATION });
  const said = [parts.get("flight-transcript")].flat();
  const bundle = parts.get("collins-evidence-bundle");
  const pilotTexts = pilotTextsOf(parts);
  const entries = [get(bundle, "entries")].flat();
  const restsOn = (nodeId: unknown) => {
    const entry: unknown = entries.find((e) => get(e, "nodeId") === nodeId);
    const heading = get([get(entry, "sections")].flat()[0], "heading");
    return { nodeId, section: typeof heading === "string" ? heading : "position 1" };
  };
  const modelledOn = [get(get(parts.get("flight-package"), "sceneSource"), "modelledOn")]
    .flat()
    .filter((id) => entries.some((e) => get(e, "nodeId") === id));
  const runtime = said.find((e) => get(e, "from") === "runtime");
  const appearance =
    pilotTexts[0] === undefined
      ? {
          kind: "limit",
          part: "where it stops",
          statement: "The conversation showed where the concept stops.",
          evidence: [{ from: "runtime", quote: String(get(runtime, "text")).slice(0, 30) }],
        }
      : {
          kind: "followed",
          part: "its mechanism",
          statement: "Your question reads as close to the concept's mechanism.",
          evidence: [{ from: "pilot", quote: pilotTexts[0].slice(0, 30) }],
        };
  return JSON.stringify({
    concept: {
      meaning: "What Collins means by the concept, briefly.",
      restsOn: [restsOn(get(bundle, "drawnConceptId"))],
    },
    appearances: [appearance],
    ...(modelledOn.length === 0
      ? {}
      : { modelledOn: { statement: "Collins saw the same structure in a case.", restsOn: modelledOn.map(restsOn) } }),
    contrasts: [],
    collinsResponses: [],
  });
}

function stream(response: ServerResponse, text: string, model: unknown): void {
  const send = (type: string, data: object) => {
    response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  };
  response.writeHead(200, { "content-type": "text/event-stream", "request-id": REQUEST_ID });
  send("message_start", {
    message: {
      id: "msg_fake",
      type: "message",
      role: "assistant",
      model,
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: USAGE,
    },
  });
  send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
  for (let at = 0; at < text.length; at += CHUNK) {
    send("content_block_delta", { index: 0, delta: { type: "text_delta", text: text.slice(at, at + CHUNK) } });
  }
  send("content_block_stop", { index: 0 });
  send("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } });
  send("message_stop", {});
  response.end();
}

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

const ROLES = [
  "package designer",
  "package quality gate",
  "runtime",
  "evaluator",
  "session analyzer",
  "consolidator",
  "dispute talk",
  "dispute decision",
] as const;
export type Role = (typeof ROLES)[number];

function roleOf(parts: Map<string, unknown>): Role {
  if (parts.has("evaluation-report") && !parts.has("evaluation-report-schema")) return "dispute talk";
  if (parts.has("runtime-move-schema")) return "runtime";
  if (parts.has("dispute-conversation")) return "dispute decision";
  if (parts.has("evaluation-report-schema")) return "evaluator";
  if (parts.has("session-analyzer-output-schema")) return "session analyzer";
  if (parts.has("consolidator-output-schema")) return "consolidator";
  if (parts.has("gate-findings-schema")) return "package quality gate";
  return "package designer";
}

const held = new Set<Role>();
const parked = new Map<Role, (() => void)[]>();

function whenReleased(role: Role, send: () => void): void {
  if (held.has(role)) parked.set(role, [...(parked.get(role) ?? []), send]);
  else send();
}

function release(role: Role): void {
  held.delete(role);
  const waiting = parked.get(role) ?? [];
  parked.delete(role);
  for (const send of waiting) send();
}

function control(request: IncomingMessage, response: ServerResponse): boolean {
  const refused = /^\/refuse-packages\/([^/]+)$/.exec(request.url ?? "")?.[1];
  if (refused !== undefined) {
    refusedBundles.add(decodeURIComponent(refused));
    response.writeHead(204).end();
    return true;
  }
  const analysis = /^\/refuse-session-analysis\/([^/]+)$/.exec(request.url ?? "")?.[1];
  if (analysis !== undefined) {
    refusedAnalyses.add(decodeURIComponent(analysis));
    response.writeHead(204).end();
    return true;
  }
  const [, action, named] = /^\/(hold|release|parked)(?:\/([^/]+))?$/.exec(request.url ?? "") ?? [];
  if (action === undefined) return false;
  const role = ROLES.find((r) => r === decodeURIComponent(named ?? ""));
  if (action === "release" && named === undefined) ROLES.forEach(release);
  else if (role === undefined) {
    response.writeHead(404).end();
    return true;
  } else if (action === "hold") held.add(role);
  else if (action === "release") release(role);
  else {
    response.writeHead(200, { "content-type": "text/plain" }).end(String(parked.get(role)?.length ?? 0));
    return true;
  }
  response.writeHead(204).end();
  return true;
}

function answer(response: ServerResponse, body: unknown, role: Role, text: string): void {
  response.writeHead(200, { "content-type": "application/json", "request-id": REQUEST_ID });
  response.end(
    JSON.stringify({
      id: "msg_fake",
      type: "message",
      role: "assistant",
      model: get(body, "model"),
      content: role === "package designer" ? [THINKING, { type: "text", text }] : [{ type: "text", text }],
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: USAGE,
    }),
  );
}

function reply(parts: Map<string, unknown>, role: Role, response: ServerResponse, body: unknown): () => void {
  const model = get(body, "model");
  if (role === "dispute talk") {
    const ends = JSON.stringify(get(body, "messages")).includes(ENDED_TALK);
    const text = JSON.stringify(ends ? { text: TALK_ENDING_TEXT, endsTalk: true } : { text: TALK_TEXT });
    return () => {
      stream(response, text, model);
    };
  }
  if (role === "runtime") {
    const text = runtimeTurn(parts);
    return () => {
      stream(response, text, model);
    };
  }
  if (role === "package designer")
    return () => {
      answer(response, body, role, designerOutput(parts));
    };
  const refused = plantedRefusal(parts);
  const text =
    role === "dispute decision"
      ? decisionOutput(parts, refused)
      : role === "evaluator"
        ? evaluatorOutput(parts)
        : role === "session analyzer"
          ? sessionAnalyzerOutput(parts)
          : role === "consolidator"
            ? consolidatorOutput(parts, refused)
            : passingFindings(parts);
  return () => {
    answer(response, body, role, text);
  };
}

createServer((request, response) => {
  if (control(request, response)) return;
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const body: unknown = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : null;
    const parts = partsOf(body);
    const role = roleOf(parts);
    whenReleased(role, reply(parts, role, response, body));
  });
}).listen(PORT, function (this: Server) {
  const address = this.address();
  process.stdout.write(`listening on ${String(typeof address === "object" ? address?.port : address)}\n`);
});
