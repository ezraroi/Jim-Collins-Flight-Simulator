// IF-30; MVP §11, *How a pilot identifies themself*; #101
import { routeHandler } from "../../route-handler";
import { services } from "../../services";
import { goTo } from "../go-to";

export const POST = routeHandler(async () => {
  const start = await services().signIn.startGoogleSignIn();
  switch (start.kind) {
    case "go-to-google":
      return goTo(start.location, start.headers.getSetCookie());
    case "not-allowed":
      return goTo("/sign-in?outcome=not-allowed");
  }
});
