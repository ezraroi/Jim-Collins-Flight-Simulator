// MVP §11, *Where the application lives*, *How the application runs*
import { loadConfig } from "@/mechanics/config";
import { log } from "@/mechanics/log";

loadConfig();
log({ level: "info", event: "worker-started" });

const alive = setInterval(() => undefined, 60_000);
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => {
    log({ level: "info", event: "worker-stopping", signal });
    clearInterval(alive);
  });
