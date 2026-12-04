/**
 * The checks code runs on an Evaluation Report before the pilot sees it, and
 * the pilot's view of a report. Code decides only what code can decide: that
 * quotes occur where they claim to, that references resolve, and that a
 * declared scaffold is never classified as independent arrival (PC §10.6, PC
 * AT-10). Whether a judgment is sound is the Evaluator's, and contestable by
 * the pilot (MVP §5).
 */
import type { FlightPackage } from "./flight-package.schema";
import type { CollinsEvidenceBundle } from "./collins-evidence-bundle.schema";
import { EvaluationReport, type Evidence } from "./evaluation-report.schema";
import type { DeclaredRoute } from "./post-flight-views";

/** What a report is checked against. */
export interface ReportSources {
  pkg: FlightPackage;
  /** The flight's transcript as text: every Runtime message and pilot message. Its shape is step 8's flight-record schema. */
  transcript: string;
  bundle: CollinsEvidenceBundle;
  route: DeclaredRoute;
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

function allStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => allStrings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => allStrings(x, out));
  return out;
}

function sourceText(from: Evidence["from"], s: ReportSources): string {
  if (from === "transcript") return norm(s.transcript);
  if (from === "flight-package") return norm(allStrings(s.pkg).join("\n"));
  return norm(allStrings(s.bundle.entries).join("\n"));
}

/** One violation per string. Empty means the report may be shown. */
export function checkEvaluationReport(report: unknown, s: ReportSources): string[] {
  const parsed = EvaluationReport.safeParse(report);
  if (!parsed.success) return parsed.error.issues.map((i) => `schema: ${i.path.join(".")}: ${i.message}`);
  const r = parsed.data;
  const v: string[] = [];
  const quoteOk = (e: Evidence, where: string) => {
    if (!sourceText(e.from, s).includes(norm(e.quote))) v.push(`EV-03: ${where}: quote not found in ${e.from}: "${e.quote.slice(0, 60)}"`);
  };
  const ids = new Set<string>();
  for (const j of r.judgments) {
    if (ids.has(j.id)) v.push(`schema: judgment id "${j.id}" is not unique`);
    ids.add(j.id);
    j.evidence.forEach((e) => quoteOk(e, `judgment ${j.id}`));
  }
  for (const jid of r.classification.judgmentIds) {
    if (!ids.has(jid)) v.push(`schema: the classification cites judgment "${jid}", which does not exist`);
  }
  if (r.classification.label === "independent arrival") {
    if (s.route.pilotReplies.includes("scaffolded")) v.push("EV-05: independent arrival over a declared scaffold (PC §10.6, PC AT-10)");
    if (r.undeclaredHelp.length > 0) v.push("EV-05: independent arrival over help the report itself records as undeclared");
  }
  r.undeclaredHelp.forEach((h, i) => quoteOk({ from: "transcript", quote: h.quote }, `undeclaredHelp ${i}`));
  r.packageProblems.forEach((p, i) => p.evidence.forEach((e) => quoteOk(e, `packageProblems ${i}`)));
  const contract = s.pkg.evaluationContract;
  if (r.criteriaStated.aim !== s.pkg.references.capability) v.push(`EV-09: the stated aim is not the package's aim`);
  for (const item of r.criteriaStated.evidenceOfArrival) {
    if (!contract.observableEvidenceOfArrival.includes(item)) v.push(`EV-09: "${item.slice(0, 60)}" is not an item of the Evaluation Contract's evidence of arrival`);
  }
  for (const f of r.criteriaStated.attractiveFailuresFallenInto) {
    if (!contract.attractiveFailures.some((a) => a.id === f.failureId)) v.push(`EV-09: attractive failure "${f.failureId}" is not in the package`);
    quoteOk({ from: "transcript", quote: f.quote }, `attractive failure ${f.failureId}`);
  }
  return v;
}

/** What the pilot sees of a report (MVP §8; EV-09). */
export interface PilotView {
  debrief: EvaluationReport["debrief"];
  classification: { label: string; route: string };
  criteria: {
    aim: string;
    evidenceOfArrival: string[];
    attractiveFailuresFallenInto: { statement: string; quote: string }[];
  };
  judgments: { id: string; kind: string; claim: string; rationale?: string; quotes: string[] }[];
}

/**
 * Only transcript quotes reach the pilot; package and bundle quotes, the
 * undeclared help, the package problems and the Collins responses stay
 * internal. The pilot saw every transcript line; nothing else of the package is
 * shown but the criteria EV-09 states.
 */
export function pilotView(r: EvaluationReport): PilotView {
  return {
    debrief: r.debrief,
    classification: { label: r.classification.label, route: r.classification.route },
    criteria: {
      aim: r.criteriaStated.aim,
      evidenceOfArrival: [...r.criteriaStated.evidenceOfArrival],
      attractiveFailuresFallenInto: r.criteriaStated.attractiveFailuresFallenInto.map((f) => ({ statement: f.statement, quote: f.quote })),
    },
    judgments: r.judgments.map((j) => ({
      id: j.id,
      kind: j.kind,
      claim: j.claim,
      ...(j.rationale ? { rationale: j.rationale } : {}),
      quotes: j.evidence.filter((e) => e.from === "transcript").map((e) => e.quote),
    })),
  };
}
