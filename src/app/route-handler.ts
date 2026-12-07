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

// MVP §11, *How the application runs*: a conversation turn streams in the response to the request that asked for it, and closing the page never cancels it; IF-29
export function streamedResponse(
  request: Request,
  run: (send: (line: object) => void) => Promise<unknown>,
  write: WriteLine = standardOutput,
): Response {
  const encoder = new TextEncoder();
  const stream: { open: boolean; controller?: ReadableStreamDefaultController<Uint8Array> } = { open: true };
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      stream.controller = controller;
    },
    cancel() {
      stream.open = false;
    },
  });
  const send = (line: object) => {
    if (stream.open) stream.controller?.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
  };
  const close = () => {
    if (!stream.open) return;
    stream.open = false;
    stream.controller?.close();
  };
  void run(send).then(close, (error: unknown) => {
    const { pathname } = new URL(request.url);
    log(
      { level: "error", event: "unexpected-failure", method: request.method, route: pathname, error: errorName(error) },
      write,
    );
    send({ word: UNEXPECTED });
    close();
  });
  return new Response(body, {
    headers: { "content-type": "application/x-ndjson", "cache-control": "no-cache, no-transform" },
  });
}
