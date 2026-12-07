/**
 * The checks the Run Harness runs on every Runtime turn, and what it works out
 * from a flight's Runtime Moves. Code decides only what code can decide from
 * declared values (SC §14: the Run Harness MAY enforce whether a move is
 * allowed, and SHOULD NOT choose the best intervention). It never reads the
 * message text: a turn that does what its Move does not declare is the Session
 * Analyzer's to find (MVP §4, *detected, not declared*).
 *
 * The Move comes first (MVP §11). The Run Harness runs `checkRuntimeMove` as
 * soon as a turn's Move is complete, before any word of its message reaches the
 * pilot: a turn whose Move fails is refused and shows nothing. When the turn
 * ends, it runs `checkRuntimeTurn` on the whole turn. A refused turn is kept,
 * and the Runtime is asked for a new one, given the refused turn and these
 * reasons, at most twice (MVP §11).
 */
import type { FlightPackage } from "@/authored/flight-package.schema";
import { RuntimeMove, RuntimeTurn, TEACHING_RUNGS } from "@/authored/runtime-move.schema";
import { checked, failWith, type Result } from "./result";

/** The run state the Runtime receives, and a turn is checked against. */
export interface RunState {
  /** The index of the next Runtime turn: 1 for the first. */
  nextTurnIndex: number;
  /** Pilot messages so far in this flight. */
  pilotRepliesSoFar: number;
}

/** The Move alone, as soon as it is complete. One violation per string, each naming the rule it breaks. Empty means the message may stream. */
export function checkRuntimeMove(move: unknown, pkg: FlightPackage, state: RunState): Result<RuntimeMove> {
  const parsed = RuntimeMove.safeParse(move);
  if (!parsed.success) {
    return failWith(parsed.error.issues.map((i) => `schema: ${["move", ...i.path].join(".")}: ${i.message}`));
  }
  return checked(parsed.data, checkMove(parsed.data, pkg, state));
}

/** The whole turn, when it ends. One violation per string, each naming the rule it breaks. Empty means the turn may be delivered. */
export function checkRuntimeTurn(turn: unknown, pkg: FlightPackage, state: RunState): Result<RuntimeTurn> {
  const parsed = RuntimeTurn.safeParse(turn);
  if (!parsed.success) {
    return failWith(parsed.error.issues.map((i) => `schema: ${i.path.join(".")}: ${i.message}`));
  }
  return checked(parsed.data, checkMove(parsed.data.move, pkg, state));
}

/** The checks on a parsed Move, which both run. */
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

/** True where the perturbation this turn introduced carries the fact. */
function introducedBy(move: RuntimeMove, pkg: FlightPackage, factId: string): boolean {
  const p = pkg.validPerturbations.find((x) => x.id === move.perturbationId);
  return p?.kind === "fact" && p.introducesFactIds.includes(factId);
}

/** What the Run Harness works out from a flight's Moves (SC §14; MVP §4). */
export interface DerivedRun {
  /** For each pilot reply, in order: independent if no scaffold was declared before it. The first reply is the independent attempt (PC §4.4). */
  pilotReplies: ("independent" | "scaffolded")[];
  /** Interaction Requirement tracking, for the items code can count (SC §8.5, §14). */
  independentAttempts: number;
  perturbationKindsUsed: string[];
  coachingOccurred: boolean;
  /** The Runtime's end proposal, where the last Runtime turn made one. Only the pilot's End flight ends a flight (RC-16). */
  endProposal?: RuntimeMove["endProposal"];
}

/** `moves[k]` is Runtime turn k + 1; pilot reply k + 1 answers it. Replies beyond `pilotReplyCount` are not counted. */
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
