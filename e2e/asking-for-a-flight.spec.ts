// IF-01, IF-04, IF-05, IF-07, IF-08, IF-09, IF-10, IF-11, IF-14, IF-15, IF-29, IF-32; MVP §11, *The guardrails*, *How the application runs*
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { WORDS } from "../src/authored/interface-words";
import { SECOND_PILOT, setPassword, signIn } from "./sign-in";

// fixtures/flight-01.json, the package the fake Anthropic server writes
const FIXTURE: unknown = JSON.parse(readFileSync("src/mechanics/fixtures/flight-01.json", "utf8"));
const at = (value: unknown, ...path: string[]): string => {
  const found = path.reduce<unknown>(
    (v, key) => (typeof v === "object" && v !== null ? Reflect.get(v, key) : undefined),
    value,
  );
  return typeof found === "string" ? found : JSON.stringify(found);
};

// IF-05; the worker's two model calls, each delayed by the fake server, and the waiting screen's checks
const PREPARED_WITHIN = 30_000;

// fixtures/flight-01-turns.json, the turns the fake Anthropic server streams
const TURNS: unknown = JSON.parse(readFileSync("src/mechanics/fixtures/flight-01-turns.json", "utf8"));
const messageOf = (k: number) => {
  const turns: unknown = Reflect.get(Object(TURNS), "turns");
  const turn: unknown = Array.isArray(turns) ? turns[k - 1] : undefined;
  const message: unknown = Reflect.get(Object(turn), "message");
  return typeof message === "string" ? message : "";
};
const firstLine = (k: number) => messageOf(k).split("\n")[0] ?? "";
// e2e/fake-anthropic-server.ts: a Move field the pilot's screen must never show
const MOVE_MARKER = "PLANTED-MOVE-MARKER";
// the fake's delay, and its words paced as they are written
const TURN_WITHIN = 20_000;
const CLIENT = at(FIXTURE, "scenarioWorld", "simulatedClient", "name");

