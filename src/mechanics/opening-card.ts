import type { FlightPackage } from "@/authored/flight-package.schema";

export interface OpeningCard {
  scene: string;
  pilotRole: string;
  client: { name: string; label: string };
  requested: string;
  constraint?: string;
}

export function openingCard(pkg: FlightPackage): OpeningCard {
  const { name, jobTitle } = pkg.scenarioWorld.simulatedClient;
  const organization = pkg.organization.name;
  const { request, constraint } = pkg.requestedResponse;
  return {
    scene: pkg.initialScene,
    pilotRole: pkg.pilotRole,
    client: { name, label: organization === undefined ? jobTitle : `${jobTitle}, ${organization}` },
    requested: request,
    ...(constraint === undefined ? {} : { constraint }),
  };
}
