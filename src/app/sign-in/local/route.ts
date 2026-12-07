// IF-30; MVP §11, *How a pilot identifies themself*; #79
import { z } from "zod/v4";
import { routeHandler } from "../../route-handler";
import { services } from "../../services";
import { afterSignIn, goTo } from "../go-to";

const Attempt = z.object({
  address: z.string().min(1),
  password: z.string().min(1),
  newAccount: z.literal("yes").optional(),
});

export const POST = routeHandler(async (request) => {
  const attempt = Attempt.safeParse(Object.fromEntries(await request.formData()));
  if (!attempt.success) return goTo("/sign-in?outcome=not-matched");
  const { address, password, newAccount } = attempt.data;
  return afterSignIn(await services().signIn.signInLocally({ address, password, newAccount: newAccount === "yes" }));
});
