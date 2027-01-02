import assert from "node:assert/strict";
import { z } from "zod/v4";
import { CollinsEvidenceBundle } from "./collins-evidence-bundle.schema";
import { SharedQuotes } from "./consolidator-output.schema";
import { Acknowledgment, FeedbackOpened, PilotDisputeTurn } from "./feedback-record.schema";
import { FlightLanguage } from "./flight-languages";
import { PracticeBrief } from "./practice-brief.schema";
import { CodeCheck, GateVerdict } from "./quality-gate-report.schema";
import type { SessionAnalyzerOutput } from "./session-analyzer-output.schema";
import { DroppedDeclaration, SessionEvidenceJoin, UndeclaredHelpComparison } from "./session-evidence-package.schema";
import { LlmComponent, Stamp } from "./stamp.schema";

export const FLIGHT_RECORD_SCHEMA_VERSION = "0.19";

const id = z.string().min(1);
const text = z.string().min(1);

/** MVP §11 */
export const Step = z.enum([
  "request",
  "practice brief",
  "preparation chosen",
  "preparation opened",
  "bundle",
  "package designer",
  "code checks",
  "package quality gate",
  "quality gate report",
  "package loop exhausted",
  "preparation failed",
  "package flown",
  "scene shown",
  "pilot message",
  "runtime",
  "end flight",
  "consolidator",
  "consolidation failed",
  "consolidation closed",
  "evaluator",
  "debrief failed",
  "debrief shown",
  "feedback opened",
  "pilot dispute turn",
  "dispute talk",
  "talk ended",
  "dispute decision",
  "decision failed",
  "acknowledgment",
  "debrief closed",
  "session analyzer",
  "session analyzer failed",
  "session analyzer reopened",
  "session evidence package",
  "undeclared-help comparison",
  "dropped declarations",
  "shared quotes",
  "note",
]);

/** MVP §11, *The Run Harness* */
type AttemptPart = "none" | "package" | "preparation" | "dispute or first debrief" | "dispute" | "note";

/** MVP §11, *The Run Harness* */
export const KEY_PARTS: Record<z.infer<typeof Step>, { attempt: AttemptPart; turnIndex: boolean; retry: boolean }> = {
  request: { attempt: "none", turnIndex: false, retry: false },
  "practice brief": { attempt: "none", turnIndex: false, retry: false },
  "preparation chosen": { attempt: "preparation", turnIndex: false, retry: false },
  "preparation opened": { attempt: "none", turnIndex: false, retry: false },
  bundle: { attempt: "none", turnIndex: false, retry: false },
  "package designer": { attempt: "package", turnIndex: true, retry: true },
  "code checks": { attempt: "package", turnIndex: false, retry: false },
  "package quality gate": { attempt: "package", turnIndex: false, retry: true },
  "quality gate report": { attempt: "package", turnIndex: false, retry: false },
  "package loop exhausted": { attempt: "none", turnIndex: false, retry: false },
  "preparation failed": { attempt: "none", turnIndex: false, retry: false },
  "package flown": { attempt: "none", turnIndex: false, retry: false },
  "scene shown": { attempt: "none", turnIndex: false, retry: false },
  "pilot message": { attempt: "none", turnIndex: true, retry: false },
  runtime: { attempt: "none", turnIndex: true, retry: true },
  "end flight": { attempt: "none", turnIndex: false, retry: false },
  consolidator: { attempt: "none", turnIndex: false, retry: true },
  "consolidation failed": { attempt: "none", turnIndex: false, retry: true },
  "consolidation closed": { attempt: "none", turnIndex: false, retry: false },
  evaluator: { attempt: "none", turnIndex: false, retry: true },
  "debrief failed": { attempt: "none", turnIndex: false, retry: true },
  "debrief shown": { attempt: "dispute or first debrief", turnIndex: false, retry: false },
  "feedback opened": { attempt: "dispute", turnIndex: false, retry: false },
  "pilot dispute turn": { attempt: "dispute", turnIndex: true, retry: false },
  "dispute talk": { attempt: "dispute", turnIndex: true, retry: true },
  "talk ended": { attempt: "dispute", turnIndex: false, retry: false },
  "dispute decision": { attempt: "dispute", turnIndex: false, retry: true },
  "decision failed": { attempt: "dispute", turnIndex: false, retry: true },
  acknowledgment: { attempt: "dispute", turnIndex: false, retry: false },
  "debrief closed": { attempt: "none", turnIndex: false, retry: false },
  "session analyzer": { attempt: "none", turnIndex: false, retry: true },
  "session analyzer failed": { attempt: "none", turnIndex: false, retry: true },
  "session analyzer reopened": { attempt: "none", turnIndex: false, retry: true },
  "session evidence package": { attempt: "none", turnIndex: false, retry: false },
  "undeclared-help comparison": { attempt: "none", turnIndex: false, retry: false },
  "dropped declarations": { attempt: "none", turnIndex: false, retry: false },
  "shared quotes": { attempt: "none", turnIndex: false, retry: false },
  note: { attempt: "note", turnIndex: false, retry: false },
};

