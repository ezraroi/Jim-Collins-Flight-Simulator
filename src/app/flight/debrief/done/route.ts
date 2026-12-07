// IF-19: `debrief.done` records *debrief closed* and returns the pilot to the entry screen; with a talk open, it first ends the talk and stays
import { doneAtTheDebrief } from "@/mechanics/dispute";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

const goTo = (location: string) => new Response(null, { status: 303, headers: { location } });

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return goTo("/sign-in");
  const done = await doneAtTheDebrief({ ...built, queue: await built.queue() }, pilotId);
  return goTo(done.ok && done.value.left ? "/" : "/flight");
});
