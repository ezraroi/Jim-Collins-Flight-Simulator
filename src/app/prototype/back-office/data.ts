// PROTOTYPE — throwaway. The shapes the variants read, and the three fetches.
/* eslint-disable */
export interface FlightSummary {
  flightId: string; pilot: string; startedAt: string; lastAt: string;
  stands: "active" | "finished" | "no flight prepared";
  events: number; runtimeTurns: number; modelCalls: number; refused: number; failed: number; disputes: number;
  sessionAnalyzer: "done" | "failed for good" | "not due";
  classification: { label: string; route: string } | null;
  brief: any; // .aim, .selectionRationale, .scenarioVariationConstraints.simulatedClientName
}
export interface ContextPart { artifact: string; version: string; content: unknown }
export interface Stamp { component: string; model: string; effort: string; producedWith: Record<string, string> }
export interface EventData {
  // a model call has these; every other event has its own fields
  context?: { parts: ContextPart[]; request: { system: any[]; messages: { role: "user" | "assistant"; content: any[] }[]; [k: string]: any } };
  outcome?: "accepted" | "delivered" | "refused" | "failed" | "stopped";
  output?: any; reasons?: string[]; error?: { message: string; retryable: boolean };
  firstWordAt?: string; stopReason?: string; usage?: { input: number; output: number; cacheRead: number; cacheWrite: number };
  stamp?: Stamp; [k: string]: any;
}
export interface FlightEvent {
  n: number; key: string; step: string; attempt: string; turnIndex: number; retry: number; at: string;
  isModelCall: boolean; data: EventData;
  /** only from getFlight(), in place of data.context */
  contextParts?: { artifact: string; version: string; characters: number }[];
}
export interface FlightFile { summary: FlightSummary; events: FlightEvent[]; built: any }
const get = async (path: string) => (await fetch(`/prototype/back-office/data/${path}`)).json();
export const getList = (): Promise<FlightSummary[]> => get("list");
/** Everything but the model calls' contexts. */
export const getFlight = (id: string): Promise<FlightFile> => get(`flight/${id}`);
/** One event whole, its context included (about 300 KB for a model call). */
export const getStep = (id: string, n: number): Promise<FlightEvent> => get(`step/${id}/${n}`);
