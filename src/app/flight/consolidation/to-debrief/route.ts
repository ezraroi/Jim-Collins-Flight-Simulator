import { closeConsolidation } from "@/mechanics/consolidation";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

const goTo = (location: string) => new Response(null, { status: 303, headers: { location } });

// IF-35
export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return goTo("/sign-in");
  await closeConsolidation(built, pilotId);
  return goTo("/flight");
});
