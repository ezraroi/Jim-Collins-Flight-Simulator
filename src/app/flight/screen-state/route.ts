// IF-05, IF-10, IF-12, IF-13, IF-16, IF-17, IF-24, IF-25, IF-29; MVP §11, *How the application runs*: a waiting screen checks the screen state every few seconds
import { conversationOf } from "@/mechanics/conversation";
import { debriefOf } from "@/mechanics/debrief";
import { disputesOf } from "@/mechanics/dispute";
import { SCREEN_STEPS, screenState } from "@/mechanics/screen-state";
import { routeHandler } from "../../route-handler";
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
  const debrief = awaiting === "ended" ? (await debriefOf(store, pilotId))?.stands : undefined;
  const open =
    debrief === "shown"
      ? (await disputesOf(store, pilotId, moment))?.threads.find((t) => t.stands !== "decided")
      : undefined;
  return Response.json({
    stands: current?.stands ?? null,
    awaiting: awaiting ?? null,
    debrief: debrief ?? null,
    dispute: open?.stands ?? null,
  });
});
