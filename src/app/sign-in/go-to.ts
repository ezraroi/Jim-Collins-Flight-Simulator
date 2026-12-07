// IF-30; MVP §11, *How a pilot identifies themself*; #79; #101
import type { SignInOutcome } from "@/mechanics/sign-in/sign-in";

export const goTo = (location: string, cookies: readonly string[] = []) => {
  const headers = new Headers({ location });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(null, { status: 303, headers });
};

export const afterSignIn = (outcome: SignInOutcome) => {
  switch (outcome.kind) {
    case "signed-in":
      return goTo("/", outcome.headers.getSetCookie());
    case "not-allowed":
      return goTo("/sign-in?outcome=not-allowed");
    case "not-matched":
      return goTo("/sign-in?outcome=not-matched");
    case "not-finished":
      return goTo("/sign-in");
  }
};
