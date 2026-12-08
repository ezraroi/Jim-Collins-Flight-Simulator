import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";
import { afterSignIn } from "../../go-to";

export const GET = routeHandler(async (request) => afterSignIn(await services().signIn.finishGoogleSignIn(request)));
