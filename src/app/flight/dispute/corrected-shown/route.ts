// IF-18; flight-record.schema.ts, `debrief shown`: the panel records the corrected debrief's showing once it shows it
import { recordCorrectedDebriefShown } from "@/mechanics/dispute";
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";

export const POST = routeHandler(async (request) => {
  const built = services();
  const pilotId = await built.signIn.pilotOf(request.headers);
  if (pilotId === undefined) return new Response(null, { status: 401 });
  const shown = await recordCorrectedDebriefShown(built, pilotId);
  return new Response(null, { status: shown.ok ? 204 : 409 });
});
