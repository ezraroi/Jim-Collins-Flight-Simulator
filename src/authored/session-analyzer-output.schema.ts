/**
 * Session Analyzer Output schema, version 0.3.
 *
 * Shape only. The Session Analyzer Output is what the Session Analyzer LLM
 * writes about one completed flight: its judgments, and nothing code already
 * holds. Code joins it with the flight record into the Session Evidence Package
 * (session-evidence-package.schema.ts; SC §8.10), which is what the flight record
 * keeps (MVP §5, row 7). The rule IDs `SA-nn` are the Session Analyzer's Role
 * Contract (session-analyzer-role-contract.md).
 *
 * **Why the output is split from the package** ("The Session Analyzer", #48):
 * SC §8.15 says the Assistance Profile retains each scaffold's exact text,
 * timing, reason and the attempt that followed, and the Session Analyzer never
 * sees a scaffold's reason (the governing constraint, from PC P22 and SC §11.3).
 * So the Session Analyzer judges, and code supplies what the flight record
 * already holds.
 *
 * The output holds no stamp and no identifier code already knows, such as its
 * flight, which the flight record's key holds (flight-record.schema.ts). No model
 * writes its own stamp: code records it with one beside it (stamp.schema.ts;
 * MVP §11).
 */
import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { Evidence } from "./evaluation-report.schema";

export const SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION = "0.3";

const id = z.string().min(1);
const text = z.string().min(1);
const turnIndex = z.number().int().min(1).describe("A Runtime turn, as the Runtime Move numbers it. MVP §4.");

/** SC §8.15's five kinds of assistance. The kind is judged from what the help supplied, never read off a rung (SA-04). */
export const AssistanceKind = z.enum([
  "procedural support",
  "attention-directing support",
  "discriminative support",
  "conceptual support",
  "solution-bearing support",
]);

/** What the pilot's reply after a scaffold did with it. SC §16.5; PC §18.4; SA-05. */
export const FollowingReply = z
  .object({
    contributed: z
      .enum(["new reasoning beyond the scaffold", "repeated the scaffold", "cannot tell", "no reply followed"])
      .describe(
        "SC §16.5: whether the pilot contributed new reasoning beyond the scaffold; PC §18.4: incorporated or merely repeated.",
      ),
    evidence: z
      .array(Evidence)
      .describe("The pilot's words in the reply that followed, copied exactly. Empty only where no reply followed."),
  })
  .strict()
  .check(
    z.superRefine((r, ctx) => {
      if ((r.contributed === "no reply followed") !== (r.evidence.length === 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["evidence"],
          message: "the reply that followed is quoted, unless no reply followed (SA-05)",
        });
      }
      if (r.evidence.some((e) => e.from !== "pilot")) {
        ctx.addIssue({
          code: "custom",
          path: ["evidence"],
          message: "the reply that followed is the pilot's own words (SA-05)",
        });
      }
    }),
  );

/**
 * One scaffold a Runtime Move declared, weighed. The Session Analyzer gives one
 * for every declared scaffold, and for nothing else (session-evidence-checks.ts).
 */
export const ScaffoldJudgment = z
  .object({
    turnIndex,
    source: z
      .enum(["declared and confirmed", "declared, judged light"])
      .describe(
        "MVP §4: the Runtime declared it, and the Session Analyzer finds it carried the pilot, or carried little.",
      ),
    kind: AssistanceKind.describe("SC §8.15. Judged from the scaffold's text (SA-04)."),
    supplied: text.describe(
      "What the scaffold supplied the pilot, in words. SC §16.5: what the Runtime introduced. Never a percentage (SA-09).",
    ),
    rungMismatch: text
      .optional()
      .describe(
        "Where what the scaffold supplied goes past, or falls short of, the rung its Move declared: how. A finding about the Runtime (SA-04).",
      ),
    followingReply: FollowingReply,
  })
  .strict();

/**
 * Help no Runtime Move declared (MVP §4, *detected, not declared*): typically a
 * client line that, said by the simulator, would be a rung of PC §14.2's ladder,
 * or a line that gave what the pilot's questions had not earned (SA-06).
 */
export const DetectedHelp = z
  .object({
    turnIndex,
    quote: text.describe("The Runtime's words that gave the help, copied exactly from that turn."),
    kind: AssistanceKind.describe("SC §8.15."),
    supplied: text.describe("What it supplied the pilot. Never a percentage (SA-09)."),
    followingReply: FollowingReply,
  })
  .strict();

/**
 * A Scenario World fact a Runtime turn gave without its Move declaring it, or
 * before its reveal condition was met, or something a Runtime turn stated as
 * fact about the organization that no fact in the package holds (SA-07; RC-03,
 * RC-17).
 */
