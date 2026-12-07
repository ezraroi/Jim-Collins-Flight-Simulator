/** MVP §4; SC §13.4; MVP §11; #57; runtime-role-contract.md; flight-record.schema.ts; stamp.schema.ts */
import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";

export const RUNTIME_MOVE_SCHEMA_VERSION = "0.5";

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
    rung: Rung.describe("PC §14.2."),
    gap: text.describe("The gap the scaffold states or implies. PC §14.3."),
    reason: text.describe(
      "Why this scaffold now. SC §8.15. Names a gap in the scene or in the pilot's response, never a claim about the pilot as a person (RC-17; PC P23).",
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

/** MVP §11 */
export const RuntimeTurn = z
  .object({
    move: RuntimeMove,
    message: text.describe("What the pilot sees. It streams once the Move has passed its checks."),
  })
  .strict();

export type RuntimeMove = z.infer<typeof RuntimeMove>;
export type RuntimeTurn = z.infer<typeof RuntimeTurn>;
