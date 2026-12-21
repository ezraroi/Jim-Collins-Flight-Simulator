import { expect, test } from "@playwright/test";
import { ENGLISH_WORDS } from "../src/authored/interface-words";
import { backOffice, backOfficeRoutes } from "./back-office";
import { pilotIdOf, scan } from "./flight-record";
import { FOURTH_PILOT, setPassword, signIn } from "./sign-in";

const WITHIN = 45_000;
const BACK_OFFICE_TITLE = "<title>Back office</title>";

test("the pilots' web service serves no route of the back office, which serves each of them on its own address (ADR 0002)", async ({
  request,
}) => {
  const routes = backOfficeRoutes();
  expect(routes).toContain("/");
  for (const route of routes) {
    expect(await (await request.get(route)).text()).not.toContain(BACK_OFFICE_TITLE);
    expect(await (await request.get(backOffice(route))).text()).toContain(BACK_OFFICE_TITLE);
  }
});

test("the back office lists a pilot's flight as Active and closed while the pilot is in it, and as debriefed, its fields shown, once the pilot leaves the debrief (#177; MVP §1; IF-04)", async ({
  page,
  request,
  context,
}) => {
  test.slow();
  await setPassword(request, FOURTH_PILOT);
  await signIn(page, FOURTH_PILOT);
  const reader = await context.newPage();
  const listed = async () => {
    await reader.goto(backOffice());
    await reader.getByLabel("Pilot").selectOption(pilotIdOf(FOURTH_PILOT));
    await reader.getByRole("button", { name: "Show" }).click();
    await expect(reader).toHaveURL(/pilot=/);
    const rows = reader.getByRole("row");
    await expect(rows).toHaveCount(2);
    return rows.nth(1);
  };

  await page.getByRole("button", { name: ENGLISH_WORDS["entry.start"] }).click();
  await expect(page).toHaveURL("/flight");
  const active = await listed();
  await expect(active.getByText("Active", { exact: true })).toBeVisible();
  await expect(active.getByRole("cell")).toHaveCount(8);
  await expect(active.getByRole("cell", { name: "closed while active" })).toHaveCount(5);
  await scan(reader);

  const send = page.getByRole("button", { name: ENGLISH_WORDS["chat.send"] });
  await page.getByRole("textbox", { name: ENGLISH_WORDS["chat.message"] }).fill("What changed in the last two years?");
  await expect(send).toBeEnabled({ timeout: WITHIN });
  await send.click();
  await expect(page.getByRole("status")).toHaveCount(0, { timeout: WITHIN });
  await page.getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] }).click();
  await page.getByRole("dialog").getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] }).click();
  const panel = page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
  await panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.to-debrief"] }).click({ timeout: WITHIN });
  await expect(panel.getByText(ENGLISH_WORDS["debrief.judged-against"])).toBeVisible({ timeout: WITHIN });
  await panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"] }).click();
  await expect(page).toHaveURL("/");

  const left = await listed();
  await expect(left.getByText("Active", { exact: true })).toHaveCount(0);
  await expect(left.getByRole("cell", { name: "debriefed" })).toBeVisible();
  await expect(left.getByRole("cell", { name: "closed while active" })).toHaveCount(0);
  await expect(left.getByRole("cell")).toHaveCount(8);
  await scan(reader);
});
