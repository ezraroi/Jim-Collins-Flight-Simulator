// IF-27, IF-28, IF-23; MVP §11, *How the application runs*: every act of the pilot goes through a route handler
import { z } from "zod/v4";
import { giveExperienceFeedback } from "@/mechanics/experience-feedback";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

const Tap = z.object({ feedbackId: z.string().min(1), option: z.string(), pilotText: z.string().optional() }).strict();

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const tap = Tap.safeParse(await request.json());
  if (!tap.success) return new Response(null, { status: 400 });
  const given = await giveExperienceFeedback(built, pilotId, tap.data);
  return new Response(null, { status: given.ok ? 204 : 409 });
});
