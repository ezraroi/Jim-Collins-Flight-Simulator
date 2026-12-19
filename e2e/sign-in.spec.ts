import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ENGLISH_WORDS } from "../src/authored/interface-words";
import { ALLOWED_PILOT, UNLISTED_ADDRESS, fillSignIn, setPassword, signIn } from "./sign-in";

test.describe("signing in", () => {
  test.beforeAll(async ({ request }) => {
    await setPassword(request);
  });

  test("a page asked for before signing in shows the sign-in screen", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL("/sign-in");
    await expect(page).toHaveTitle(ENGLISH_WORDS["app.title"]);
    await expect(page.getByRole("button", { name: ENGLISH_WORDS["sign-in.local"], exact: true })).toBeVisible();
  });

  test("an address off the list is turned away, and sees only the words `sign-in.refused`", async ({ page }) => {
    await fillSignIn(page, UNLISTED_ADDRESS);
    await page.getByRole("button", { name: ENGLISH_WORDS["sign-in.set-password"] }).click();
    await expect(page.getByText(ENGLISH_WORDS["sign-in.refused"])).toBeVisible();
    await expect(page.getByRole("button")).toHaveCount(0);
    await page.goto("/");
    await expect(page).toHaveURL("/sign-in");
  });

  test("an address off the list signing in is turned away too", async ({ page }) => {
    await fillSignIn(page, UNLISTED_ADDRESS);
    await page.getByRole("button", { name: ENGLISH_WORDS["sign-in.local"], exact: true }).click();
    await expect(page.getByText(ENGLISH_WORDS["sign-in.refused"])).toBeVisible();
    await expect(page.getByRole("button")).toHaveCount(0);
  });

  test("an allowed pilot signs in and sees the entry screen", async ({ page }) => {
    await signIn(page);
    await expect(page.getByText(ENGLISH_WORDS["entry.about"])).toBeVisible();
  });

  test("a wrong password does not sign in", async ({ page }) => {
    await fillSignIn(page, ALLOWED_PILOT);
    await page.getByLabel(ENGLISH_WORDS["sign-in.password"]).fill("not-the-password");
    await page.getByRole("button", { name: ENGLISH_WORDS["sign-in.local"], exact: true }).click();
    await expect(page.getByText(ENGLISH_WORDS["sign-in.not-matched"])).toBeVisible();
  });

  test("the sign-in screen passes an axe scan", async ({ page }) => {
    await page.goto("/sign-in");
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
});
