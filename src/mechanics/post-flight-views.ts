// SC §11.4; #37; PC P22; SC §11.3, §12.3
import type { FlightPackage } from "@/authored/flight-package.schema";
import type { RuntimeMove } from "@/authored/runtime-move.schema";
import { deriveRun } from "./runtime-turn-checks";

export interface MoveView {
  turnIndex: number;
  behavior: RuntimeMove["behavior"];
  voice: RuntimeMove["voice"];
  scaffold: { rung: string; gap: string } | null;
  revealedFactIds: string[];
  perturbationId?: string;
  collinsResponses: RuntimeMove["collinsResponses"];
  endProposed: boolean;
}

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

// MVP §4; EV-05; SA-06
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
