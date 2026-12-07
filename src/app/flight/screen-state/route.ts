// IF-05, IF-29; MVP §11, *How the application runs*: a waiting screen checks the screen state every few seconds
import { SCREEN_STEPS, screenState } from "@/mechanics/screen-state";
import { routeHandler } from "../../route-handler";
import { services } from "../../services";

export const GET = routeHandler(async (request) => {
  const { signIn, store } = services();
  const pilotId = await signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const { current } = screenState(await store.pilotFlights(pilotId, SCREEN_STEPS));
  return Response.json({ stands: current?.stands ?? null });
});
