// IF-07, IF-08; RC-02
import type { FlightPackage } from "@/authored/flight-package.schema";

// IF-07
export interface OpeningCard {
  scene: string;
  pilotRole: string;
  client: { name: string; role: string };
  requested: string;
  constraint?: string;
}

// IF-07, IF-08
export function openingCard(pkg: FlightPackage): OpeningCard {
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
