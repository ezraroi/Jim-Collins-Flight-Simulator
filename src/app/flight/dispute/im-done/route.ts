import { endTalk } from "@/mechanics/dispute";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const ended = await endTalk({ ...built, queue: await built.queue() }, pilotId);
  return new Response(null, { status: ended.ok ? 204 : 409 });
});
