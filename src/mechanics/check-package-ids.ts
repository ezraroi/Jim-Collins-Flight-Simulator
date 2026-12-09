import type { FlightPackageContent } from "@/authored/flight-package.schema";
import { openingCard } from "./opening-card";
import { idsOnThePilotScreen } from "./pilot-screen-ids";
import { checked, type Result } from "./result";

export const packageIds = (pkg: FlightPackageContent): string[] => [
  ...pkg.scenarioWorld.facts.map((f) => f.id),
  ...pkg.validPerturbations.map((p) => p.id),
  ...pkg.evaluationContract.attractiveFailures.map((f) => f.id),
];

// DC-22; IF-07; §1.1
export function checkPackageIds(pkg: FlightPackageContent): Result<FlightPackageContent> {
  const card = openingCard(pkg);
  const contract = pkg.evaluationContract;
  return checked(
    pkg,
    idsOnThePilotScreen(
      "DC-22",
      [
        ["the initial scene", card.scene],
        ["the pilot's role", card.pilotRole],
        ["the simulated client's name", card.client.name],
        ["the simulated client's role", card.client.role],
        ["the requested response", card.requested],
        ["the requested response's constraint", card.constraint],
        ...contract.observableEvidenceOfArrival.map(
          (item, i) => [`evidence of arrival ${String(i + 1)}`, item] as const,
        ),
        ...contract.attractiveFailures.map((f) => [`attractive failure ${f.id}'s description`, f.description] as const),
      ],
      packageIds(pkg),
    ),
  );
}