type StepKind = {
  by: "the pilot" | "a model" | "our code";
  failedForGood?: true;
  afterTheFlight?: "consolidation" | "debrief" | "session analysis" | "disputes and feedback";
  feedbackRecord?: true;
};

/** MVP §11, *The Run Harness*; feedback-record.schema.ts */
export const STEP_KINDS: Record<z.infer<typeof Step>, StepKind> = {
  request: { by: "the pilot" },
  "practice brief": { by: "our code" },
  "preparation chosen": { by: "our code" },
  "preparation opened": { by: "our code" },
  bundle: { by: "our code" },
  "package designer": { by: "a model" },
  "code checks": { by: "our code" },
  "package quality gate": { by: "a model" },
  "quality gate report": { by: "our code" },
  "package loop exhausted": { by: "our code" },
  "preparation failed": { by: "our code", failedForGood: true },
  "package flown": { by: "our code" },
  "scene shown": { by: "the pilot" },
  "pilot message": { by: "the pilot" },
  runtime: { by: "a model" },
  "end flight": { by: "the pilot" },
  consolidator: { by: "a model", afterTheFlight: "consolidation" },
  "consolidation failed": { by: "our code", failedForGood: true, afterTheFlight: "consolidation" },
  "consolidation closed": { by: "the pilot", afterTheFlight: "consolidation" },
  evaluator: { by: "a model", afterTheFlight: "debrief" },
  "debrief failed": { by: "our code", failedForGood: true, afterTheFlight: "debrief" },
  "debrief shown": { by: "the pilot", afterTheFlight: "debrief" },
  "feedback opened": { by: "the pilot", afterTheFlight: "disputes and feedback", feedbackRecord: true },
  "pilot dispute turn": { by: "the pilot", afterTheFlight: "disputes and feedback", feedbackRecord: true },
  "dispute talk": { by: "a model", afterTheFlight: "disputes and feedback", feedbackRecord: true },
  "talk ended": { by: "the pilot", afterTheFlight: "disputes and feedback", feedbackRecord: true },
  "dispute decision": { by: "a model", afterTheFlight: "disputes and feedback", feedbackRecord: true },
  "decision failed": { by: "our code", failedForGood: true, afterTheFlight: "disputes and feedback" },
  acknowledgment: { by: "our code", afterTheFlight: "disputes and feedback", feedbackRecord: true },
  "debrief closed": { by: "the pilot", afterTheFlight: "debrief" },
  "session analyzer": { by: "a model", afterTheFlight: "session analysis" },
  "session analyzer failed": { by: "our code", failedForGood: true, afterTheFlight: "session analysis" },
  "session analyzer reopened": { by: "our code", afterTheFlight: "session analysis" },
  "session evidence package": { by: "our code", afterTheFlight: "session analysis" },
  "undeclared-help comparison": { by: "our code", afterTheFlight: "session analysis" },
  "dropped declarations": { by: "our code", afterTheFlight: "session analysis" },
  "shared quotes": { by: "our code", afterTheFlight: "debrief" },
  note: { by: "our code" },
};

export const MODEL_CALL_STEPS = {
  "package designer": "Package Designer",
  "package quality gate": "Package Quality Gate",
  runtime: "Runtime",
  consolidator: "Consolidator",
  evaluator: "Evaluator",
  "dispute talk": "Evaluator",
  "dispute decision": "Evaluator",
  "session analyzer": "Session Analyzer",
} as const satisfies Partial<Record<z.infer<typeof Step>, z.infer<typeof LlmComponent>>>;

/** MVP §11, model rule 1 */
export const Usage = z
  .object({
    input: z.number().int().min(0),
    output: z.number().int().min(0),
    cacheRead: z.number().int().min(0),
    cacheWrite: z.number().int().min(0),
  })
  .strict();

/** MVP §11, *The model*; #185 */
export const PaidBy = z.enum(["api", "subscription"]);
export type PaidBy = z.infer<typeof PaidBy>;

