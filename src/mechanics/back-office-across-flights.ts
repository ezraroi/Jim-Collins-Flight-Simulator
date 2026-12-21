import { MODEL_CALL_STEPS, type FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { FactFinding, SessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";
import type { LlmComponent } from "@/authored/stamp.schema";
import { authoredText, ROLE_CONTRACT_FILES, type AuthoredTexts } from "./authored-texts";
import type { ClockAndIds } from "./clock-and-ids";
import type { FlightRecordStore } from "./flight-record-store";
import type { JobQueue } from "./jobs";
import type { Models } from "./models";
import type { PilotDirectory, PilotsShown } from "./pilot-directory";
import { notOk, type Result } from "./result";
import { reopenSessionAnalyzer, sessionAnalyzerOwing, type Owing } from "./sweep";
import { evaluationReports, eventsOf, feedbackRecord, isModelCall, type ModelCallEvent } from "./flight-record-views";
import { hasUsedReport } from "./post-flight-job";
import { MODEL_CALL_ATTEMPTS, PACKAGE_ATTEMPTS } from "./retry";
import { isActiveFlight } from "./screen-state";
import { SHARED_QUOTES } from "./shared-quotes";

// A change criterion quoted from its Role Contract, with the contract's version (#182, *No verdict*).
export interface QuotedCriterion {
  component: LlmComponent;
  version: string | null;
  text: string;
}

// The flights of one pilot under one set of Role Contract versions that a count counts.
export interface CountRow {
  pilotId: string;
  pilot: string;
  versions: Partial<Record<LlmComponent, string>>;
  count: number;
  outOf: number | null;
  flights: string[];
}

export interface CountGroup {
  what: string;
  criteria: QuotedCriterion[];
  rows: CountRow[];
}

export interface Count {
  name: string;
  groups: CountGroup[];
}

// sweep.ts, `sessionAnalyzerOwing`: an ended flight as the sweep reads it.
export type Outstanding = { flightId: string; pilotId: string; pilot: string } & (
  { active: false; stands: Owing["stands"] } | { active: true; stands: Pick<Owing["stands"], "stands"> }
);

type Reopen = { flightId: string } | { everyFailedForGood: true };

interface Reopening {
  flightId: string;
  reopened: Result<{ flightId: string; retry: number }>;
}

export interface AcrossFlights {
  counts(): Promise<Count[]>;
  sessionAnalyzerOutstanding(): Promise<Outstanding[]>;
  // MVP §9; ADR 0002: the back office's request to run the Session Analyzer again, with who asked.
  reopenSessionAnalyzer(which: Reopen, reopenedBy: string): Promise<Reopening[]>;
}

export interface AcrossFlightsServices {
  store: FlightRecordStore;
  shownPilots: PilotsShown;
  texts: AuthoredTexts;
  models: Models;
  clockAndIds: ClockAndIds;
  pilots: Pick<PilotDirectory, "pilotIds">;
  queue: () => Promise<JobQueue>;
}

type ModelStep = keyof typeof MODEL_CALL_STEPS;

const ROLE_CONTRACT = "role-contract";

const versionOf = (e: ModelCallEvent): string | undefined => e.data.stamp.producedWith[ROLE_CONTRACT];

// One counted thing of one flight: which group it falls in, the versions it splits by, and whether it is counted
// or only stands in what it is counted out of.
interface Tally {
  what: string;
  versions: Partial<Record<LlmComponent, string>>;
  counted: number;
  outOf: number | null;
}

interface CountDefinition {
  name: string;
  // Which criterion of which contract each group's count answers, by the opening words of its bullet.
  criteria?: Record<string, { component: LlmComponent; opens: string }[]>;
  tallies: (record: FlightRecord) => Tally[];
}

const MODEL_STEPS = Object.keys(MODEL_CALL_STEPS).filter((step): step is ModelStep => step in MODEL_CALL_STEPS);

const callLabel = (step: ModelStep): string => {
  const component = MODEL_CALL_STEPS[step];
  return component.toLowerCase() === step ? component : `${component}, ${step}`;
};

const answered = (e: ModelCallEvent) =>
  e.data.outcome === "accepted" || e.data.outcome === "delivered" || e.data.outcome === "refused";

const versioned = (component: LlmComponent, version: string | undefined): Partial<Record<LlmComponent, string>> =>
  version === undefined ? {} : { [component]: version };

// The Role Contract version a component's last call in the flight ran under, of one package where one is named.
function versionsIn(
  record: FlightRecord,
  components: readonly LlmComponent[],
  attempt?: string,
): Partial<Record<LlmComponent, string>> {
  const versions: Partial<Record<LlmComponent, string>> = {};
  for (const component of components) {
    const call = record.findLast(
      (e): e is ModelCallEvent =>
        isModelCall(e) && e.data.stamp.component === component && (attempt === undefined || e.attempt === attempt),
    );
    const version = call === undefined ? undefined : versionOf(call);
    if (version !== undefined) versions[component] = version;
  }
  return versions;
}

type AnalyzerCall = Extract<FlightEvent, { step: "session analyzer" }>;

// The Session Analyzer's used output, where the flight has one.
const analyzerOutputs = (record: FlightRecord) =>
  record
    .filter((e): e is AnalyzerCall => e.step === "session analyzer" && e.data.outcome === "accepted")
    .slice(-1)
    .map((e) => SessionAnalyzerOutput.parse(e.data.output));

const NOT_IN_THE_PACKAGE = FactFinding.shape.finding.enum["stated as fact and not in the package"];

const NO_DECISION = "no decision";
const DECISION_FAILED = "decision failed";

const disputeLabel = (type: string, outcome: string) => `${type}: ${outcome}`;

export const packageProblemRecorded = (record: FlightRecord): boolean =>
  hasUsedReport(record) && evaluationReports(record).some((r) => r.packageProblems.length > 0);

const NO_RULE_CITED = "no rule cited";

const rulesCited = (reason: string): string[] => {
  const rules = [...reason.matchAll(/\b[A-Z]{2}-\d{2}\b/g)].map(([rule]) => rule);
  return rules.length === 0 ? [NO_RULE_CITED] : rules;
};

// MVP §11, model rule 3: the change criteria of the six Role Contracts.
const DEFINITIONS: CountDefinition[] = [
  {
    name: "First attempts refused",
    criteria: {
      [callLabel("package designer")]: [
        { component: "Package Designer", opens: "More than 1 in 3 turns of the Package Designer" },
      ],
      [callLabel("package quality gate")]: [
        { component: "Package Quality Gate", opens: "More than 1 in 3 findings outputs" },
      ],
      [callLabel("runtime")]: [{ component: "Runtime", opens: "More than 1 in 10 Runtime Moves" }],
      [callLabel("consolidator")]: [{ component: "Consolidator", opens: "More than 1 in 10 Consolidator Outputs" }],
      [callLabel("evaluator")]: [{ component: "Evaluator", opens: "More than 1 in 10 Evaluation Reports" }],
      [callLabel("session analyzer")]: [
        { component: "Session Analyzer", opens: "More than 1 in 10 Session Analyzer Outputs" },
      ],
    },
    tallies: (record) =>
      record.filter(isModelCall).flatMap((e) =>
        e.retry % MODEL_CALL_ATTEMPTS === 0 && answered(e)
          ? [
              {
                what: callLabel(e.step),
                versions: versioned(e.data.stamp.component, versionOf(e)),
                counted: e.data.outcome === "refused" ? 1 : 0,
                outOf: 1,
              },
            ]
          : [],
      ),
  },
  {
    name: "Refused outputs, by the rule their reasons cite",
    tallies: (record) =>
      record.filter(isModelCall).flatMap((e) => {
        const component = e.data.stamp.component;
        const cited = new Set((e.data.reasons ?? []).flatMap(rulesCited));
        return [...cited].map((rule) => ({
          what: `${component}: ${rule}`,
          versions: versioned(component, versionOf(e)),
          counted: 1,
          outOf: null,
        }));
      }),
  },
  {
    name: "Packages the Gate sent back",
    tallies: (record) =>
      eventsOf(record, "quality gate report").map((e) => ({
        what: "Package Quality Gate",
        versions: { "Package Quality Gate": e.data.producedWith.packageQualityGateRoleContract },
        counted: e.data.verdict === "approve" ? 0 : 1,
        outOf: 1,
      })),
  },
  {
    name: "First packages the Gate approved",
    criteria: { "Package Designer": [{ component: "Package Designer", opens: "At least 8 of 10 packages" }] },
    tallies: (record) =>
      eventsOf(record, "quality gate report")
        .filter((e) => e.attempt === PACKAGE_ATTEMPTS[0])
        .map((e) => ({
          what: "Package Designer",
          versions: versionsIn(record, ["Package Designer"], e.attempt),
          counted: e.data.verdict === "approve" ? 1 : 0,
          outOf: 1,
        })),
  },
  {
    name: "Evaluation Reports with package problems",
    criteria: { Evaluator: [{ component: "Evaluator", opens: "The package-problems field is filled" }] },
    tallies: (record) =>
      hasUsedReport(record)
        ? [
            {
              what: "Evaluator",
              versions: versionsIn(record, ["Evaluator"]),
              counted: packageProblemRecorded(record) ? 1 : 0,
              outOf: 1,
            },
          ]
        : [],
  },
  {
    name: "Undeclared help the Evaluator and the Session Analyzer disagree on",
    criteria: {
      "Session Analyzer": [{ component: "Session Analyzer", opens: "The comparison with the Evaluator disagrees" }],
    },
    tallies: (record) =>
      eventsOf(record, "undeclared-help comparison").map((e) => ({
        what: "Session Analyzer",
        versions: versionsIn(record, ["Evaluator", "Session Analyzer"]),
        counted: e.data.evaluatorOnly.length + e.data.analyzerOnly.length > 0 ? 1 : 0,
        outOf: 1,
      })),
  },
  {
    name: "Help the Session Analyzer found that the report did not record",
    criteria: { Evaluator: [{ component: "Evaluator", opens: "The Session Analyzer finds help nobody declared" }] },
    tallies: (record) =>
      eventsOf(record, "undeclared-help comparison").map((e) => ({
        what: "Evaluator",
        versions: versionsIn(record, ["Evaluator", "Session Analyzer"]),
        counted: e.data.analyzerOnly.length > 0 ? 1 : 0,
        outOf: 1,
      })),
  },
  {
    name: "Help nobody declared, as the Session Analyzer found it",
    criteria: { Runtime: [{ component: "Runtime", opens: "The Session Analyzer finds help nobody declared" }] },
    tallies: (record) =>
      analyzerOutputs(record).map((output) => ({
        what: "Runtime",
        versions: versionsIn(record, ["Runtime", "Session Analyzer"]),
        counted: output.detectedHelp.length > 0 ? 1 : 0,
        outOf: 1,
      })),
  },
  {
    name: "Facts the Runtime stated that the package does not hold, as the Session Analyzer records them",
    criteria: { Runtime: [{ component: "Runtime", opens: "A Runtime turn asserts a fact the package does not hold" }] },
    tallies: (record) =>
      analyzerOutputs(record).map((output) => ({
        what: "Runtime",
        versions: versionsIn(record, ["Runtime", "Session Analyzer"]),
        counted: output.factFindings.filter((f) => f.finding === NOT_IN_THE_PACKAGE).length,
        outOf: null,
      })),
  },
  {
    name: "Rung mismatches the Session Analyzer recorded",
    criteria: { "Session Analyzer": [{ component: "Session Analyzer", opens: "The kinds simply follow the rungs" }] },
    tallies: (record) =>
      analyzerOutputs(record).flatMap((output) =>
        output.declaredScaffolds.map((scaffold) => ({
          what: "Session Analyzer",
          versions: versionsIn(record, ["Session Analyzer"]),
          counted: scaffold.rungMismatch === undefined ? 0 : 1,
          outOf: 1,
        })),
      ),
  },
  {
    name: "Dropped declarations at a turn where the Session Analyzer detected no help",
    criteria: {
      "Session Analyzer": [{ component: "Session Analyzer", opens: "A dropped declaration is flagged at a turn" }],
    },
    tallies: (record) =>
      analyzerOutputs(record).flatMap((output) => {
        const helped = new Set(output.detectedHelp.map((h) => h.turnIndex));
        return eventsOf(record, "dropped declarations").flatMap((e) =>
          e.data.dropped.map((d) => ({
            what: "Session Analyzer",
            versions: versionsIn(record, ["Session Analyzer"]),
            counted: helped.has(d.turnIndex) ? 0 : 1,
            outOf: 1,
          })),
        );
      }),
  },
  {
    name: "Pilot quotes the consolidation and the debrief both cite",
    criteria: {
      "Consolidator and Evaluator": [
        { component: "Consolidator", opens: "The consolidation and the debrief contradict each other" },
        { component: "Evaluator", opens: "The debrief and the consolidation contradict each other" },
      ],
    },
    tallies: (record) =>
      eventsOf(record, SHARED_QUOTES).map((e) => ({
        what: "Consolidator and Evaluator",
        versions: versionsIn(record, ["Consolidator", "Evaluator"]),
        counted: e.data.shared.length,
        outOf: null,
      })),
  },
  {
    name: "Disputes, by type and outcome",
    criteria: {
      [disputeLabel("factual or transcript correction", "corrected report")]: [
        { component: "Evaluator", opens: "A factual dispute is upheld" },
      ],
    },
    tallies: (record) => {
      const failed = new Set(eventsOf(record, "decision failed").map((e) => e.attempt));
      const decided = new Map(
        feedbackRecord(record).flatMap((p) => (p.kind === "decision" ? [[p.feedbackId, p] as const] : [])),
      );
      return eventsOf(record, "feedback opened")
        .filter((e) => e.data.target.kind !== "flight")
        .map((e) => {
          const decision = decided.get(e.attempt);
          const outcome = decision?.outcome ?? (failed.has(e.attempt) ? DECISION_FAILED : NO_DECISION);
          return {
            what: disputeLabel(e.data.disputeType, outcome),
            versions:
              decision === undefined
                ? versionsIn(record, ["Evaluator"])
                : versioned("Evaluator", decision.stamp.producedWith[ROLE_CONTRACT]),
            counted: 1,
            outOf: null,
          };
        });
    },
  },
];

const ORDER_OF_GROUPS = MODEL_STEPS.map(callLabel);

function quoted(texts: AuthoredTexts, component: LlmComponent, opens: string): QuotedCriterion {
  const contract = authoredText(texts, ROLE_CONTRACT_FILES[component]);
  const line = contract?.text.split("\n").find((l) => l.startsWith(`- **${opens}`));
  if (contract === undefined || line === undefined)
    throw new Error(`the ${component}'s Role Contract holds no criterion opening "${opens}"`);
  return { component, version: contract.version ?? null, text: line.slice(2) };
}

const rowKey = (pilotId: string, versions: Partial<Record<LlmComponent, string>>) =>
  JSON.stringify([pilotId, Object.entries(versions).sort()]);

function countOf(
  definition: CountDefinition,
  records: readonly FlightRecord[],
  shown: ReadonlyMap<string, string>,
  texts: AuthoredTexts,
): Count {
  const groups = new Map<string, Map<string, CountRow>>(
    Object.keys(definition.criteria ?? {}).map((what) => [what, new Map<string, CountRow>()]),
  );
  for (const record of records) {
    const first = record[0];
    if (first === undefined) continue;
    for (const tally of definition.tallies(record)) {
      const rows = groups.get(tally.what) ?? new Map<string, CountRow>();
      groups.set(tally.what, rows);
      const key = rowKey(first.pilotId, tally.versions);
      const row = rows.get(key) ?? {
        pilotId: first.pilotId,
        pilot: shown.get(first.pilotId) ?? first.pilotId,
        versions: tally.versions,
        count: 0,
        outOf: tally.outOf === null ? null : 0,
        flights: [],
      };
      row.count += tally.counted;
      if (row.outOf !== null && tally.outOf !== null) row.outOf += tally.outOf;
      if (tally.counted > 0 && !row.flights.includes(first.flightId)) row.flights.push(first.flightId);
      rows.set(key, row);
    }
  }
  const order = (what: string) => {
    const at = ORDER_OF_GROUPS.indexOf(what);
    return at === -1 ? ORDER_OF_GROUPS.length : at;
  };
  return {
    name: definition.name,
    groups: [...groups]
      .sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b))
      .map(([what, rows]) => ({
        what,
        criteria: (definition.criteria?.[what] ?? []).map((c) => quoted(texts, c.component, c.opens)),
        rows: [...rows.values()],
      })),
  };
}

