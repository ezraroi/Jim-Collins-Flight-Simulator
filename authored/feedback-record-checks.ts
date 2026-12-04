/**
 * The checks code runs on a flight's Feedback Record each time an entry is
 * appended. Code decides what code can decide: that entries link up, that the
 * pilot's option was mapped to its two axes, that a dispute is decided once and
 * only with an outcome its type allows (MVP §5), and that nothing follows a
 * decision. Whether a decision is right is the Evaluator's (EV-17), and the
 * record keeps both sides.
 */
import { DECISION_OUTCOMES, FeedbackRecord, PILOT_OPTIONS } from "./feedback-record.schema";

/** One violation per string. Empty means the record is well formed. */
export function checkFeedbackRecord(record: unknown, reportJudgmentIds: Map<string, Set<string>>): string[] {
  const parsed = FeedbackRecord.safeParse(record);
  if (!parsed.success) return parsed.error.issues.map((i) => `schema: ${i.path.join(".")}: ${i.message}`);
  const v: string[] = [];
  const opened = new Map<string, Extract<(typeof parsed.data)[number], { entry: "opened" }>>();
  const decided = new Set<string>();
  const lastTurn = new Map<string, number>();
  parsed.data.forEach((e, i) => {
    const where = `entry ${i} (${e.entry})`;
    if (e.entry === "opened") {
      if (opened.has(e.feedbackId)) v.push(`${where}: feedback "${e.feedbackId}" is opened twice`);
      opened.set(e.feedbackId, e);
      const map = PILOT_OPTIONS[e.option];
      if (e.category !== map.category || e.disputeType !== map.disputeType) v.push(`${where}: the option "${e.option}" maps to ${map.category} / ${map.disputeType}`);
      const experience = e.disputeType === "experience authority";
      if (experience !== (e.target.kind === "flight")) v.push(`${where}: experience feedback, and only it, is about the flight rather than a judgment or the debrief (Q13)`);
      if (e.target.kind === "judgment" && !reportJudgmentIds.get(e.target.evaluationReportId)?.has(e.target.judgmentId)) {
        v.push(`${where}: judgment "${e.target.judgmentId}" is not in report "${e.target.evaluationReportId}"`);
      }
      if (e.collinsEntryNodeId && e.disputeType !== "Collins/content correction") v.push(`${where}: only a Collins dispute picks a Collins entry`);
      return;
    }
    const o = opened.get(e.feedbackId);
    if (!o) {
      v.push(`${where}: no feedback "${e.feedbackId}" was opened before it`);
      return;
    }
    if (decided.has(e.feedbackId)) v.push(`${where}: written after feedback "${e.feedbackId}" was decided or acknowledged`);
    const experience = o.disputeType === "experience authority";
    if (e.entry === "acknowledgment") {
      if (!experience) v.push(`${where}: only experience feedback is acknowledged; a dispute is decided`);
      decided.add(e.feedbackId);
    } else if (experience) {
      v.push(`${where}: experience feedback has no conversation and no decision (PC §20.2)`);
    } else if (e.entry === "turn") {
      if (e.index !== (lastTurn.get(e.feedbackId) ?? 0) + 1) v.push(`${where}: turn ${e.index} is out of order`);
      lastTurn.set(e.feedbackId, e.index);
    } else if (e.entry === "decision") {
      if (!DECISION_OUTCOMES[o.disputeType].includes(e.outcome)) v.push(`${where}: "${e.outcome}" is not an outcome a ${o.disputeType} may have (MVP §5)`);
      if (o.disputeType === "Collins/content correction" && e.outcome === "not upheld" && !e.citation) v.push(`${where}: a Collins dispute not upheld names the entry and section (CG-19)`);
      decided.add(e.feedbackId);
    }
  });
  return v;
}
