// IF-18; MVP §11, *How the application runs*; #91
import { recordDebriefShown } from "@/mechanics/debrief";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const shown = await recordDebriefShown(built, pilotId);
  return new Response(null, { status: shown.ok ? 204 : 409 });
});
