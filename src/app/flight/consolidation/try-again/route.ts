import { tryAgainConsolidation } from "@/mechanics/consolidation";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

// IF-36
export const POST = routeHandler(async (request) => {
  const { signIn, store, queue } = services();
  const pilotId = await signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const again = await tryAgainConsolidation({ store, queue: await queue() }, pilotId);
  return new Response(null, { status: again.ok ? 204 : 409 });
});