/** MVP §5, row 4; MVP §9; MVP §11, *The Run Harness*, *How the application runs*, model rule 1; IF-14 */
const modelCall = (component: z.infer<typeof LlmComponent>, streams = false) =>
  z
    .object({
      context: z
        .unknown()
        .refine((c) => c !== undefined && c !== null, { error: "a model call keeps its full assembled context" })
        .describe(
          "The full assembled context, and the request our code built from it: exactly as sent on the API; on the Claude subscription, Claude Code sends it with additions of its own. Its shape is the Context Assembler's. MVP §5, row 5; SC §11.4.",
        ),
      outputSchema: z.object({ name: text, version: text }).strict().describe("The schema the output is read under."),
      outcome: z.enum(["accepted", "delivered", "refused", "failed", "stopped"]),
      output: z
        .unknown()
        .optional()
        .describe(
          "As the model returned it, whole: its JSON, or its text where it is not JSON. Absent on a failed or stopped call.",
        ),
      reasons: z
        .array(text)
        .min(1)
        .optional()
        .describe("Required on a refused output: each schema issue or check that failed."),
      error: z
        .object({
          message: text,
          retryable: z
            .boolean()
            .describe("False for a request the API refuses outright, which is not retried (MVP §11)."),
          atUsageLimit: z
            .literal(true)
            .optional()
            .describe(
              "The Claude subscription's usage limit was reached: code does not retry the call by itself, and it may be tried again later. MVP §11, *The model*.",
            ),
        })
        .strict()
        .optional()
        .describe("Required on a failed call."),
      firstWordAt: z.iso
        .datetime()
        .optional()
        .describe(
          "When the first word of a streamed turn reached the pilot; required on a used streamed call, absent on a call whose words never reached the pilot. MVP §5, row 4; MVP §11.",
        ),
      stopReason: text
        .optional()
        .describe(
          "Why the API says the reply ended, as it says it, such as end_turn or max_tokens; absent where the API gave none. A reply cut off at its maximum output length is refused. MVP §11, model rule 1.",
        ),
      usage: Usage.optional().describe(
        "The tokens the call used, as the API reports them: input, output, read from the prompt cache, and written to it. Required on an accepted, delivered or refused call. MVP §11, model rule 1.",
      ),
      requestId: text
        .optional()
        .describe(
          "The API's ID for the request (`req_…`), or on the Claude subscription its ID for the reply (`msg_…`). Required wherever the API answered: on every call but a failed one, and on a failed one where the API gave it. MVP §11, model rule 1.",
        ),
      reply: z
        .array(z.looseObject({ type: z.enum(["text", "thinking", "redacted_thinking"]) }))
        .min(1)
        .optional()
        .describe(
          "The reply's content blocks, whole and as the API returned them, signed thinking blocks included, where the next turn of the conversation sends them back: required on a used turn 1 of the Package Designer, and absent everywhere else. MVP §11, model rule 1.",
        ),
      stamp: Stamp.describe("Written by code, never by the model. MVP §11, model rule 1."),
      paidBy: PaidBy.optional().describe(
        "What the call was paid with: API credit or the Claude subscription. Absent on a call recorded before version 0.14, which was paid with API credit. MVP §11, *The model*.",
      ),
      claudeCodeVersion: text
        .optional()
        .describe(
          "The version of Claude Code that sent the call; on the Claude subscription only. MVP §11, *The model*.",
        ),
    })
    .strict()
    .check(
      z.superRefine((call, ctx) => {
        if (call.stamp.component !== component) {
          ctx.addIssue({ code: "custom", path: ["stamp", "component"], message: `this step calls the ${component}` });
        }
        const runtime = component === "Runtime";
        if (call.outcome === (runtime ? "accepted" : "delivered")) {
          ctx.addIssue({
            code: "custom",
            path: ["outcome"],
            message: runtime ? "a Runtime turn is delivered, not accepted" : "only a Runtime turn is delivered",
          });
        }
        if (call.outcome === "stopped" && !(runtime && streams)) {
          ctx.addIssue({
            code: "custom",
            path: ["outcome"],
            message: "only a streaming Runtime turn is stopped, by End flight (IF-14)",
          });
        }
        if ((call.outcome === "failed" || call.outcome === "stopped") !== (call.output === undefined)) {
          ctx.addIssue({
            code: "custom",
            path: ["output"],
            message: "every call but a failed or stopped one keeps its whole output, and those keep none",
          });
        }
        if ((call.outcome === "refused") !== (call.reasons !== undefined)) {
          ctx.addIssue({ code: "custom", path: ["reasons"], message: "a refused output, and only one, says why" });
        }
        const answered = call.outcome === "accepted" || call.outcome === "delivered" || call.outcome === "refused";
        if (answered && call.usage === undefined) {
          ctx.addIssue({
            code: "custom",
            path: ["usage"],
            message: "an accepted, delivered or refused call keeps its usage",
          });
        }
        if (call.outcome !== "failed" && call.requestId === undefined) {
          ctx.addIssue({
            code: "custom",
            path: ["requestId"],
            message: "a call the API answered keeps its request ID",
          });
        }
        if ((call.outcome === "failed") !== (call.error !== undefined)) {
          ctx.addIssue({ code: "custom", path: ["error"], message: "a failed call, and only one, keeps its error" });
        }
        if (call.firstWordAt !== undefined && !streams) {
          ctx.addIssue({
            code: "custom",
            path: ["firstWordAt"],
            message: "only a conversation turn streams: a Runtime turn or a dispute-talk turn",
          });
        }
        const used = call.outcome === "accepted" || call.outcome === "delivered";
        if (streams && (used || call.outcome === "stopped") && call.firstWordAt === undefined) {
          ctx.addIssue({
            code: "custom",
            path: ["firstWordAt"],
            message: "a used or stopped streamed call keeps when its first word reached the pilot",
          });
        }
      }),
    );

