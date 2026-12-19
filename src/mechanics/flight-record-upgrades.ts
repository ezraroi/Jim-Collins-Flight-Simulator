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
  | { to: string; step: Exclude<Step, ModelStep>; data: (data: unknown) => unknown }
  | { to: string; step: ModelStep; turnIndex?: number; output: (output: unknown) => unknown };

const Data = z.looseObject({});
const SecondTurn = z.looseObject({
  package: z.looseObject({ validPerturbations: z.array(z.looseObject({})), runtimeBoundaries: z.unknown().optional() }),
});

const FirstTurn = z.looseObject({
  package: z.looseObject({ scenarioWorld: z.looseObject({ simulatedClient: z.looseObject({ role: z.unknown() }) }) }),
});

const Classified = z.looseObject({ classification: z.looseObject({}) });
const Corrected = z.looseObject({ correctedReport: Classified });

function routeNamingItsLabel(output: unknown): unknown {
  const report = Classified.safeParse(output);
  if (!report.success) return output;
  return { ...report.data, classification: { ...report.data.classification, routeNamesLabel: true } };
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

/** MVP §11, *The flight record*; ADR 0001 */
export const upgraded = <E extends StoredEvent>(event: E, upgrades: readonly Upgrade[] = UPGRADES): E =>
  upgrades
    .filter(({ to, step }) => step === event.step && isLater(to, event.schemaVersion ?? "0"))
    .reduce((e, upgrade) => ({ ...e, data: dataAfter(upgrade, e) }), event);
