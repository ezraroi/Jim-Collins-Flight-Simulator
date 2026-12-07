/**
 * What the post-flight roles see of the Runtime's Moves. Code derives these
 * views; the Context Assembler loads them (SC §11.4).
 *
 * The governing constraint (decided in "After the flight", #37): each post-flight
 * role judges from the flight record and the standards it inherits, and no other
 * component's conclusion reaches it, except one it was given in order to answer
 * (PC P22; SC §11.3, §12.3). So a role sees what each Move declares happened and
 * not why: a scaffold's `reason` and an end proposal's ground are the conducting
 * side's conclusions, and are dropped. The ending's message is in the transcript,
 * which the pilot saw.
 */
import type { FlightPackage } from "@/authored/flight-package.schema";
import type { RuntimeMove } from "@/authored/runtime-move.schema";
import { deriveRun } from "./runtime-turn-checks";

/** One Runtime Move as a post-flight role sees it. */
export interface MoveView {
  turnIndex: number;
  behavior: RuntimeMove["behavior"];
  voice: RuntimeMove["voice"];
  scaffold: { rung: string; gap: string } | null;
  revealedFactIds: string[];
  perturbationId?: string;
  collinsResponses: RuntimeMove["collinsResponses"];
  /** True where the turn proposed that the flight end. The ground is not shown. */
  endProposed: boolean;
}

/** `moves[k]` is Runtime turn k + 1. */
export function movesView(moves: RuntimeMove[]): MoveView[] {
  return moves.map((m, k) => ({
    turnIndex: k + 1,
    behavior: m.behavior,
    voice: m.voice,
    scaffold: m.scaffold ? { rung: m.scaffold.rung, gap: m.scaffold.gap } : null,
    revealedFactIds: [...m.revealedFactIds],
    ...(m.perturbationId ? { perturbationId: m.perturbationId } : {}),
    collinsResponses: [...m.collinsResponses],
    endProposed: m.endProposal !== undefined,
  }));
}

/**
 * The declared route: for each pilot reply, independent or scaffolded, from the
 * Moves alone (MVP §4). A reply after help no Move declared still reads
 * independent here; the Evaluator and the Session Analyzer each read the
 * transcript for that (EV-05, SA-06).
 */
export interface DeclaredRoute {
  pilotReplies: ("independent" | "scaffolded")[];
  independentAttempts: number;
  perturbationKindsUsed: string[];
  coachingOccurred: boolean;
}

export function declaredRoute(moves: RuntimeMove[], pilotReplyCount: number, pkg: FlightPackage): DeclaredRoute {
  const { pilotReplies, independentAttempts, perturbationKindsUsed, coachingOccurred } = deriveRun(
    moves,
    pilotReplyCount,
    pkg,
  );
  return { pilotReplies, independentAttempts, perturbationKindsUsed, coachingOccurred };
}
