/**
 * The checks code runs on an Evaluation Report before the pilot sees it, and
 * the pilot's view of a report. Code decides only what code can decide: that
 * quotes occur where they claim to, that references resolve, that a
 * declared scaffold is never classified as independent arrival (PC §10.6, PC
 * AT-10), and that the route names its label. Whether a judgment is sound is
 * the Evaluator's, and contestable by the pilot (MVP §5). The free text the
 * pilot reads — the debrief, each claim and rationale, the attractive-failure
 * statements — is checked by no code; it is read (EV-08, EV-09).
 */
import type { FlightPackage } from "@/authored/flight-package.schema";
import type { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import { EvaluationReport, type Evidence } from "@/authored/evaluation-report.schema";
import type { DeclaredRoute } from "./post-flight-views";
import { checked, failWith, type Result } from "./result";

/** What a report is checked against. */
export interface ReportSources {
  pkg: FlightPackage;
  /** The pilot's messages in the flight, as text. flight-record-views.ts reads them from the flight record. */
  pilotText: string;
  /** The Runtime's messages in the flight, as text. */
  runtimeText: string;
  bundle: CollinsEvidenceBundle;
  route: DeclaredRoute;
}

export const norm = (s: string) => s.replace(/\s+/g, " ").trim();

export function allStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => allStrings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => allStrings(x, out));
  return out;
}

function sourceText(from: Evidence["from"], s: ReportSources): string {
  if (from === "pilot") return norm(s.pilotText);
  if (from === "runtime") return norm(s.runtimeText);
  if (from === "flight-package") return norm(allStrings(s.pkg).join("\n"));
  return norm(allStrings(s.bundle.entries).join("\n"));
}

/** One violation per string. Empty means the report may be shown. */
export function checkEvaluationReport(report: unknown, s: ReportSources): Result<EvaluationReport> {
  const parsed = EvaluationReport.safeParse(report);
  if (!parsed.success) return failWith(parsed.error.issues.map((i) => `schema: ${i.path.join(".")}: ${i.message}`));
  const r = parsed.data;
  const v: string[] = [];
  const quoteOk = (e: Evidence, where: string) => {
    if (!sourceText(e.from, s).includes(norm(e.quote)))
      v.push(`EV-03: ${where}: quote not found in ${e.from}: "${e.quote.slice(0, 60)}"`);
  };
  const ids = new Set<string>();
  for (const j of r.judgments) {
    if (ids.has(j.id)) v.push(`schema: judgment id "${j.id}" is not unique`);
    ids.add(j.id);
    j.evidence.forEach((e) => {
      quoteOk(e, `judgment ${j.id}`);
    });
  }
  const label = r.classification.label;
  if (!norm(r.classification.route).toLowerCase().includes(label))
    v.push(`EV-07: the route does not name its label, "${label}"`);
  for (const jid of r.classification.judgmentIds) {
    if (!ids.has(jid)) v.push(`schema: the classification cites judgment "${jid}", which does not exist`);
  }
  if (r.classification.label === "independent arrival") {
    if (s.route.pilotReplies.includes("scaffolded"))
      v.push("EV-05: independent arrival over a declared scaffold (PC §10.6, PC AT-10)");
    if (r.undeclaredHelp.length > 0)
      v.push("EV-05: independent arrival over help the report itself records as undeclared");
  }
  r.undeclaredHelp.forEach((h, i) => {
    quoteOk({ from: "runtime", quote: h.quote }, `undeclaredHelp ${String(i)}`);
  });
  r.packageProblems.forEach((p, i) => {
    p.evidence.forEach((e) => {
      quoteOk(e, `packageProblems ${String(i)}`);
    });
  });
  const contract = s.pkg.evaluationContract;
  if (r.criteriaStated.aim !== s.pkg.references.capability) v.push(`EV-09: the stated aim is not the package's aim`);
  for (const item of r.criteriaStated.evidenceOfArrival) {
    if (!contract.observableEvidenceOfArrival.includes(item))
      v.push(`EV-09: "${item.slice(0, 60)}" is not an item of the Evaluation Contract's evidence of arrival`);
  }
  for (const f of r.criteriaStated.attractiveFailuresFallenInto) {
    if (!contract.attractiveFailures.some((a) => a.id === f.failureId))
      v.push(`EV-09: attractive failure "${f.failureId}" is not in the package`);
    quoteOk({ from: "pilot", quote: f.quote }, `attractive failure ${f.failureId}`);
  }
  return checked(r, v);
}

/** What the pilot sees of a report (MVP §8; EV-09). */
export interface PilotView {
  debrief: EvaluationReport["debrief"];
  /** The route in plain words; the bare label is not shown (EV-07). */
  route: string;
  criteria: {
    aim: string;
    evidenceOfArrival: string[];
    attractiveFailuresFallenInto: { statement: string; quote: string }[];
  };
  judgments: { id: string; kind: string; claim: string; rationale?: string; quotes: string[] }[];
}

/**
 * Of the quotes, only transcript quotes reach the pilot, who saw every line;
 * package and bundle quotes, the undeclared help, the package problems, the
 * Collins responses and the bare label stay internal. Of the package's own
 * fields, only the criteria EV-09 states are shown. What the free text says is
 * not filtered by code (EV-08).
 */
export function pilotView(r: EvaluationReport): PilotView {
  return {
    debrief: r.debrief,
    route: r.classification.route,
    criteria: {
      aim: r.criteriaStated.aim,
      evidenceOfArrival: [...r.criteriaStated.evidenceOfArrival],
      attractiveFailuresFallenInto: r.criteriaStated.attractiveFailuresFallenInto.map((f) => ({
        statement: f.statement,
        quote: f.quote,
      })),
    },
    judgments: r.judgments.map((j) => ({
      id: j.id,
      kind: j.kind,
      claim: j.claim,
      ...(j.rationale ? { rationale: j.rationale } : {}),
      quotes: j.evidence.filter((e) => e.from === "pilot" || e.from === "runtime").map((e) => e.quote),
    })),
  };
}
