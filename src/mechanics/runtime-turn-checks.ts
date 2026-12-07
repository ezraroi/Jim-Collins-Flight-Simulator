// SC §14; MVP §4; MVP §11
import type { FlightPackage } from "@/authored/flight-package.schema";
import { RuntimeMove, RuntimeTurn, TEACHING_RUNGS } from "@/authored/runtime-move.schema";
import { checked, refuseWith, type Result } from "./result";

export interface RunState {
  nextTurnIndex: number;
  pilotRepliesSoFar: number;
}

export function checkRuntimeMove(move: unknown, pkg: FlightPackage, state: RunState): Result<RuntimeMove> {
  const parsed = RuntimeMove.safeParse(move);
  if (!parsed.success) {
    return refuseWith(parsed.error.issues.map((i) => `schema: ${["move", ...i.path].join(".")}: ${i.message}`));
  }
  return checked(parsed.data, checkMove(parsed.data, pkg, state));
}

export function checkRuntimeTurn(turn: unknown, pkg: FlightPackage, state: RunState): Result<RuntimeTurn> {
  const parsed = RuntimeTurn.safeParse(turn);
  if (!parsed.success) {
    return refuseWith(parsed.error.issues.map((i) => `schema: ${i.path.join(".")}: ${i.message}`));
  }
  return checked(parsed.data, checkMove(parsed.data.move, pkg, state));
}

function checkMove(move: RuntimeMove, pkg: FlightPackage, state: RunState): string[] {
  const violations: string[] = [];
  const facts = new Map(pkg.scenarioWorld.facts.map((f) => [f.id, f]));
  for (const factId of move.revealedFactIds) {
    const fact = facts.get(factId);
    if (!fact) {
      violations.push(`RC-03: revealed fact "${factId}" is not in the Scenario World`);
    } else if (fact.status === "unavailable-to-client" && !introducedBy(move, pkg, factId)) {
      violations.push(
        `RC-03: "${factId}" is marked unavailable to the client, and no perturbation this turn introduces it`,
      );
    }
  }
  if (move.perturbationId && !pkg.validPerturbations.some((p) => p.id === move.perturbationId)) {
    violations.push(`RC-03: perturbation "${move.perturbationId}" is not among the package's valid perturbations`);
  }
  if (move.scaffold && TEACHING_RUNGS.includes(move.scaffold.rung) && state.pilotRepliesSoFar === 0) {
    violations.push(`RC-06: rung "${move.scaffold.rung}" before the pilot's first reply`);
  }
  return violations;
}

function introducedBy(move: RuntimeMove, pkg: FlightPackage, factId: string): boolean {
  const p = pkg.validPerturbations.find((x) => x.id === move.perturbationId);
  return p?.kind === "fact" && p.introducesFactIds.includes(factId);
}

// SC §14; MVP §4
export interface DerivedRun {
  // PC §4.4
  pilotReplies: ("independent" | "scaffolded")[];
  // SC §8.5, §14
  independentAttempts: number;
  perturbationKindsUsed: string[];
  coachingOccurred: boolean;
  // RC-16
  endProposal?: RuntimeMove["endProposal"];
}

export function deriveRun(moves: RuntimeMove[], pilotReplyCount: number, pkg: FlightPackage): DerivedRun {
  const pilotReplies: ("independent" | "scaffolded")[] = [];
  let scaffolded = false;
  for (let k = 0; k < pilotReplyCount; k++) {
    if (moves[k]?.scaffold) scaffolded = true;
    pilotReplies.push(scaffolded ? "scaffolded" : "independent");
  }
  const kinds = new Map(pkg.validPerturbations.map((p) => [p.id, p.kind]));
  const used = moves.flatMap((m) => {
    const kind = m.perturbationId ? kinds.get(m.perturbationId) : undefined;
    return kind !== undefined ? [kind] : [];
  });
  const last = moves[moves.length - 1];
  return {
    pilotReplies,
    independentAttempts: pilotReplies.filter((r) => r === "independent").length,
    perturbationKindsUsed: [...new Set(used)],
    coachingOccurred: moves.some((m) => m.behavior === "coaching"),
    ...(last?.endProposal ? { endProposal: last.endProposal } : {}),
  };
}
