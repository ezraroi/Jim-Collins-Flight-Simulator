/**
 * Runtime Move schema, version 0.5.
 *
 * Shape only. One Runtime turn is one Runtime output between two pilot messages:
 * the Runtime Move that declares what the turn did, and the message the pilot
 * sees (MVP §4; SC §13.4). The pilot never sees the Move. A field that carries
 * domain meaning cites where that meaning is stated; the rule IDs `RC-nn` are
 * the Runtime's Role Contract (runtime-role-contract.md).
 *
 * The Run Harness refuses a Runtime turn without a Move (MVP §4). It checks each
 * turn's Move as soon as the Move is complete, before any word of the message
 * reaches the pilot, and the whole turn when it ends (runtime-turn-checks.ts).
 *
 * Version 0.4 declares `move` before `message`, so that the model writes the
 * Move first and code checks it before the message streams (MVP §11, "The stack
 * and the deployment", #57).
 *
 * The Move holds no stamp and no turn number: code records each turn on a model-call event
 * whose key holds its turn index, with the stamp beside it (flight-record.schema.ts;
 * stamp.schema.ts).
 */
import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";

export const RUNTIME_MOVE_SCHEMA_VERSION = "0.5";

const id = z.string().min(1);
const text = z.string().min(1);

/** SC §13.4's two behavioral patterns. */
export const Behavior = z.enum(["sparring", "coaching"]);

/** SC §13.4's two conversational voices. One voice for each Runtime turn (RC-02). */
export const Voice = z.enum(["client", "simulator"]);

/**
 * PC §14.2's ladder, rungs 1 to 9. Rung 10, *require a new attempt*, is not a
 * scaffold: PC §14.2 calls it "a rule that applies regardless, not a heavier
 * scaffold", so it is never declared here (RC-12 carries it).
 */
export const Rung = z.enum([
  "1 request precision",
  "2 point to the gap",
  "3 add a constraint",
  "4 redirect the evidence type",
  "5 narrow the task",
  "6 offer categories",
  "7 present competing interpretations",
  "8 give a compact conceptual reminder",
  "9 teach the distinction directly",
]);

/** The rungs that are substantive teaching, refused before the pilot's first reply (RC-06; runtime-turn-checks.ts). */
export const TEACHING_RUNGS: readonly z.infer<typeof Rung>[] = [
  "8 give a compact conceptual reminder",
  "9 teach the distinction directly",
];

export const Scaffold = z
  .object({
    rung: Rung.describe("PC §14.2."),
    gap: text.describe("The gap the scaffold states or implies. PC §14.3."),
    reason: text.describe(
      "Why this scaffold now. SC §8.15. Names a gap in the scene or in the pilot's response, never a claim about the pilot as a person (RC-17; PC P23).",
    ),
  })
  .strict();

/**
 * The ground for proposing that the flight end (SC §14.1, step 1; PC §12.6).
 * Four are PC §4.7's and §12.7's conditions for productive stopping; the burden
 * ground is used only after the pilot has said so (PC §12.7; RC-16). The first is
 * the Runtime's working view that it is time to stop, which PC §13.3 allows the
 * conducting side to form; it is never a classification (PC P22; RC-18). The
 * pilot's own choice to stop is the interface's, not a Move's.
 */
export const EndGround = z.enum([
  "the target capability appears demonstrated",
  "further interaction is no longer producing useful struggle",
  "direct teaching would dominate",
  "the session burden has become excessive",
  "the remaining gap is better tested later",
]);

export const RuntimeMove = z
  .object({
    behavior: Behavior.describe("SC §13.4."),
    voice: Voice.describe("SC §13.4; RC-02."),
    scaffold: Scaffold.nullable().describe("Null: the turn is not a scaffold. MVP §4; PC §14.3."),
    revealedFactIds: z.array(id).describe("The Scenario World facts this turn gave the pilot. MVP §4; SC §8.8."),
    perturbationId: id.optional().describe("The valid perturbation this turn introduced. SC §8.4, §8.8."),
    collinsResponses: z
      .array(CollinsResponse)
      .describe("Each Collins concept the bundle is silent on that this turn withheld or qualified. CG-24; RC-13."),
    endProposal: z
      .object({
        ground: EndGround,
        statement: text.describe("What the simulator tells the pilot. It judges nothing (RC-16)."),
      })
      .strict()
      .optional()
      .describe(
        "The Runtime proposes that the flight end; the pilot decides, and only End flight ends it. SC §14.1; RC-16.",
      ),
  })
  .strict()
  .check(
    z.superRefine((move, ctx) => {
      if (move.scaffold && move.voice !== "simulator") {
        ctx.addIssue({
          code: "custom",
          path: ["voice"],
          message: "RC-10: every intended scaffold is delivered in simulator voice",
        });
      }
      if (move.endProposal && move.voice !== "simulator") {
        ctx.addIssue({ code: "custom", path: ["voice"], message: "RC-16: the flight's ending is a simulator message" });
      }
      move.collinsResponses.forEach((r, i) => {
        if (r.response === "defer") {
          ctx.addIssue({
            code: "custom",
            path: ["collinsResponses", i, "response"],
            message: "RC-13: the Runtime withholds or qualifies, and never defers",
          });
        }
      });
    }),
  );

/** The Move comes first: the model writes it first, and code checks it before any word of the message reaches the pilot (MVP §11). */
export const RuntimeTurn = z
  .object({
    move: RuntimeMove,
    message: text.describe("What the pilot sees. It streams once the Move has passed its checks."),
  })
  .strict();

export type RuntimeMove = z.infer<typeof RuntimeMove>;
export type RuntimeTurn = z.infer<typeof RuntimeTurn>;
