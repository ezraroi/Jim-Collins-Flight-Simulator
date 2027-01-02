import type { RecordedSessionAnalyzerOutput } from "@/authored/session-analyzer-output.schema";

// session-analyzer-output.schema.ts; `evaluatorOnly`, session-evidence-package.schema.ts
type EntryList = Exclude<keyof RecordedSessionAnalyzerOutput, "collinsClaims"> | "evaluatorOnly";
export type EntryKey = `${EntryList}:${string}`;

export const entryKey = (list: EntryList, at: string | number): EntryKey => `${list}:${String(at)}`;
