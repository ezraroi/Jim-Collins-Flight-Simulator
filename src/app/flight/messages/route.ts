// IF-10; MVP §11, *How the application runs*: a pilot message goes through a route handler, and the Runtime turn streams in its response
import { z } from "zod/v4";
import { sendPilotMessage } from "@/mechanics/conversation";
import { runtimeTurn } from "@/mechanics/runtime-turn";
import { routeHandler, streamedResponse } from "../../route-handler";
import { services } from "../../services";
import { sinkOf } from "../turn-lines";

const Message = z.object({ text: z.string() });

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const message = Message.safeParse(await request.json());
  if (!message.success) return new Response(null, { status: 400 });
  const sent = await sendPilotMessage(built, pilotId, message.data.text);
  if (!sent.ok) return new Response(null, { status: 409 });
  const { flightId, turnIndex, text } = sent.value;
  return streamedResponse(request, (send) => {
    send({ pilot: text });
    return runtimeTurn(built, pilotId, flightId, turnIndex, sinkOf(send));
  });
});
