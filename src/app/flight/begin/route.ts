// IF-07, IF-10; RC-02; MVP §11, *How the application runs*: every act goes through a route handler, and a turn streams in its response
import { beginConversation } from "@/mechanics/conversation";
import { runtimeTurn } from "@/mechanics/runtime-turn";
import { routeHandler, streamedResponse } from "../../route-handler";
import { services } from "../../services";
import { sinkOf } from "../turn-lines";

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const begun = await beginConversation(built, pilotId);
  if (!begun.ok) return new Response(null, { status: 409 });
  const { flightId, turnIndex } = begun.value;
  return streamedResponse(request, (send) => runtimeTurn(built, pilotId, flightId, turnIndex, sinkOf(send)));
});
