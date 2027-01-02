import { FlightLanguage } from "@/authored/flight-languages";
import { askForFlight } from "@/mechanics/ask-for-flight";
import { routeHandler } from "../route-handler";
import { services } from "../services";

const goTo = (location: string) => new Response(null, { status: 303, headers: { location } });

export const POST = routeHandler(async (request) => {
  const { signIn, store, clockAndIds, texts, collins, queue } = services();
  const pilotId = await signIn.pilotOf(request.headers);
  if (pilotId === undefined) return goTo("/sign-in");
  const language = FlightLanguage.safeParse((await request.formData()).get("language"));
  if (!language.success) return goTo("/");
  const asked = await askForFlight(
    { store, queue: await queue(), clockAndIds, texts, collins },
    pilotId,
    language.data,
  );
  return goTo(asked.kind === "asked" ? "/flight" : "/");
});
