// IF-01, IF-04, IF-05, IF-29, IF-32; MVP §11, *The guardrails*
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { WORDS } from "../src/authored/interface-words";
import { SECOND_PILOT, setPassword, signIn } from "./sign-in";

test.describe("asking for a flight", () => {
  test.beforeAll(async ({ request }) => {
    await setPassword(request, SECOND_PILOT);
  });

  test("entry.start shows the waiting screen, which a return finds where it stood, and the entry then offers only that flight", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.getByRole("button", { name: WORDS["entry.start"] }).click();
    await expect(page).toHaveURL("/flight");
    await expect(page.getByRole("status")).toHaveText(WORDS["wait.preparing"]);
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(0);

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);

    await page.reload();
    await expect(page.getByRole("status")).toHaveText(WORDS["wait.preparing"]);

    await page.goto("/");
    await expect(page.getByRole("button")).toHaveText([WORDS["entry.continue"]]);
    await page.getByRole("button", { name: WORDS["entry.continue"] }).click();
    await expect(page.getByRole("status")).toHaveText(WORDS["wait.preparing"]);
  });
});
