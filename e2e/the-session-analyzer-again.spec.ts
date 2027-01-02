import { expect, test, type Page } from "@playwright/test";
import { ENGLISH_WORDS } from "../src/authored/interface-words";
import { backOffice } from "./back-office";
import { refuseSessionAnalysisFor, SECOND_TURN } from "./fake-model";
import { activeFlight, flightBundle, reopenings, scan } from "./flight-record";
import { FIFTH_PILOT, setPassword, signIn } from "./sign-in";

const WITHIN = 45_000;
const WHO = "The design team, in a test";

const failedRow = async (reader: Page, flightId: string) => {
  const row = reader.getByRole("row").filter({ hasText: flightId });
  await expect(async () => {
    await reader.goto(backOffice("/session-analyzer"));
    await expect(row.getByText("failed for good", { exact: false })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: WITHIN });
  return row;
};

test("running a failed Session Analyzer again from the back office records who asked, and the browser remembers who that was (#182; MVP §9)", async ({
  page,
  request,
  context,
}) => {
  test.slow();
  await setPassword(request, FIFTH_PILOT);
  await signIn(page, FIFTH_PILOT);
  await page.getByRole("button", { name: ENGLISH_WORDS["entry.start"] }).click();
  await expect(page).toHaveURL("/flight");
  const message = page.getByRole("textbox", { name: ENGLISH_WORDS["chat.message"] });
  await expect(message).toBeVisible({ timeout: WITHIN });
  await refuseSessionAnalysisFor(flightBundle(FIFTH_PILOT).id);
  const send = page.getByRole("button", { name: ENGLISH_WORDS["chat.send"] });
  await message.fill("What changed in the last two years?");
  await expect(send).toBeEnabled({ timeout: WITHIN });
  await send.click();
  await expect(page.getByText(SECOND_TURN.slice(-30))).toBeVisible({ timeout: WITHIN });
  await expect(page.getByRole("status")).toHaveCount(0, { timeout: WITHIN });
  await page.getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] }).click();
  await page.getByRole("dialog").getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] }).click();
  const flightId = activeFlight(FIFTH_PILOT)[0]?.flightId ?? "";

  const reader = await context.newPage();
  await failedRow(reader, flightId);
  await scan(reader);
  // #203
  await reader.goto(backOffice(`/flights/${flightId}?open-anyway=yes&view=analysis`));
  const analysis = reader.getByRole("region", { name: "The analysis" });
  await expect(analysis.getByText("has failed for good", { exact: false })).toBeVisible();
  await expect(analysis.getByRole("listitem").filter({ hasText: "the run's last output was refused" })).toBeVisible();
  await scan(reader);
  await analysis.getByRole("link").click();
  await expect(reader).toHaveURL(/\/session-analyzer$/);
  const row = reader.getByRole("row").filter({ hasText: flightId });
  await row.getByLabel("Who asks").fill(WHO);
  await row.getByRole("button", { name: "Run it again" }).click();
  await expect(reader.getByRole("status")).toContainText(`Asked to run again: flight ${flightId}`);
  expect(reopenings(FIFTH_PILOT)).toEqual([{ flightId, retry: 3, reopenedBy: WHO }]);

  const again = await failedRow(reader, flightId);
  await expect(again.getByLabel("Who asks")).toHaveValue(WHO);
});
