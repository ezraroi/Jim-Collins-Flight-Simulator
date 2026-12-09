import type { FlightPackageContent } from "@/authored/flight-package.schema";

export interface OpeningCard {
  scene: string;
  pilotRole: string;
  client: { name: string; role: string };
  requested: string;
  constraint?: string;
}

export function openingCard(pkg: FlightPackageContent): OpeningCard {
  const { name, role } = pkg.scenarioWorld.simulatedClient;
  const { request, constraint } = pkg.requestedResponse;
  return {
    scene: pkg.initialScene,
    pilotRole: pkg.pilotRole,
    client: { name, role },
    requested: request,
    ...(constraint === undefined ? {} : { constraint }),
  };
}