const nothing = z.object({}).strict();
const producedWith = z
  .record(z.string(), text)
  .refine((v) => Object.keys(v).length > 0, { error: "names at least one version" })
  .describe("The versions code made this decision under. SC §5.4.");

const eventKey = z
  .object({
    flightId: id,
    preparationId: id.optional(),
    step: Step,
    attempt: z.string(),
    turnIndex: z.number().int(),
    retry: z.number().int(),
  })
  .strict();

// DR-0027
const LISTS_WITH_IDS = ["observations", "interpretations"] as const satisfies readonly (keyof SessionAnalyzerOutput)[];
const LISTS_WITHOUT_IDS = [
  "declaredScaffolds",
  "detectedHelp",
  "givenFacts",
  "transferTests",
  "unknowable",
  "collinsResponses",
] as const satisfies readonly (keyof SessionAnalyzerOutput)[];

const DATA = {
  request: z
    .object({
      language: FlightLanguage.describe("The language the pilot chose for this flight, held to its end (IF-38)."),
    })
    .strict()
    .describe("The pilot asked for a flight. Each request is its own flight (PS-03)."),
  "practice brief": PracticeBrief.describe(
    "In a flight's own events, what the pilot needs next. In a preparation's, what the Package Designer was asked for. MVP §5; ADR 0003.",
  ),
  "preparation chosen": z
    .object({
      preparationId: id,
      from: z
        .enum(["the package store", "generation"])
        .describe("Whether a stored package met the need, or this flight's need opened the preparation."),
    })
    .strict()
    .describe(
      "The preparation whose package is to meet the flight's need. Its attempt is its number within the flight, and the last one stands (MVP §8; MVP §11, *The Run Harness*).",
    ),
  "preparation opened": z
    .object({ language: FlightLanguage.describe("The language the package is written in (IF-38).") })
    .strict()
    .describe("The first event of a preparation in the package store (MVP §5)."),
  bundle: CollinsEvidenceBundle.describe("Stored whole, once (CG-10, CG-11)."),
  "package designer": modelCall("Package Designer"),
  "code checks": z
    .object({ checks: z.array(CodeCheck).min(1) })
    .strict()
    .describe("The Package Quality Gate's code half on one package. SC §15.3."),
  "package quality gate": modelCall("Package Quality Gate"),
  "quality gate report": GateVerdict,
  "package loop exhausted": nothing.describe(
    "The Gate sent back the third Flight Package: a Run Harness event, not a verdict (MVP §11).",
  ),
  "preparation failed": nothing.describe(
    "The preparation's last attempt failed: a call's retries ran out, or the queue retries a job no more. The request is over (MVP §11; interface specification, IF-04, IF-06).",
  ),
  "package flown": z
    .object({
      packageAttempt: z.enum(["1", "2", "3"]).describe("Which package of the loop the pilot flies. MVP §5, row 3."),
    })
    .strict(),
  "scene shown": nothing.describe("The scene and the requested response were shown from the Flight Package (RC-02)."),
  "pilot message": z.object({ text }).strict().describe("Pilot message k answers Runtime turn k."),
  runtime: modelCall("Runtime", true),
  "end flight": nothing.describe("The pilot pressed End flight; only the pilot ends a flight (MVP §8, §11)."),
  consolidator: modelCall("Consolidator"),
  "consolidation failed": nothing.describe(
    "A consolidation job failed for good: the queue retries it no more, or it expired, or its context could not be assembled. Written once for each job, its retry that of the job's first attempt, and never after a Consolidator output was accepted or the pilot moved on (interface specification, IF-36).",
  ),
  "consolidation closed": nothing.describe(
    "The pilot moved on from the consolidation's screen to the debrief, once. A consolidation was shown when a Consolidator output was accepted before it (PC §12.10; interface specification, IF-35, IF-36).",
  ),
  evaluator: modelCall("Evaluator"),
  "debrief failed": nothing.describe(
    "A debrief job failed for good: the queue retries it no more, or it expired, or its context could not be assembled. Written once for each job, its retry that of the job's first attempt, and never after a report was accepted or the debrief shown (MVP §11; interface specification, IF-17).",
  ),
  "debrief shown": nothing.describe(
    "The pilot was shown the debrief, or with a dispute as its attempt, the corrected one.",
  ),
  "feedback opened": FeedbackOpened,
  "pilot dispute turn": PilotDisputeTurn,
  "dispute talk": modelCall("Evaluator", true),
  "talk ended": nothing.describe(
    "The pilot ended the dispute talk. The Evaluator ends it in its own output (`endsTalk`).",
  ),
  "dispute decision": modelCall("Evaluator"),
  "decision failed": nothing.describe(
    "A dispute-decision job failed for good: the queue retries it no more, or it expired, or its context could not be assembled. Written once for each job, its retry that of the job's first attempt, and never after the dispute's decision was accepted (MVP §11; interface specification, IF-25).",
  ),
  acknowledgment: Acknowledgment,
  "debrief closed": nothing.describe(
    "The pilot pressed Done and left the debrief. No dispute or feedback opens after it (MVP §9; interface specification, IF-19). Without a debrief shown, only when no report was accepted and an Evaluator call failed or was refused, or the debrief's job failed for good (IF-17).",
  ),
  "session analyzer": modelCall("Session Analyzer"),
  "session analyzer failed": z
    .object({ reason: text.describe("Why the Session Analyzer's work failed for good, as code found it.") })
    .strict()
    .describe(
      "A Session Analyzer job failed for good: the queue retries it no more, or it expired, or its context could not be assembled. Written once for each job, its retry that of the job's first attempt, and never after a Session Evidence Package (MVP §9; MVP §11, *The Run Harness*).",
    ),
  "session analyzer reopened": z
    .object({ reopenedBy: text.describe("Who asked for the Session Analyzer to run again.") })
    .strict()
    .describe(
      "The Session Analyzer's work, failed for good, is owed again because someone asked, after a fix. Its retry is the first retry of the run it opens, so it is written once for each run, and never after a Session Evidence Package (MVP §9; MVP §11, *The Run Harness*).",
    ),
  "session evidence package": SessionEvidenceJoin,
  "undeclared-help comparison": UndeclaredHelpComparison.omit({
    flightId: true,
    evaluationReportId: true,
    sessionEvidencePackageId: true,
    callsForDesignTeamRead: true,
  })
    .extend({ producedWith })
    .strict()
    .describe(
      "Code's comparison, kept as it was made. Whether it calls for the design-team read is read from its lists.",
    ),
  "dropped declarations": z.object({ producedWith, dropped: z.array(DroppedDeclaration) }).strict(),
  "shared quotes": SharedQuotes.omit({
    flightId: true,
    consolidationId: true,
    evaluationReportId: true,
    callsForDesignTeamRead: true,
  })
    .extend({ producedWith })
    .strict()
    .describe(
      "Code's record of the pilot quotes the consolidation and the debrief both cite, kept as it was made (#121's forks). Whether it calls for the design-team read is read from its list.",
    ),
  note: z
    .object({
      writtenBy: text.describe(
        'Who wrote the note: the name the writer gave in the back office, or "the coding agent".',
      ),
      text: text.describe("The note, as written. It is never edited; a second thought is a new note."),
      on: z
        .union([
          z.literal("the flight"),
          eventKey.describe("The five-part key of the one step of this flight the note is on."),
          z
            .object({
              call: eventKey
                .extend({ step: z.literal("session analyzer") })
                .describe("The five-part key of the call whose used Session Analyzer Output holds the entry."),
              entry: z
                .union([
                  z.object({ list: z.enum(LISTS_WITH_IDS), id }).strict(),
                  z.object({ list: z.enum(LISTS_WITHOUT_IDS), position: z.number().int().min(1) }).strict(),
                ])
                .describe(
                  "The entry: an observation or an interpretation by its ID, any other by its list and its position there, counted from 1.",
                ),
            })
            .strict()
            .describe("One entry of the flight's used Session Analyzer Output. DR-0027."),
        ])
        .describe(
          "What the note is on: the whole flight, one step of it, or one entry of its Session Analyzer Output.",
        ),
    })
    .strict()
    .describe(
      "A note the design team wrote from the design-team read, on the flight, on one step of it, or on one entry of its Session Analyzer Output (MVP §1, §5 row 10; DR-0027). Its attempt is its number within the flight. Which pilot flew the flight is the event's pilotId (MVP §9).",
    ),
} satisfies Record<z.infer<typeof Step>, z.ZodType>;

