import { describe, expect, test } from "vitest";
import { WORDS } from "@/authored/interface-words";
import { routeHandler } from "./route-handler";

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
    expect(WORDS["failure.unexpected"]).toBeDefined();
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
