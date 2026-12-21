import { z } from "zod/v4";
import type { EvaluationReport } from "@/authored/evaluation-report.schema";
import type { FlightPackage } from "@/authored/flight-package.schema";
import { keyOf, MODEL_CALL_STEPS, type FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import type { QualityGateReport } from "@/authored/quality-gate-report.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import type { SessionEvidencePackage } from "@/authored/session-evidence-package.schema";
import type { LlmComponent, Stamp } from "@/authored/stamp.schema";
import type { FlightStep } from "./back-office-reading";
import { consolidationStands } from "./consolidation";
import { feedbackRecord } from "./flight-record-views";

// #179: how a step is tied to another. Only a model call's recorded parts name what went into it; for a step of our
// code or of the pilot, what came before it is read from the order the Run Harness runs steps, never from the record.
export type Link = {
  key: string;
  how: "named in its recorded context" | "tried again" | "inferred from the order code runs";
};

// #179: a part of a model call's assembled context, whole, as it compares with the same component's call before.
export interface ComparedPart {
  artifact: string;
  version: string;
  size: number;
  content: unknown;
  sinceTheCallBefore: "first" | "new" | "changed" | "same";
}

type RecordedObjectName =
  | "Flight Package"
  | "Quality Gate Report"
  | "Evaluation Report"
  | "Consolidation"
  | "Session Evidence Package"
  | "Feedback Record";

export interface OpenedStep {
  // The step's place in the flight's recorded order, counted from 1, and how many steps the flight holds.
  number: number;
  count: number;
  step: FlightStep;
  // The event whole, as the store reads it (ADR 0001), its context and request included.
  event: FlightEvent;
  wentIn: Link[];
  context: { callBefore: string | null; parts: ComparedPart[]; request: unknown } | null;
  call: {
    model: string;
    effort: string;
    stamp: Stamp;
    usage: { input: number; output: number; cacheRead: number; cacheWrite: number } | null;
    stopReason: string | null;
    requestId: string | null;
  } | null;
  timing: { at: string; firstWordAt: string | null; stepBeforeAt: string | null };
  came: {
    outcome: FlightStep["outcome"];
    reasons: string[];
    error: { message: string; retryable: boolean } | null;
    output: unknown;
    runtimeTurn: RuntimeTurn | null;
  };
  recordedObject: { name: RecordedObjectName; object: unknown } | null;
  passedOn: Link[];
  // Each step a link names, with its place in recorded order.
  linked: Record<string, { number: number; step: FlightStep }>;
}

// The objects the reading module builds once for a flight (back-office-reading.ts, `viewsOf`).
export interface BuiltObjects {
  flightPackage: FlightPackage | null;
  qualityGateReports: QualityGateReport[];
  evaluationReports: EvaluationReport[];
  sessionEvidencePackage: SessionEvidencePackage | null;
}

type ModelEvent = Extract<FlightEvent, { step: keyof typeof MODEL_CALL_STEPS }>;
const isModelCall = (e: FlightEvent): e is ModelEvent => e.step in MODEL_CALL_STEPS;

const RecordedContext = z.object({
  parts: z.array(z.object({ artifact: z.string(), version: z.string(), content: z.unknown() })),
  request: z.unknown(),
});

const sizeOf = (content: unknown) => (typeof content === "string" ? content : JSON.stringify(content)).length;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// #179: the same component's call before, at the same step of the flight.
export const callBefore = (steps: readonly FlightStep[], at: number): FlightStep | undefined => {
  const step = steps[at];
  return step?.parts === null ? undefined : steps.slice(0, at).findLast((s) => s.step === step?.step);
};

function compared(event: ModelEvent, before: FlightEvent | undefined) {
  const { parts, request } = RecordedContext.parse(event.data.context);
  const earlier =
    before !== undefined && isModelCall(before) ? RecordedContext.parse(before.data.context).parts : undefined;
  return {
    request,
    parts: parts.map((p): ComparedPart => {
      const was = earlier?.find((q) => q.artifact === p.artifact);
      return {
        ...p,
        size: sizeOf(p.content),
        sinceTheCallBefore:
          earlier === undefined
            ? "first"
            : was === undefined
              ? "new"
              : same(was.content, p.content)
                ? "same"
                : "changed",
      };
    }),
  };
}

const FEEDBACK_STEPS: ReadonlySet<string> = new Set([
  "feedback opened",
  "pilot dispute turn",
  "dispute talk",
  "talk ended",
  "dispute decision",
  "acknowledgment",
]);

function recordedObjectOf(record: FlightRecord, built: BuiltObjects, event: FlightEvent): OpenedStep["recordedObject"] {
  const key = keyOf(event);
  const report = built.evaluationReports.find((r) => r.id === key);
  if (report !== undefined) return { name: "Evaluation Report", object: report };
  if (event.step === "package flown" && built.flightPackage !== null)
    return { name: "Flight Package", object: built.flightPackage };
  const gate = built.qualityGateReports.find((r) => r.id === key);
  if (gate !== undefined) return { name: "Quality Gate Report", object: gate };
  if (event.step === "session evidence package" && built.sessionEvidencePackage !== null)
    return { name: "Session Evidence Package", object: built.sessionEvidencePackage };
  if (event.step === "consolidator") {
    const stands = consolidationStands(event.flightId, record);
    if (stands.stands === "shown" && stands.consolidation.id === key)
      return { name: "Consolidation", object: stands.consolidation };
  }
  if (FEEDBACK_STEPS.has(event.step))
    return {
      name: "Feedback Record",
      object: feedbackRecord(record).filter((p) => p.feedbackId === event.attempt),
    };
  return null;
}

function linksInto(step: FlightStep): Link[] {
  return [
    ...(step.retryOf === null ? [] : [{ key: step.retryOf, how: "tried again" } as const]),
    ...step.given.map((key) => ({ key, how: "named in its recorded context" }) as const),
    ...step.follows.map((key) => ({ key, how: "inferred from the order code runs" }) as const),
  ];
}

// #179: one step whole. `record` and `steps` are the flight without its contexts; `event` and `before` are read whole.
export function openedStep({
  record,
  steps,
  at,
  event,
  before,
  built,
}: {
  record: FlightRecord;
  steps: readonly FlightStep[];
  at: number;
  event: FlightEvent;
  before: FlightEvent | undefined;
  built: BuiltObjects;
}): OpenedStep {
  const step = steps[at];
  if (step === undefined) throw new Error("the step opened is not in the flight");
  const byKey = new Map(steps.map((s) => [s.key, s]));
  const wentIn = linksInto(step);
  const passedOn = step.passedTo.flatMap((key) => {
    const to = byKey.get(key);
    return to === undefined
      ? []
      : linksInto(to)
          .filter((l) => l.key === step.key)
          .map((l) => ({ ...l, key }));
  });
  const calledBefore = before === undefined ? [] : [keyOf(before)];
  const linked = Object.fromEntries(
    [...wentIn.map((l) => l.key), ...passedOn.map((l) => l.key), ...calledBefore].flatMap((key) => {
      const number = steps.findIndex((s) => s.key === key);
      const found = steps[number];
      return found === undefined ? [] : [[key, { number: number + 1, step: found }]];
    }),
  );
  const model = isModelCall(event) ? event : null;
  const turn = event.step === "runtime" ? RuntimeTurn.safeParse(event.data.output) : undefined;
  return {
    number: at + 1,
    count: steps.length,
    step,
    event,
    wentIn,
    context:
      model === null ? null : { callBefore: before === undefined ? null : keyOf(before), ...compared(model, before) },
    call:
      model === null
        ? null
        : {
            model: model.data.stamp.model,
            effort: model.data.stamp.effort,
            stamp: model.data.stamp,
            usage: model.data.usage ?? null,
            stopReason: model.data.stopReason ?? null,
            requestId: model.data.requestId ?? null,
          },
    timing: {
      at: event.at,
      firstWordAt: model?.data.firstWordAt ?? null,
      stepBeforeAt: steps[at - 1]?.timing.at ?? null,
    },
    came: {
      outcome: step.outcome,
      reasons: model?.data.reasons ?? [],
      error: model?.data.error ?? null,
      output: model === null ? null : (model.data.output ?? null),
      runtimeTurn: turn?.success === true ? turn.data : null,
    },
    recordedObject: recordedObjectOf(record, built, event),
    passedOn,
    linked,
  };
}

// #179: for each component, the parts its calls received, and the parts any other component received that it never saw.
export function whoWasGivenWhat(steps: readonly FlightStep[]): {
  component: LlmComponent;
  received: { artifact: string; calls: number }[];
  neverSaw: string[];
}[] {
  const byComponent = new Map<LlmComponent, Map<string, number>>();
  const every: string[] = [];
  for (const s of steps) {
    if (s.stamp === null || s.parts === null) continue;
    const received = byComponent.get(s.stamp.component) ?? new Map<string, number>();
    for (const artifact of new Set(s.parts.map((p) => p.artifact))) {
      received.set(artifact, (received.get(artifact) ?? 0) + 1);
      if (!every.includes(artifact)) every.push(artifact);
    }
    byComponent.set(s.stamp.component, received);
  }
  return [...byComponent].map(([component, received]) => ({
    component,
    received: [...received].map(([artifact, calls]) => ({ artifact, calls })),
    neverSaw: every.filter((a) => !received.has(a)),
  }));
}

const EXCERPT = 60;

const stringsIn = (value: unknown): string[] =>
  typeof value === "string"
    ? [value]
    : Array.isArray(value)
      ? value.flatMap(stringsIn)
      : typeof value === "object" && value !== null
        ? Object.values(value).flatMap(stringsIn)
        : [];

// #179: text found within one flight, in what each step recorded; a model call's context, which repeats the flight's
// own text in every call, is left out, and is read by opening the step.
export function foundIn(steps: readonly FlightStep[], text: string): { key: string; excerpt: string }[] {
  const wanted = text.trim().toLowerCase();
  if (wanted === "") return [];
  return steps.flatMap((s) => {
    const recorded: Record<string, unknown> = { ...s.event.data };
    const said = stringsIn(Object.entries(recorded).flatMap(([key, value]) => (key === "context" ? [] : [value]))).find(
      (t) => t.toLowerCase().includes(wanted),
    );
    if (said === undefined) return [];
    const found = said.toLowerCase().indexOf(wanted);
    const from = Math.max(0, found - EXCERPT);
    const to = found + wanted.length + EXCERPT;
    return [{ key: s.key, excerpt: `${from > 0 ? "…" : ""}${said.slice(from, to)}${to < said.length ? "…" : ""}` }];
  });
}
