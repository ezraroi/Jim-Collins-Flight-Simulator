import { consolidationScreenOf } from "@/mechanics/consolidation";
import { conversationOf } from "@/mechanics/conversation";
import { debriefOf } from "@/mechanics/debrief";
import { disputesOf } from "@/mechanics/dispute";
import { SCREEN_STEPS, screenState } from "@/mechanics/screen-state";
import { routeHandler } from "../../route-handler";
import { standsAndRetry, undecided } from "@/mechanics/thread-stands";
import { services } from "../../services";

export const GET = routeHandler(async (request) => {
  const { signIn, store, clockAndIds, replyTimeoutMilliseconds } = services();
  const pilotId = await signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const { current } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  const moment = { now: clockAndIds.now(), replyTimeoutMilliseconds };
  const awaiting =
    current === null || current.stands === "preparing"
      ? null
      : (await conversationOf(store, pilotId, moment))?.awaiting;
  const screen = awaiting === "ended" ? await consolidationScreenOf(store, pilotId) : undefined;
  const debrief = screen?.movedOn === true ? await debriefOf(store, pilotId) : undefined;
  const threads = debrief?.stands === "shown" ? (await disputesOf(store, pilotId, moment))?.threads : undefined;
  return Response.json({
    stands: current?.stands ?? null,
    awaiting: awaiting ?? null,
    consolidation: screen === undefined || screen.movedOn ? null : standsAndRetry(screen),
    debrief: debrief === undefined ? null : standsAndRetry(debrief),
    dispute: threads === undefined ? null : undecided(threads),
  });
});
