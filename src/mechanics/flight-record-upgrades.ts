import { z } from "zod/v4";
import { LANGUAGE_BEFORE_THE_CHOICE } from "@/authored/flight-languages";
import type { MODEL_CALL_STEPS, Step } from "@/authored/flight-record.schema";

interface StoredEvent {
  step: string;
  turnIndex: number;
  schemaVersion?: string | undefined;
  data: unknown;
}

type ModelStep = keyof typeof MODEL_CALL_STEPS;

export type Upgrade =
  | { to: string; step: Exclude<Step, ModelStep>; renames?: string; data: (data: unknown) => unknown }
  | { to: string; step: ModelStep; turnIndex?: number; output: (output: unknown) => unknown };

const Data = z.looseObject({});
const SecondTurn = z.looseObject({
  package: z.looseObject({ validPerturbations: z.array(z.looseObject({})), runtimeBoundaries: z.unknown().optional() }),
});

const FirstTurn = z.looseObject({
  package: z.looseObject({ scenarioWorld: z.looseObject({ simulatedClient: z.looseObject({ role: z.unknown() }) }) }),
});

const WrappedTurn = z.object({ package: z.looseObject({}), collinsResponses: z.unknown() });

const DesignTeamRead = z.object({ readBy: z.string(), why: z.string(), findings: z.string() });

const Classified = z.looseObject({ classification: z.looseObject({}) });
const Corrected = z.looseObject({ correctedReport: Classified });

function routeNamingItsLabel(output: unknown): unknown {
  const report = Classified.safeParse(output);
  if (!report.success) return output;
  return { ...report.data, classification: { ...report.data.classification, routeNamesLabel: true } };
}

const OlderFactFinding = z.object({
  turnIndex: z.number(),
  factId: z.string().optional(),
  finding: z.enum([
    "given and not declared",
    "given before its reveal condition was met",
    "stated as fact and not in the package",
  ]),
  quote: z.string(),
});
type OlderFactFinding = z.infer<typeof OlderFactFinding>;
const WithFactFindings = z.looseObject({ factFindings: z.array(OlderFactFinding) });

const REVEAL_CONDITIONS = {
  "given and not declared": "met",
  "given before its reveal condition was met": "not met",
  "stated as fact and not in the package": "not in the package",
} as const satisfies Record<OlderFactFinding["finding"], string>;

function givenFactsOf(findings: readonly OlderFactFinding[]) {
  const alsoTooEarly = (f: OlderFactFinding) =>
    f.finding === "given and not declared" &&
    findings.some(
      (other) =>
        other.finding === "given before its reveal condition was met" &&
        other.turnIndex === f.turnIndex &&
        other.factId === f.factId,
    );
  return findings
    .filter((f) => !alsoTooEarly(f))
    .map(({ finding, ...given }) => ({ ...given, revealCondition: REVEAL_CONDITIONS[finding] }));
}

/** MVP §11, *The flight record*; ADR 0001 */
export const UPGRADES: readonly Upgrade[] = [
  // #114; DR-0024
  {
    to: "0.9",
    step: "package designer",
    turnIndex: 2,
    output: (output) => {
      const second = SecondTurn.safeParse(output);
      if (!second.success) return output;
      const { package: pkg, ...rest } = second.data;
      const { runtimeBoundaries: _, ...content } = pkg;
      const validPerturbations = content.validPerturbations.map((p) => ({ introducesFactIds: [], ...p }));
      return { ...rest, package: { ...content, validPerturbations } };
    },
  },
  // #154; IF-38
  {
    to: "0.9",
    step: "request",
    data: (data) => ({ language: LANGUAGE_BEFORE_THE_CHOICE, ...Data.parse(data) }),
  },
  // #157; IF-07
  {
    to: "0.10",
    step: "package designer",
    turnIndex: 1,
    output: (output) => {
      const first = FirstTurn.safeParse(output);
      if (!first.success) return output;
      const { package: pkg, ...rest } = first.data;
      const { role, ...client } = pkg.scenarioWorld.simulatedClient;
      if (role === undefined) return output;
      const scenarioWorld = { ...pkg.scenarioWorld, simulatedClient: { jobTitle: role, ...client } };
      return { ...rest, package: { ...pkg, scenarioWorld } };
    },
  },
  // #161; EV-07, IF-18
  { to: "0.11", step: "evaluator", output: routeNamingItsLabel },
  {
    to: "0.11",
    step: "dispute decision",
    output: (output) => {
      const decision = Corrected.safeParse(output);
      if (!decision.success) return output;
      return { ...decision.data, correctedReport: routeNamingItsLabel(decision.data.correctedReport) };
    },
  },
  // #181; MVP §5, row 10
  {
    to: "0.12",
    step: "note",
    renames: "design-team read",
    data: (data) => {
      const read = DesignTeamRead.safeParse(data);
      if (!read.success) return data;
      return { writtenBy: read.data.readBy, text: `${read.data.why}\n${read.data.findings}`, on: "the flight" };
    },
  },
  // #153; SA-07
  {
    to: "0.15",
    step: "session analyzer",
    output: (output) => {
      const older = WithFactFindings.safeParse(output);
      if (!older.success) return output;
      const { factFindings, ...rest } = older.data;
      return { ...rest, givenFacts: givenFactsOf(factFindings) };
    },
  },
  // #194; DC-21
  {
    to: "0.16",
    step: "package designer",
    output: (output) => {
      const wrapped = WrappedTurn.safeParse(output);
      if (!wrapped.success) return output;
      return { ...wrapped.data.package, collinsResponses: wrapped.data.collinsResponses };
    },
  },
];

const UsedCall = z.looseObject({ outcome: z.enum(["accepted", "delivered"]), output: z.unknown() });

const numbersOf = (version: string) => version.split(".").map(Number);

function isLater(version: string, than: string): boolean {
  const [major = 0, minor = 0] = numbersOf(version);
  const [thanMajor = 0, thanMinor = 0] = numbersOf(than);
  return major === thanMajor ? minor > thanMinor : major > thanMajor;
}

function dataAfter(upgrade: Upgrade, { turnIndex, data }: StoredEvent): unknown {
  if ("data" in upgrade) return upgrade.data(data);
  const call = UsedCall.safeParse(data);
  if (!call.success || (upgrade.turnIndex ?? turnIndex) !== turnIndex) return data;
  return { ...call.data, output: upgrade.output(call.data.output) };
}

const renamedFrom = (upgrade: Upgrade): string | undefined => ("renames" in upgrade ? upgrade.renames : undefined);

/** MVP §11, *The flight record*; ADR 0001 */
export const upgraded = <E extends StoredEvent>(event: E, upgrades: readonly Upgrade[] = UPGRADES): E =>
  upgrades.reduce(
    (e, upgrade) =>
      (upgrade.step === e.step || renamedFrom(upgrade) === e.step) && isLater(upgrade.to, event.schemaVersion ?? "0")
        ? { ...e, step: upgrade.step, data: dataAfter(upgrade, e) }
        : e,
    event,
  );

// MVP §11, *The flight record*
export const storedStepsOf = (steps: readonly Step[], upgrades: readonly Upgrade[] = UPGRADES): string[] => [
  ...steps,
  ...upgrades.flatMap((upgrade) => {
    const from = renamedFrom(upgrade);
    return from !== undefined && steps.includes(upgrade.step) ? [from] : [];
  }),
];
