// IF-01, IF-02, IF-32; MVP §11, *The guardrails*
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { WORDS } from "../src/authored/interface-words";
import { setPassword, signIn } from "./sign-in";

test.describe("the entry screen", () => {
  test.beforeAll(async ({ request }) => {
    await setPassword(request);
  });

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test("shows the flight's format and burden above its one control", async ({ page }) => {
    await expect(page).toHaveTitle(WORDS["app.title"]);
    await expect(page.getByText(WORDS["entry.about"])).toBeVisible();
    await expect(page.getByRole("button")).toHaveText([WORDS["entry.start"]]);
  });

  test("passes an axe scan", async ({ page }) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
});
