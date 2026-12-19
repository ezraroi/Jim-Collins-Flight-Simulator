import { PILOT_OPTIONS } from "@/authored/feedback-record.schema";
import { FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { FLIGHT_LANGUAGES } from "@/authored/flight-languages";
import type { ClockAndIds } from "./clock-and-ids";
import { debriefOf } from "./debrief";
import { flightOf, keyAt, written, type FlightRecordStore } from "./flight-record-store";
import { languageOf } from "./flight-record-views";
import { notOk, type Result } from "./result";

type PilotOption = keyof typeof PILOT_OPTIONS;
export type ExperienceOption = PilotOption;

const isPilotOption = (option: string): option is PilotOption => option in PILOT_OPTIONS;

export const EXPERIENCE_OPTIONS = Object.keys(PILOT_OPTIONS)
  .filter(isPilotOption)
  .filter((option) => PILOT_OPTIONS[option].disputeType === "experience authority");

export interface GivenExperience {
  option: ExperienceOption;
  pilotText?: string;
}

export interface ExperienceTap {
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

export async function giveExperienceFeedback(
  { store, clockAndIds }: PilotActServices,
  pilotId: string,
  tap: ExperienceTap,
): Promise<Result<{ flightId: string }>> {
  const debrief = await debriefOf(store, pilotId);
  if (debrief?.stands !== "shown") return notOk("no debrief stands shown");
  const { option } = tap;
  if (!isPilotOption(option) || !EXPERIENCE_OPTIONS.includes(option))
    return notOk(`"${option}" is not an experience option`);
  const { flightId } = debrief;
  const record = await store.flight(pilotId, flightId);
  const given = experienceOpened(record).find((e) => e.data.option === option);
  const sentence = tap.pilotText?.trim() ?? "";
  const feedbackId = given?.attempt ?? tap.feedbackId;
  if (given === undefined) {
    const { category, disputeType } = PILOT_OPTIONS[option];
    const opened = await written(
      store,
      FlightEvent.parse({
        ...keyAt(flightId, "feedback opened", { attempt: feedbackId }),
        pilotId,
        at: clockAndIds.now(),
        data: {
          option,
          category,
          disputeType,
          target: { kind: "flight" },
          ...(sentence === "" ? {} : { pilotText: sentence }),
        },
      }),
    );
    if (!opened.ok) return flightOf(opened);
  }
  const acknowledged = flightOf(
    await written(
      store,
      FlightEvent.parse({
        ...keyAt(flightId, "acknowledgment", { attempt: feedbackId }),
        pilotId,
        at: clockAndIds.now(),
        data: { text: FLIGHT_LANGUAGES[languageOf(record)].words["feedback.acknowledgment"] },
      }),
    ),
  );
  // IF-27
  if (given !== undefined && sentence !== "" && sentence !== given.data.pilotText)
    return notOk(`"${option}" is already given with another sentence`);
  return acknowledged;
}

export async function experienceFeedbackOf(store: FlightRecordStore, pilotId: string): Promise<GivenExperience[]> {
  const debrief = await debriefOf(store, pilotId);
  if (debrief === undefined) return [];
  const record = await store.flight(pilotId, debrief.flightId);
  const acknowledged = new Set(record.filter((e) => e.step === "acknowledgment").map((e) => e.attempt));
  return experienceOpened(record)
    .filter((e) => acknowledged.has(e.attempt))
    .map(({ data: { option, pilotText } }) => ({ option, ...(pilotText === undefined ? {} : { pilotText }) }));
}
