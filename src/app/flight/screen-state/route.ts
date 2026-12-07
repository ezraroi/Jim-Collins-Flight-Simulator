// IF-05, IF-10, IF-29; MVP §11, *How the application runs*: a waiting screen checks the screen state every few seconds
import { conversationOf } from "@/mechanics/conversation";
import { SCREEN_STEPS, screenState } from "@/mechanics/screen-state";
import { routeHandler } from "../../route-handler";
import { services } from "../../services";

export const GET = routeHandler(async (request) => {
  const { signIn, store } = services();
  const pilotId = await signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const { current } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  const awaiting =
    current === null || current.stands === "preparing" ? null : (await conversationOf(store, pilotId))?.awaiting;
  return Response.json({ stands: current?.stands ?? null, awaiting: awaiting ?? null });
});
