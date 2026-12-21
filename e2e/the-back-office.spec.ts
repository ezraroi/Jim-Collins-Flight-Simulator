import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { z } from "zod/v4";
import { ENGLISH_WORDS } from "../src/authored/interface-words";
import { backOffice, backOfficeRoutes } from "./back-office";
import { pilotIdOf, scan } from "./flight-record";
import { FOURTH_PILOT, setPassword, signIn } from "./sign-in";

const WITHIN = 45_000;
const BACK_OFFICE_TITLE = "<title>Back office</title>";
const MOVE_MARKER = "PLANTED-MOVE-MARKER";
const FIRST_TURN = z
  .object({ turns: z.array(z.object({ message: z.string() })).min(1) })
  .parse(JSON.parse(readFileSync("src/mechanics/fixtures/flight-01-turns.json", "utf8"))).turns[0]?.message;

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

test("the back office lists a pilot's flight as Active and closed while the pilot is in it, opening it only through open anyway, and as debriefed once the pilot leaves the debrief, when it opens on the map (#177, #178; MVP §1; IF-04)", async ({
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
  await expect(active.getByRole("cell")).toHaveCount(9);
  await expect(active.getByRole("cell", { name: "closed while active" })).toHaveCount(6);
  await scan(reader);

  await active.getByRole("link").click();
  await expect(reader.getByRole("heading", { name: "This flight is active" })).toBeVisible();
  await expect(reader.getByText("Never open your own active flight", { exact: false })).toBeVisible();
  await expect(reader.getByRole("group", { name: "The map of the flight" })).toHaveCount(0);
  await scan(reader);
  await reader.getByRole("button", { name: "Open anyway" }).click();
  await expect(reader).toHaveURL(/open-anyway=yes/);
  await expect(reader.getByText("Active, opened anyway", { exact: false })).toBeVisible();
  await expect(reader.getByRole("group", { name: "The map of the flight" })).toBeVisible();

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
  await expect(left.getByRole("cell")).toHaveCount(9);
  await expect(left.getByRole("img", { name: /map in small/ })).toBeVisible();
  await scan(reader);

  await left.getByRole("link").click();
  const map = reader.getByRole("group", { name: "The map of the flight" });
  await expect(map).toBeVisible();
  await expect(reader.getByRole("heading", { name: "This flight is active" })).toHaveCount(0);
  for (const lane of [
    "Pilot",
    "Runtime",
    "Our code",
    "Package Designer",
    "Package Quality Gate",
    "Consolidator",
    "Evaluator",
    "Session Analyzer",
  ])
    await expect(map.getByText(lane, { exact: true })).toBeVisible();
  for (const section of ["Before the flight", "The conversation", "After the flight"])
    await expect(map.getByText(section, { exact: true })).toBeVisible();
  const story = reader.getByRole("list", { name: "The flight's story" });
  await expect(story.getByText("Debrief: came")).toBeVisible();
  await expect(story.getByText("Ended: by the pilot", { exact: false })).toBeVisible();
  await map.getByRole("button", { name: "The pilot asked for a flight." }).hover();
  await expect(reader.getByRole("status")).toContainText("Followed by");
  await expect(reader.getByRole("status")).toContainText("inferred: not recorded");
  await scan(reader);

  await map.getByRole("button", { name: "The client spoke, turn 1. It reached the pilot." }).click();
  await expect(reader).toHaveURL(/step=/);
  const detail = reader.getByRole("region", { name: "The step" });
  await expect(detail.getByRole("heading", { name: /Runtime, turn 1/ })).toBeVisible();
  await expect(detail.getByRole("region", { name: "The hidden Runtime Move" })).toContainText(MOVE_MARKER);
  await expect(detail.getByRole("region", { name: "The words the pilot saw" })).toContainText(
    (FIRST_TURN ?? "").slice(0, 60),
  );
  await expect(detail.getByRole("region", { name: "Its assembled context" })).toBeVisible();
  await scan(reader);
});
