// IF-20, IF-21, IF-23, IF-24; MVP §11, *How the application runs*: `dispute.start` goes through a route handler, and the Evaluator's first turn streams in its response
import { DisputeOpening, openDispute, talkTurn } from "@/mechanics/dispute";
import { routeHandler, streamedResponse } from "../../../route-handler";
import { services } from "../../../services";
import { talkSinkOf } from "../talk-lines";

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const opening = DisputeOpening.safeParse(await request.json());
  if (!opening.success) return new Response(null, { status: 400 });
  const opened = await openDispute(built, pilotId, opening.data);
  if (!opened.ok) return new Response(null, { status: 409 });
  const { flightId, feedbackId } = opened.value;
  const queue = await built.queue();
  return streamedResponse(request, (send) =>
    talkTurn({ ...built, queue }, pilotId, flightId, feedbackId, 1, talkSinkOf(send)),
  );
});
