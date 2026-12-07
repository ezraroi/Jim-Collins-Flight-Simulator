// #79, *The context each model receives*; SC §6.9, §11.4, §16.8
import { readFileSync } from "node:fs";
import { z } from "zod/v4";
import { FlightEvent, FlightRecord, MODEL_CALL_STEPS } from "@/authored/flight-record.schema";
import type { PracticeBrief } from "@/authored/practice-brief.schema";
import { loadAuthoredTexts, type AuthoredTexts } from "./authored-texts";
import type { Collins } from "./collins";
import { field } from "./field";
import type { JobData, JobName, JobQueue } from "./jobs";
import { packageAttempt, prepareFlight } from "./prepare-flight";
import { selectPractice, strategyOf } from "./select-practice";

const FIXTURE: unknown = JSON.parse(readFileSync(new URL("./fixtures/flight-01-record.json", import.meta.url), "utf8"));
const STRATEGY = strategyOf(loadAuthoredTexts());

const marked = (value: unknown, marker: string): unknown =>
  typeof value === "string"
    ? `${value} ${marker}`
    : Array.isArray(value)
      ? value.map((v) => marked(v, marker))
      : typeof value === "object" && value !== null
        ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, marked(v, marker)]))
        : value;

// fixtures/flight-01-record.json; SC §16.8
export function flownBy(
  pilotId: string,
  flightId: string,
  at: () => string,
  marker: string,
  markPackage: boolean,
): FlightEvent[] {
  const events = FlightRecord.parse(FIXTURE).map((event) => {
    const moved = { ...event, pilotId, flightId, at: at() };
    if (moved.step === "pilot message" || moved.step === "pilot dispute turn" || moved.step === "acknowledgment")
      return FlightEvent.parse({ ...moved, data: { ...moved.data, text: marked(moved.data.text, marker) } });
    if (moved.step === "feedback opened" && moved.data.pilotText !== undefined)
      return FlightEvent.parse({ ...moved, data: { ...moved.data, pilotText: marked(moved.data.pilotText, marker) } });
    if (!(moved.step in MODEL_CALL_STEPS) || !("stamp" in moved.data)) return FlightEvent.parse(moved);
    const output: unknown =
      moved.step === "package designer" && !markPackage
        ? {
            ...Object(moved.data.output),
            collinsResponses: [{ conceptNamed: marker, response: "withhold", where: marker }],
          }
        : marked(moved.data.output, marker);
    return FlightEvent.parse({
      ...moved,
      data: {
        ...moved.data,
        output,
        context: { parts: [{ artifact: "role-contract", version: "fixture", content: marker }], request: {} },
        stamp: { ...moved.data.stamp, producedWith: { "role-contract": "fixture" } },
      },
    });
  });
  const [first] = events;
  if (first === undefined) throw new Error("the fixture holds no events");
  return [...events, FlightEvent.parse({ ...first, step: "debrief closed", at: at(), data: {} })];
}

export function insertAfter(text: string, heading: RegExp, marker: string): string {
  const lines = text.split("\n");
  const at = lines.findIndex((l) => heading.test(l));
  if (at === -1) throw new Error(`no heading ${String(heading)}`);
  lines.splice(at + 1, 0, "", marker);
  return lines.join("\n");
}

export function editedTexts(texts: AuthoredTexts, edits: Record<string, (text: string) => string>): AuthoredTexts {
  const edited = new Map(texts);
  for (const [name, change] of Object.entries(edits)) edited.set(name, change(edited.get(name) ?? ""));
  return edited;
}

// PC §9, §9.4; constitution-texts.md
export const markOtherAims = (text: string, marker: string): string =>
  [/^## 9\.2 /, /^## 9\.3 /, /^## 9\.5 /, /^## 9\.6 /].reduce((t, heading) => insertAfter(t, heading, marker), text);

// SC §9.1; package-designer-input-contract.ts; package-quality-gate-input-contract.ts
export function briefFor(
  collins: Collins,
  pilotId: string,
  flightId: string,
  at: string,
  marker: string,
  change: Partial<PracticeBrief> = {},
): FlightEvent {
  const drawn: PracticeBrief = selectPractice(collins, STRATEGY, [], flightId);
  return FlightEvent.parse({
    flightId,
    pilotId,
    step: "practice brief",
    attempt: "",
    turnIndex: 0,
    retry: 0,
    at,
    data: {
      ...drawn,
      aim: "PC §9.4 Investigation",
      scenarioVariationConstraints: { minimumStructuralDifferences: 1 },
      selectionRationale: marker,
      producedWith: { ...drawn.producedWith, planted: marker },
      ...change,
    },
  });
}

const Parts = z.array(z.object({ artifact: z.string(), version: z.string(), content: z.unknown() }));

// #79, *Context Assembler*; MVP §5, row 5
export const contextPartsOf = (event: FlightEvent) =>
  Parts.parse(field("context" in event.data ? event.data.context : undefined, "parts"));

// MVP §11, *The model*
const Block = z
  .object({
    type: z.literal("text"),
    text: z.string(),
    cache_control: z
      .object({ type: z.literal("ephemeral"), ttl: z.literal("1h") })
      .strict()
      .optional(),
  })
  .strict();
export const RenderedRequest = z.object({
  system: z.array(Block),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.array(Block) }).strict()),
});

// MVP §5, row 5; MVP §11, *The model*
export const contextRequestOf = (event: FlightEvent) =>
  RenderedRequest.parse(field("context" in event.data ? event.data.context : undefined, "request"));

// MVP §11, *The model*
export const turnsIn = (request: z.infer<typeof RenderedRequest>) =>
  request.messages.map((m): [string, string[]] => [
    m.role,
    m.content.map((b) => b.text).filter((t) => !t.startsWith("<artifact ")),
  ]);

type PreparationServices = Omit<Parameters<typeof prepareFlight>[0], "queue">;

// MVP §11, *The Run Harness*
export function heldJobs(): JobQueue & { sent: { name: JobName; data: JobData<JobName> }[] } {
  const sent: { name: JobName; data: JobData<JobName> }[] = [];
  return {
    sent,
    send(name, data) {
      sent.push({ name, data });
      return Promise.resolve();
    },
  };
}

// MVP §11, *The Run Harness*
export async function runPreparation(services: PreparationServices, data: unknown) {
  const queue = heldJobs();
  const withQueue = { ...services, queue };
  await prepareFlight(withQueue, data);
  for (let ran = 0; ran < queue.sent.length; ran++) {
    const job = queue.sent[ran];
    if (job?.name === "package-attempt") await packageAttempt(withQueue, job.data);
  }
  return queue.sent;
}
