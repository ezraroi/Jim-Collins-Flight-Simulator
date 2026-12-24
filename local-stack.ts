import { spawnSync, type StdioOptions } from "node:child_process";
import { parseArgs } from "node:util";
import { z } from "zod/v4";

export type Stack = "real" | "fake" | "check";

export type StackCommand =
  | { command: "up"; stack: "real" | "fake"; force: boolean }
  | { command: "status" | "down" | "wipe"; stack: "real" | "fake" | undefined }
  | { command: "logs"; stack: "real" | "fake" | undefined; service: string | undefined }
  | { command: "usage" };

const COMMANDS = ["up", "status", "logs", "down", "wipe"] as const;

export const USAGE = [
  "usage: npm run stack -- <command>",
  "  up [--fake] [--force]  build and start the stack, on the real model or with --fake on the fake one",
  "  status [--fake]        each service's state, the two URLs, the model and the flight counts",
  "  logs [service] [--fake] follow the logs",
  "  down [--fake]          stop the stack and keep its data",
  "  wipe [--fake]          delete the stack's stored flights, after you type its name",
].join("\n");

export function commandOf(argv: readonly string[]): StackCommand {
  const parsed = parseArgs({
    args: [...argv],
    options: { fake: { type: "boolean", default: false }, force: { type: "boolean", default: false } },
    allowPositionals: true,
    strict: false,
  });
  const [name, ...rest] = parsed.positionals;
  const command = COMMANDS.find((c) => c === name);
  const fake = parsed.values.fake === true;
  const force = parsed.values.force === true;
  const known = Object.keys(parsed.values).every((option) => option === "fake" || option === "force");
  if (command === undefined || !known || (force && command !== "up")) return { command: "usage" };
  if (command === "logs" && rest.length <= 1) return { command, stack: fake ? "fake" : undefined, service: rest[0] };
  if (rest.length > 0) return { command: "usage" };
  if (command === "up") return { command, stack: fake ? "fake" : "real", force };
  if (command === "logs") return { command, stack: fake ? "fake" : undefined, service: undefined };
  return { command, stack: fake ? "fake" : undefined };
}

export function stackFor(named: "real" | "fake" | undefined, running: Record<"real" | "fake", boolean>) {
  if (named !== undefined) return named;
  return running.fake && !running.real ? "fake" : "real";
}

export function refusalToStart(porcelain: string, force: boolean): string | undefined {
  const changed = porcelain.split("\n").filter((line) => line.trim() !== "");
  if (force || changed.length === 0) return undefined;
  return [
    `the working tree has ${String(changed.length)} uncommitted change(s), and the stack builds from the working tree,`,
    "so what runs would match no commit. Commit them, or start anyway with --force:",
    ...changed.map((line) => `  ${line}`),
  ].join("\n");
}

const FILES: Record<Stack, string[]> = {
  real: ["compose.yaml", "compose.pilots.yaml"],
  fake: ["compose.yaml", "compose.pilots.yaml", "compose.fake-model.yaml"],
  check: ["compose.yaml", "compose.check.yaml", "compose.fake-model.yaml"],
};

const NO_ENV_FILE = "/dev/null";

const fileArgs = (stack: Stack) => [
  ...(stack === "check" ? ["--env-file", NO_ENV_FILE] : []),
  ...FILES[stack].flatMap((file) => ["--file", file]),
];

const Resolved = z.object({
  name: z.string(),
  services: z.record(
    z.string(),
    z.object({ environment: z.record(z.string(), z.string().nullable()).nullish() }).loose(),
  ),
});

function resolved(stack: Stack): z.infer<typeof Resolved> {
  const output = run(["compose", ...fileArgs(stack), "config", "--format", "json"], { capture: true });
  return Resolved.parse(JSON.parse(output));
}

export function stackName(stack: Stack): string {
  const base = Resolved.parse(
    JSON.parse(
      run(["compose", ...(stack === "check" ? ["--env-file", NO_ENV_FILE] : []), "config", "--format", "json"], {
        capture: true,
      }),
    ),
  ).name;
  return stack === "real" ? base : `${base}-${stack}`;
}

export const composeArgs = (stack: Stack, name = stackName(stack)) => [
  "compose",
  ...fileArgs(stack),
  "--project-name",
  name,
];

export function webEnvironment(stack: Stack): Record<string, string> {
  const environment = resolved(stack).services.web?.environment ?? {};
  return Object.fromEntries(Object.entries(environment).map(([key, value]) => [key, value ?? ""]));
}

export const modelInWords = (stack: Stack, environment: Record<string, string>): string =>
  stack === "real" && environment.MODEL_PAID_BY === "subscription"
    ? "real (the Claude subscription, through Claude Code)"
    : `${stack} (${environment.MODEL_API_URL ?? ""})`;

export function unpaidRefusal(environment: Record<string, string>): string | undefined {
  if (environment.MODEL_PAID_BY === "subscription")
    return (environment.CLAUDE_CODE_OAUTH_TOKEN ?? "") === ""
      ? "CLAUDE_CODE_OAUTH_TOKEN is not set in .env, and MODEL_PAID_BY=subscription signs in to Claude with it: run claude setup-token, and put its token there"
      : undefined;
  return (environment.MODEL_API_KEY ?? "") === ""
    ? "MODEL_API_KEY is not set in .env, and the real stack calls Anthropic's API with it"
    : undefined;
}

export const runs = (args: string[]): boolean => spawnSync("docker", args, { stdio: "inherit" }).status === 0;

export function run(args: string[], { capture = false }: { capture?: boolean } = {}): string {
  const stdio: StdioOptions = capture ? ["ignore", "pipe", "inherit"] : "inherit";
  const result = spawnSync("docker", args, { encoding: "utf8", stdio });
  if (result.status !== 0) throw new Error(`docker ${args.join(" ")} failed with status ${String(result.status)}`);
  return result.stdout;
}

const Container = z.object({
  Service: z.string(),
  State: z.string(),
  Status: z.string(),
  Publishers: z
    .array(z.object({ URL: z.string(), TargetPort: z.number(), PublishedPort: z.number() }))
    .nullish()
    .transform((p) => p ?? []),
});

export interface Service {
  service: string;
  state: string;
  status: string;
}

export function services(args: string[]): Service[] {
  return run([...args, "ps", "--all", "--format", "json"], { capture: true })
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => Container.parse(JSON.parse(line)))
    .map((c) => ({ service: c.Service, state: c.State, status: c.Status }));
}

function serviceUrl(args: string[], service: "web" | "back-office"): string | undefined {
  const containers = run([...args, "ps", "--format", "json", service], { capture: true })
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => Container.parse(JSON.parse(line)));
  const port = containers.flatMap((c) => c.Publishers).find((p) => p.TargetPort === 3000 && p.PublishedPort > 0);
  return port === undefined ? undefined : `http://localhost:${String(port.PublishedPort)}`;
}

// MVP §11, *How a pilot identifies themself*
export const webUrl = (args: string[]) => serviceUrl(args, "web");

// ADR 0002
export const backOfficeUrl = (args: string[]) => serviceUrl(args, "back-office");
