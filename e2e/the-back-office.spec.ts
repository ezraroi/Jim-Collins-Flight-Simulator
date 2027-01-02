import { expect, test, type Locator } from "@playwright/test";
import { ENGLISH_WORDS } from "../src/authored/interface-words";
import { backOffice, backOfficeRoutes } from "./back-office";
import { FIRST_TURN, SECOND_TURN } from "./fake-model";
import { pilotIdOf, scan } from "./flight-record";
import { FLIGHT_LANGUAGES } from "../src/authored/flight-languages";
import { FOURTH_PILOT, setPassword, signIn, SIXTH_PILOT } from "./sign-in";

const WITHIN = 45_000;
const BACK_OFFICE_TITLE = "<title>Back office</title>";
const MOVE_MARKER = "PLANTED-MOVE-MARKER";
const REPORT_MARKER = "PLANTED-REPORT-MARKER";
const NOTE_TEXT = "The reply asked the right question before the client gave the numbers.";
const ENTRY_NOTE_TEXT = "I read that reply as a statement and not as a question.";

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

test("the back office lists a pilot's flight as Active and closed while the pilot is in it, opening it only through open anyway, and as debriefed once the pilot leaves the debrief, when it opens on its analysis, where an opened entry leads to its quote, visible in the window however far down the conversation it is, and every single turn is closed until it is opened and then shows the reason the Session Analyzer gave, a note written on an entry is in it after a reload and leads back to it, and one written on a step is beside it on the map after a reload (#177, #178, #181, #202, #203, #204, #205, #206; MVP §1; IF-04)", async ({
  page,
  request,
  context,
}) => {
  test.slow();
  await setPassword(request, FOURTH_PILOT);
  await signIn(page, FOURTH_PILOT);
  const reader = await context.newPage();
  const listed = async (flights: number) => {
    await reader.goto(backOffice());
    await reader.getByLabel("Pilot").selectOption(pilotIdOf(FOURTH_PILOT));
    await reader.getByRole("button", { name: "Show" }).click();
    await expect(reader).toHaveURL(/pilot=/);
    const rows = reader.getByRole("row");
    await expect(rows).toHaveCount(flights + 1);
    return rows;
  };

  await page.getByRole("button", { name: ENGLISH_WORDS["entry.start"] }).click();
  await expect(page).toHaveURL("/flight");
  const active = (await listed(1)).nth(1);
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
  await expect(page.getByText(SECOND_TURN.slice(-30))).toBeVisible({ timeout: WITHIN });
  await expect(page.getByRole("status")).toHaveCount(0, { timeout: WITHIN });
  await page.getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] }).click();
  await page.getByRole("dialog").getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] }).click();
  const panel = page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
  await panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.to-debrief"] }).click({ timeout: WITHIN });
  await expect(panel.getByText(ENGLISH_WORDS["debrief.judged-against"])).toBeVisible({ timeout: WITHIN });
  await panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"] }).click();
  await expect(page).toHaveURL("/");

  const both = await listed(2);
  const waiting = both.nth(1);
  await expect(waiting.getByText("Waiting", { exact: true })).toBeVisible();
  await expect(waiting.getByRole("cell", { name: "closed while it waits for its pilot" })).toHaveCount(6);
  const left = both.nth(2);
  await expect(left.getByText("Active", { exact: true })).toHaveCount(0);
  await expect(left.getByRole("cell", { name: "debriefed" })).toBeVisible();
  await expect(left.getByRole("cell", { name: "closed while active" })).toHaveCount(0);
  await expect(left.getByRole("cell")).toHaveCount(9);
  await expect(left.getByRole("img", { name: /map in small/ })).toBeVisible();
  await scan(reader);

  await left.getByRole("link").click();
  // #203
  await expect(reader.getByRole("navigation", { name: "The flight's views" })).toBeVisible();
  const flight = new URL(reader.url()).pathname;
  const analysis = reader.getByRole("region", { name: "The analysis" });
  await expect(async () => {
    await reader.goto(backOffice(flight));
    await expect(analysis.getByText("Only the Evaluator found it in turn 1.", { exact: false })).toBeVisible({
      timeout: 1_000,
    });
  }).toPass({ timeout: WITHIN });
  await expect(analysis.getByRole("heading", { name: "The whole flight" })).toBeVisible();
  const entry = analysis.getByRole("link", { name: "The pilot spoke." });
  await expect(entry).toHaveAttribute("aria-expanded", "false");
  await scan(reader);
  await entry.click();
  await expect(reader).toHaveURL(/entry=/);
  await expect(analysis.getByRole("region", { name: "Evidence", exact: true })).toContainText("the pilot, turn 1");
  const beside = reader.getByRole("region", { name: "The conversation" });
  const passage = beside.getByRole("link", { name: "What changed in the last two y" });
  await expect(passage).toBeInViewport();
  await reader.reload();
  await expect(entry).toHaveAttribute("aria-expanded", "true");
  await scan(reader);
  await entry.click();
  await expect(entry).toHaveAttribute("aria-expanded", "false");
  await passage.click();
  await expect(entry).toHaveAttribute("aria-expanded", "true");

  // #204
  await reader.goto(backOffice(flight));
  await expect(analysis.getByRole("heading", { name: "Single turns" })).toBeVisible();
  const singleTurn = /^Turn \d+\./;
  await expect(analysis.getByRole("link", { name: singleTurn, expanded: false })).toHaveCount(4);
  await expect(analysis.getByRole("link", { name: singleTurn, expanded: true })).toHaveCount(0);
  const missed = analysis.getByRole("link", { name: "Turn 1. Help not declared, found only by the Evaluator" });
  await missed.click();
  await expect(missed).toHaveAttribute("aria-expanded", "true");
  await expect(analysis.getByRole("region", { name: "The Evaluator, in this turn" })).toContainText(REPORT_MARKER);
  await expect(analysis.getByRole("region", { name: "The Runtime, in this turn" })).toContainText("None.");
  await expect(beside.getByRole("link", { name: FIRST_TURN.slice(0, 30) })).toBeInViewport();
  await scan(reader);

  // #202, *The view*
  const late = analysis.getByRole("link", { name: "Turn 2. Fact given" }).first();
  const lateAddress = new URL((await late.getAttribute("href")) ?? "", reader.url()).toString();
  const lateQuote = beside.getByRole("link", { name: SECOND_TURN.slice(0, 30) });
  const scrolled = () => reader.evaluate(() => window.scrollY);
  const desktop = { width: 1280, height: 720 };
  await reader.goto(lateAddress);
  await expect(late).toHaveAttribute("aria-expanded", "true");
  await expect(lateQuote).toBeInViewport({ ratio: 1 });
  expect(await scrolled()).toBe(0);
  await reader.setViewportSize({ width: desktop.width, height: 450 });
  await reader.goto(lateAddress);
  await expect(late).toHaveAttribute("aria-expanded", "true");
  await expect(lateQuote).toBeInViewport({ ratio: 1 });
  await reader.setViewportSize({ width: 390, height: desktop.height });
  await reader.goto(lateAddress);
  await expect(late).toHaveAttribute("aria-expanded", "true");
  await expect(lateQuote).not.toBeInViewport();
  expect(await scrolled()).toBe(0);
  await analysis.getByRole("region", { name: "The Runtime's words" }).getByRole("link").click();
  await expect(lateQuote).toBeInViewport({ ratio: 1 });
  await reader.setViewportSize(desktop);
  await reader.goto(backOffice(flight));

  // #206
  await expect(analysis.getByRole("form")).toHaveCount(0);
  // #205
  await analysis.getByRole("link", { name: "Turn 1. Fact given" }).click();
  await expect(analysis.getByText("The reason the Session Analyzer gave")).toBeVisible();
  await expect(analysis.getByText("The pilot had asked for it.")).toBeVisible();
  // #206
  await entry.click();
  await expect(entry).toHaveAttribute("aria-expanded", "true");
  const entryNotes = analysis.getByRole("region", { name: "Notes on this entry" });
  const entryNoteForm = entryNotes.getByRole("form", { name: "Write a note on this entry" });
  await entryNoteForm.getByLabel("Who writes it").fill("Roi");
  await entryNoteForm.getByLabel("The note").fill(ENTRY_NOTE_TEXT);
  await entryNoteForm.getByRole("button", { name: "Write the note" }).click();
  await expect(entryNotes.getByRole("listitem")).toContainText(ENTRY_NOTE_TEXT);
  await expect(reader.getByRole("status").filter({ hasText: "Note 1 is written." })).toBeVisible();
  await expect(entryNotes).toBeInViewport();
  await reader.reload();
  await expect(entryNotes.getByRole("listitem")).toContainText(ENTRY_NOTE_TEXT);
  await scan(reader);
  await entry.click();
  await expect(entry).toHaveAttribute("aria-expanded", "false");
  await expect(entry).toContainText("1 note");
  const flightNotes = reader.getByRole("region", { name: "Notes", exact: true });
  await expect(flightNotes).toContainText(ENTRY_NOTE_TEXT);
  await flightNotes.getByRole("link", { name: "on the observation “The pilot spoke.”" }).click();
  await expect(entry).toHaveAttribute("aria-expanded", "true");
  await expect(entry).toBeInViewport();
  await reader.goto(backOffice("/notes"));
  const listedNote = reader.getByRole("listitem").filter({ hasText: ENTRY_NOTE_TEXT });
  await listedNote.getByRole("link", { name: "on the observation “The pilot spoke.”" }).click();
  await expect(reader).toHaveURL(new RegExp(`${flight}.*entry=`));
  await expect(entry).toHaveAttribute("aria-expanded", "true");
  await expect(entry).toBeInViewport();
  await expect(entryNotes.getByRole("listitem")).toContainText(ENTRY_NOTE_TEXT);
  await reader.getByRole("link", { name: "The map" }).click();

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
  for (const label of ["Package 1: flown", "turn 1", "turn 2"])
    await expect(map.getByText(label, { exact: true })).toBeVisible();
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
  await expect(detail.getByRole("region", { name: "The words the pilot saw" })).toContainText(FIRST_TURN.slice(0, 60));
  await expect(detail.getByRole("region", { name: "Its assembled context" })).toBeVisible();
  await scan(reader);

  // #180
  const views = reader.getByRole("navigation", { name: "The flight's views" });
  await views.getByRole("link", { name: "The conversation" }).click();
  await expect(reader).toHaveURL(/view=conversation/);
  const conversation = reader.getByRole("region", { name: "The conversation" });
  const clientTurn = conversation.getByRole("article", { name: /, the client, turn 1$/ });
  await expect(clientTurn).toHaveAttribute("aria-current", "true");
  await expect(clientTurn).toContainText(FIRST_TURN.slice(0, 60));
  await expect(conversation.getByRole("article", { name: "The scene, as the pilot read it" })).toBeVisible();
  const stepPanel = reader.getByRole("complementary", { name: "The step panel" });
  await expect(stepPanel.getByRole("heading", { name: /Runtime, turn 1/ })).toBeVisible();
  await expect(conversation.getByRole("region", { name: "How the conversation ended" })).toContainText(
    "A debrief came",
  );
  const analyzed = conversation.getByRole("group").filter({ hasText: "The session analysis" });
  await analyzed.getByText("The session analysis", { exact: true }).click();
  await expect(analyzed.getByRole("link", { name: "The analysis" })).toHaveAttribute("href", /view=analysis/);
  await scan(reader);

  const reply = conversation.getByRole("article", { name: /, the pilot, turn 1$/ });
  await reply.getByRole("link").first().click();
  await expect(reply).toHaveAttribute("aria-current", "true");
  await expect(clientTurn).not.toHaveAttribute("aria-current", "true");
  await expect(stepPanel.getByRole("heading", { name: /Pilot, reply 1/ })).toBeVisible();
  await views.getByRole("link", { name: "The map" }).click();
  await expect(reader).not.toHaveURL(/view=conversation/);
  await expect(map.getByRole("button", { name: "The pilot replied to turn 1." })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    reader.getByRole("region", { name: "The step" }).getByRole("heading", { name: /Pilot, reply 1/ }),
  ).toBeVisible();

  // #181
  const noteForm = reader.getByRole("form", { name: "Write a note on this step" });
  await noteForm.getByLabel("Who writes it").fill("Roi");
  await noteForm.getByLabel("The note").fill(NOTE_TEXT);
  await noteForm.getByRole("button", { name: "Write the note" }).click();
  await expect(reader.getByRole("status").filter({ hasText: "Note 2 is written." })).toBeVisible();
  await reader.reload();
  const notes = reader.getByRole("region", { name: "Notes", exact: true });
  await expect(notes).toContainText(NOTE_TEXT);
  await expect(notes.getByRole("link", { name: /^on step \d+$/ })).toBeVisible();
  await expect(map.getByRole("button", { name: "The pilot replied to turn 1. (1 note)" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const noted = reader.getByRole("region", { name: "The step" }).getByRole("region", { name: "Notes on this step" });
  await expect(noted).toContainText(NOTE_TEXT);
  await expect(noted.getByLabel("Who writes it")).toHaveValue("Roi");
  await scan(reader);
  await views.getByRole("link", { name: "The conversation" }).click();
  await expect(reply.getByRole("list", { name: "Marks" })).toContainText(NOTE_TEXT);
  await reader.goto(backOffice("/notes"));
  await expect(reader.getByRole("listitem").filter({ hasText: NOTE_TEXT })).toContainText("by Roi");
  await scan(reader);
});

test("a Hebrew flight's recorded turns read right to left in the conversation, and beside an analysis that reads left to right (#180, #203; IF-32, IF-38)", async ({
  page,
  request,
  context,
}) => {
  test.slow();
  const { words } = FLIGHT_LANGUAGES["hebrew-feminine"];
  await setPassword(request, SIXTH_PILOT);
  await signIn(page, SIXTH_PILOT);
  await page.getByRole("radio", { name: words["language.hebrew"] }).check();
  await page.getByRole("radio", { name: words["language.feminine"] }).check();
  await page.getByRole("button", { name: words["entry.start"] }).click();
  await expect(page).toHaveURL("/flight");
  const send = page.getByRole("button", { name: words["chat.send"] });
  await page.getByRole("textbox", { name: words["chat.message"] }).fill("מה השתנה בשנתיים האחרונות?");
  await expect(send).toBeEnabled({ timeout: WITHIN });
  await send.click();
  await expect(page.getByText(SECOND_TURN.slice(-30))).toBeVisible({ timeout: WITHIN });
  await expect(page.getByRole("status")).toHaveCount(0, { timeout: WITHIN });

  const reader = await context.newPage();
  await reader.goto(backOffice());
  await reader.getByLabel("Pilot").selectOption(pilotIdOf(SIXTH_PILOT));
  await reader.getByRole("button", { name: "Show" }).click();
  await expect(reader).toHaveURL(/pilot=/);
  await reader.getByRole("row").nth(1).getByRole("link").click();
  await reader.getByRole("button", { name: "Open anyway" }).click();
  await reader
    .getByRole("navigation", { name: "The flight's views" })
    .getByRole("link", { name: "The conversation" })
    .click();
  const conversation = reader.getByRole("region", { name: "The conversation" });
  const direction = (text: string) =>
    conversation.getByText(text).evaluate((element) => getComputedStyle(element).direction);
  expect(await direction(FIRST_TURN.slice(0, 40))).toBe("rtl");
  expect(await direction("מה השתנה בשנתיים האחרונות?")).toBe("rtl");
  await expect(conversation.getByRole("region", { name: "How the conversation ended" })).toContainText("still open");
  await scan(reader);

  // #203
  await page.getByRole("button", { name: words["chat.end-flight"] }).click();
  await page.getByRole("dialog").getByRole("button", { name: words["chat.end-flight"] }).click();
  const flight = `${new URL(reader.url()).pathname}?open-anyway=yes`;
  const analysis = reader.getByRole("region", { name: "The analysis" });
  await expect(async () => {
    await reader.goto(backOffice(flight));
    await expect(analysis.getByRole("heading", { name: "The whole flight" })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: WITHIN });
  const entry = analysis.getByRole("link", { name: "The pilot spoke." });
  await entry.click();
  const quote = analysis.getByRole("region", { name: "Evidence", exact: true }).getByText("מה השתנה", { exact: false });
  await expect(quote).toBeVisible();
  const directionOf = (element: Locator) => element.evaluate((e) => getComputedStyle(e).direction);
  expect(await directionOf(quote)).toBe("rtl");
  expect(await directionOf(entry)).toBe("ltr");
  await analysis.getByRole("link", { name: "Turn 1. Fact given" }).click();
  const reason = analysis.getByText("The pilot had asked for it.");
  await expect(reason).toContainText("מה השתנה");
  expect(await directionOf(reason)).toBe("ltr");
  expect(await direction("מה השתנה בשנתיים האחרונות?")).toBe("rtl");
  expect(await direction(FIRST_TURN.slice(0, 40))).toBe("rtl");
  await scan(reader);
});
