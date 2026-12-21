// PROTOTYPE — throwaway. GET data/list | data/flight/<id> (no model-call contexts) | data/step/<id>/<n> (one whole event)
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { FlightFile } from "../../data";

const file = async (name: string) => JSON.parse(await readFile(join(process.cwd(), "prototype-data", `${name}.json`), "utf8"));
const safe = (id: string | undefined) => { if (!id || !/^[\w-]+$/.test(id)) throw new Error("bad id"); return id; };

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (process.env.NODE_ENV === "production") return new Response(null, { status: 404 });
  const [kind, id, n] = (await params).path;
  if (kind === "list") return Response.json(await file("list"));
  const flight: FlightFile = await file(safe(id));
  if (kind === "step") return Response.json(flight.events.find((e) => String(e.n) === n));
  return Response.json({
    ...flight,
    events: flight.events.map((e) => {
      const context = e.data.context;
      if (context === undefined) return e;
      const { context: _context, reply: _reply, ...data } = e.data;
      return { ...e, data, contextParts: context.parts.map((p) => ({ artifact: p.artifact, version: p.version, characters: (typeof p.content === "string" ? p.content : JSON.stringify(p.content)).length })) };
    }),
  });
}
