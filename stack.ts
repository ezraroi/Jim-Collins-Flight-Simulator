import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { z } from "zod/v4";
import { Step } from "./src/authored/flight-record.schema";
import { flightCounts } from "./src/mechanics/flight-counts";
import {
  backOfficeUrl,
  commandOf,
  composeArgs,
  isShared,
  modelInWords,
  refusalToStart,
  run,
  runs,
  services,
  sharingRefusal,
  stackFor,
  stackName,
  unpaidRefusal,
  USAGE,
  webEnvironment,
  webUrl,
} from "./local-stack";

type PilotStack = "real" | "fake";

const openAt = (shared: boolean, environment: Record<string, string>, args: string[]) =>
  (shared ? environment.WEB_ORIGIN : webUrl(args)) ?? "no URL";

const isRunning = (args: string[]) => services(args).some((s) => s.state === "running");

// MVP §11, *The flight record*
const FLIGHT_STEPS = `
SELECT coalesce(json_agg(json_build_object('flightId', flight_id, 'step', step) ORDER BY sequence), '[]')
FROM flight_events;
`;

function flights(args: string[]): string {
  const read = spawnSync(
    "docker",
    [
      ...args,
      "exec",
      "-T",
      "--env",
      "PGOPTIONS=-c default_transaction_read_only=on",
      "postgres",
      "psql",
      "--username=owner",
      "--dbname=flight",
      "--no-align",
      "--tuples-only",
      "--quiet",
      "--set=ON_ERROR_STOP=1",
      "--file=-",
    ],
    { encoding: "utf8", input: FLIGHT_STEPS, stdio: ["pipe", "pipe", "pipe"] },
  );
  if (read.status !== 0) return "the database is not running";
  const counts = flightCounts(z.array(z.object({ flightId: z.string(), step: Step })).parse(JSON.parse(read.stdout)));
  return `${String(counts.running)} running, ${String(counts.ended)} ended, ${String(counts.debriefed)} debriefed`;
}

function status(stack: PilotStack, args: string[], name: string): void {
  const all = services(args);
  const shared = stack === "real" && isShared(all);
  const environment = webEnvironment(shared ? "shared" : stack);
  const lines = [
    `stack: ${name}`,
    `model: ${modelInWords(stack, environment)}`,
    `url: ${webUrl(args) === undefined ? "not running" : openAt(shared, environment, args)}`,
    `back office: ${backOfficeUrl(args) ?? "not running"}`,
    "services:",
    ...(all.length === 0 ? ["  none"] : all.map((s) => `  ${s.service.padEnd(16)}${s.state.padEnd(10)}${s.status}`)),
    `flights: ${all.some((s) => s.service === "postgres" && s.state === "running") ? flights(args) : "the database is not running"}`,
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
}

function refuse(reason: string): void {
  process.stderr.write(`${reason}\n`);
  process.exitCode = 1;
}

function upRefusal(stack: PilotStack, share: boolean, force: boolean): string | undefined {
  const porcelain = spawnSync("git", ["status", "--porcelain"], { encoding: "utf8" });
  if (porcelain.status !== 0) return "git status failed: the stack starts only from a git working tree";
  const refusal = refusalToStart(porcelain.stdout, force);
  if (refusal !== undefined) return refusal;
  const other: PilotStack = stack === "real" ? "fake" : "real";
  if (isRunning(composeArgs(other)))
    return `the ${other} stack is running on the same port: stop it first with npm run stack -- down${other === "fake" ? " --fake" : ""}`;
  if (stack === "fake") return undefined;
  const environment = webEnvironment(share ? "shared" : "real");
  return (share ? sharingRefusal(environment) : undefined) ?? unpaidRefusal(environment);
}

function up(stack: PilotStack, share: boolean, force: boolean): void {
  const refusal = upRefusal(stack, share, force);
  if (refusal !== undefined) {
    refuse(refusal);
    return;
  }
  const files = share ? "shared" : stack;
  const args = composeArgs(files);
  const environment = webEnvironment(files);
  if (runs([...args, "up", "--detach", "--build", "--wait", "--remove-orphans"]))
    process.stdout.write(
      `the ${stack} stack is up, on the model ${modelInWords(stack, environment)}: ${openAt(share, environment, args)}, and its back office: ${backOfficeUrl(args) ?? "no URL"}\n`,
    );
  else refuse(`the ${stack} stack did not become healthy: npm run stack -- logs${stack === "fake" ? " --fake" : ""}`);
}

async function wipe(args: string[], name: string): Promise<void> {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const typed = await prompt.question(
    `This deletes every stored flight, pilot and password of the stack ${name}, and cannot be undone.\nType the stack's name to confirm: `,
  );
  prompt.close();
  if (typed.trim() === name) {
    run([...args, "down", "--volumes", "--remove-orphans"]);
    process.stdout.write(`the stack ${name} is down and its stored flights are deleted\n`);
  } else refuse("the name does not match: nothing was deleted");
}

const command = commandOf(process.argv.slice(2));
if (command.command === "usage") refuse(USAGE);
else if (command.command === "up") up(command.stack, command.share, command.force);
else {
  const stack = stackFor(command.stack, {
    real: isRunning(composeArgs("real")),
    fake: isRunning(composeArgs("fake")),
  });
  const name = stackName(stack);
  const args = composeArgs(stack, name);
  switch (command.command) {
    case "status":
      status(stack, args, name);
      break;
    case "logs":
      runs([
        ...(stack === "real" && isShared(services(args)) ? composeArgs("shared", name) : args),
        "logs",
        "--follow",
        ...(command.service === undefined ? [] : [command.service]),
      ]);
      break;
    case "down":
      run([...args, "down", "--remove-orphans"]);
      process.stdout.write(`the stack ${name} is down, and its data is kept\n`);
      break;
    case "wipe":
      await wipe(args, name);
      break;
  }
}
