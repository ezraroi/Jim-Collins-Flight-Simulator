// IF-01, IF-04, IF-05, IF-07, IF-08, IF-29, IF-32; MVP §11, *The guardrails*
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

test.describe("asking for a flight", () => {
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
});
