/**
 * Shape only. The flight record is what the MVP is built to keep (MVP §2): one
 * flight's events, from the pilot's request to the end of the Session Analyzer's
 * work, each written once by our code and never changed (MVP §5, §11; SC §14's
 * "immutable event record"). Decided in "The flight record" (#55).
 *
 * **One log of events.** Every row of MVP §5's table is an event here or is read
 * from events; nothing is kept in a separate store that can be changed. The SC
 * §8.8 Flight Run is the part of the record from *scene shown* to *end flight*.
 *
 * **Each event has a key** that says what it is: the flight, the step, the
 * attempt, the turn index and the retry number (`KEY_PARTS` says which parts each
 * step uses). A step re-run after a crash builds the same key and finds its event;
 * a retry builds a new key; a pilot message is keyed by its turn index, so a double
 * submit is written once (MVP §11): the first write stands, and a second write
 * at a taken key is refused whatever it holds. A part a step does not use is `""`
 * or `0`, never empty, so that a unique key in storage catches a repeat. After
 * every retry of a Runtime turn is refused, or of the Evaluator's debrief, the
 * pilot's *try again* continues the retry count at the same step and turn, each
 * attempt under a new key (3, 4, 5), each
 * request allowed MVP §11's two retries; *try again* writes no event of its own
 * (interface specification, IF-12, IF-17). Turn indexes count two ways: in the flight, pilot message k
 * answers Runtime turn k; in a dispute, the pilot's turns and the Evaluator's
 * share one sequence.
 *
 * **Write order is kept.** The views read events in the order code wrote them,
 * so storage keeps that order (a sequence column), and times may tie.
 *
 * **Each fact is stored once.** An event holds what happened or what was
 * produced, never a copy of another event: no event repeats what its key holds,
 * and an artifact code assembles stores only code's own decisions and is built,
 * when read, from the events it rests on (flight-record-views.ts). Three things
 * are exempt: each model call's full assembled context (MVP §5, row 5) and its
 * stamp (MVP §11, model rule 1), because they are the evidence of what was sent;
 * and `pilotId` on every event, so that each pilot's records staying separate
 * can be checked on every event (SC §16.8).
 *
 * **Worked out, not stored:** how long the pilot waited (the gap between two
 * events' times, or to a streamed turn's `firstWordAt`), whether a flight is still open (*package flown* with no *end
 * flight*), the pilot's current flight (from *request* to *debrief closed*, or to
 * *package loop exhausted* or *preparation failed* when no flight could be
 * prepared; interface specification, IF-04), whether an end proposal was open at *End flight* (the last Runtime
 * Move before it), each end proposal (read from its Move), and MVP §5's row 8 (the `collinsResponses` of the outputs that
 * carry them; the event's key says where in the flight).
 */
import assert from "node:assert/strict";
import { z } from "zod/v4";
import { CollinsEvidenceBundle } from "./collins-evidence-bundle.schema";
import { Acknowledgment, FeedbackOpened, PilotDisputeTurn } from "./feedback-record.schema";
import { PracticeBrief } from "./practice-brief.schema";
import { CodeCheck, GateVerdict } from "./quality-gate-report.schema";
import { DroppedDeclaration, SessionEvidenceJoin, UndeclaredHelpComparison } from "./session-evidence-package.schema";
import { LlmComponent, Stamp } from "./stamp.schema";

export const FLIGHT_RECORD_SCHEMA_VERSION = "0.4";

const id = z.string().min(1);
const text = z.string().min(1);

/** MVP §11 */
export const Step = z.enum([
  "request",
  "practice brief",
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
  "session evidence package",
  "undeclared-help comparison",
  "dropped declarations",
  "design-team read",
]);

/**
 * What the key's attempt part names for a step: nothing, which Flight Package
 * (1 to 3), which dispute (its `feedbackId`), or which design-team read.
 */
type AttemptPart = "none" | "package" | "dispute or first debrief" | "dispute" | "read";