export const FactFinding = z
  .object({
    turnIndex,
    factId: id
      .optional()
      .describe("A fact of the package's Scenario World. Absent only for a statement not in the package."),
    finding: z.enum([
      "given and not declared",
      "given before its reveal condition was met",
      "stated as fact and not in the package",
    ]),
    quote: text.describe("The Runtime's words that gave it, copied exactly from that turn."),
  })
  .strict()
  .check(
    z.superRefine((f, ctx) => {
      if ((f.finding === "stated as fact and not in the package") !== (f.factId === undefined)) {
        ctx.addIssue({
          code: "custom",
          path: ["factId"],
          message: "a finding names the fact it concerns, unless the statement is not in the package (SA-07)",
        });
      }
    }),
  );

/** A direct observation of what the pilot did, PC §18.4's questions among them (SA-10). */
export const Observation = z
  .object({
    id,
    statement: text,
    evidence: z.array(Evidence).min(1).describe("The exact session evidence. PC §18.2."),
  })
  .strict();

/** A contestable interpretation (SA-11). Its rationale is stated, and the evidence against it is kept (PC §18.3). */
export const Interpretation = z
  .object({
    id,
    statement: text,
    rationale: text,
    evidence: z.array(Evidence).min(1).describe("The exact session evidence. PC §18.2."),
    against: z
      .array(Evidence)
      .describe("Evidence in the record that points the other way. Empty where none does. PC §18.3."),
  })
  .strict();

/** What a later scene would test, and which observations or interpretations it rests on (SA-12). A scene, never a claim about the pilot. */
export const TransferTest = z
  .object({
    test: text,
    restsOn: z.array(id).min(1).describe("Observation or interpretation IDs."),
  })
  .strict();

/** One substantive Collins claim the output makes, with the entry and section it rests on (SA-15; CG-12). */
export const CollinsClaim = z
  .object({
    where: id.describe("The ID of the observation or interpretation that makes the claim."),
    claim: text,
    nodeId: id.describe("A bundle entry's node ID."),
    section: text.describe(
      "The section's heading as written, or `position N` (counting from 1) for a section with none. CG-12.",
    ),
  })
  .strict();

export const SessionAnalyzerOutput = z
  .object({
    declaredScaffolds: z.array(ScaffoldJudgment).describe("One for each scaffold a Runtime Move declared (SA-04)."),
    detectedHelp: z.array(DetectedHelp).describe("MVP §4, detected, not declared (SA-06)."),
    factFindings: z.array(FactFinding).describe("SA-07."),
    observations: z.array(Observation).min(1).describe("Direct observations. SC §12.4 SHOULD; SA-10."),
    interpretations: z.array(Interpretation).describe("Contestable interpretations. SC §12.4 SHOULD; SA-11."),
    transferTests: z.array(TransferTest).describe("Recommended future transfer tests. SC §12.4 SHOULD; SA-12."),
    unknowable: z.array(text).min(1).describe("What remains unknowable from the record. SC §16.5; SA-13."),
    collinsClaims: z.array(CollinsClaim).describe("SA-15; CG-12."),
    collinsResponses: z
      .array(CollinsResponse)
      .describe(
        "Each Collins concept the bundle is silent on that this output withheld, deferred or qualified. CG-21 to CG-24; SA-15.",
      ),
  })
  .strict()
  .check(
    z.superRefine((o, ctx) => {
      const ids = new Set<string>();
      for (const x of [...o.observations, ...o.interpretations]) {
        if (ids.has(x.id))
          ctx.addIssue({ code: "custom", path: ["observations"], message: `id "${x.id}" is not unique` });
        ids.add(x.id);
      }
      o.transferTests.forEach((t, i) => {
        t.restsOn.forEach((r) => {
          if (!ids.has(r))
            ctx.addIssue({
              code: "custom",
              path: ["transferTests", i, "restsOn"],
              message: `"${r}" is no observation or interpretation`,
            });
        });
      });
      o.collinsClaims.forEach((c, i) => {
        if (!ids.has(c.where))
          ctx.addIssue({
            code: "custom",
            path: ["collinsClaims", i, "where"],
            message: `"${c.where}" is no observation or interpretation`,
          });
      });
    }),
  );

export type AssistanceKind = z.infer<typeof AssistanceKind>;
export type ScaffoldJudgment = z.infer<typeof ScaffoldJudgment>;
export type DetectedHelp = z.infer<typeof DetectedHelp>;
export type FactFinding = z.infer<typeof FactFinding>;
export type SessionAnalyzerOutput = z.infer<typeof SessionAnalyzerOutput>;
