import { describe, expect, test } from "vitest";
import { ENGLISH_WORDS } from "@/authored/interface-words";
import { routeHandler, streamedResponse } from "./route-handler";

const SECRET = "sk-ant-planted-secret";
const ADDRESS = "pilot@example.com";

const collect = () => {
  const lines: string[] = [];
  return { lines, write: (line: string) => lines.push(line) };
};

describe("the route handler's wrapper catches an unexpected failure, logs it and answers with the interface specification's words (MVP §11, *Errors, retries and logs*; IF-31)", () => {
  test("a handler that throws is answered with failure.unexpected", async () => {
    const sink = collect();
    const handle = routeHandler(() => Promise.reject(new Error("boom")), sink.write);
    const response = await handle(new Request("http://localhost/flights", { method: "POST" }));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ word: "failure.unexpected" });
    expect(ENGLISH_WORDS["failure.unexpected"]).toBeDefined();
  });

  test("the failure is logged as one JSON line naming the route", async () => {
    const sink = collect();
    const handle = routeHandler(() => Promise.reject(new TypeError("boom")), sink.write);
    await handle(new Request("http://localhost/flights", { method: "POST" }));
    expect(sink.lines).toHaveLength(1);
    expect(JSON.parse(sink.lines[0] ?? "")).toEqual({
      level: "error",
      event: "unexpected-failure",
      method: "POST",
      route: "/flights",
      error: "TypeError",
    });
  });

  test("the log line holds no secret, address or request content the failure carried", async () => {
    const sink = collect();
    const handle = routeHandler(() => Promise.reject(new Error(`${SECRET} ${ADDRESS}`)), sink.write);
    await handle(
      new Request(`http://localhost/flights?email=${ADDRESS}`, {
        method: "POST",
        headers: { authorization: SECRET },
        body: ADDRESS,
      }),
    );
    const logged = sink.lines.join("\n");
    expect(logged).not.toContain(SECRET);
    expect(logged).not.toContain(ADDRESS);
  });

  test("a handler that answers is passed through and logs nothing", async () => {
    const sink = collect();
    const handle = routeHandler(() => Promise.resolve(new Response(null, { status: 204 })), sink.write);
    const response = await handle(new Request("http://localhost/flights"));
    expect(response.status).toBe(204);
    expect(sink.lines).toEqual([]);
  });
});

describe("a streamed turn: closing the page never cancels it, and an unexpected failure after the response began is logged and answered with the interface specification's words (MVP §11, *How the application runs*; IF-29, IF-31)", () => {
  const request = new Request("http://localhost/flight/messages", { method: "POST" });

  test("each line the run sends reaches the response, one JSON object a line", async () => {
    const response = streamedResponse(request, (send) => {
      send({ voice: "client" });
      send({ words: "Hello" });
      return Promise.resolve();
    });
    expect((await response.text()).split("\n")).toEqual(['{"voice":"client"}', '{"words":"Hello"}', ""]);
  });

  test("a reader that goes away mid-stream does not stop the run, which sends on into nothing and finishes", async () => {
    const { promise: gone, resolve: goneNow } = Promise.withResolvers<undefined>();
    const { promise: finished, resolve: finish } = Promise.withResolvers<string[]>();
    const sent: string[] = [];
    const response = streamedResponse(request, async (send) => {
      send({ words: "first" });
      await gone;
      send({ words: "after the page closed" });
      sent.push("after");
      finish(sent);
    });
    const reader = response.body?.getReader();
    await reader?.read();
    await reader?.cancel();
    goneNow(undefined);
    expect(await finished).toEqual(["after"]);
  });

  test("a run that throws is logged once and its stream ends with failure.unexpected", async () => {
    const sink = collect();
    const response = streamedResponse(request, () => Promise.reject(new RangeError("boom")), sink.write);
    expect((await response.text()).trim()).toBe('{"word":"failure.unexpected"}');
    expect(sink.lines.map((l): unknown => JSON.parse(l))).toEqual([
      { level: "error", event: "unexpected-failure", method: "POST", route: "/flight/messages", error: "RangeError" },
    ]);
  });
});
