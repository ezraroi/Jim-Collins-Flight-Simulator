// IF-12, IF-29; MVP §11, *How the application runs*, *The Run Harness*: try again writes no event, and the turn streams in its response
import { tryAgain } from "@/mechanics/conversation";
import { runtimeTurn } from "@/mechanics/runtime-turn";
import { routeHandler, streamedResponse } from "../../route-handler";
import { services } from "../../services";
import { sinkOf } from "../turn-lines";

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const again = await tryAgain(built, pilotId);
  if (!again.ok) return new Response(null, { status: 409 });
  const { flightId, turnIndex, retry } = again.value;
  return streamedResponse(request, (send) => runtimeTurn(built, pilotId, flightId, turnIndex, sinkOf(send), retry));
});
