import assert from "node:assert/strict";
import { FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import type { ClockAndIds } from "./clock-and-ids";
import { keyAt, written, type FlightRecordStore } from "./flight-record-store";
import { ended, flownPackage } from "./flight-record-views";
import { openingCard, type OpeningCard } from "./opening-card";
import { notOk, ok, type Result } from "./result";
import { MODEL_CALL_ATTEMPTS, nextRequest } from "./retry";
import { SCREEN_STEPS, screenState } from "./screen-state";

export interface ShownTurn {
  from: "client" | "simulator" | "pilot";
  turnIndex: number;
  text: string;
}

export type Awaiting = "scene" | "runtime" | "pilot" | "could-not-answer" | "cannot-continue" | "ended";

export interface Moment {
  now: string;
  replyTimeoutMilliseconds: number;
}

export interface ConversationView {
  flightId: string;
  card: OpeningCard;
  turns: ShownTurn[];
  awaiting: Awaiting;
}

interface Services {
  store: FlightRecordStore;
  clockAndIds: ClockAndIds;
}

type TurnEvent = Extract<FlightEvent, { step: "pilot message" | "runtime" }>;

// IF-09: the turns the pilot saw, in the order the screen shows them, each with the event it came from.
// The back office's conversation shows the same turns (#180; ADR 0002).
export function shownTurnEvents(record: FlightRecord): (ShownTurn & { event: TurnEvent })[] {
  return record
    .flatMap((e): (ShownTurn & { event: TurnEvent })[] => {
      if (e.step === "pilot message") return [{ from: "pilot", turnIndex: e.turnIndex, text: e.data.text, event: e }];
      if (e.step !== "runtime" || e.data.outcome !== "delivered") return [];
      const { move, message } = RuntimeTurn.parse(e.data.output);
      return [{ from: move.voice, turnIndex: e.turnIndex, text: message, event: e }];
    })
    .sort((a, b) => a.turnIndex - b.turnIndex || (a.from === "pilot" ? 1 : 0) - (b.from === "pilot" ? 1 : 0));
}

const shownTurns = (record: FlightRecord): ShownTurn[] =>
  shownTurnEvents(record).map(({ from, turnIndex, text }) => ({ from, turnIndex, text }));

const latestDelivered = (record: FlightRecord) =>
  Math.max(0, ...record.filter((e) => e.step === "runtime" && e.data.outcome === "delivered").map((e) => e.turnIndex));

type RuntimeEvent = Extract<FlightEvent, { step: "runtime" }>;

const attemptsAt = (record: FlightRecord, turnIndex: number) =>
  record
    .filter((e): e is RuntimeEvent => e.step === "runtime" && e.turnIndex === turnIndex)
    .sort((a, b) => a.retry - b.retry);

// MVP §11, *The flight record*
function nextTurn(record: FlightRecord): number | undefined {
  const delivered = latestDelivered(record);
  if (delivered === 0) return 1;
  return record.some((e) => e.step === "pilot message" && e.turnIndex === delivered) ? delivered + 1 : undefined;
}

function unanswered(record: FlightRecord, turnIndex: number, moment: Moment | undefined): Awaiting {
  const attempts = attemptsAt(record, turnIndex);
  const last = attempts.at(-1);
  if (last?.data.outcome === "failed" && last.data.error?.retryable === false) return "cannot-continue";
  if (last !== undefined && (last.retry + 1) % MODEL_CALL_ATTEMPTS === 0) return "could-not-answer";
  if (moment === undefined) return "runtime";
  const asked = record.filter(
    (e) =>
      (e.step === "pilot message" && e.turnIndex === turnIndex - 1) || (turnIndex === 1 && e.step === "scene shown"),
  );
  const latest = Math.max(...[...asked, ...attempts].map((e) => Date.parse(e.at)));
  return Date.parse(moment.now) - latest > moment.replyTimeoutMilliseconds ? "could-not-answer" : "runtime";
}

function awaitingOf(record: FlightRecord, moment: Moment | undefined): Awaiting {
  if (record.some((e) => e.step === "end flight")) return "ended";
  if (!record.some((e) => e.step === "scene shown")) return "scene";
  const next = nextTurn(record);
  return next === undefined ? "pilot" : unanswered(record, next, moment);
}

export async function conversationOf(
  store: FlightRecordStore,
  pilotId: string,
  moment?: Moment,
): Promise<ConversationView | undefined> {
  const { active } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  if (active === null || active.stands === "preparing") return undefined;
  const record = await store.flight(pilotId, active.flightId);
  const pkg = flownPackage(record);
  if (pkg === null) throw new Error("a flight that stands ready holds no flown package");
  return {
    flightId: active.flightId,
    card: openingCard(pkg),
    turns: shownTurns(record),
    awaiting: awaitingOf(record, moment),
  };
}

export async function endedFlight(
  store: FlightRecordStore,
  pilotId: string,
): Promise<{ flightId: string; record: FlightRecord } | undefined> {
  const { active } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  if (active === null) return undefined;
  const record = await store.flight(pilotId, active.flightId);
  return ended(record) === undefined ? undefined : { flightId: active.flightId, record };
}

export async function beginConversation(
  { store, clockAndIds }: Services,
  pilotId: string,
): Promise<Result<{ flightId: string; turnIndex: number }>> {
  const view = await conversationOf(store, pilotId);
  if (view?.awaiting !== "scene") return notOk("the scene is already shown, or no flight stands ready");
  const key = keyAt(view.flightId, "scene shown");
  const event = FlightEvent.parse({ ...key, pilotId, at: clockAndIds.now(), data: {} });
  const stands = await written(store, event);
  if (!stands.ok || !stands.value.added) return notOk("the scene is already shown");
  return ok({ flightId: view.flightId, turnIndex: 1 });
}

export async function sendPilotMessage(
  { store, clockAndIds }: Services,
  pilotId: string,
  text: string,
): Promise<Result<{ flightId: string; turnIndex: number; text: string }>> {
  if (text.trim() === "") return notOk("the message is blank");
  const view = await conversationOf(store, pilotId);
  if (view?.awaiting !== "pilot") return notOk("it is not the pilot's turn");
  const record = await store.flight(pilotId, view.flightId);
  const turnIndex = latestDelivered(record);
  const key = keyAt(view.flightId, "pilot message", { turnIndex });
  const event = FlightEvent.parse({ ...key, pilotId, at: clockAndIds.now(), data: { text } });
  const stands = await written(store, event);
  if (!stands.ok || !stands.value.added) return notOk("the message is already written");
  return ok({ flightId: view.flightId, turnIndex: turnIndex + 1, text });
}

export async function tryAgain(
  { store, clockAndIds, replyTimeoutMilliseconds }: Services & { replyTimeoutMilliseconds: number },
  pilotId: string,
): Promise<Result<{ flightId: string; turnIndex: number; retry: number }>> {
  const view = await conversationOf(store, pilotId, { now: clockAndIds.now(), replyTimeoutMilliseconds });
  if (view?.awaiting !== "could-not-answer") return notOk("no turn waits for the pilot to try again");
  const record = await store.flight(pilotId, view.flightId);
  const turnIndex = nextTurn(record);
  assert(turnIndex !== undefined, "a turn that could not answer is the next turn");
  return ok({ flightId: view.flightId, turnIndex, retry: nextRequest(attemptsAt(record, turnIndex)) });
}
