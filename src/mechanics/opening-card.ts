// IF-07, IF-08, IF-29; RC-02; MVP §11, *The Run Harness*; flight-record.schema.ts, `scene shown`
import { FlightEvent } from "@/authored/flight-record.schema";
import type { FlightPackage } from "@/authored/flight-package.schema";
import type { ClockAndIds } from "./clock-and-ids";
import type { FlightRecordStore } from "./flight-record-store";
import { flownPackage } from "./flight-record-views";
import { SCREEN_STEPS, screenState } from "./screen-state";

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

// IF-07, IF-29; MVP §11, *The Run Harness*; SC §16.8
export async function showScene(
  { store, clockAndIds }: { store: FlightRecordStore; clockAndIds: ClockAndIds },
  pilotId: string,
): Promise<OpeningCard | undefined> {
  const { current } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  if (current === null || current.stands === "preparing") return undefined;
  const pkg = flownPackage(await store.flight(pilotId, current.flightId));
  if (pkg === null) throw new Error("a flight that stands ready holds no flown package");
  const key = { flightId: current.flightId, step: "scene shown" as const, attempt: "", turnIndex: 0, retry: 0 };
  if ((await store.eventAt(pilotId, key)) === undefined) {
    const written = await store.append(FlightEvent.parse({ ...key, pilotId, at: clockAndIds.now(), data: {} }));
    if (!written.ok && (await store.eventAt(pilotId, key)) === undefined)
      throw new Error(`the record refused "scene shown": ${written.reasons.join("; ")}`);
  }
  return openingCard(pkg);
}
