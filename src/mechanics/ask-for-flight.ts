import type { FlightLanguage } from "@/authored/flight-languages";
import type { ClockAndIds } from "./clock-and-ids";
import { appendOrThrow, keyAt } from "./flight-record-store";
import type { JobQueue } from "./jobs";
import { nextFlight, type PackageStoreServices } from "./package-store";
import { SCREEN_STEPS, screenState } from "./screen-state";

interface Services extends PackageStoreServices {
  queue: JobQueue;
  clockAndIds: ClockAndIds;
}

export type Asked = { kind: "asked"; flightId: string } | { kind: "active flight"; flightId: string };

// MVP §8; MVP §11, *The Run Harness*; IF-04
export async function askForFlight(services: Services, pilotId: string, language: FlightLanguage): Promise<Asked> {
  const { queue, clockAndIds } = services;
  return services.store.underPilotLock(pilotId, async (store, connection): Promise<Asked> => {
    const flights = await store.pilotFlights(pilotId, SCREEN_STEPS);
    const { active } = screenState(flights);
    if (active !== null) return { kind: "active flight", flightId: active.flightId };
    const next = await nextFlight({ ...services, store }, flights);
    const flightId = next?.flightId ?? clockAndIds.newId();
    const at = () => clockAndIds.now();
    await appendOrThrow(store, { ...keyAt(flightId, "request"), pilotId, at: at(), data: { language } });
    const standing = next?.standing;
    const inTheLanguage = standing !== undefined && standing.stands !== "none" && standing.language === language;
    if (inTheLanguage && standing.stands === "ready")
      await appendOrThrow(store, {
        ...keyAt(flightId, "package flown"),
        pilotId,
        at: at(),
        data: { packageAttempt: standing.packageAttempt },
      });
    else if (!inTheLanguage || standing.stands === "retired")
      await queue.send("prepare-flight", { flightId }, connection);
    return { kind: "asked", flightId };
  });
}
