// IF-19: `debrief.done` records *debrief closed* and returns the pilot to the entry screen
import { closeDebrief } from "@/mechanics/debrief";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

const goTo = (location: string) => new Response(null, { status: 303, headers: { location } });

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return goTo("/sign-in");
  const closed = await closeDebrief(built, pilotId);
  return goTo(closed.ok ? "/" : "/flight");
});
