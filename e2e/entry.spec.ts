import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ENGLISH_WORDS } from "../src/authored/interface-words";
import { setPassword, signIn } from "./sign-in";

test.describe("the entry screen", () => {
  test.beforeAll(async ({ request }) => {
    await setPassword(request);
  });

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test("shows the flight's format and burden, and how long it takes to prepare, above its one control (IF-02)", async ({
    page,
  }) => {
    await expect(page).toHaveTitle(ENGLISH_WORDS["app.title"]);
    await expect(page.getByText(ENGLISH_WORDS["entry.about"])).toBeVisible();
    await expect(page.getByText(ENGLISH_WORDS["entry.preparation"])).toBeVisible();
    await expect(page.getByRole("button")).toHaveText([ENGLISH_WORDS["entry.start"]]);
  });

  test("says what pays for the flights (IF-39)", async ({ page }) => {
    await expect(page.getByText(ENGLISH_WORDS["entry.paid-by-api"])).toBeVisible();
  });

  test("passes an axe scan", async ({ page }) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
});
