/**
 * Session Evidence Package schema, version 0.1.
 *
 * Shape only. The Session Evidence Package is the structured post-flight
 * evidence an independent Session Analyzer context produces (SC §8.10), with the
 * source-labelled Assistance Profile in it (SC §8.15, §12.4; MVP §4, §5 row 7).
 * Code builds it (`assembleSessionEvidencePackage` in session-evidence-checks.ts)
 * by joining the Session Analyzer Output (session-analyzer-output.schema.ts) with
 * what the flight record holds: each declared scaffold's exact text, timing,
 * rung, gap and reason, and the pilot reply that followed (SC §8.15). The Session
 * Analyzer never sees a scaffold's reason; the package keeps it.
 *
 * Two more records sit beside it, each written by code and never shown to the
 * pilot ("The Session Analyzer", #48): the comparison of the help no Move
 * declared, as the Evaluator and the Session Analyzer each found it, and the
 * turns where a declaration was dropped on a retry.
 *
 * Nothing reads the package in the MVP but the design team: there is no Pilot
 * Model and no Evidence Portfolio (MVP §3), and selection never reads it (MVP §7).
 */
import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { Rung } from "./runtime-move.schema";
import { Stamp } from "./stamp.schema";
import {
  AssistanceKind,
  CollinsClaim,
  FactFinding,
  FollowingReply,
  Interpretation,
  Observation,
  TransferTest,
} from "./session-analyzer-output.schema";

export const SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION = "0.1";

const id = z.string().min(1);
const text = z.string().min(1);

/** MVP §4's three sources. */
export const AssistanceSource = z.enum(["declared and confirmed", "declared, judged light", "detected, not declared"]);

/** One entry of the Assistance Profile: what support preceded a pilot reply (SC §8.15). */
export const AssistanceProfileEntry = z
  .object({
    source: AssistanceSource,
    turnIndex: z.number().int().min(1),
    deliveredAt: z
      .string()
      .nullable()
      .describe("When the pilot saw the turn, from the flight record. Null where the record holds no time, as in the hand-run fixtures; the flight-record schema must hold it (\"The application around the flights\", #38). SC §8.15: timing."),
    text: text.describe("The exact scaffold text: the whole Runtime message for a declared scaffold; the Session Analyzer's quote for detected help. SC §8.15. Code fills it."),
    declared: z
      .object({ rung: Rung, gap: text, reason: text })
      .strict()
      .nullable()
      .describe("What the Runtime Move declared, its reason included. Null for detected help. SC §8.15. Code fills it from the Move; the Session Analyzer never saw the reason."),
    kind: AssistanceKind.describe("The Session Analyzer's judgment. SC §8.15."),
    supplied: text.describe("The Session Analyzer's judgment of what the help supplied."),
    rungMismatch: text.optional(),
    followingReply: z
      .object({
        text: z.string().nullable().describe("The pilot's whole reply that followed, from the flight record. Null where none followed. SC §8.15: the attempt that followed. Code fills it."),
        judged: FollowingReply.describe("The Session Analyzer's judgment of it."),
      })
      .strict(),
  })
  .strict()
  .superRefine((e, ctx) => {
    if ((e.source === "detected, not declared") !== (e.declared === null)) {
      ctx.addIssue({ code: "custom", path: ["declared"], message: "a declared entry carries its declaration, and a detected entry none (MVP §4)" });
    }
  });

export const SessionEvidencePackage = z
  .object({
    id,
    flightId: id,
    producedWith: z
      .object({
        sessionEvidencePackageSchema: text,
        sessionAnalyzerOutputSchema: text,
        runtimeMoveSchema: text,
      })
      .catchall(text)
      .describe("The versions code joined the package under. SC §5.4."),
    analyzerStamp: Stamp.refine((st) => st.component === "Session Analyzer", { message: "the analyzer's stamp names the Session Analyzer" }).describe(
      "What produced the Session Analyzer Output in this package: its model, effort and context versions. Written by code. SC §5.4; MVP §11.",
    ),
    assistanceProfile: z.array(AssistanceProfileEntry).describe("In turn order. SC §8.15, §12.4 MUST."),
    factFindings: z.array(FactFinding),
    observations: z.array(Observation).min(1),
    interpretations: z.array(Interpretation),
    transferTests: z.array(TransferTest),
    unknowable: z.array(text).min(1),
    collinsClaims: z.array(CollinsClaim),
    collinsResponses: z.array(CollinsResponse),
  })
  .strict();

/**
 * The help no Move declared, as each post-flight role found it, by Runtime turn
 * ("The Session Analyzer", #48, from SC §16.1's `OQ-08`). Code writes it once both
 * the Evaluation Report and the Session Evidence Package exist, and changes
 * neither. A disagreement calls for the design-team read (MVP §1). The pilot
 * never sees it.
 */
export const UndeclaredHelpComparison = z
  .object({
    flightId: id,
    evaluationReportId: id,
    sessionEvidencePackageId: id,
    both: z.array(z.number().int().min(1)),
    evaluatorOnly: z.array(z.number().int().min(1)),
    analyzerOnly: z.array(z.number().int().min(1)),
    callsForDesignTeamRead: z.boolean().describe("True where either list holds a turn the other does not."),
  })
  .strict();

/**
 * A Runtime turn index where a refused attempt declared a scaffold and the
 * delivered turn declares none: the help may have reached the pilot undeclared
 * ("The Session Analyzer", #48). Code writes it for the design team; the Session
 * Analyzer never receives it, so its own detection stays independent and can be
 * checked against it.
 */
export const DroppedDeclaration = z
  .object({
    turnIndex: z.number().int().min(1),
    refusedRung: text.describe("The rung the refused attempt declared, as it declared it."),
  })
  .strict();

export type AssistanceProfileEntry = z.infer<typeof AssistanceProfileEntry>;
export type SessionEvidencePackage = z.infer<typeof SessionEvidencePackage>;
export type UndeclaredHelpComparison = z.infer<typeof UndeclaredHelpComparison>;
export type DroppedDeclaration = z.infer<typeof DroppedDeclaration>;
