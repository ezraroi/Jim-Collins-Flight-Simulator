// #79; MVP §11, *How the application runs*
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { z } from "zod/v4";

const Container = z.object({
  Service: z.string(),
  State: z.string(),
  Status: z.string(),
  Publishers: z
    .array(z.object({ URL: z.string(), TargetPort: z.number(), PublishedPort: z.number() }))
    .nullish()
    .transform((p) => p ?? []),
});

interface Service {
  state: string;
  status: string;
  ports: Record<string, string>;
  url?: string;
}

export function stackStatus(): Record<string, Service> {
  const output = execFileSync("docker", ["compose", "ps", "--all", "--format", "json"], { encoding: "utf8" });
  const containers = output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => Container.parse(JSON.parse(line)));
  return Object.fromEntries(
    containers.map((c) => {
      const published = c.Publishers.filter((p) => p.PublishedPort > 0);
      const ports = Object.fromEntries(
        published.map((p) => [String(p.TargetPort), `${p.URL}:${String(p.PublishedPort)}`]),
      );
      const web = c.Service === "web" ? published.find((p) => p.TargetPort === 3000) : undefined;
      const service: Service = { state: c.State, status: c.Status, ports };
      if (web) service.url = `http://${web.URL}:${String(web.PublishedPort)}`;
      return [c.Service, service];
    }),
  );
}

export function webUrl(): string {
  const url = stackStatus().web?.url;
  if (url === undefined) throw new Error("the web service is not running: start the stack with `docker compose up`");
  return url;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  process.stdout.write(`${JSON.stringify(stackStatus(), null, 2)}\n`);