/** Which key parts each step uses. A part not used is `""` (attempt) or `0` (turn index, retry). */
export const KEY_PARTS: Record<z.infer<typeof Step>, { attempt: AttemptPart; turnIndex: boolean; retry: boolean }> = {
  request: { attempt: "none", turnIndex: false, retry: false },
  "practice brief": { attempt: "none", turnIndex: false, retry: false },
  bundle: { attempt: "none", turnIndex: false, retry: false },
  "package designer": { attempt: "package", turnIndex: false, retry: true },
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
  "session evidence package": { attempt: "none", turnIndex: false, retry: false },
  "undeclared-help comparison": { attempt: "none", turnIndex: false, retry: false },
  "dropped declarations": { attempt: "none", turnIndex: false, retry: false },
  "design-team read": { attempt: "read", turnIndex: false, retry: false },
};

export const MODEL_CALL_STEPS = {
  "package designer": "Package Designer",
  "package quality gate": "Package Quality Gate",
  runtime: "Runtime",
  evaluator: "Evaluator",
  "dispute talk": "Evaluator",
  "dispute decision": "Evaluator",
  "session analyzer": "Session Analyzer",
} as const satisfies Partial<Record<z.infer<typeof Step>, z.infer<typeof LlmComponent>>>;

/**
 * One model call, written when the call returns (MVP §11). The output is kept as
 * the model returned it, its JSON or its text, and not also as a parsed copy:
 * the parsed form is read from it under `outputSchema`.
 *
 * - **accepted**: the output parsed and passed every check code runs before using it.
 * - **delivered**: the same, for a Runtime turn, whose message the server streamed to the pilot; the event is written when the turn ends, and its time is `deliveredAt`.
 * - **refused**: code will not use the output: it failed its schema or a check (the
 *   turn checks, a Gate report's quotations, the Session Analyzer join), or it is a
 *   Runtime turn that arrived after *end flight* (IF-14) or a second used output at
 *   one turn (MVP §11, *The Run Harness*); `reasons` holds why. A retry follows,
 *   under MVP §11's limits, only an output that failed its schema or a check.
 *   *Refuse* is the Run Harness's word; *reject* is only the Gate's verdict.
 * - **failed**: the call itself failed, a context-window overflow included (MVP §9); `error` holds it.
 * - **stopped**: the pilot ended the flight while this Runtime turn streamed, and
 *   code stopped the call (interface specification, IF-14).
 *
 * **Only whole outputs are stored** (MVP §11). A refused output is whole and is
 * kept; a failed or stopped call keeps no output, and so no words of it.
 *
 * **A conversation turn streams** (MVP §11): a Runtime turn, once its Move has
 * passed its checks, and a dispute-talk turn. `firstWordAt` keeps when its first
 * word reached the pilot, so a wait is read to the first word. On a refused,
 * failed or stopped call it also records that the attempt ended after its words
 * reached the pilot; the words of a failed or stopped one are not kept (MVP §9).
 */
