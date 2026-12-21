import type { APIRequestContext, Page } from "@playwright/test";
import { ENGLISH_WORDS } from "../src/authored/interface-words";

export const ALLOWED_PILOT = "pilot-one@example.test";
export const SECOND_PILOT = "pilot-two@example.test";
export const THIRD_PILOT = "pilot-three@example.test";
export const FOURTH_PILOT = "pilot-four@example.test";
export const FIFTH_PILOT = "pilot-five@example.test";
export const SIXTH_PILOT = "pilot-six@example.test";
export const UNLISTED_ADDRESS = "unlisted-address@example.test";
const PASSWORD = "a-throwaway-password-for-the-local-stack";

export async function setPassword(request: APIRequestContext, address = ALLOWED_PILOT): Promise<void> {
  await request.post("/sign-in/local", {
    form: { address, password: PASSWORD, newAccount: "yes" },
    maxRedirects: 0,
  });
}

export async function fillSignIn(page: Page, address: string): Promise<void> {
  await page.goto("/sign-in");
  await page.getByLabel(ENGLISH_WORDS["sign-in.address"]).fill(address);
  await page.getByLabel(ENGLISH_WORDS["sign-in.password"]).fill(PASSWORD);
}

export async function signIn(page: Page, address = ALLOWED_PILOT): Promise<void> {
  await fillSignIn(page, address);
  await page.getByRole("button", { name: ENGLISH_WORDS["sign-in.local"], exact: true }).click();
  await page.waitForURL("/");
}
