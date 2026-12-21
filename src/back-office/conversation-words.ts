import type { ConversationReading, Ending, Fold, TurnMark } from "@/mechanics/back-office-conversation";

const plural = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

// #180: a quiet mark in plain words. Each says what the record holds, never a verdict.
export function markInWords(mark: TurnMark): string {
  switch (mark.kind) {
    case "try not delivered":
      return `Turn ${String(mark.turnIndex)}, try ${String(mark.retry + 1)} ${mark.outcome}`;
    case "help":
      return `Help: rung ${mark.rung.replace(/^(\d) /, "$1, ")}`;
    case "facts revealed":
      return `${plural(mark.factIds.length, "fact")} revealed`;
    case "pressure added":
      return "Pressure added";
    case "proposed to end":
      return `Proposed to end: ${mark.ground}`;
    case "help not declared":
      return `Help not declared, noticed by ${mark.noticedBy.join(" and ")}`;
    case "note":
      return `Note ${String(mark.number)}, by ${mark.writtenBy}`;
  }
}

export const FOLD_WORDS: Record<Fold, { title: string; seen: string }> = {
  "before the flight": { title: "Before the flight", seen: "never shown to the pilot" },
  consolidation: { title: "The consolidation", seen: "shown to the pilot first, after the flight" },
  debrief: { title: "The debrief", seen: "shown to the pilot after the consolidation" },
  "session analysis": { title: "The session analysis", seen: "for the design team; never shown to the pilot" },
  "disputes and feedback": { title: "Disputes and feedback", seen: "from the pilot, at the debrief" },
};

// #180: how the conversation ended, and whether a debrief came, only as the record states it.
export function endingInWords(ending: Ending, at: (iso: string) => string): string[] {
  switch (ending.kind) {
    case "no flight prepared":
      return ["No flight was prepared, so there was no conversation."];
    case "preparing":
      return ["The flight is still being prepared; there is no conversation yet."];
    case "open":
      return ["The flight is still open here: the pilot has not ended it."];
    case "ended": {
      const ended = `The pilot ended the flight at ${at(ending.at)}${ending.onTheRuntimesProposal ? ", on the Runtime's proposal to end" : ""}.`;
      const replies =
        ending.pilotReplies === 0
          ? "The pilot never replied."
          : `The pilot replied ${plural(ending.pilotReplies, "time")}.`;
      return [replies, ended, debriefInWords(ending.debrief)];
    }
  }
}

function debriefInWords(debrief: Extract<Ending, { kind: "ended" }>["debrief"]): string {
  if (debrief.came) return "A debrief came: the record holds debrief shown.";
  const { refused, failed } = debrief.evaluatorTries;
  const tries =
    refused + failed === 0
      ? "the record holds no Evaluator try"
      : `the record holds ${plural(refused, "Evaluator try", "Evaluator tries")} refused and ${String(failed)} failed`;
  return `No debrief came: ${tries}, and ${debrief.debriefFailed ? "debrief failed is written" : "no debrief failed is written"}.`;
}

export const packagesInWords = ({ written, sentBack }: ConversationReading["packages"]) =>
  `${plural(written, "package")} written; ${String(sentBack)} sent back by the Gate.`;
