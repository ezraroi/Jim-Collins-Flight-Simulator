// IF-17; MVP §11, *How the application runs*, L3: try again writes no event, and queues the debrief's job, which runs in the worker
import { tryAgainDebrief } from "@/mechanics/debrief";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

export const POST = routeHandler(async (request) => {
  const { signIn, store, queue } = services();
  const pilotId = await signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const again = await tryAgainDebrief({ store, queue: await queue() }, pilotId);
  return new Response(null, { status: again.ok ? 204 : 409 });
});
