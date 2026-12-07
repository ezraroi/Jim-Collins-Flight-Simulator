// IF-24; MVP §11, *How the application runs*: the pilot's turn goes through a route handler, and the Evaluator's answer streams in its response
import { z } from "zod/v4";
import { sendDisputeTurn, talkTurn } from "@/mechanics/dispute";
import { routeHandler, streamedResponse } from "../../../route-handler";
import { services } from "../../../services";
import { talkSinkOf } from "../talk-lines";

const Turn = z.object({ text: z.string() });

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const turn = Turn.safeParse(await request.json());
  if (!turn.success) return new Response(null, { status: 400 });
  const sent = await sendDisputeTurn(built, pilotId, turn.data.text);
  if (!sent.ok) return new Response(null, { status: 409 });
  const { flightId, feedbackId, turnIndex } = sent.value;
  const queue = await built.queue();
  return streamedResponse(request, (send) =>
    talkTurn({ ...built, queue }, pilotId, flightId, feedbackId, turnIndex, talkSinkOf(send)),
  );
});
