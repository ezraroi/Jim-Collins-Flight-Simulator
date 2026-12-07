/**
 * The checks code runs on a flight's Feedback Record, the view built from the
 * flight record's events (feedback-record.schema.ts), each time an event is
 * appended. Code decides what code can decide: that its parts link up, that the
 * pilot's option was mapped to its two axes, that a dispute is decided once and
 * only with an outcome its type allows (MVP §5), and that nothing follows a
 * decision. Whether a decision is right is the Evaluator's (EV-17), and the
 * record keeps both sides.
 */
import { DECISION_OUTCOMES, FeedbackRecord, PILOT_OPTIONS } from "@/authored/feedback-record.schema";
import { checked, failWith, type Result } from "./result";

/** What a Feedback Record is checked against: the flight's Evaluation Reports. */
export interface FeedbackSources {
  /** Each Evaluation Report of the flight, by ID: its judgment IDs, and for a corrected report the dispute it answers. */
  reports: Map<string, { judgmentIds: Set<string>; correctsFeedbackId?: string }>;
}

/** One violation per string. Empty means the record is well formed. */
export function checkFeedbackRecord(record: unknown, s: FeedbackSources): Result<FeedbackRecord> {
  const parsed = FeedbackRecord.safeParse(record);
  if (!parsed.success) return failWith(parsed.error.issues.map((i) => `schema: ${i.path.join(".")}: ${i.message}`));
  const v: string[] = [];
  const opened = new Map<string, Extract<(typeof parsed.data)[number], { kind: "opened" }>>();
  const decided = new Set<string>();
  const lastTurn = new Map<string, number>();
  const typeOnTarget = new Set<string>();
  parsed.data.forEach((e, i) => {
    const where = `part ${String(i)} (${e.kind})`;
    if (e.kind === "opened") {
      if (opened.has(e.feedbackId)) v.push(`${where}: feedback "${e.feedbackId}" is opened twice`);
      opened.set(e.feedbackId, e);
      const map = PILOT_OPTIONS[e.option];
      if (e.category !== map.category || e.disputeType !== map.disputeType)
        v.push(`${where}: the option "${e.option}" maps to ${String(map.category)} / ${map.disputeType}`);
      const experience = e.disputeType === "experience authority";
      if (experience !== (e.target.kind === "flight"))
        v.push(
          `${where}: experience feedback, and only it, is about the flight rather than a judgment or the debrief (Q13)`,
        );
      if (
        e.target.kind === "judgment" &&
        !s.reports.get(e.target.evaluationReportId)?.judgmentIds.has(e.target.judgmentId)
      ) {
        v.push(`${where}: judgment "${e.target.judgmentId}" is not in report "${e.target.evaluationReportId}"`);
      }
      if (e.collinsEntryNodeId && e.disputeType !== "Collins/content correction")
        v.push(`${where}: only a Collins dispute picks a Collins entry`);
      if (!experience) {
        const on = `${e.target.kind === "judgment" ? `judgment ${e.target.judgmentId}` : "the debrief"} / ${e.disputeType}`;
        if (typeOnTarget.has(on))
          v.push(
            `${where}: a second dispute of one type about one target (${on}); another type is allowed (EV-16; interface specification, IF-26)`,
          );
        typeOnTarget.add(on);
      }
      return;
    }
    const o = opened.get(e.feedbackId);
    if (!o) {
      v.push(`${where}: no feedback "${e.feedbackId}" was opened before it`);
      return;
    }
    if (decided.has(e.feedbackId))
      v.push(`${where}: written after feedback "${e.feedbackId}" was decided or acknowledged`);
    const experience = o.disputeType === "experience authority";
    if (e.kind === "acknowledgment") {
      if (!experience) v.push(`${where}: only experience feedback is acknowledged; a dispute is decided`);
      decided.add(e.feedbackId);
    } else if (experience) {
      v.push(`${where}: experience feedback has no conversation and no decision (PC §20.2)`);
    } else if (e.kind === "turn") {
      if (e.index !== (lastTurn.get(e.feedbackId) ?? 0) + 1)
        v.push(`${where}: turn ${String(e.index)} is out of order`);
      if (!e.replaced) lastTurn.set(e.feedbackId, e.index);
    } else if (e.kind === "decision") {
      if (!DECISION_OUTCOMES[o.disputeType].includes(e.outcome))
        v.push(`${where}: "${e.outcome}" is not an outcome a ${o.disputeType} may have (MVP §5)`);
      if (o.disputeType === "Collins/content correction" && e.outcome === "not upheld" && !e.citation)
        v.push(`${where}: a Collins dispute not upheld names the entry and section (CG-19)`);
      if (e.outcome === "not judged" && o.collinsEntryNodeId)
        v.push(`${where}: "not judged" is for a concept not in the copy, and an entry was picked (CG-27)`);
      if (
        e.outcome === "corrected report" &&
        e.correctedReportId &&
        s.reports.get(e.correctedReportId)?.correctsFeedbackId !== e.feedbackId
      ) {
        v.push(
          `${where}: corrected report "${e.correctedReportId}" does not exist, or does not name this dispute in its \`corrects\``,
        );
      }
      decided.add(e.feedbackId);
    }
  });
  return checked(parsed.data, v);
}
