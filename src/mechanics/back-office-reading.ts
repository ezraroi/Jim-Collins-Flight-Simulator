import { MODEL_CALL_STEPS, type FlightRecord, type Step } from "@/authored/flight-record.schema";
import type { LlmComponent } from "@/authored/stamp.schema";
import { STANDS_STEPS, standsOf, type Stands } from "./flight-counts";
import type { FlightRecordStore } from "./flight-record-store";
import { deliveredTurns, evaluationReports, undeclaredHelpComparison } from "./flight-record-views";
import { hasUsedReport } from "./post-flight-job";
import { isActiveFlight, SCREEN_STEPS } from "./screen-state";

export interface Flags {
  refusals: { component: LlmComponent; refused: number; failed: number }[];
  sentBack: number;
  missingDebrief: boolean;
  undeclaredHelp: number[];
  packageProblems: number;
  disputes: number;
  feedback: number;
}

interface KeyFacts {
  flightId: string;
  pilotId: string;
  startedAt: string;
  stands: Stands;
}

// #177; MVP §1; IF-04
export type ListedFlight =
  | (KeyFacts & { active: true })
  | (KeyFacts & {
      active: false;
      aim: string | null;
      clientName: string | null;
      turns: number | null;
      modelCalls: number;
      flags: Flags;
    });

export interface BackOfficeReading {
  flights(): Promise<ListedFlight[]>;
}

const MODEL_STEPS = Object.keys(MODEL_CALL_STEPS).filter((step): step is keyof typeof MODEL_CALL_STEPS =>
  Object.hasOwn(MODEL_CALL_STEPS, step),
);

const LISTED_STEPS: readonly Step[] = [
  ...new Set<Step>([
    ...SCREEN_STEPS,
    ...STANDS_STEPS,
    ...MODEL_STEPS,
    "practice brief",
    "quality gate report",
    "session evidence package",
    "undeclared-help comparison",
    "feedback opened",
  ]),
];

const of = <S extends Step>(record: FlightRecord, step: S) =>
  record.filter((e): e is Extract<FlightRecord[number], { step: S }> => e.step === step);

const has = (record: FlightRecord, step: Step) => record.some((e) => e.step === step);

function refusalsOf(record: FlightRecord): Flags["refusals"] {
  const byComponent = new Map<LlmComponent, { refused: number; failed: number }>();
  for (const e of record) {
    if (!(e.step in MODEL_CALL_STEPS) || !("outcome" in e.data)) continue;
    const { outcome, stamp } = e.data;
    if (outcome !== "refused" && outcome !== "failed") continue;
    const counts = byComponent.get(stamp.component) ?? { refused: 0, failed: 0 };
    counts[outcome] += 1;
    byComponent.set(stamp.component, counts);
  }
  return [...byComponent].map(([component, counts]) => ({ component, ...counts }));
}

function flagsOf(record: FlightRecord): Flags {
  const opened = of(record, "feedback opened");
  const disputes = opened.filter((e) => e.data.target.kind !== "flight").length;
  return {
    refusals: refusalsOf(record),
    sentBack: of(record, "quality gate report").filter((e) => e.data.verdict !== "approve").length,
    missingDebrief: has(record, "end flight") && !has(record, "debrief shown"),
    undeclaredHelp: has(record, "undeclared-help comparison")
      ? (({ both, evaluatorOnly, analyzerOnly }) =>
          [...new Set([...both, ...evaluatorOnly, ...analyzerOnly])].sort((a, b) => a - b))(
          undeclaredHelpComparison(record),
        )
      : [],
    packageProblems: hasUsedReport(record) ? (evaluationReports(record).at(-1)?.packageProblems.length ?? 0) : 0,
    disputes,
    feedback: opened.length - disputes,
  };
}

function listed(record: FlightRecord): ListedFlight {
  const request = of(record, "request")[0];
  if (request === undefined) throw new Error("a flight in the record has no request");
  const facts: KeyFacts = {
    flightId: request.flightId,
    pilotId: request.pilotId,
    startedAt: request.at,
    stands: standsOf(new Set(record.map((e) => e.step))),
  };
  if (isActiveFlight(record)) return { ...facts, active: true };
  const brief = of(record, "practice brief")[0];
  return {
    ...facts,
    active: false,
    aim: brief?.data.aim ?? null,
    clientName: brief?.data.scenarioVariationConstraints.simulatedClientName ?? null,
    turns: has(record, "package flown") ? deliveredTurns(record).length : null,
    modelCalls: record.filter((e) => e.step in MODEL_CALL_STEPS).length,
    flags: flagsOf(record),
  };
}

// ADR 0002; #176
export function backOfficeReading({ store }: { store: FlightRecordStore }): BackOfficeReading {
  return {
    flights: async () => (await store.summarizedFlights(LISTED_STEPS)).map(listed).reverse(),
  };
}
