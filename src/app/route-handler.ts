// MVP §11, *Errors, retries and logs*; IF-31
import type { WordId } from "@/authored/interface-words";
import { errorName, log, standardOutput, type WriteLine } from "@/mechanics/log";

const UNEXPECTED: WordId = "failure.unexpected";

export function routeHandler<Context extends unknown[]>(
  handler: (request: Request, ...context: Context) => Promise<Response>,
  write: WriteLine = standardOutput,
): (request: Request, ...context: Context) => Promise<Response> {
  return async (request, ...context) => {
    try {
      return await handler(request, ...context);
    } catch (error) {
      const { pathname } = new URL(request.url);
      log(
        {
          level: "error",
          event: "unexpected-failure",
          method: request.method,
          route: pathname,
          error: errorName(error),
        },
        write,
      );
      return Response.json({ word: UNEXPECTED }, { status: 500 });
    }
  };
}
