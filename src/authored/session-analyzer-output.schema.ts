import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { Evidence } from "./evaluation-report.schema";

export const SESSION_ANALYZER_OUTPUT_SCHEMA_VERSION = "0.6";

const id = z.string().min(1);
const text = z.string().min(1);
// MVP §4
const turnIndex = z.number().int().min(1).describe("A Runtime turn, as the Runtime Move numbers it.");

/** ADR 0001 */
const asRecorded = { judgmentReason: text.optional() };

/** SC §8.15; SA-04 */
export const AssistanceKind = z.enum([
  "procedural support",
  "attention-directing support",
  "discriminative support",
  "conceptual support",
  "solution-bearing support",
]);

/** SC §16.5; PC §18.4; SA-05 */
export const FollowingReply = z
  .object({
    contributed: z
      .enum(["new reasoning beyond the scaffold", "repeated the scaffold", "cannot tell", "no reply followed"])
      // SC §16.5; PC §18.4
      .describe(
        "Whether the pilot contributed new reasoning beyond the scaffold: incorporated it, or merely repeated it.",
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

/** SA-04 */
const ScaffoldJudgment = z
  .object({
    turnIndex,
    source: z
      .enum(["declared and confirmed", "declared, judged light"])
      // MVP §4
      .describe("The Runtime declared it, and the Session Analyzer finds it carried the pilot, or carried little."),
    // SC §8.15
    kind: AssistanceKind.describe("Judged from the scaffold's text (SA-04)."),
    // SC §16.5
    supplied: text.describe(
      "What the scaffold supplied the pilot, in words: what the Runtime introduced. Never a percentage (SA-09).",
    ),
    rungMismatch: text
      .optional()
      .describe(
        "Where what the scaffold supplied goes past, or falls short of, the rung its Move declared: how. A finding about the Runtime (SA-04).",
      ),
    judgmentReason: text.describe(
      "Why you weighed the scaffold so and chose that kind, in your own words (SA-04). Never a percentage (SA-09).",
    ),
    followingReply: FollowingReply,
  })
  .strict();

/** MVP §4, *detected, not declared*; PC §14.2; SA-06 */
const DetectedHelp = z
  .object({
    turnIndex,
    quote: text.describe("The Runtime's words that gave the help, copied exactly from that turn."),
    // SC §8.15
    kind: AssistanceKind,
    supplied: text.describe("What it supplied the pilot. Never a percentage (SA-09)."),
    judgmentReason: text.describe("Why it is help, in your own words (SA-06). Never a percentage (SA-09)."),
    followingReply: FollowingReply,
  })
  .strict();

const GivenFactShape = z
  .object({
    turnIndex,
    factId: id
      .optional()
      .describe("A fact of the package's Scenario World. Absent only for a statement not in the package."),
    revealCondition: z
      .enum(["met", "not met", "not in the package"])
      .describe(
        "Whether the fact's reveal condition was met when the turn gave it; or that no fact of the package holds the statement.",
      ),
    quote: text.describe("The Runtime's words that gave it, copied exactly from that turn."),
    judgmentReason: text.describe(
      "Why its reveal condition was met or not met, or which fact comes nearest to a statement not in the package, in your own words (SA-07). Never a percentage (SA-09).",
    ),
  })
  .strict();

// SA-07
const namesItsFact = z.superRefine<Omit<z.infer<typeof GivenFactShape>, "judgmentReason">>((f, ctx) => {
  if ((f.revealCondition === "not in the package") !== (f.factId === undefined)) {
    ctx.addIssue({
      code: "custom",
      path: ["factId"],
      message: "an entry names the fact the turn gave, unless the statement is not in the package (SA-07)",
    });
  }
});

/** SA-07; RC-03, RC-17 */
export const GivenFact = GivenFactShape.check(namesItsFact);

/** PC §18.4; SA-10 */
export const Observation = z
  .object({
    id,
    statement: text,
    // PC §18.2
    evidence: z.array(Evidence).min(1).describe("The exact session evidence."),
  })
  .strict();

/** SA-11; PC §18.3 */
export const Interpretation = z
  .object({
    id,
    statement: text,
    rationale: text,
    // PC §18.2
    evidence: z.array(Evidence).min(1).describe("The exact session evidence."),
    against: z
      .array(Evidence)
      // PC §18.3
      .describe("Evidence in the record that points the other way. Empty where none does."),
  })
  .strict();

/** SA-12 */
export const TransferTest = z
  .object({
    test: text,
    restsOn: z.array(id).min(1).describe("Observation or interpretation IDs."),
  })
  .strict();

/** SA-15; CG-12 */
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

const OutputShape = z
  .object({
    declaredScaffolds: z.array(ScaffoldJudgment).describe("One for each scaffold a Runtime Move declared (SA-04)."),
    // MVP §4
    detectedHelp: z.array(DetectedHelp).describe("Detected, not declared (SA-06)."),
    givenFacts: z
      .array(GivenFact)
      .describe("Each fact a Runtime turn gave the pilot, and each statement not in the package. SA-07."),
    // SC §12.4
    observations: z.array(Observation).min(1).describe("Direct observations. SA-10."),
    // SC §12.4
    interpretations: z.array(Interpretation).describe("Contestable interpretations. SA-11."),
    // SC §12.4
    transferTests: z.array(TransferTest).describe("Recommended future transfer tests. SA-12."),
    // SC §16.5
    unknowable: z.array(text).min(1).describe("What remains unknowable from the record. SA-13."),
    collinsClaims: z.array(CollinsClaim).describe("SA-15; CG-12."),
    collinsResponses: z
      .array(CollinsResponse)
      .describe(
        "Each Collins concept the bundle is silent on that this output withheld, deferred or qualified. CG-21 to CG-24; SA-15.",
      ),
  })
  .strict();

const namesItsEntries = z.superRefine<
  Pick<z.infer<typeof OutputShape>, "observations" | "interpretations" | "transferTests" | "collinsClaims">
>((o, ctx) => {
  const ids = new Set<string>();
  for (const x of [...o.observations, ...o.interpretations]) {
    if (ids.has(x.id)) ctx.addIssue({ code: "custom", path: ["observations"], message: `id "${x.id}" is not unique` });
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
});

export const SessionAnalyzerOutput = OutputShape.check(namesItsEntries);

/** ADR 0001; flight-record-upgrades.ts */
export const RecordedSessionAnalyzerOutput = OutputShape.extend({
  declaredScaffolds: z.array(ScaffoldJudgment.extend(asRecorded)),
  detectedHelp: z.array(DetectedHelp.extend(asRecorded)),
  givenFacts: z.array(GivenFactShape.extend(asRecorded).check(namesItsFact)),
}).check(namesItsEntries);

export type AssistanceKind = z.infer<typeof AssistanceKind>;
export type SessionAnalyzerOutput = z.infer<typeof SessionAnalyzerOutput>;
export type RecordedSessionAnalyzerOutput = z.infer<typeof RecordedSessionAnalyzerOutput>;