const base = {
  flightId: id,
  preparationId: id
    .optional()
    .describe(
      "On an event of the package store only: the preparation it belongs to, which takes the flight's place in its key. The flight and the pilot beside it are those of the record it is read into, and the package store holds neither. MVP §5; ADR 0003.",
    ),
  attempt: z.string().describe('Which package, dispute or note; "" where the step uses none.'),
  turnIndex: z
    .number()
    .int()
    .min(0)
    .describe(
      "The Runtime turn, the turn of a dispute talk, or the Package Designer's turn, 1 or 2; 0 where the step uses none.",
    ),
  retry: z.number().int().min(0).describe("0 for the first try of a model call; 0 where the step has no retries."),
  pilotId: id.describe("On every event: each pilot's records stay separate. SC §16.8."),
  at: z.iso.datetime().describe("When code wrote the event."),
  schemaVersion: z
    .string()
    .regex(/^\d+\.\d+$/)
    .optional()
    .describe(
      "The version of this schema the event was written under, which covers the shape of everything the event holds. The store writes it. Absent on an event written before version 0.9. MVP §11, *The flight record*.",
    ),
};

const eventFor = <S extends z.infer<typeof Step>>(step: S) =>
  z.object({ ...base, step: z.literal(step), data: DATA[step] }).strict();
