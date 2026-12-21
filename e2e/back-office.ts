import { readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { run } from "../local-stack";
import { CHECK_STACK } from "./check-stack";

let origin: string | undefined;

// compose.check.yaml
export const backOffice = (path = "/"): string => {
  origin ??= `http://${run([...CHECK_STACK, "port", "back-office", "3000"], { capture: true }).trim()}`;
  return `${origin}${path}`;
};

const APP = "src/back-office/app";

// ADR 0002
export const backOfficeRoutes = (): string[] =>
  readdirSync(APP, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && /^(page|route)\.tsx?$/.test(d.name))
    .map((d) =>
      join(d.parentPath, "")
        .slice(APP.length)
        .split(sep)
        .filter((part) => part !== "" && !/^\(.*\)$/.test(part))
        .join("/"),
    )
    .map((path) => `/${path}`);
