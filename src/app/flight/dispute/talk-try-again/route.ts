// IF-12, IF-24, IF-29; MVP §11, *How the application runs*, *The Run Harness*: try again writes no event, and the talk turn streams in its response
import { talkTurn, tryAgainTalk } from "@/mechanics/dispute";
import { routeHandler, streamedResponse } from "../../../route-handler";
import { services } from "../../../services";
import { talkSinkOf } from "../talk-lines";

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const again = await tryAgainTalk(built, pilotId);
  if (!again.ok) return new Response(null, { status: 409 });
  const { flightId, feedbackId, turnIndex, retry } = again.value;
  const queue = await built.queue();
  return streamedResponse(request, (send) =>
    talkTurn({ ...built, queue }, pilotId, flightId, feedbackId, turnIndex, talkSinkOf(send), retry),
  );
});