const modelCall = (component: z.infer<typeof LlmComponent>, streams = false) =>
  z
    .object({
      context: z
        .unknown()
        .refine((c) => c !== undefined && c !== null, { error: "a model call keeps its full assembled context" })
        .describe(
          "The full assembled context, exactly as sent. Its shape is the Context Assembler's. MVP §5, row 5; SC §11.4.",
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
      stamp: Stamp.describe("Written by code, never by the model. MVP §11, model rule 1."),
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

const DATA = {
  request: nothing.describe("The pilot asked for a flight. Each request is its own flight (PS-03)."),
  "practice brief": PracticeBrief,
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
  "design-team read": z
    .object({
      readBy: text,
      why: z.enum(["a flight visibly went wrong", "a criterion dispute", "a package problem the Evaluator recorded"]),
      findings: text,
    })
    .strict()
    .describe(
      "The design-team read of the Flight Package against its outcome (MVP §1, §5 row 10). Which pilot flew it is the event's pilotId (MVP §9).",
    ),
} satisfies Record<z.infer<typeof Step>, z.ZodType>;

const base = {
  flightId: id,
  attempt: z.string().describe('Which package, dispute or read; "" where the step uses none.'),
  turnIndex: z
    .number()
    .int()
    .min(0)
    .describe("The Runtime turn, or the turn of a dispute talk; 0 where the step uses none."),
  retry: z.number().int().min(0).describe("0 for the first try of a model call; 0 where the step has no retries."),
  pilotId: id.describe("On every event: each pilot's records stay separate. SC §16.8."),
  at: z.iso.datetime().describe("When code wrote the event."),
};

const eventFor = <S extends z.infer<typeof Step>>(step: S) =>
  z.object({ ...base, step: z.literal(step), data: DATA[step] }).strict();
const EVENT_SCHEMAS = {
  request: eventFor("request"),
  "practice brief": eventFor("practice brief"),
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
  "session evidence package": eventFor("session evidence package"),
  "undeclared-help comparison": eventFor("undeclared-help comparison"),
  "dropped declarations": eventFor("dropped declarations"),
  "design-team read": eventFor("design-team read"),
} satisfies { [S in z.infer<typeof Step>]: ReturnType<typeof eventFor<S>> };
const [firstEventSchema, ...otherEventSchemas] = Object.values(EVENT_SCHEMAS);
assert(firstEventSchema !== undefined);

export const FlightEvent = z.discriminatedUnion("step", [firstEventSchema, ...otherEventSchemas]).check(
  z.superRefine((e, ctx) => {
    const parts = KEY_PARTS[e.step];
    const attemptOk = {
      none: e.attempt === "",
      package: ["1", "2", "3"].includes(e.attempt),
      "dispute or first debrief": true,
      dispute: e.attempt !== "",
      read: /^[1-9]\d*$/.test(e.attempt),
    }[parts.attempt];
    if (!attemptOk)
      ctx.addIssue({
        code: "custom",
        path: ["attempt"],
        message: `"${e.step}" takes attempt of kind ${parts.attempt}`,
      });
    if (parts.turnIndex !== e.turnIndex > 0)
      ctx.addIssue({
        code: "custom",
        path: ["turnIndex"],
        message: `"${e.step}" ${parts.turnIndex ? "needs a turn index from 1" : "uses no turn index: 0"}`,
      });
    if (!parts.retry && e.retry !== 0)
      ctx.addIssue({ code: "custom", path: ["retry"], message: `"${e.step}" has no retries: 0` });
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

/** The endings of one request: at most one is written (MVP §11, *The Run Harness*). */
export const ENDINGS = [
  "package flown",
  "package loop exhausted",
  "preparation failed",
] as const satisfies readonly Step[];

/** The key that says what an event is. Unique within the flight record. */
export const keyOf = (e: Pick<FlightEvent, "flightId" | "step" | "attempt" | "turnIndex" | "retry">) =>
  [e.flightId, e.step, e.attempt, e.turnIndex, e.retry].join(" | ");

/**
 * One flight's record: its events, in the order code wrote them, every key once,
 * one flight and one pilot, at most one used output (accepted or delivered)
 * at one flight, step, attempt and turn index, one ending of the request
 * (`ENDINGS`), no pilot message and no delivered Runtime turn after *end flight*
 * (interface specification, IF-14), no *debrief failed* after a report was
 * accepted or the debrief shown, no *decision failed* after its dispute's decision
 * was accepted, and *debrief closed* only after the debrief was
 * shown or, with no report accepted, after Evaluator calls gave no usable report or
 * the debrief's job failed for good (IF-17), with no act of the pilot's at the
 * debrief after it.
 */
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
    const [first] = events;
    if (first === undefined) return;
    events.forEach((e, i) => {
      const key = keyOf(e);
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: [i], message: `key "${key}" is written twice` });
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
