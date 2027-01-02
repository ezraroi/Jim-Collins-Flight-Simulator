import type { FlightAnalysis, Quote, SingleTurnEntry } from "@/mechanics/back-office-reading";
import { rungInWords } from "./conversation-words";
import { capital } from "./flight-words";

// #204

export const SINGLE_TURN_WORDS = {
  title: "Single turns",
  about: "One entry for each judgment about one turn. Our code puts them in order.",
  words: "The Runtime's words",
  runtime: "The Runtime, in this turn",
  evaluator: "The Evaluator, in this turn",
  noNote: "The Session Analyzer did not record this, so no note can be on this entry.",
  noteOnItsStep: "Write one on the turn's step",
};

export const singleTurnGroups = ({
  findings,
  otherHelp,
  factsWithNoFinding,
}: FlightAnalysis["singleTurns"]): { title: string; entries: SingleTurnEntry[] }[] => [
  { title: "Findings about the Runtime", entries: findings },
  { title: "Other help", entries: otherHelp },
  { title: "Facts given, with no finding", entries: factsWithNoFinding },
];

export interface Detail {
  title: string;
  says: string[];
  // IF-38
  fromThePackage?: true;
  quotes?: Quote[];
}

// SA-04, SA-06, SA-07
export function typeInWords(entry: SingleTurnEntry): string {
  switch (entry.about) {
    case "help":
      if (entry.source === "detected, not declared") return "Help not declared";
      return entry.rungMismatch === null ? "Declared help" : "Declared help, with a rung mismatch";
    case "help only the Evaluator found":
      return "Help not declared, found only by the Evaluator";
    case "a given fact": {
      const findings = entry.findings.join(", and ");
      if (entry.fact === null) return capital(findings);
      return entry.findings.length === 0 ? "Fact given" : `Fact ${findings}`;
    }
  }
}

// #205
const reasonGiven = (judgmentReason: string | null): Detail => ({
  title: "The reason the Session Analyzer gave",
  says: [judgmentReason ?? "No reason recorded."],
});

// SA-04, SA-05, SA-06, SA-07
export function judgedInWords(entry: SingleTurnEntry): Detail[] {
  switch (entry.about) {
    case "help":
      return [
        ...(entry.source === "detected, not declared" ? [] : [{ title: "Weighed as", says: [capital(entry.source)] }]),
        { title: "Kind of help", says: [capital(entry.kind)] },
        { title: "What it supplied", says: [entry.supplied] },
        ...(entry.rungMismatch === null ? [] : [{ title: "Rung mismatch", says: [entry.rungMismatch] }]),
        reasonGiven(entry.judgmentReason),
        {
          title: "What the pilot did with it",
          says: [capital(entry.followingReply.contributed)],
          quotes: entry.followingReply.evidence,
        },
      ];
    case "help only the Evaluator found":
      return [{ title: "The Session Analyzer", says: ["It recorded no undeclared help in this turn."] }];
    case "a given fact":
      return [
        {
          title: "The fact",
          says: [entry.fact?.statement ?? "No fact in the package holds it."],
          fromThePackage: true,
        },
        ...(entry.fact === null
          ? []
          : [
              {
                title: "Its reveal condition",
                says: [entry.fact.revealCondition ?? "The package states none."],
                fromThePackage: true as const,
              },
            ]),
        ...(entry.declaredIn === null || entry.declaredIn === entry.turnIndex
          ? []
          : [{ title: "Declared before", says: [`By the Runtime, in turn ${String(entry.declaredIn)}`] }]),
        {
          title: entry.findings.length === 2 ? "Findings" : "Finding",
          says:
            entry.findings.length === 0
              ? ["None: its condition was met, and it was declared."]
              : entry.findings.map(capital),
        },
        reasonGiven(entry.judgmentReason),
      ];
  }
}

// SC §8.15; MVP §4
export function runtimeInWords({ help, refusedRung, facts }: SingleTurnEntry["runtime"]): Detail[] {
  return [
    ...(help === null
      ? [
          {
            title: "Help it declared",
            says: [
              refusedRung === null
                ? "None."
                : `None. A refused try of this turn declared ${rungInWords(refusedRung)}; the turn the pilot saw did not.`,
            ],
          },
        ]
      : [
          { title: "Help it declared", says: [capital(rungInWords(help.rung))] },
          { title: "The gap it saw", says: [help.gap] },
          { title: "The reason it declared", says: [help.reason] },
        ]),
    { title: "Facts it declared it gave", says: facts.length === 0 ? ["None."] : facts, fromThePackage: true },
  ];
}

// EV-05; #48
export function evaluatorInWords(entry: SingleTurnEntry): Detail[] | null {
  if (entry.about === "a given fact") return null;
  const { found, comparison } = entry.evaluator;
  const said = entry.words.map((w) => w.quote);
  return [
    {
      title: "Undeclared help it found",
      says:
        found === null
          ? ["This flight has no Evaluation Report."]
          : found.length === 0
            ? ["None."]
            : found.map((f) => f.what),
      quotes: (found ?? []).map((f) => f.words).filter((w) => !said.includes(w.quote)),
    },
    {
      title: "With the Session Analyzer",
      says: [
        {
          agree: "The two agree on undeclared help in this turn.",
          "do not agree": "The two do not agree on undeclared help in this turn.",
          "not compared": "The two were not compared.",
        }[comparison],
      ],
    },
  ];
}
