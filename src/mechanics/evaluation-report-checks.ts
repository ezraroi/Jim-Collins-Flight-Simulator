import type { FlightPackage } from "@/authored/flight-package.schema";
import type { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import { EvaluationReport, OutcomeLabel, type Evidence } from "@/authored/evaluation-report.schema";
import { idReasons, packageIds } from "./pilot-screen-ids";
import type { DeclaredRoute } from "./post-flight-views";
import { checked, notOkWith, type Result } from "./result";

export type LabelWords = Readonly<Record<OutcomeLabel, string>>;

export interface ReportSources {
  pkg: FlightPackage;
  pilotText: string;
  runtimeText: string;
  bundle: CollinsEvidenceBundle;
  route: DeclaredRoute;
  // EV-07
  labelWords: LabelWords;
  earlierJudgmentIds: readonly string[];
}

export const norm = (s: string) => s.replace(/\s+/g, " ").trim();

// EV-07
export function labelWordsIn(languageText: string): LabelWords {
  const wordsFor = (label: OutcomeLabel) => {
    const row = languageText.split("\n").find((line) => line.startsWith(`| ${label} |`));
    const words = norm(row?.split("|")[2] ?? "");
    if (words === "") throw new Error(`the flight's language text gives no words for the label "${label}"`);
    return words;
  };
  return {
    "independent arrival": wordsFor("independent arrival"),
    "scaffolded arrival": wordsFor("scaffolded arrival"),
    "not yet arrived": wordsFor("not yet arrived"),
    "productive stopping": wordsFor("productive stopping"),
    "pilot-ended session": wordsFor("pilot-ended session"),
  };
}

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

export function checkEvaluationReport(report: unknown, s: ReportSources): Result<EvaluationReport> {
  const parsed = EvaluationReport.safeParse(report);
  if (!parsed.success) return notOkWith(parsed.error.issues.map((i) => `schema: ${i.path.join(".")}: ${i.message}`));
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
  const label = s.labelWords[r.classification.label];
  if (!norm(r.classification.route).toLowerCase().includes(label.toLowerCase()))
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
  v.push(...reportIdReasons(r, s));
  return checked(r, v);
}

// EV-21; §1.1
function reportIdReasons(r: EvaluationReport, s: ReportSources): string[] {
  const copied = new Set(s.pkg.evaluationContract.observableEvidenceOfArrival);
  return idReasons(
    "EV-21",
    [
      ["the first layer", r.debrief.firstLayer],
      ["the detail", r.debrief.detail],
      ["the route", r.classification.route],
      ...r.criteriaStated.evidenceOfArrival
        .filter((item) => !copied.has(item))
        .map((item, i) => [`evidence of arrival ${String(i + 1)}`, item] as const),
      ...r.criteriaStated.attractiveFailuresFallenInto.map(
        (f) => [`the statement of attractive failure ${f.failureId}`, f.statement] as const,
      ),
      ...r.judgments.flatMap((j) => [
        [`judgment ${j.id}'s claim`, j.claim] as const,
        [`judgment ${j.id}'s rationale`, j.rationale] as const,
      ]),
    ],
    [...packageIds(s.pkg), ...r.judgments.map((j) => j.id), ...s.earlierJudgmentIds],
  );
}

// EV-21; §1.1
export function decisionIdReasons(
  d: { reason: string; retestWouldTest?: string | undefined },
  s: ReportSources,
  correctedJudgmentIds: readonly string[],
): string[] {
  return idReasons(
    "EV-21",
    [
      ["the decision's reason", d.reason],
      ["what a retest would test", d.retestWouldTest],
    ],
    [...packageIds(s.pkg), ...s.earlierJudgmentIds, ...correctedJudgmentIds],
  );
}

export interface PilotView {
  debrief: EvaluationReport["debrief"];
  route: string;
  criteria: {
    aim: string;
    evidenceOfArrival: string[];
    attractiveFailuresFallenInto: { statement: string; quote: string }[];
  };
  judgments: { id: string; kind: string; claim: string; rationale?: string; quotes: string[] }[];
}

// EV-08; EV-09; IF-18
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