const EVENT_SCHEMAS = {
  request: eventFor("request"),
  "practice brief": eventFor("practice brief"),
  "preparation chosen": eventFor("preparation chosen"),
  "preparation opened": eventFor("preparation opened"),
  bundle: eventFor("bundle"),
  "package designer": eventFor("package designer"),
  "code checks": eventFor("code checks"),
  "package quality gate": eventFor("package quality gate"),
  "quality gate report": eventFor("quality gate report"),
  "package loop exhausted": eventFor("package loop exhausted"),
  "preparation failed": eventFor("preparation failed"),
  "package flown": eventFor("package flown"),
  "scene shown": eventFor("scene shown"),
  "pilot message": eventFor("pilot message"),
  runtime: eventFor("runtime"),
  "end flight": eventFor("end flight"),
  consolidator: eventFor("consolidator"),
  "consolidation failed": eventFor("consolidation failed"),
  "consolidation closed": eventFor("consolidation closed"),
  evaluator: eventFor("evaluator"),
  "debrief failed": eventFor("debrief failed"),
  "debrief shown": eventFor("debrief shown"),
  "feedback opened": eventFor("feedback opened"),
  "pilot dispute turn": eventFor("pilot dispute turn"),
  "dispute talk": eventFor("dispute talk"),
  "talk ended": eventFor("talk ended"),
  "dispute decision": eventFor("dispute decision"),
  "decision failed": eventFor("decision failed"),
  acknowledgment: eventFor("acknowledgment"),
  "debrief closed": eventFor("debrief closed"),
  "session analyzer": eventFor("session analyzer"),
  "session analyzer failed": eventFor("session analyzer failed"),
  "session analyzer reopened": eventFor("session analyzer reopened"),
  "session evidence package": eventFor("session evidence package"),
  "undeclared-help comparison": eventFor("undeclared-help comparison"),
  "dropped declarations": eventFor("dropped declarations"),
  "shared quotes": eventFor("shared quotes"),
  note: eventFor("note"),
} satisfies { [S in z.infer<typeof Step>]: ReturnType<typeof eventFor<S>> };
const [firstEventSchema, ...otherEventSchemas] = Object.values(EVENT_SCHEMAS);
assert(firstEventSchema !== undefined);

