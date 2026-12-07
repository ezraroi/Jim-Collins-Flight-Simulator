// SC §12.2, §13.4, §14; MVP §4; MVP §5, rows 4 and 5; MVP §11, *How the application runs*, *The model*, *The Run Harness*; runtime-role-contract.md; runtime-input-contract.ts
import { z } from "zod/v4";
import { COLLINS_RESPONSE_SCHEMA_VERSION } from "@/authored/collins-response.schema";
import type { FlightPackage } from "@/authored/flight-package.schema";
import { keyOf, type FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { RUNTIME_INPUT_CONTRACT } from "@/authored/runtime-input-contract";
import { RUNTIME_MOVE_SCHEMA_VERSION, RuntimeMove, RuntimeTurn } from "@/authored/runtime-move.schema";
import { hasEnded } from "./end-flight";
import { constitutionText, ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";
import { assembleContext, type Context, type Source, type Sources } from "./context-assembler";
import { generate, type GenerateServices, type Generation } from "./generate";
import { flightTranscript, flownPackage, runtimeMoves } from "./flight-record-views";
import type { ModelChoice, Models } from "./models";
import { file } from "./preparation-sources";
import { reasonsOf } from "./result";
import { MODEL_CALL_ATTEMPTS, retried } from "./retry";
import { checkRuntimeMove, checkRuntimeTurn, type RunState } from "./runtime-turn-checks";

export interface RuntimeServices extends GenerateServices {
  texts: AuthoredTexts;
  models: Models;
}

// IF-09, IF-10, IF-11: what of a turn reaches the pilot's screen
export interface TurnSink {
  voice(voice: RuntimeMove["voice"]): void;
  words(words: string): void;
  restart(): void;
}

// runtime-input-contract.ts, the inputs loaded "as recorded" from the flight's first Runtime call; MVP §11
const KEPT_TEXTS = ["role-contract", "capability-text", "scaffold-ladder-text", "collins-grounding-policy"] as const;

// IF-14
const AFTER_THE_FLIGHT_ENDED = "the turn arrived after the flight ended (IF-14)";

// MVP §11, *The Run Harness*: try again racing an attempt still running
const SECOND_USED_OUTPUT = "a second used output at this turn";

const Parts = z.array(z.object({ artifact: z.string(), version: z.string(), content: z.unknown() }));

type RuntimeEvent = Extract<FlightEvent, { step: "runtime" }>;

const isRuntime = (e: FlightEvent): e is RuntimeEvent => e.step === "runtime";

// MVP §11, *How the application runs*: an open conversation keeps its texts, and the model and effort of its first call
function firstCall(record: FlightRecord): { kept: Sources; model: ModelChoice } | undefined {
  const first = record.find(isRuntime);
  if (first === undefined) return undefined;
  const parsed = Parts.safeParse(Reflect.get(Object(first.data.context), "parts"));
  if (!parsed.success) throw new Error("the flight's first Runtime call keeps no context parts");
  const kept: Sources = {};
  for (const part of parsed.data) {
    const artifact = KEPT_TEXTS.find((a) => a === part.artifact);
    if (artifact !== undefined) kept[artifact] = { version: part.version, content: part.content };
  }
  return { kept, model: { model: first.data.stamp.model, effort: first.data.stamp.effort } };
}

// INPUT_ARTIFACT_SOURCES, `scaffold-ladder-text`
function ladderText(texts: AuthoredTexts): Source | undefined {
  const sections = ["PC §14.2", "PC §14.3"].map((reference) => constitutionText(texts, reference));
  const [ladder, rules] = sections;
  if (ladder === undefined || rules === undefined) return undefined;
  return { version: ladder.version, content: `${ladder.text}\n\n${rules.text}` };
}

// INPUT_ARTIFACT_SOURCES, `capability-text`
function capabilityText(texts: AuthoredTexts, aim: string): Source | undefined {
  const found = constitutionText(texts, aim);
  return found === undefined ? undefined : { version: found.version, content: found.text };
}

// INPUT_ARTIFACT_SOURCES, `refused-runtime-turn`: at most two, those of this request
function refusedTurns(record: FlightRecord, turnIndex: number, retry: number): Source | undefined {
  const from = retry - (retry % MODEL_CALL_ATTEMPTS);
  const refused = record
    .filter(isRuntime)
    .filter((e) => e.turnIndex === turnIndex && e.retry >= from && e.retry < retry && e.data.outcome === "refused")
    .sort((a, b) => a.retry - b.retry);
  if (refused.length === 0) return undefined;
  return {
    version: refused.map(keyOf).join(", "),
    content: refused.map((e) => ({ turn: e.data.output, reasons: e.data.reasons })),
  };
}

const present = (sources: Partial<Record<keyof Sources, Source | undefined>>): Sources => {
  const loaded: [string, Source | undefined][] = Object.entries(sources);
  return Object.fromEntries(loaded.filter(([, source]) => source !== undefined));
};

// runtime-input-contract.ts; INPUT_ARTIFACT_SOURCES
function runtimeSources(
  texts: AuthoredTexts,
  models: Models,
  record: FlightRecord,
  turnIndex: number,
  retry: number,
): { sources: Sources; model: ModelChoice; state: RunState } {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  const last = record.at(-1);
  if (pkg === null || bundle === undefined || last === undefined) throw new Error("the flight holds no flown package");
  const read = keyOf(last);
  const state: RunState = { nextTurnIndex: turnIndex, pilotRepliesSoFar: turnIndex - 1 };
  const first = firstCall(record);
  const current: Sources = present({
    "role-contract": file(texts, ROLE_CONTRACT_FILES.Runtime),
    "capability-text": capabilityText(texts, pkg.references.capability),
    "scaffold-ladder-text": ladderText(texts),
    "collins-grounding-policy": file(texts, "collins-grounding-policy.md"),
  });
  const sources = present({
    ...(first?.kept ?? current),
    "flight-package": { version: pkg.id, content: pkg },
    "collins-evidence-bundle": { version: keyOf(bundle), content: bundle.data },
    "runtime-move-schema": {
      version: `runtime-move.schema ${RUNTIME_MOVE_SCHEMA_VERSION}, collins-response.schema ${COLLINS_RESPONSE_SCHEMA_VERSION}`,
      content: z.toJSONSchema(RuntimeTurn),
    },
    "run-state": { version: read, content: state },
    "flight-transcript": { version: read, content: flightTranscript(record) },
    "runtime-moves": { version: read, content: runtimeMoves(record) },
    "refused-runtime-turn": refusedTurns(record, turnIndex, retry),
  });
  return { sources, model: first?.model ?? models.Runtime, state };
}

// SC §6.9, §11.4: the Runtime's context for one attempt, built from the flight record and the authored texts
export function runtimeContext(
  texts: AuthoredTexts,
  models: Models,
  record: FlightRecord,
  turnIndex: number,
  retry: number,
): { context: Context; model: ModelChoice; state: RunState; pkg: FlightPackage } {
  const pkg = flownPackage(record);
  if (pkg === null) throw new Error("the flight holds no flown package");
  const { sources, model, state } = runtimeSources(texts, models, record, turnIndex, retry);
  const context = assembleContext(RUNTIME_INPUT_CONTRACT, sources);
  if (!context.ok) throw new Error(`the Runtime's context cannot be assembled: ${context.reasons.join("; ")}`);
  return { context: context.value, model, state, pkg };
}

// RC-01, RC-02; MVP §4; MVP §11, *How the application runs*, *The Run Harness*, *Errors, retries and logs*
export async function runtimeTurn(
  services: RuntimeServices,
  pilotId: string,
  flightId: string,
  turnIndex: number,
  sink: TurnSink,
  firstRetry = 0,
): Promise<Generation<RuntimeTurn>> {
  let shown = false;
  const ended = () => hasEnded(services.store, pilotId, flightId);
  const taken = async () =>
    (await services.store.flight(pilotId, flightId)).some(
      (e) => isRuntime(e) && e.turnIndex === turnIndex && e.data.outcome === "delivered",
    );
  return retried(async (retry, previous) => {
    if (previous !== undefined && ((await ended()) || (await taken()))) return previous;
    if (shown) sink.restart();
    shown = false;
    const record = await services.store.flight(pilotId, flightId);
    const { context, model, state, pkg } = runtimeContext(services.texts, services.models, record, turnIndex, retry);
    return generate(services, {
      pilotId,
      key: { flightId, step: "runtime", attempt: "", turnIndex, retry },
      component: "Runtime",
      contract: RUNTIME_INPUT_CONTRACT,
      context,
      model,
      output: {
        name: "RuntimeTurn",
        version: RUNTIME_MOVE_SCHEMA_VERSION,
        schema: RuntimeTurn,
        check: (turn) => reasonsOf(checkRuntimeTurn(turn, pkg, state)),
      },
      streamed: {
        checkedFirst: {
          field: "move",
          check: (move) => reasonsOf(checkRuntimeMove(move, pkg, state)),
          passed: (move) => {
            const parsed = RuntimeMove.safeParse(move);
            if (!parsed.success) return;
            shown = true;
            sink.voice(parsed.data.voice);
          },
        },
        words: "message",
        sendWords: (words) => {
          shown = true;
          sink.words(words);
        },
        ended: { check: ended, reason: AFTER_THE_FLIGHT_ENDED },
        taken: { check: taken, reason: SECOND_USED_OUTPUT },
      },
    });
  }, firstRetry);
}
