import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";

export const RUNTIME_MOVE_SCHEMA_VERSION = "0.6";

const id = z.string().min(1);
const text = z.string().min(1);

/** SC §13.4 */
const Behavior = z.enum(["sparring", "coaching"]);

/** SC §13.4; RC-02 */
const Voice = z.enum(["client", "simulator"]);

/** PC §14.2; RC-12 */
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

/** RC-06 */
export const TEACHING_RUNGS: readonly z.infer<typeof Rung>[] = [
  "8 give a compact conceptual reminder",
  "9 teach the distinction directly",
];

const Scaffold = z
  .object({
    // PC §14.2
    rung: Rung,
    // PC §14.3
    gap: text.describe("The gap the scaffold states or implies."),
    // SC §8.15; PC P23
    reason: text.describe(
      "Why this scaffold now. Names a gap in the scene or in the pilot's response, never a claim about the pilot as a person (RC-17).",
    ),
  })
  .strict();

/** SC §14.1, step 1; PC §12.6; PC §4.7, §12.7; PC §13.3; PC P22; RC-16; RC-18 */
const EndGround = z.enum([
  "the target capability appears demonstrated",
  "further interaction is no longer producing useful struggle",
  "direct teaching would dominate",
  "the session burden has become excessive",
  "the remaining gap is better tested later",
]);

export const RuntimeMove = z
  .object({
    // SC §13.4
    behavior: Behavior,
    // SC §13.4
    voice: Voice.describe("RC-02."),
    // MVP §4; PC §14.3
    scaffold: Scaffold.nullable().describe("Null: the turn is not a scaffold."),
    // MVP §4; SC §8.8
    revealedFactIds: z.array(id).describe("The Scenario World facts this turn gave the pilot."),
    // SC §8.4, §8.8
    perturbationId: id.optional().describe("The valid perturbation this turn introduced."),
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
      // SC §14.1
      .describe("The Runtime proposes that the flight end; the pilot decides, and only End flight ends it. RC-16."),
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

/** MVP §11 */
export const RuntimeTurn = z
  .object({
    move: RuntimeMove,
    message: text.describe("What the pilot sees. It streams once the Move has passed its checks."),
  })
  .strict();

export type RuntimeMove = z.infer<typeof RuntimeMove>;
export type RuntimeTurn = z.infer<typeof RuntimeTurn>;