export const FlightEvent = z.discriminatedUnion("step", [firstEventSchema, ...otherEventSchemas]).check(
  z.superRefine((e, ctx) => {
    const parts = KEY_PARTS[e.step];
    const attemptOk = {
      none: e.attempt === "",
      package: ["1", "2", "3"].includes(e.attempt),
      preparation: /^[1-9]\d*$/.test(e.attempt),
      "dispute or first debrief": true,
      dispute: e.attempt !== "",
      note: /^[1-9]\d*$/.test(e.attempt),
    }[parts.attempt];
    if (!attemptOk)
      ctx.addIssue({
        code: "custom",
        path: ["attempt"],
        message: `"${e.step}" takes attempt of kind ${parts.attempt}`,
      });
    if (
      e.preparationId === undefined
        ? e.step === "preparation opened"
        : !PREPARATION_STEPS.some((step) => step === e.step)
    )
      ctx.addIssue({
        code: "custom",
        path: ["preparationId"],
        message: `"${e.step}" ${e.preparationId === undefined ? "belongs to a preparation" : "belongs to no preparation"}`,
      });
    if (parts.turnIndex !== e.turnIndex > 0)
      ctx.addIssue({
        code: "custom",
        path: ["turnIndex"],
        message: `"${e.step}" ${parts.turnIndex ? "needs a turn index from 1" : "uses no turn index: 0"}`,
      });
    if (!parts.retry && e.retry !== 0)
      ctx.addIssue({ code: "custom", path: ["retry"], message: `"${e.step}" has no retries: 0` });
    if (e.step === "package designer" && e.turnIndex > 2)
      ctx.addIssue({ code: "custom", path: ["turnIndex"], message: "the Package Designer writes in two turns" });
    const reply = "reply" in e.data ? e.data.reply : undefined;
    const used = "outcome" in e.data && (e.data.outcome === "accepted" || e.data.outcome === "delivered");
    const keepsReply = e.step === "package designer" && e.turnIndex === 1 && used;
    if (keepsReply !== (reply !== undefined))
      ctx.addIssue({
        code: "custom",
        path: ["data", "reply"],
        message: "a used turn 1 of the Package Designer, and only one, keeps its reply whole",
      });
    const firstWordAt = "firstWordAt" in e.data ? e.data.firstWordAt : undefined;
    if (firstWordAt !== undefined && Date.parse(firstWordAt) > Date.parse(e.at)) {
      ctx.addIssue({
        code: "custom",
        path: ["data", "firstWordAt"],
        message: "the first word reached the pilot before the call's event was written",
      });
    }
  }),
);

/** MVP §5; ADR 0003 */
export const PREPARATION_STEPS = [
  "preparation opened",
  "practice brief",
  "bundle",
  "package designer",
  "code checks",
  "package quality gate",
  "quality gate report",
] as const satisfies readonly Step[];

/** MVP §11, *The Run Harness* */
export const ENDINGS = [
  "package flown",
  "package loop exhausted",
  "preparation failed",
] as const satisfies readonly Step[];

/** MVP §11, *The Run Harness* */
export type Key = Pick<FlightEvent, "flightId" | "step" | "attempt" | "turnIndex" | "retry"> & {
  preparationId?: string | undefined;
};

/** MVP §11, *The Run Harness*; ADR 0003 */
export const keyOf = (e: Key) => [e.preparationId ?? e.flightId, e.step, e.attempt, e.turnIndex, e.retry].join(" | ");

