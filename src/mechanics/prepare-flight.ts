// MVP §5, rows 1 and 4; MVP §11, *The Run Harness*, *How the application runs*, L2, L4; CG-01, CG-11
import type { FlightEvent } from "@/authored/flight-record.schema";
import type { ClockAndIds } from "./clock-and-ids";
import type { Collins } from "./collins";
import { composeBundle } from "./compose-bundle";
import type { FlightRecordStore } from "./flight-record-store";
import { jobDataOf } from "./jobs";
import type { PracticeSelectionPolicy } from "./practice-selection-policy";

interface Services {
  store: FlightRecordStore;
  policy: PracticeSelectionPolicy;
  collins: Collins;
  clockAndIds: ClockAndIds;
}

type Key = Pick<FlightEvent, "flightId" | "step" | "attempt" | "turnIndex" | "retry">;

// MVP §11, *The Run Harness*; CODING_STANDARDS.md: every step and job is safe to run twice
async function once(
  { store }: Services,
  request: FlightEvent,
  key: Key,
  make: () => Promise<FlightEvent>,
): Promise<FlightEvent> {
  const stored = await store.eventAt(request.pilotId, key);
  if (stored !== undefined) return stored;
  const event = await make();
  const written = await store.append(event);
  if (written.ok) return written.value;
  const raced = await store.eventAt(request.pilotId, key);
  if (raced === undefined) throw new Error(`the record refused "${key.step}": ${written.reasons.join("; ")}`);
  return raced;
}

const keyOf = (request: FlightEvent, step: "practice brief" | "bundle") => ({
  flightId: request.flightId,
  step,
  attempt: "",
  turnIndex: 0,
  retry: 0,
});

export async function prepareFlight(services: Services, data: unknown): Promise<void> {
  const { flightId } = jobDataOf("prepare-flight", data);
  const request = await services.store.requestOf(flightId);
  if (request === undefined) throw new Error("a prepare-flight job points at no request");
  const { pilotId } = request;
  const at = () => services.clockAndIds.now();
  const brief = await once(services, request, keyOf(request, "practice brief"), async () => ({
    ...keyOf(request, "practice brief"),
    step: "practice brief",
    pilotId,
    at: at(),
    data: await services.policy.briefFor(pilotId, flightId),
  }));
  if (brief.step !== "practice brief") throw new Error("the record holds no Practice Brief at its key");
  const { conceptId, seed } = brief.data.collinsRetrievalDirection;
  await once(services, request, keyOf(request, "bundle"), () =>
    Promise.resolve({
      ...keyOf(request, "bundle"),
      step: "bundle",
      pilotId,
      at: at(),
      data: composeBundle(services.collins, conceptId, seed),
    }),
  );
}
