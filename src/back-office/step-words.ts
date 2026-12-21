import type { ComparedPart, Link, OpenedStep } from "@/mechanics/back-office-reading";
import { PARTICIPANT_WORDS, sizeInWords, stepName, stepSentence } from "./flight-words";

// #179: the words the step detail and the command share.

export const LINK_WORDS: Record<Link["how"], string> = {
  "named in its recorded context": "named in its recorded context",
  "tried again": "tried again",
  "inferred from the order code runs": "inferred: not recorded, read from the order our code runs steps",
};

export const SINCE_WORDS: Record<ComparedPart["sinceTheCallBefore"], string> = {
  first: "its first call",
  new: "new",
  changed: "changed",
  same: "repeated, unchanged",
};

export const OUTCOME_HEADINGS = {
  accepted: "Accepted by our code",
  delivered: "Delivered to the pilot",
  refused: "Refused by our code",
  failed: "The call failed",
  stopped: "Stopped while it streamed",
} as const;

export const stepHeading = (opened: OpenedStep) =>
  `Step ${String(opened.number)} of ${String(opened.count)}: ${stepName(opened.step)}`;

const json = (value: unknown) => JSON.stringify(value, null, 2);

const indented = (text: string, by = "    ") =>
  text
    .split("\n")
    .map((line) => `${by}${line}`)
    .join("\n");

const contentInWords = (content: unknown) => (typeof content === "string" ? content : json(content));

// #179: `npm run flight-record -- step` prints the step as the step detail shows it.
export function openedStepInWords(opened: OpenedStep, nameOf: (key: string) => string): string {
  const { step, context, call, timing, came, recordedObject } = opened;
  const link = (l: Link) => `  ${nameOf(l.key)} (${LINK_WORDS[l.how]})\n    ${l.key}`;
  const lines = [
    stepHeading(opened),
    `  ${PARTICIPANT_WORDS[step.participant].name}: ${stepSentence(step)}`,
    `  ${step.key}`,
    `  recorded at ${timing.at}${timing.firstWordAt === null ? "" : `, first word at ${timing.firstWordAt}`}${timing.stepBeforeAt === null ? "" : `; the step before at ${timing.stepBeforeAt}`}`,
    "",
    "What went in",
    ...(opened.wentIn.length === 0 ? ["  nothing before it"] : opened.wentIn.map(link)),
  ];
  if (context !== null) {
    lines.push(
      `  its context, ${String(context.parts.length)} parts${context.callBefore === null ? "" : `, compared with the call before: ${nameOf(context.callBefore)}`}`,
    );
    for (const p of context.parts) {
      lines.push(`  - ${p.artifact} ${p.version} (${sizeInWords(p.size)}), ${SINCE_WORDS[p.sinceTheCallBefore]}`);
      if (p.sinceTheCallBefore !== "same") lines.push(indented(contentInWords(p.content)));
    }
    lines.push("  the whole request, exactly as sent:", indented(json(context.request)));
  }
  if (call !== null)
    lines.push(
      "",
      "The call",
      `  model ${call.model}, effort ${call.effort}`,
      `  usage ${call.usage === null ? "not recorded" : `${String(call.usage.input)} in, ${String(call.usage.output)} out, ${String(call.usage.cacheRead)} read from the cache, ${String(call.usage.cacheWrite)} written to it`}`,
      `  stop reason ${call.stopReason ?? "not recorded"}; request ${call.requestId ?? "not recorded"}`,
      `  stamp: ${Object.entries(call.stamp.producedWith)
        .map(([artifact, version]) => `${artifact} ${version}`)
        .join("; ")}`,
    );
  if (came.outcome !== null) {
    lines.push("", `What came out: ${OUTCOME_HEADINGS[came.outcome]}`);
    if (came.reasons.length > 0) lines.push("  the reasons it was refused:", ...came.reasons.map((r) => `  - ${r}`));
    if (came.error !== null)
      lines.push(`  error: ${came.error.message} (${came.error.retryable ? "retryable" : "not retryable"})`);
    if (came.runtimeTurn !== null)
      lines.push(
        "  the hidden Runtime Move:",
        indented(json(came.runtimeTurn.move)),
        "  the words the pilot saw:",
        indented(came.runtimeTurn.message),
      );
    else if (came.output !== null) lines.push("  its output:", indented(json(came.output)));
  } else lines.push("", "What was recorded", indented(json(opened.event.data), "  "));
  if (recordedObject !== null)
    lines.push("", `The ${recordedObject.name}`, indented(json(recordedObject.object), "  "));
  lines.push(
    "",
    "Who received it next",
    ...(opened.passedOn.length === 0 ? ["  no later step"] : opened.passedOn.map(link)),
  );
  return lines.join("\n");
}
