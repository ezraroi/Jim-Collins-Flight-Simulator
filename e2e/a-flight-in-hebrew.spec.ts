import { expect, test } from "@playwright/test";
import { FLIGHT_LANGUAGES } from "../src/authored/flight-languages";
import { ENGLISH_PILOT_OPTION_WORDS, ENGLISH_WORDS } from "../src/authored/interface-words";
import { clientOnScreen, flightBundle, languageEvents, scan } from "./flight-record";
import { whileHeld } from "./fake-model";
import { setPassword, signIn, THIRD_PILOT } from "./sign-in";

const { words, pilotOptionWords } = FLIGHT_LANGUAGES["hebrew-feminine"];
const WITHIN = 45_000;
const ENDED_TALK = "PLANTED-TALK-ENDING";

const LATIN_ANYWAY: readonly string[] = [ENGLISH_WORDS["language.english"], ENGLISH_WORDS["chat.in-progress"]];
const ENGLISH_ONLY: readonly string[] = [
  ...Object.values(ENGLISH_WORDS),
  ...Object.values(ENGLISH_PILOT_OPTION_WORDS),
].filter((word) => !LATIN_ANYWAY.includes(word) && !/\p{Script=Hebrew}/u.test(word));

test("a pilot picks Hebrew: the start screen changes at once and waits for the form of address; the whole flight, two talks about the debrief included, shows its fixed words in Hebrew, right to left; the Collins text opens in English, left to right; every model call received the Hebrew text; and the next visit finds Hebrew picked (IF-32, IF-34, IF-38)", async ({
  page,
  request,
}) => {
  test.slow();
  const inHebrew = async () => {
    await expect
      .poll(() => page.evaluate(() => [document.documentElement.lang, document.documentElement.dir]))
      .toEqual(["he", "rtl"]);
    await expect(page).toHaveTitle(words["app.title"]);
    const lines = (await page.getByRole("main").innerText()).split("\n").map((line) => line.trim());
    expect(lines.filter((line) => ENGLISH_ONLY.includes(line))).toEqual([]);
    await scan(page);
  };
  await setPassword(request, THIRD_PILOT);
  await signIn(page, THIRD_PILOT);

  const english = page.getByRole("radio", { name: words["language.english"] });
  const hebrew = page.getByRole("radio", { name: words["language.hebrew"] });
  await expect(english).toBeChecked();
  await expect(page.getByRole("button")).toHaveText([ENGLISH_WORDS["entry.start"]]);
  await hebrew.check();
  const start = page.getByRole("button", { name: words["entry.start"] });
  await expect(page.getByText(words["entry.about"])).toBeVisible();
  await expect(page.getByText(words["entry.preparation"])).toBeVisible();
  await expect(start).toBeDisabled();
  await page.getByRole("radio", { name: words["language.feminine"] }).check();
  await expect(start).toBeEnabled();
  await inHebrew();
  expect(
    await page.evaluate(() => [...document.fonts].some((f) => f.family === "Heebo" && f.status === "loaded")),
  ).toBe(true);
  await whileHeld("package designer", async () => {
    await start.click();
    await expect(page).toHaveURL("/flight");
    await expect(page.getByRole("status")).toHaveText(words["wait.preparing"]);
    await expect(page.getByText(words["wait.how-long"])).toBeVisible();
    await inHebrew();
  });

  await expect(page.getByText(words["card.simulated"])).toBeVisible({ timeout: WITHIN });
  await expect(page.getByRole("radio")).toHaveCount(0);
  // IF-07, IF-09
  const client = clientOnScreen(THIRD_PILOT);
  await expect(page.getByRole("article").getByRole("definition").nth(1)).toHaveText(client);
  await expect(page.getByRole("log").getByRole("heading").first()).toHaveText(client, { timeout: WITHIN });
  const send = page.getByRole("button", { name: words["chat.send"] });
  const box = page.getByRole("textbox", { name: words["chat.message"] });
  await box.fill("מה השתנה בשנתיים האחרונות?");
  await expect(send).toBeEnabled({ timeout: WITHIN });
  await inHebrew();
  await page.goto("/");
  await expect(page.getByRole("button")).toHaveText([words["entry.continue"]]);
  await expect(page.getByRole("radio")).toHaveCount(0);
  await inHebrew();
  await page.getByRole("button", { name: words["entry.continue"] }).click();
  await box.fill("מה השתנה בשנתיים האחרונות?");
  await expect(send).toBeEnabled({ timeout: WITHIN });
  await send.click();
  await expect(box).toHaveValue("");
  await expect(page.getByRole("status")).toHaveCount(0, { timeout: WITHIN });
  await page.getByRole("button", { name: words["chat.end-flight"] }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(words["end.confirm"])).toBeVisible();
  expect(await dialog.evaluate((element) => getComputedStyle(element).direction)).toBe("rtl");
  const panel = page.getByRole("region", { name: words["end.divider"] });
  await whileHeld("consolidator", async () => {
    await dialog.getByRole("button", { name: words["chat.end-flight"] }).click();
    await expect(panel.getByRole("status")).toHaveText(words["consolidation.writing"]);
    await inHebrew();
  });
  const toDebrief = panel.getByRole("button", { name: words["consolidation.to-debrief"] });
  await expect(toDebrief).toBeVisible({ timeout: WITHIN });
  await expect(panel.getByRole("heading", { name: words["consolidation.title"] })).toBeVisible();
  const bundle = flightBundle(THIRD_PILOT);
  const concept = bundle.entries.find((e) => e.nodeId === bundle.drawnConceptId)?.nodeName ?? "";
  const opened = panel.getByRole("group", { name: concept, exact: true });
  await opened.getByText(concept, { exact: true }).first().click();
  const note = opened.getByText(words["collins-text.note"], { exact: true });
  await expect(note).toBeVisible();
  expect(
    await note.evaluate((element) => [
      getComputedStyle(element).direction,
      element.closest("[lang]")?.getAttribute("lang"),
    ]),
  ).toEqual(["rtl", "he"]);
  const collinsText = opened.getByRole("paragraph").filter({ hasNotText: words["collins-text.note"] }).last();
  await expect(collinsText).toBeVisible();
  expect(
    await collinsText.evaluate((element) => [
      getComputedStyle(element).direction,
      element.closest("[lang]")?.getAttribute("lang"),
    ]),
  ).toEqual(["ltr", "en"]);
  await scan(page);
  await toDebrief.click();

  const route = panel.getByText(words["classification.not-yet-arrived"]);
  await expect(route).toBeVisible({ timeout: WITHIN });
  await inHebrew();
  await panel.getByRole("button", { name: words["dispute.talk-about-this"] }).first().click();
  await panel.getByRole("button", { name: pilotOptionWords.judgment }).click();
  await panel.getByLabel(words["optional-sentence"]).first().fill("התכוונתי למשהו אחר.");
  await panel.getByRole("button", { name: words["dispute.start"] }).click();
  await expect(panel.getByRole("heading", { name: words["voice.evaluator"] })).toBeVisible({ timeout: WITHIN });
  await expect(panel.getByRole("button", { name: words["chat.send"] })).toBeVisible({ timeout: WITHIN });
  await whileHeld("dispute decision", async () => {
    await panel.getByRole("button", { name: words["dispute.im-done"] }).click();
    await expect(panel.getByText(words["dispute.deciding"])).toBeVisible();
    await expect(panel.getByText(words["dispute.ended-by-pilot"])).toBeVisible();
    await inHebrew();
  });
  const decisions = panel.getByRole("group", { name: words["dispute.decision"] });
  await expect(decisions).toBeVisible({ timeout: WITHIN });
  await panel.getByRole("button", { name: words["dispute.talk-about-missed"] }).click();
  await panel.getByRole("button", { name: pilotOptionWords.judgment }).click();
  await panel.getByLabel(words["optional-sentence"]).first().fill(ENDED_TALK);
  await panel.getByRole("button", { name: words["dispute.start"] }).click();
  await expect(decisions).toHaveCount(2, { timeout: WITHIN });
  await expect(panel.getByText(words["dispute.ended-by-evaluator"], { exact: true })).toHaveCount(1);
  await expect(panel.getByText(words["dispute.ended-by-pilot"], { exact: true })).toHaveCount(1);
  await panel.getByRole("button", { name: pilotOptionWords.useful, exact: true }).click();
  await expect(panel.getByText(words["feedback.acknowledgment"])).toBeVisible();
  await expect(panel.getByRole("listitem").filter({ hasText: pilotOptionWords.useful })).toHaveText([
    pilotOptionWords.useful,
  ]);
  await inHebrew();
  await expect
    .poll(() => languageEvents(THIRD_PILOT).map((e) => e.step), { timeout: WITHIN })
    .toEqual(expect.arrayContaining(["session analyzer"]));
  await panel.getByRole("button", { name: words["debrief.done"] }).click();

  await expect(page).toHaveURL("/");
  await expect(hebrew).toBeChecked();
  await expect(page.getByRole("radio", { name: words["language.feminine"] })).toBeChecked();
  await expect(page.getByRole("button")).toHaveText([words["entry.start"]]);
  await inHebrew();

  await page.context().clearCookies();
  await page.evaluate(`window.next.router.push("/sign-in")`);
  await expect(page).toHaveURL("/sign-in");
  await expect
    .poll(() => page.evaluate(() => [document.documentElement.lang, document.documentElement.dir]))
    .toEqual(["en", "ltr"]);

  const [asked, ...calls] = languageEvents(THIRD_PILOT);
  expect(asked).toMatchObject({ step: "request", chosen: "hebrew-feminine" });
  expect([...new Set(calls.map((c) => c.step))].sort()).toEqual([
    "consolidator",
    "dispute decision",
    "dispute talk",
    "evaluator",
    "package designer",
    "package quality gate",
    "runtime",
    "session analyzer",
  ]);
  for (const call of calls) {
    expect(call.received, call.step).toMatch(/^\d\S* hebrew-feminine$/);
    expect(call.text, call.step).toContain("עדיין לא הגעה");
    expect(call.text, call.step).toContain("feminine singular");
  }
});