// ADR 0002; #182
export function acrossFlights(services: AcrossFlightsServices): AcrossFlights {
  const { store, shownPilots, texts } = services;
  const outstanding = async (): Promise<Outstanding[]> => {
    const shown = await shownPilots();
    const owing = await sessionAnalyzerOwing(services);
    const records = await Promise.all(owing.map(({ flightId }) => store.summarizedFlights({ flightId })));
    return owing.map(({ flightId, stands }, at): Outstanding => {
      const record = records[at]?.[0] ?? [];
      const pilotId = record[0]?.pilotId ?? "";
      const facts = { flightId, pilotId, pilot: shown.get(pilotId) ?? pilotId };
      return isActiveFlight(record)
        ? { ...facts, active: true, stands: { stands: stands.stands } }
        : { ...facts, active: false, stands };
    });
  };
  return {
    counts: async () => {
      const shown = await shownPilots();
      const records = (await store.summarizedFlights()).filter((record) => !isActiveFlight(record));
      return DEFINITIONS.map((definition) => countOf(definition, records, shown, texts));
    },
    sessionAnalyzerOutstanding: outstanding,
    reopenSessionAnalyzer: async (which, reopenedBy) => {
      const flightIds =
        "flightId" in which
          ? [which.flightId]
          : (await outstanding()).filter((o) => o.stands.stands === "failed for good").map((o) => o.flightId);
      const by = reopenedBy.trim();
      const reopenings: Reopening[] = [];
      for (const flightId of flightIds)
        reopenings.push({
          flightId,
          reopened:
            by === ""
              ? notOk("a reopening names who asked")
              : await reopenSessionAnalyzer({ ...services, queue: await services.queue() }, flightId, by),
        });
      return reopenings;
    },
  };
}
