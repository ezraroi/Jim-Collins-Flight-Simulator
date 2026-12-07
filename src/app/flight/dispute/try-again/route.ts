import { tryAgainDecision } from "@/mechanics/dispute";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

export const POST = routeHandler(async (request) => {
  const { signIn, store, queue } = services();
  const pilotId = await signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const again = await tryAgainDecision({ store, queue: await queue() }, pilotId);
  return new Response(null, { status: again.ok ? 204 : 409 });
});
