import type { DesignerPackageContent } from "@/authored/flight-package.schema";
import { idReasons, packageIds } from "./pilot-screen-ids";
import { checked, type Result } from "./result";

// DC-22; IF-07; §1.1
export function checkPackageForIds(pkg: DesignerPackageContent): Result<DesignerPackageContent> {
  const contract = pkg.evaluationContract;
  return checked(
    pkg,
    idReasons(
      "DC-22",
      [
        ["the initial scene", pkg.initialScene],
        ["the pilot's role", pkg.pilotRole],
        ["the simulated client's job title", pkg.scenarioWorld.simulatedClient.jobTitle],
        ["the organization's name", pkg.organization.name],
        ["the requested response", pkg.requestedResponse.request],
        ["the requested response's constraint", pkg.requestedResponse.constraint],
        ...contract.observableEvidenceOfArrival.map(
          (item, i) => [`evidence of arrival ${String(i + 1)}`, item] as const,
        ),
        ...contract.attractiveFailures.map((f) => [`attractive failure ${f.id}'s description`, f.description] as const),
      ],
      packageIds(pkg),
    ),
  );
}
