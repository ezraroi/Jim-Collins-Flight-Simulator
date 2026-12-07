// IF-30; MVP §11, *How a pilot identifies themself*, *The local stack*; #101
import { routeHandler } from "../../../route-handler";
import { services } from "../../../services";
import { afterSignIn } from "../../go-to";

export const GET = routeHandler(async (request) => afterSignIn(await services().signIn.finishGoogleSignIn(request)));
