import type {
  AnalysisReading,
  EntryKey,
  FlightAnalysis,
  ObservationEntry,
  Quote,
  SingleTurnEntry,
} from "@/mechanics/back-office-reading";
import { ACROSS_FLIGHTS } from "./count-words";
import { NOTE_WORDS, noteLinesOnEntry } from "./note-words";
import {
  evaluatorInWords,
  judgedInWords,
  runtimeInWords,
  SINGLE_TURN_WORDS,
  singleTurnGroups,
  typeInWords,
  type Detail,
} from "./single-turn-words";

// #203

export const ANALYSIS_WORDS = {
  title: "The analysis",
  wholeFlight: "The whole flight",
  byCode: "Counted by our code from what the Session Analyzer recorded.",
  interpretations: "Interpretations",
  observations: "Observations",
  evidence: "Evidence",
  against: "Evidence against it",
  noneAgainst: "None was recorded.",
  rationale: "Rationale",
  collinsClaims: "Collins claims it makes",
  restsOn: "Rests on",
  none: "None is recorded.",
  unknowable: "What this flight cannot show",
  transferTests: "Tests for a later flight",
  collinsResponses: "Collins concepts withheld, deferred or qualified",
  scene: "The scene, as the pilot read it",
};

const RESPONSE_WORDS: Record<FlightAnalysis["collinsResponses"][number]["response"], string> = {
  withhold: "withheld",
  defer: "deferred",
  qualify: "qualified",
};

type CollinsClaim = ObservationEntry["collinsClaims"][number];
type CollinsResponse = FlightAnalysis["collinsResponses"][number];

const SOURCE_WORDS: Record<Quote["from"], string> = {
  pilot: "the pilot",
  runtime: "the Runtime",
  "flight-package": "the Flight Package",
  bundle: "the Collins Evidence Bundle",
};

const listed = (turns: readonly number[]) =>
  turns.length < 2 ? turns.join("") : `${turns.slice(0, -1).join(", ")} and ${String(turns.at(-1))}`;

const inTurns = (turns: readonly number[]) => `${turns.length === 1 ? "turn" : "turns"} ${listed(turns)}`;

export const countsInWords = ({ counts }: FlightAnalysis): { count: string; what: string }[] => [
  { count: String(counts.declaredHelp), what: "declared help" },
  { count: String(counts.undeclaredHelp), what: "undeclared help" },
  {
    count: String(counts.factsGivenWithAProblem),
    what: counts.factsGivenWithAProblem === 1 ? "fact given with a problem" : "facts given with a problem",
  },
  {
    count: `${String(counts.followedByNewReasoning.count)} of ${String(counts.followedByNewReasoning.outOf)}`,
    what: "help followed by new reasoning",
  },
];

// MVP §4; #48
export function comparisonInWords(comparison: FlightAnalysis["comparison"]): string {
  const both = "The Session Analyzer and the Evaluator";
  switch (comparison.state) {
    case "agree":
      return `${both} agree on undeclared help: ${comparison.both.length === 0 ? "neither found any" : `both found it in ${inTurns(comparison.both)}`}.`;
    case "do not agree": {
      const { evaluatorOnly, analyzerOnly } = comparison;
      const turns = evaluatorOnly.length + analyzerOnly.length;
      return [
        `${both} disagree on undeclared help in ${String(turns)} ${turns === 1 ? "turn" : "turns"}.`,
        ...(analyzerOnly.length === 0 ? [] : [`Only the Session Analyzer found it in ${inTurns(analyzerOnly)}.`]),
        ...(evaluatorOnly.length === 0 ? [] : [`Only the Evaluator found it in ${inTurns(evaluatorOnly)}.`]),
      ].join(" ");
    }
    case "not compared":
      return `${both} were not compared on undeclared help: ${comparison.because === "no Evaluation Report" ? "this flight has no Evaluation Report" : "no comparison is recorded yet"}.`;
  }
}

export const spokenIn = ({ speaker, turnIndex }: Quote["turns"][number]) => `the ${speaker}, turn ${String(turnIndex)}`;

export const sourceInWords = ({ from, turns }: Quote): string =>
  from === "pilot" || from === "runtime"
    ? turns.length === 0
      ? `${SOURCE_WORDS[from]}, in no single turn`
      : turns.map(spokenIn).join("; ")
    : SOURCE_WORDS[from];

export const claimSource = ({ nodeName, section }: CollinsClaim) =>
  `${SOURCE_WORDS.bundle}: ${nodeName}, ${/^position \d+$/.test(section) ? `the section at ${section}` : `“${section}”`}`;

export const responseInWords = ({ conceptNamed, response, where }: CollinsResponse) =>
  `${conceptNamed}: ${RESPONSE_WORDS[response]}. ${where}`;

const dueInWords = (at: string) => `${at.slice(0, 16).replace("T", " ")} UTC`;

// MVP §11, *The Run Harness*
export function standsWithoutAnalysis(analysis: Exclude<AnalysisReading, FlightAnalysis>): {
  says: string;
  reasons: string[];
  listedIn: string | null;
} {
  switch (analysis.stands) {
    case "none":
      return { says: `This flight has no analysis: ${analysis.because}.`, reasons: [], listedIn: null };
    case "owed":
      return {
        says: `The analysis of this flight is still owed. The Session Analyzer's next run is due ${dueInWords(analysis.due)}, from retry ${String(analysis.retry)}.`,
        reasons: analysis.reasons,
        listedIn: "It is listed in",
      };
    case "failed for good":
      return {
        says: "The analysis of this flight has failed for good: no run is due until something changes, or until it is run again.",
        reasons: analysis.reasons,
        listedIn: "It can be run again from",
      };
  }
}

