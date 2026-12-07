// IF-01, IF-04, IF-05; MVP §11, *How the application runs*: every act of the pilot goes through a route handler
import { askForFlight } from "@/mechanics/ask-for-flight";
import { routeHandler } from "../route-handler";
import { services } from "../services";

const goTo = (location: string) => new Response(null, { status: 303, headers: { location } });

export const POST = routeHandler(async (request) => {
  const { signIn, pool, clockAndIds, queue } = services();
  const pilotId = await signIn.pilotOf(request.headers);
  if (pilotId === undefined) return goTo("/sign-in");
  const asked = await askForFlight({ pool, queue: await queue(), clockAndIds }, pilotId);
  return goTo(asked.kind === "asked" ? "/flight" : "/");
});
