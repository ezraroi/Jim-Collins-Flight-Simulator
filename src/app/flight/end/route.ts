// IF-14, IF-15, IF-16; MVP §8; MVP §11, *How the application runs*: the pilot's confirmed End flight goes through a route handler, and nothing launches after it but the debrief's job
import { endFlight } from "@/mechanics/end-flight";
import { routeHandler } from "../../route-handler";
import { services } from "../../services";

export const POST = routeHandler(async (request) => {
  const { signIn, pool, clockAndIds, queue } = services();
  const pilotId = await signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const ended = await endFlight({ pool, clockAndIds, queue: await queue() }, pilotId);
  return new Response(null, { status: ended.ok ? 204 : 409 });
});
