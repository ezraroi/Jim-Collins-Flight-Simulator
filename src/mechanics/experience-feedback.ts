// IF-27, IF-28; PC §20.2; SC §16.6; MVP §5; feedback-record.schema.ts
import { PILOT_OPTIONS } from "@/authored/feedback-record.schema";
import { FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { WORDS } from "@/authored/interface-words";
import type { ClockAndIds } from "./clock-and-ids";
import { debriefOf } from "./debrief";
import type { FlightRecordStore } from "./flight-record-store";
import { ok, refuse, refuseWith, type Result } from "./result";

type PilotOption = keyof typeof PILOT_OPTIONS;
export type ExperienceOption = PilotOption;

const isPilotOption = (option: string): option is PilotOption => option in PILOT_OPTIONS;

// feedback-record.schema.ts, `PILOT_OPTIONS`; IF-27
export const EXPERIENCE_OPTIONS = Object.keys(PILOT_OPTIONS)
  .filter(isPilotOption)
  .filter((option) => PILOT_OPTIONS[option].disputeType === "experience authority");

export interface ExperienceTap {
  // IF-23
  feedbackId: string;
  option: string;
  pilotText?: string;
}

interface PilotActServices {
  store: FlightRecordStore;
  clockAndIds: ClockAndIds;
}

type OpenedEvent = Extract<FlightEvent, { step: "feedback opened" }>;

const experienceOpened = (record: FlightRecord) =>
  record.filter((e): e is OpenedEvent => e.step === "feedback opened" && e.data.disputeType === "experience authority");

// flight-record.schema.ts, `KEY_PARTS`
const keyAt = (flightId: string, step: "feedback opened" | "acknowledgment", feedbackId: string) => ({
  flightId,
  step,
  attempt: feedbackId,
  turnIndex: 0,
  retry: 0,
});

// MVP §11, *The Run Harness*: a write at a taken key adds nothing
async function written(store: FlightRecordStore, event: FlightEvent): Promise<Result<{ flightId: string }>> {
  const appended = await store.append(event);
  if (appended.ok || (await store.eventAt(event.pilotId, event)) !== undefined) return ok({ flightId: event.flightId });
  return refuseWith(appended.reasons);
}

// IF-27, IF-28; IF-23; MVP §11, *The Run Harness*, L2
export async function giveExperienceFeedback(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
  tap: ExperienceTap,
): Promise<Result<{ flightId: string }>> {
  const debrief = await debriefOf(store, pilotId);
  if (debrief?.stands !== "shown") return refuse("no debrief stands shown");
  const { option } = tap;
  if (!isPilotOption(option) || !EXPERIENCE_OPTIONS.includes(option))
    return refuse(`"${option}" is not an experience option`);
  const { flightId } = debrief;
  const given = experienceOpened(await store.flight(pilotId, flightId)).find((e) => e.data.option === option);
  const feedbackId = given?.attempt ?? tap.feedbackId;
  if (given === undefined) {
    const { category, disputeType } = PILOT_OPTIONS[option];
    const sentence = tap.pilotText?.trim();
    const opened = await written(
      store,
      FlightEvent.parse({
        ...keyAt(flightId, "feedback opened", feedbackId),
        pilotId,
        at: clockAndIds.now(),
        data: {
          option,
          category,
          disputeType,
          target: { kind: "flight" },
          ...(sentence === undefined || sentence === "" ? {} : { pilotText: sentence }),
        },
      }),
    );
    if (!opened.ok) return opened;
  }
  return written(
    store,
    FlightEvent.parse({
      ...keyAt(flightId, "acknowledgment", feedbackId),
      pilotId,
      at: clockAndIds.now(),
      data: { text: WORDS["feedback.acknowledgment"] },
    }),
  );
}

// IF-27, IF-28, IF-29
export async function experienceFeedbackOf(store: FlightRecordStore, pilotId: string): Promise<PilotOption[]> {
  const debrief = await debriefOf(store, pilotId);
  if (debrief === undefined) return [];
  const record = await store.flight(pilotId, debrief.flightId);
  const acknowledged = new Set(record.filter((e) => e.step === "acknowledgment").map((e) => e.attempt));
  return experienceOpened(record)
    .filter((e) => acknowledged.has(e.attempt))
    .map((e) => e.data.option);
}