test.describe("asking for a flight, then conversing", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async ({ request }) => {
    await setPassword(request, SECOND_PILOT);
  });

  test("entry.start shows the waiting screen, then the opening card, which a return finds where it stood, and the entry then offers only that flight", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.getByRole("button", { name: WORDS["entry.start"] }).click();
    await expect(page).toHaveURL("/flight");
    await expect(page.getByRole("status")).toHaveText(WORDS["wait.preparing"]);
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(0);
    const waiting = await new AxeBuilder({ page }).analyze();
    expect(waiting.violations).toEqual([]);

    const card = page.getByRole("article");
    await expect(card.getByText(WORDS["card.simulated"])).toBeVisible({ timeout: PREPARED_WITHIN });
    await expect(card.getByText(at(FIXTURE, "initialScene"))).toBeVisible();
    await expect(card.getByRole("term")).toHaveText([
      WORDS["card.your-role"],
      WORDS["card.client"],
      WORDS["card.requested"],
    ]);
    await expect(card.getByRole("definition")).toHaveText([
      at(FIXTURE, "pilotRole"),
      at(FIXTURE, "scenarioWorld", "simulatedClient", "name") + at(FIXTURE, "scenarioWorld", "simulatedClient", "role"),
      at(FIXTURE, "requestedResponse", "request"),
    ]);
    await expect(card.getByText(WORDS["card.step-in"])).toBeVisible();
    for (const barred of [
      at(FIXTURE, "scenarioWorld", "simulatedClient", "permissibleBehavior"),
      at(FIXTURE, "strategicStructure", "intended"),
      at(FIXTURE, "consequentialTension"),
    ])
      await expect(page.getByText(barred, { exact: false })).toHaveCount(0);
    const opened = await new AxeBuilder({ page }).analyze();
    expect(opened.violations).toEqual([]);

    await page.reload();
    await expect(page.getByRole("article").getByText(at(FIXTURE, "initialScene"))).toBeVisible();

    await page.goto("/");
    await expect(page.getByRole("button")).toHaveText([WORDS["entry.continue"]]);
    await page.getByRole("button", { name: WORDS["entry.continue"] }).click();
    await expect(page.getByRole("article").getByText(WORDS["card.simulated"])).toBeVisible();
  });

  test("the client speaks first, after the card; its words stream in under its name; the pilot sends on their turn, and the reply streams with nothing of its Move on the page (IF-09, IF-10, RC-02)", async ({
    page,
  }) => {
    const bodies: Promise<string>[] = [];
    page.on("response", (response) => {
      if (new URL(response.url()).pathname.startsWith("/flight")) bodies.push(response.text().catch(() => ""));
    });
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const log = page.getByRole("log");
    await expect(log.getByText(firstLine(1).slice(0, 40))).toBeVisible({ timeout: TURN_WITHIN });
    await expect(log.getByRole("heading", { name: CLIENT })).toBeVisible();
    const send = page.getByRole("button", { name: WORDS["chat.send"] });
    const box = page.getByRole("textbox", { name: WORDS["chat.message"] });
    await expect(send).toBeDisabled();
    await box.fill("What changed in the last two years?");
    await expect(send).toBeEnabled({ timeout: TURN_WITHIN });
    await send.click();

    await expect(log.getByText("What changed in the last two years?")).toBeVisible();
    await expect(page.getByRole("status")).toHaveText(WORDS["chat.in-progress"]);
    await box.fill("A draft written while the reply comes in");
    await expect(send).toBeDisabled();
    const firstWords = log.getByText(firstLine(2).slice(0, 12));
    const lastWords = log.getByText(messageOf(2).split("\n").at(-1)?.slice(-30) ?? "");
    await expect(firstWords).toBeVisible({ timeout: TURN_WITHIN });
    await expect(lastWords).toHaveCount(0);
    await expect(send).toBeDisabled();
    await expect(page.getByRole("status")).toHaveCount(0);
    await expect(lastWords).toBeVisible({ timeout: TURN_WITHIN });
    await expect(send).toBeEnabled();
    await expect(box).toHaveValue("A draft written while the reply comes in");
    const scan = await new AxeBuilder({ page }).analyze();
    expect(scan.violations).toEqual([]);

    await page.reload();
    await expect(log.getByText("What changed in the last two years?")).toBeVisible();
    await expect(log.getByText(firstLine(2).slice(0, 40))).toBeVisible();
    expect(await page.content()).not.toContain(MOVE_MARKER);
    for (const body of await Promise.all(bodies)) expect(body).not.toContain(MOVE_MARKER);
  });

  test("closing the page while a reply streams does not stop it: the server finishes the turn, and the pilot finds it on return (IF-29)", async ({
    browser,
  }) => {
    const first = await browser.newPage();
    await signIn(first, SECOND_PILOT);
    await first.goto("/flight");
    const box = first.getByRole("textbox", { name: WORDS["chat.message"] });
    await box.fill("Which of them worked best?");
    await first.getByRole("button", { name: WORDS["chat.send"] }).click();
    await expect(first.getByRole("log").getByText("Which of them worked best?")).toBeVisible();
    await expect(first.getByRole("status")).toHaveText(WORDS["chat.in-progress"]);
    await first.close();

    const again = await browser.newPage();
    await signIn(again, SECOND_PILOT);
    await again.goto("/flight");
    await expect(again.getByRole("log").getByText("Which of them worked best?")).toBeVisible();
    await expect(again.getByRole("log").getByText(firstLine(3).slice(0, 40))).toBeVisible({ timeout: TURN_WITHIN });
    await again.close();
  });

  test("End flight is there at all times and asks first; keep-going changes nothing; ending while a reply streams stops it, removes the message box and marks the end with the divider, the conversation staying read-only and nothing launching (IF-14, IF-15)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const log = page.getByRole("log");
    const box = page.getByRole("textbox", { name: WORDS["chat.message"] });
    const send = page.getByRole("button", { name: WORDS["chat.send"] });
    const endFlight = page.getByRole("button", { name: WORDS["chat.end-flight"] });
    const dialog = page.getByRole("dialog");
    await expect(log.getByText(firstLine(3).slice(0, 40))).toBeVisible({ timeout: TURN_WITHIN });

    await endFlight.click();
    await expect(dialog.getByText(WORDS["end.confirm"])).toBeVisible();
    const asking = await new AxeBuilder({ page }).analyze();
    expect(asking.violations).toEqual([]);
    await dialog.getByRole("button", { name: WORDS["end.keep-going"] }).click();
    await expect(dialog).toHaveCount(0);
    await expect(box).toBeVisible();

    await box.fill("Go on.");
    await expect(send).toBeEnabled();
    await send.click();
    await expect(page.getByRole("status")).toHaveText(WORDS["chat.in-progress"]);
    await expect(endFlight).toBeEnabled();
    await box.fill("And then?");
    await expect(send).toBeEnabled({ timeout: TURN_WITHIN });
    await send.click();
    const firstWords = log.getByText(firstLine(5).slice(0, 12));
    const lastWords = log.getByText(messageOf(5).split("\n").at(-1)?.slice(-30) ?? "");
    await expect(firstWords).toBeVisible({ timeout: TURN_WITHIN });
    await endFlight.click();
    await dialog.getByRole("button", { name: WORDS["chat.end-flight"] }).click();

    const divider = page.getByRole("separator", { name: WORDS["end.divider"] });
    await expect(divider).toBeVisible();
    await expect(box).toHaveCount(0);
    await expect(endFlight).toHaveCount(0);
    await expect(firstWords).toHaveCount(0);
    await expect(log.getByText("And then?")).toBeVisible();
    await page.reload();
    await expect(divider).toBeVisible();
    await expect(log.getByText(firstLine(4).slice(0, 40))).toBeVisible();
    await expect(firstWords).toHaveCount(0);
    await expect(lastWords).toHaveCount(0);
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveCount(0);
    const ended = await new AxeBuilder({ page }).analyze();
    expect(ended.violations).toEqual([]);
  });
});
