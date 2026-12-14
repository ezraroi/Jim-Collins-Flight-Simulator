import { CollinsEvidenceBundle } from "@/authored/collins-evidence-bundle.schema";
import type { ConsolidatorOutput } from "@/authored/consolidator-output.schema";
import type { FlightPackage } from "@/authored/flight-package.schema";
import type { FlightRecord } from "@/authored/flight-record.schema";
import type { Context } from "./context-assembler";
import { allStrings, norm } from "./evaluation-report-checks";
import { flightTranscript, flownPackage } from "./flight-record-views";
import { idReasons, packageIds } from "./pilot-screen-ids";
import { holdsSection } from "./session-evidence-checks";

export interface ConsolidationCheckSources {
  pkg: FlightPackage;
  bundle: CollinsEvidenceBundle;
  // CO-06: each quote sits in one message, one turn or one text of the package
  said: Record<"pilot" | "runtime" | "flight-package", readonly string[]>;
}

// CO-06, CO-07: the pilot's messages, the delivered Runtime turns, and the package fields the Consolidator was given
export function consolidationCheckSources(record: FlightRecord, context: Context): ConsolidationCheckSources {
  const pkg = flownPackage(record);
  const bundle = record.find((e) => e.step === "bundle");
  const given = context.parts.find((p) => p.artifact === "flight-package");
  if (pkg === null || bundle === undefined || given === undefined)
    throw new Error("the consolidation's checks find no flown package, bundle or package part in the context");
  const transcript = flightTranscript(record);
  const textsFrom = (from: "pilot" | "runtime") =>
    transcript.flatMap((e) => ("from" in e && e.from === from && !("replaced" in e) ? [e.text] : []));
  return {
    pkg,
    bundle: CollinsEvidenceBundle.parse(bundle.data),
    said: { pilot: textsFrom("pilot"), runtime: textsFrom("runtime"), "flight-package": allStrings(given.content) },
  };
}

type RestsOn = ConsolidatorOutput["concept"]["restsOn"][number];

// CO-03, CO-08, CO-09; CG-12
function restsOnReasons(rule: string, where: string, restsOn: readonly RestsOn[], s: ConsolidationCheckSources) {
  return restsOn.flatMap(({ nodeId, section }) => {
    const entry = s.bundle.entries.find((e) => e.nodeId === nodeId);
    if (entry === undefined)
      return [`${rule}: ${where} rests on node "${nodeId}", which the bundle does not hold (CG-12)`];
    return holdsSection(entry.sections, section)
      ? []
      : [
          `${rule}: ${where} rests on a section "${section}" the bundle's entry for "${entry.nodeName}" does not hold (CG-12)`,
        ];
  });
}

const NOT_SAID = {
  pilot: "occurs in no pilot message",
  runtime: "occurs in no delivered Runtime turn",
  "flight-package": "occurs in none of the package fields the Consolidator was given",
} as const;

// CO-06, CO-07
function quoteReasons(o: ConsolidatorOutput, s: ConsolidationCheckSources): string[] {
  return o.appearances.flatMap((a, i) =>
    a.evidence.flatMap(({ from, quote }) => {
      if (from === "bundle") return [];
      const found = s.said[from].some((text) => norm(text).includes(norm(quote)));
      return found
        ? []
        : [
            `${from === "flight-package" ? "CO-07" : "CO-06"}: appearance ${String(i + 1)} quotes "${quote.slice(0, 60)}", which ${NOT_SAID[from]}`,
          ];
    }),
  );
}

// CO-08
function modelledOnReasons(o: ConsolidatorOutput, s: ConsolidationCheckSources): string[] {
  const cases = s.pkg.sceneSource.modelledOn ?? [];
  if (o.modelledOn === undefined)
    return cases.length === 0 ? [] : ["CO-08: the scene was modelled on a case, and modelledOn is missing"];
  if (cases.length === 0) return ["CO-08: modelledOn is written, and the scene was modelled on no case"];
  const restsOn = new Set(o.modelledOn.restsOn.map((r) => r.nodeId));
  return cases.flatMap((c) => {
    const name = s.bundle.entries.find((e) => e.nodeId === c)?.nodeName ?? c;
    return restsOn.has(c) ? [] : [`CO-08: modelledOn does not rest on "${name}", a case the scene was modelled on`];
  });
}

// CO-12; §1.1: what the pilot reads, its quotes aside
function idsReasons(o: ConsolidatorOutput, s: ConsolidationCheckSources): string[] {
  return idReasons(
    "CO-12",
    [
      ["the concept's meaning", o.concept.meaning],
      ...o.appearances.flatMap((a, i) => [
        [`appearance ${String(i + 1)}'s part`, a.part] as const,
        [`appearance ${String(i + 1)}'s statement`, a.statement] as const,
      ]),
      ["modelledOn", o.modelledOn?.statement],
      ...o.contrasts.flatMap((c, i) => [
        [`contrast ${String(i + 1)}'s concept`, c.conceptNamed] as const,
        [`contrast ${String(i + 1)}'s statement`, c.statement] as const,
      ]),
    ],
    [...packageIds(s.pkg), s.bundle.id, ...s.bundle.entries.map((e) => e.nodeId)],
  );
}

// CO-03, CO-06 to CO-09, CO-12; consolidator-role-contract.md, Part 3
export function checkConsolidatorOutput(o: ConsolidatorOutput, s: ConsolidationCheckSources): string[] {
  return [
    ...restsOnReasons("CO-03", "the concept", o.concept.restsOn, s),
    ...restsOnReasons("CO-08", "modelledOn", o.modelledOn?.restsOn ?? [], s),
    ...o.contrasts.flatMap((c, i) => restsOnReasons("CO-09", `contrast ${String(i + 1)}`, c.restsOn, s)),
    ...quoteReasons(o, s),
    ...modelledOnReasons(o, s),
    ...idsReasons(o, s),
  ];
}