/** MVP §11, *The Run Harness*; IF-14, IF-17, IF-19, IF-25, IF-35, IF-36 */
export const FlightRecord = z.array(FlightEvent).check(
  z.superRefine((events, ctx) => {
    const seen = new Set<string>();
    const used = new Set<string>();
    let shown = false;
    let evaluatorUnused = false;
    let evaluatorUsed = false;
    let debriefFailed = false;
    const decided = new Set<string>();
    let closed = false;
    let ended = false;
    let flightEnded = false;
    let joined = false;
    let consolidatorSeen = false;
    let consolidatorUsed = false;
    let consolidatorUnused = false;
    let consolidationFailed = false;
    let consolidationClosed = false;
    const [first] = events;
    if (first === undefined) return;
    events.forEach((e, i) => {
      const key = keyOf(e);
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: [i], message: `key "${key}" is written twice` });
      if (e.step === "note" && e.data.on !== "the flight") {
        const on = e.data.on;
        const before = events.slice(0, i);
        const isThere =
          "call" in on
            ? before.some(
                (x) => x.step === "session analyzer" && x.data.outcome === "accepted" && keyOf(x) === keyOf(on.call),
              )
            : before.some((x) => x.step !== "note" && keyOf(x) === keyOf(on));
        if (!isThere)
          ctx.addIssue({
            code: "custom",
            path: [i, "data", "on"],
            message:
              "a note is on a step of its own flight, or on an entry of its used Session Analyzer Output, written before it, and never on a note",
          });
      }
      seen.add(key);
      const outcome = "outcome" in e.data ? e.data.outcome : undefined;
      if (e.step in MODEL_CALL_STEPS && (outcome === "accepted" || outcome === "delivered")) {
        const place = keyOf({ ...e, retry: 0 });
        if (used.has(place)) ctx.addIssue({ code: "custom", path: [i], message: `a second used output at "${place}"` });
        used.add(place);
      }
      if (e.flightId !== first.flightId)
        ctx.addIssue({ code: "custom", path: [i, "flightId"], message: "one flight's record holds one flight" });
      if (e.pilotId !== first.pilotId)
        ctx.addIssue({ code: "custom", path: [i, "pilotId"], message: "one flight is flown by one pilot (SC §16.8)" });
      if (flightEnded && ((e.step === "runtime" && outcome === "delivered") || e.step === "pilot message"))
        ctx.addIssue({ code: "custom", path: [i], message: `"${e.step}" after the flight ended (IF-14)` });
      if (e.step === "end flight") flightEnded = true;
      if (ENDINGS.some((step) => step === e.step)) {
        if (ended)
          ctx.addIssue({ code: "custom", path: [i], message: `"${e.step}" is a second ending of one request` });
        ended = true;
      }
      if (e.step === "session evidence package") joined = true;
      if (joined && (e.step === "session analyzer failed" || e.step === "session analyzer reopened"))
        ctx.addIssue({
          code: "custom",
          path: [i],
          message: `"${e.step}" after the Session Evidence Package (MVP §9)`,
        });
      if (e.step === "consolidator") {
        consolidatorSeen = true;
        if (e.data.outcome === "accepted") consolidatorUsed = true;
        else consolidatorUnused = true;
      }
      if (e.step === "consolidation failed") {
        if (consolidationClosed || consolidatorUsed)
          ctx.addIssue({
            code: "custom",
            path: [i],
            message: "the consolidation failed after its output was accepted or the pilot moved on (IF-36)",
          });
        consolidatorSeen = true;
        consolidationFailed = true;
      }
      if (e.step === "consolidation closed") {
        if (!consolidatorUsed && !(consolidatorUnused || consolidationFailed))
          ctx.addIssue({
            code: "custom",
            path: [i],
            message:
              "the pilot moved on from the consolidation before it was shown, and no Consolidator call failed or was refused, nor its job failed (IF-35, IF-36)",
          });
        consolidationClosed = true;
      }
      if (e.step === "debrief shown" && e.attempt === "" && consolidatorSeen && !consolidationClosed)
        ctx.addIssue({
          code: "custom",
          path: [i],
          message: "the debrief is shown before the pilot moved on from the consolidation (IF-35)",
        });
      if (e.step === "debrief shown") shown = true;
      if (e.step === "debrief failed") {
        if (shown || evaluatorUsed)
          ctx.addIssue({
            code: "custom",
            path: [i],
            message: "the debrief failed after a report was accepted or the debrief shown (IF-17)",
          });
        debriefFailed = true;
      }
      if (e.step === "dispute decision" && e.data.outcome === "accepted") decided.add(e.attempt);
      if (e.step === "decision failed" && decided.has(e.attempt))
        ctx.addIssue({
          code: "custom",
          path: [i],
          message: "the decision failed after the dispute's decision was accepted (IF-25)",
        });
      if (e.step === "evaluator") {
        if (e.data.outcome === "accepted") evaluatorUsed = true;
        else evaluatorUnused = true;
      }
      if (e.step === "debrief closed") {
        if (!shown && (evaluatorUsed || !(evaluatorUnused || debriefFailed)))
          ctx.addIssue({
            code: "custom",
            path: [i],
            message:
              "the debrief is closed before it was shown, and no Evaluator call failed or was refused, nor the debrief's job failed, without a usable report",
          });
        closed = true;
      } else if (
        closed &&
        (e.step === "feedback opened" || e.step === "pilot dispute turn" || e.step === "talk ended")
      ) {
        ctx.addIssue({ code: "custom", path: [i], message: `"${e.step}" after the pilot left the debrief (MVP §9)` });
      }
    });
  }),
);

export type Step = z.infer<typeof Step>;
export type FlightEvent = z.infer<typeof FlightEvent>;
export type FlightRecord = z.infer<typeof FlightRecord>;