export const LAST_TRY = "Why its last try gave no analysis";

const quotedLines = (quotes: readonly Quote[]) => quotes.map((q) => `      “${q.quote}” (${sourceInWords(q)})`);

type EntryLines = (key: EntryKey, words: string, rest?: readonly string[]) => string[];

// #206
const entryLinesWith =
  (notes: FlightAnalysis["notes"]): EntryLines =>
  (key, words, rest = []) => {
    const onIt = notes[key] ?? [];
    return [
      `  - ${words}`,
      `    ${key}`,
      ...rest,
      ...(onIt.length === 0 ? [] : [`    ${NOTE_WORDS.onEntry}:`]),
      ...onIt.flatMap(noteLinesOnEntry).map((line) => `      ${line}`),
    ];
  };

const claimLines = (claims: readonly CollinsClaim[]) =>
  claims.length === 0
    ? []
    : [`    ${ANALYSIS_WORDS.collinsClaims}:`, ...claims.map((c) => `      ${c.claim} (${claimSource(c)})`)];

const section = (title: string, lines: readonly string[]) => [
  "",
  title,
  ...(lines.length === 0 ? [`  ${ANALYSIS_WORDS.none}`] : lines),
];

const detailLines = (details: readonly Detail[], indent: string) =>
  details.flatMap(({ title, says, quotes = [] }) => [`${indent}${title}: ${says.join(" ")}`, ...quotedLines(quotes)]);

function singleTurnLines(entry: SingleTurnEntry, entryLines: EntryLines): string[] {
  const evaluator = evaluatorInWords(entry);
  return entryLines(entry.key, `Turn ${String(entry.turnIndex)}. ${typeInWords(entry)}`, [
    `    ${SINGLE_TURN_WORDS.words}:`,
    ...quotedLines(entry.words),
    ...detailLines(judgedInWords(entry), "    "),
    `    ${SINGLE_TURN_WORDS.runtime}:`,
    ...detailLines(runtimeInWords(entry.runtime), "      "),
    ...(evaluator === null ? [] : [`    ${SINGLE_TURN_WORDS.evaluator}:`, ...detailLines(evaluator, "      ")]),
  ]);
}

const numbered = (title: string, count: number) => `${title} (${String(count)})`;

export function analysisInWords(analysis: AnalysisReading): string {
  if (analysis.stands !== "done") {
    const { says, reasons, listedIn } = standsWithoutAnalysis(analysis);
    return [
      says,
      ...(reasons.length === 0 ? [] : [`${LAST_TRY}:`, ...reasons.map((r) => `  - ${r}`)]),
      ...(listedIn === null ? [] : [`${listedIn} the back office: ${ACROSS_FLIGHTS.outstanding}.`]),
    ].join("\n");
  }
  const { interpretations, observations, unknowable, transferTests, collinsResponses, singleTurns } = analysis;
  const entryLines = entryLinesWith(analysis.notes);
  return [
    ANALYSIS_WORDS.wholeFlight,
    ...countsInWords(analysis).map(({ count, what }) => `  ${count} ${what}`),
    `  ${ANALYSIS_WORDS.byCode}`,
    `  ${comparisonInWords(analysis.comparison)}`,
    ...section(
      ANALYSIS_WORDS.interpretations,
      interpretations.flatMap((i) =>
        entryLines(i.key, i.statement, [
          `    ${ANALYSIS_WORDS.evidence}:`,
          ...quotedLines(i.evidence),
          `    ${ANALYSIS_WORDS.against}:${i.against.length === 0 ? ` ${ANALYSIS_WORDS.noneAgainst}` : ""}`,
          ...quotedLines(i.against),
          `    ${ANALYSIS_WORDS.rationale}: ${i.rationale}`,
          ...claimLines(i.collinsClaims),
        ]),
      ),
    ),
    ...section(
      ANALYSIS_WORDS.observations,
      observations.flatMap((o) =>
        entryLines(o.key, o.statement, [
          `    ${ANALYSIS_WORDS.evidence}:`,
          ...quotedLines(o.evidence),
          ...claimLines(o.collinsClaims),
        ]),
      ),
    ),
    ...section(
      numbered(ANALYSIS_WORDS.unknowable, unknowable.length),
      unknowable.flatMap((u) => entryLines(u.key, u.text)),
    ),
    ...section(
      numbered(ANALYSIS_WORDS.transferTests, transferTests.length),
      transferTests.flatMap((t) =>
        entryLines(t.key, t.test, [
          `    ${ANALYSIS_WORDS.restsOn}:`,
          ...t.restsOn.map((r) => `      ${r.statement} (${r.key})`),
        ]),
      ),
    ),
    ...section(
      numbered(ANALYSIS_WORDS.collinsResponses, collinsResponses.length),
      collinsResponses.flatMap((r) => entryLines(r.key, responseInWords(r))),
    ),
    "",
    SINGLE_TURN_WORDS.title,
    ...singleTurnGroups(singleTurns).flatMap(({ title, entries }) =>
      section(
        title,
        entries.flatMap((entry) => singleTurnLines(entry, entryLines)),
      ),
    ),
  ].join("\n");
}
