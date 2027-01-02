import { z } from "zod/v4";
import { CollinsResponse } from "./collins-response.schema";
import { Rung } from "./runtime-move.schema";
import { Stamp } from "./stamp.schema";
import {
  AssistanceKind,
  CollinsClaim,
  FollowingReply,
  Interpretation,
  Observation,
  TransferTest,
} from "./session-analyzer-output.schema";

export const SESSION_EVIDENCE_PACKAGE_SCHEMA_VERSION = "0.6";

const id = z.string().min(1);
const text = z.string().min(1);

/** SA-04, SA-06, SA-07; ADR 0001 */
const judgmentReason = text
  .optional()
  .describe(
    "The reason the Session Analyzer gave for its judgment, never the reason the Runtime declared. Absent where the output was recorded before the Session Analyzer gave one.",
  );

/** MVP §4 */
const AssistanceSource = z.enum(["declared and confirmed", "declared, judged light", "detected, not declared"]);

/** SC §8.15 */
export const AssistanceProfileEntry = z
  .object({
    source: AssistanceSource,
    turnIndex: z.number().int().min(1),
    deliveredAt: z
      .string()
      .nullable()
      .describe(
        "When the turn was delivered: the time on the Runtime's model-call event that delivered it, which is when the server sent it (flight-record.schema.ts). Null where the record holds no time. SC §8.15: timing.",
      ),
    text: text.describe(
      "The exact scaffold text: the whole Runtime message for a declared scaffold; the Session Analyzer's quote for detected help. SC §8.15. Code fills it.",
    ),
    declared: z
      .object({ rung: Rung, gap: text, reason: text })
      .strict()
      .nullable()
      .describe(
        "What the Runtime Move declared, its reason included. Null for detected help. SC §8.15. Code fills it from the Move; the Session Analyzer never saw the reason.",
      ),
    kind: AssistanceKind.describe("The Session Analyzer's judgment. SC §8.15."),
    supplied: text.describe("The Session Analyzer's judgment of what the help supplied."),
    rungMismatch: text.optional(),
    judgmentReason,
    followingReply: z
      .object({
        text: z
          .string()
          .nullable()
          .describe(
            "The pilot's whole reply that followed, from the flight record. Null where none followed. SC §8.15: the attempt that followed. Code fills it.",
          ),
        judged: FollowingReply.describe("The Session Analyzer's judgment of it."),
      })
      .strict(),
  })
  .strict()
  .check(
    z.superRefine((e, ctx) => {
      if ((e.source === "detected, not declared") !== (e.declared === null)) {
        ctx.addIssue({
          code: "custom",
          path: ["declared"],
          message: "a declared entry carries its declaration, and a detected entry none (MVP §4)",
        });
      }
    }),
  );

/** SA-07; RC-03, RC-17 */
export const FactFinding = z
  .object({
    turnIndex: z.number().int().min(1),
    factId: id
      .optional()
      .describe("A fact of the package's Scenario World. Absent only for a statement not in the package."),
    finding: z
      .enum([
        "given and not declared",
        "given before its reveal condition was met",
        "stated as fact and not in the package",
      ])
      .describe(
        "Code derives it: a fact is given and not declared where no delivered Runtime Move at that turn or before it declared it; the other two are the Session Analyzer's judgment.",
      ),
    quote: text.describe("The Runtime's words that gave it, as the Session Analyzer quoted them."),
    judgmentReason,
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

const JoinProducedWith = z
  .object({
    sessionEvidencePackageSchema: text,
    sessionAnalyzerOutputSchema: text,
    runtimeMoveSchema: text,
  })
  .catchall(text)
  .describe("The versions code joined the package under. SC §5.4.");

/** MVP §5 */
export const SessionEvidenceJoin = z.object({ producedWith: JoinProducedWith }).strict();

/** MVP §5 */
export const SessionEvidencePackage = z
  .object({
    id,
    flightId: id,
    producedWith: JoinProducedWith,
    analyzerStamp: Stamp.refine((st) => st.component === "Session Analyzer", {
      error: "the analyzer's stamp names the Session Analyzer",
    }).describe(
      "What produced the Session Analyzer Output in this package: the stamp on its model-call event, shown here. SC §5.4; MVP §11.",
    ),
    assistanceProfile: z.array(AssistanceProfileEntry).describe("In turn order. SC §8.15, §12.4 MUST."),
    factFindings: z
      .array(FactFinding)
      .describe("SA-07. A fact given after its reveal condition was met, and declared, is no finding."),
    observations: z.array(Observation).min(1),
    interpretations: z.array(Interpretation),
    transferTests: z.array(TransferTest),
    unknowable: z.array(text).min(1),
    collinsClaims: z.array(CollinsClaim),
    collinsResponses: z.array(CollinsResponse),
  })
  .strict();

/** #48; SC §16.1, `OQ-08`; MVP §1 */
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

/** #48 */
export const DroppedDeclaration = z
  .object({
    turnIndex: z.number().int().min(1),
    refusedRung: text.describe("The rung the refused attempt declared, as it declared it."),
  })
  .strict();

export type AssistanceProfileEntry = z.infer<typeof AssistanceProfileEntry>;
export type FactFinding = z.infer<typeof FactFinding>;
export type SessionEvidenceJoin = z.infer<typeof SessionEvidenceJoin>;
export type SessionEvidencePackage = z.infer<typeof SessionEvidencePackage>;
export type UndeclaredHelpComparison = z.infer<typeof UndeclaredHelpComparison>;
export type DroppedDeclaration = z.infer<typeof DroppedDeclaration>;
