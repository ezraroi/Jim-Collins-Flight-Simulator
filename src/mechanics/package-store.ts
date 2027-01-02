import type { FlightLanguage } from "@/authored/flight-languages";
import type { FlightEvent, FlightRecord } from "@/authored/flight-record.schema";
import {
  PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT,
  PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT,
} from "@/authored/package-designer-input-contract";
import { PACKAGE_QUALITY_GATE_INPUT_CONTRACT } from "@/authored/package-quality-gate-input-contract";
import type { RoleInputContract } from "@/authored/role-input-contract.schema";
import type { AuthoredTexts } from "./authored-texts";
import type { Collins } from "./collins";
import type { Sources } from "./context-assembler";
import { firstTurnTexts, SECOND_TURN_TEXTS } from "./design-package";
import type { FlightRecordStore } from "./flight-record-store";
import {
  builtPackage,
  eventsOf,
  hasStep,
  isUsed,
  onStandingPreparation,
  usedDesignerTurn,
  type ModelCallEvent,
} from "./flight-record-views";
import { lastFlownSource, type BriefEvent } from "./preparation-sources";
import { reviewTexts } from "./review-package";
import { isNextFlight, SCREEN_STEPS } from "./screen-state";

export interface PackageStoreServices {
  store: FlightRecordStore;
  texts: AuthoredTexts;
  collins: Collins;
}

type Texts = Pick<PackageStoreServices, "texts" | "collins">;

const LAST_FLOWN = "last-flown-package-on-aim";

const approvedAttempt = (record: FlightRecord): string | undefined =>
  eventsOf(record, "quality gate report").find((e) => e.data.verdict === "approve")?.attempt;

const usedReview = (record: FlightRecord, attempt: string) =>
  eventsOf(record, "package quality gate").find((e) => e.attempt === attempt && isUsed(e));

const isOlder = (call: ModelCallEvent, contract: RoleInputContract, texts: Sources): boolean => {
  const { producedWith } = call.data.stamp;
  return (
    producedWith["role-input-contract"] !== contract.version ||
    Object.entries(texts).some(([artifact, { version }]) => producedWith[artifact] !== version)
  );
};

// MVP §8; ADR 0003
function isRetired({ texts, collins }: Texts, preparation: FlightRecord, attempt: string): boolean {
  const opened = eventsOf(preparation, "preparation opened")[0];
  const brief = eventsOf(preparation, "practice brief").find((e) => e.preparationId !== undefined);
  const bundle = eventsOf(preparation, "bundle")[0];
  const review = usedReview(preparation, attempt);
  if (opened === undefined || brief === undefined || bundle === undefined || review === undefined)
    throw new Error("an approved package has no whole preparation in the package store");
  const { aim } = brief.data;
  const { language } = opened.data;
  const first = firstTurnTexts(texts, aim, language);
  return (
    bundle.data.producedWith.collinsCopy !== collins.manifest.version ||
    isOlder(usedDesignerTurn(preparation, attempt, 1), PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, first) ||
    isOlder(usedDesignerTurn(preparation, attempt, 2), PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT, {
      ...first,
      ...SECOND_TURN_TEXTS,
    }) ||
    isOlder(review, PACKAGE_QUALITY_GATE_INPUT_CONTRACT, reviewTexts(texts, aim, language))
  );
}

export type Standing =
  | { stands: "none" }
  | { stands: "in preparation" | "retired"; language: FlightLanguage }
  | { stands: "ready"; language: FlightLanguage; packageAttempt: string };

// MVP §8
export const meets = (standing: Standing, language: FlightLanguage) =>
  (standing.stands === "ready" || standing.stands === "in preparation") && standing.language === language;

// MVP §8
export function preparationStands(services: Texts, flight: FlightRecord): Standing {
  const language = eventsOf(flight, "preparation opened")[0]?.data.language;
  if (language === undefined) return { stands: "none" };
  const packageAttempt = approvedAttempt(flight);
  if (packageAttempt === undefined) return { stands: "in preparation", language };
  return isRetired(services, flight, packageAttempt)
    ? { stands: "retired", language }
    : { stands: "ready", language, packageAttempt };
}

// MVP §8; VP-02, VP-03
export async function storedPackageFor(
  services: PackageStoreServices,
  need: BriefEvent,
  language: FlightLanguage,
): Promise<{ preparationId: string; packageAttempt: string } | undefined> {
  const { store } = services;
  const { pilotId, flightId, data: brief } = need;
  const { minimumStructuralDifferences } = brief.scenarioVariationConstraints;
  const lastFlown = (await lastFlownSource(store, need))[LAST_FLOWN]?.version;
  const flights = await store.pilotFlights(pilotId, ["preparation chosen", "package flown"]);
  const met = new Set(
    flights
      .filter((flight) => hasStep(flight, "package flown") || flight[0]?.flightId === flightId)
      .flatMap((flight) => eventsOf(flight, "preparation chosen").map((e) => e.data.preparationId)),
  );
  const comparedWithTheLast = (preparation: FlightRecord, attempt: string) =>
    minimumStructuralDifferences === 0 ||
    (lastFlown !== undefined &&
      usedReview(preparation, attempt)?.data.stamp.producedWith[LAST_FLOWN] === lastFlown &&
      eventsOf(preparation, "practice brief").some(
        (e) => e.data.scenarioVariationConstraints.minimumStructuralDifferences >= minimumStructuralDifferences,
      ));
  const avoids = (preparation: FlightRecord, attempt: string) => {
    const { industry, organizationalForm } = builtPackage(preparation, attempt).organization;
    const { industries, organizationalForms } = brief.patternsToAvoid;
    return !industries.includes(industry) && !organizationalForms.includes(organizationalForm);
  };
  for (const preparation of await store.storedPreparations({ pilotId, flightId }, brief)) {
    const preparationId = preparation[0]?.preparationId;
    const standing = preparationStands(services, preparation);
    if (preparationId === undefined || standing.stands !== "ready") continue;
    const { packageAttempt } = standing;
    if (
      standing.language === language &&
      !met.has(preparationId) &&
      comparedWithTheLast(preparation, packageAttempt) &&
      avoids(preparation, packageAttempt)
    )
      return { preparationId, packageAttempt };
  }
  return undefined;
}

interface NextFlight {
  flightId: string;
  standing: Standing;
}

// MVP §8
export async function nextFlight(
  services: PackageStoreServices,
  pilotFlights: readonly FlightRecord[],
): Promise<NextFlight | undefined> {
  const { store } = services;
  const flightId = pilotFlights.filter(isNextFlight).at(-1)?.[0]?.flightId;
  if (flightId === undefined) return undefined;
  const [record = []] = await store.summarizedFlights({ flightId });
  return { flightId, standing: preparationStands(services, onStandingPreparation(record)) };
}

// IF-02
export async function readyLanguage(
  services: PackageStoreServices,
  pilotId: string,
): Promise<FlightLanguage | undefined> {
  const standing = (await nextFlight(services, await services.store.pilotFlights(pilotId, SCREEN_STEPS)))?.standing;
  return standing?.stands === "ready" ? standing.language : undefined;
}

export const neededBy = (flight: FlightRecord): BriefEvent | undefined =>
  flight.find(
    (e): e is Extract<FlightEvent, { step: "practice brief" }> =>
      e.step === "practice brief" && e.preparationId === undefined,
  );
