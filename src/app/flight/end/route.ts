// IF-14, IF-15; MVP §8; MVP §11, *How the application runs*: the pilot's confirmed End flight goes through a route handler, and nothing launches after it
import { endFlight } from "@/mechanics/end-flight";
import { routeHandler } from "../../route-handler";
import { services } from "../../services";

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const ended = await endFlight(built, pilotId);
  return new Response(null, { status: ended.ok ? 204 : 409 });
});
