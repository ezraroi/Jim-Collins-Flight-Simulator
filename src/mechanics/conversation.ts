// IF-07, IF-09, IF-10, IF-29; RC-02; MVP §4; MVP §11, *How the application runs*, *The Run Harness*; SC §16.8
import assert from "node:assert/strict";
import { FlightEvent, type FlightRecord } from "@/authored/flight-record.schema";
import { RuntimeTurn } from "@/authored/runtime-move.schema";
import type { ClockAndIds } from "./clock-and-ids";
import type { FlightRecordStore } from "./flight-record-store";
import { flownPackage } from "./flight-record-views";
import { openingCard, type OpeningCard } from "./opening-card";
import { refuse, ok, type Result } from "./result";
import { ATTEMPTS_PER_REQUEST } from "./retry";
import { SCREEN_STEPS, screenState } from "./screen-state";

// IF-09: what the screen shows of each turn, and nothing of a Move but its voice
export interface ShownTurn {
  from: "client" | "simulator" | "pilot";
  turnIndex: number;
  text: string;
}

// IF-10: whose turn it is; IF-12, IF-13: a turn with no usable output
export type Awaiting = "scene" | "runtime" | "pilot" | "could-not-answer" | "cannot-continue" | "ended";

// IF-12, IF-29; MVP §11, *How the application runs*: a reply lost in a crash is offered again after the model call's timeout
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

// IF-09; MVP §11: the screen shows each delivered turn and each pilot message, in turn order
function shownTurns(record: FlightRecord): ShownTurn[] {
  return record
    .flatMap((e): ShownTurn[] => {
      if (e.step === "pilot message") return [{ from: "pilot", turnIndex: e.turnIndex, text: e.data.text }];
      if (e.step !== "runtime" || e.data.outcome !== "delivered") return [];
      const { move, message } = RuntimeTurn.parse(e.data.output);
      return [{ from: move.voice, turnIndex: e.turnIndex, text: message }];
    })
    .sort((a, b) => a.turnIndex - b.turnIndex || (a.from === "pilot" ? 1 : 0) - (b.from === "pilot" ? 1 : 0));
}

const latestDelivered = (record: FlightRecord) =>
  Math.max(0, ...record.filter((e) => e.step === "runtime" && e.data.outcome === "delivered").map((e) => e.turnIndex));

type RuntimeEvent = Extract<FlightEvent, { step: "runtime" }>;

const attemptsAt = (record: FlightRecord, turnIndex: number) =>
  record
    .filter((e): e is RuntimeEvent => e.step === "runtime" && e.turnIndex === turnIndex)
    .sort((a, b) => a.retry - b.retry);

// IF-10; flight-record.schema.ts: pilot message k answers Runtime turn k
function nextTurn(record: FlightRecord): number | undefined {
  const delivered = latestDelivered(record);
  if (delivered === 0) return 1;
  return record.some((e) => e.step === "pilot message" && e.turnIndex === delivered) ? delivered + 1 : undefined;
}

// IF-12, IF-13, IF-29; MVP §11, *The Run Harness*: the turn's last request ran out, or nothing of the turn was written for longer than the model call's timeout
function unanswered(record: FlightRecord, turnIndex: number, moment: Moment | undefined): Awaiting {
  const attempts = attemptsAt(record, turnIndex);
  const last = attempts.at(-1);
  if (last?.data.outcome === "failed" && last.data.error?.retryable === false) return "cannot-continue";
  if (last !== undefined && (last.retry + 1) % ATTEMPTS_PER_REQUEST === 0) return "could-not-answer";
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

// IF-29: every screen is rebuilt from the flight record
export async function conversationOf(
  store: FlightRecordStore,
  pilotId: string,
  moment?: Moment,
): Promise<ConversationView | undefined> {
  const { current } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  if (current === null || current.stands === "preparing") return undefined;
  const record = await store.flight(pilotId, current.flightId);
  const pkg = flownPackage(record);
  if (pkg === null) throw new Error("a flight that stands ready holds no flown package");
  return {
    flightId: current.flightId,
    card: openingCard(pkg),
    turns: shownTurns(record),
    awaiting: awaitingOf(record, moment),
  };
}

// MVP §11, *The Run Harness*: a write refused at a taken key leaves the first write standing, and the request runs no turn
async function written(store: FlightRecordStore, event: FlightEvent): Promise<boolean> {
  return (await store.append(event)).ok;
}

// IF-07, RC-02: the scene is shown, and the Runtime's first turn, the client's, follows it
export async function beginConversation(
  { store, clockAndIds }: Services,
  pilotId: string,
): Promise<Result<{ flightId: string; turnIndex: number }>> {
  const view = await conversationOf(store, pilotId);
  if (view?.awaiting !== "scene") return refuse("the scene is already shown, or no flight stands ready");
  const key = { flightId: view.flightId, step: "scene shown" as const, attempt: "", turnIndex: 0, retry: 0 };
  const event = FlightEvent.parse({ ...key, pilotId, at: clockAndIds.now(), data: {} });
  if (!(await written(store, event))) return refuse("the scene is already shown");
  return ok({ flightId: view.flightId, turnIndex: 1 });
}

// IF-10; MVP §11, *The Run Harness*: a pilot message is keyed by its turn index, so a double submit is written once
export async function sendPilotMessage(
  { store, clockAndIds }: Services,
  pilotId: string,
  text: string,
): Promise<Result<{ flightId: string; turnIndex: number; text: string }>> {
  if (text.trim() === "") return refuse("the message is blank");
  const view = await conversationOf(store, pilotId);
  if (view?.awaiting !== "pilot") return refuse("it is not the pilot's turn");
  const record = await store.flight(pilotId, view.flightId);
  const turnIndex = latestDelivered(record);
  const key = { flightId: view.flightId, step: "pilot message" as const, attempt: "", turnIndex, retry: 0 };
  const event = FlightEvent.parse({ ...key, pilotId, at: clockAndIds.now(), data: { text } });
  if (!(await written(store, event))) return refuse("the message is already written");
  return ok({ flightId: view.flightId, turnIndex: turnIndex + 1, text });
}

// IF-12, IF-29: try again writes no event; the next Runtime attempt, at the same turn under a new key, is its trace
export async function tryAgain(
  { store, clockAndIds, replyTimeoutMilliseconds }: Services & { replyTimeoutMilliseconds: number },
  pilotId: string,
): Promise<Result<{ flightId: string; turnIndex: number; retry: number }>> {
  const view = await conversationOf(store, pilotId, { now: clockAndIds.now(), replyTimeoutMilliseconds });
  if (view?.awaiting !== "could-not-answer") return refuse("no turn waits for the pilot to try again");
  const record = await store.flight(pilotId, view.flightId);
  const turnIndex = nextTurn(record);
  assert(turnIndex !== undefined, "a turn that could not answer is the next turn");
  const last = attemptsAt(record, turnIndex).at(-1);
  const retry = last === undefined ? 0 : (Math.floor(last.retry / ATTEMPTS_PER_REQUEST) + 1) * ATTEMPTS_PER_REQUEST;
  return ok({ flightId: view.flightId, turnIndex, retry });
}
