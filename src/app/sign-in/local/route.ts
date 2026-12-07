// IF-30; MVP §11, *How a pilot identifies themself*; #79
import { z } from "zod/v4";
import { routeHandler } from "../../route-handler";
import { services } from "../../services";

const Attempt = z.object({
  address: z.string().min(1),
  password: z.string().min(1),
  newAccount: z.literal("yes").optional(),
});

const goTo = (location: string, cookies: readonly string[] = []) => {
  const headers = new Headers({ location });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(null, { status: 303, headers });
};

export const POST = routeHandler(async (request) => {
  const attempt = Attempt.safeParse(Object.fromEntries(await request.formData()));
  if (!attempt.success) return goTo("/sign-in?outcome=not-matched");
  const { address, password, newAccount } = attempt.data;
  const outcome = await services().signIn.signInLocally({ address, password, newAccount: newAccount === "yes" });
  switch (outcome.kind) {
    case "signed-in":
      return goTo("/", outcome.headers.getSetCookie());
    case "not-allowed":
      return goTo("/sign-in?outcome=not-allowed");
    case "not-matched":
      return goTo("/sign-in?outcome=not-matched");
  }
});
