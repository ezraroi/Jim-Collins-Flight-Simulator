import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { FLIGHT_LANGUAGES } from "../src/authored/flight-languages";
import {
  AIM_MEANING_WORDS,
  AIM_WORDS,
  ENGLISH_PILOT_OPTION_WORDS,
  ENGLISH_WORDS,
} from "../src/authored/interface-words";
import { collinsPlainHeading, collinsPlainText } from "../src/mechanics/collins-markdown";
import {
  clientOnScreen,
  AFTER_END,
  DECIDING,
  PREPARATION,
  activeFlight,
  flightBundle,
  flownPackage,
  holdsStillWhenAsked,
  pulsingIn,
  returnWritesNothing,
  scan,
} from "./flight-record";
import { refusePackagesFor, releaseAll, whileHeld } from "./fake-model";
import { SECOND_PILOT, setPassword, signIn } from "./sign-in";

const at = (value: unknown, ...path: string[]): string => {
  const found = path.reduce<unknown>(
    (v, key) => (typeof v === "object" && v !== null ? Reflect.get(v, key) : undefined),
    value,
  );
  return typeof found === "string" ? found : JSON.stringify(found);
};

const PREPARED_WITHIN = 30_000;

const TURNS: unknown = JSON.parse(readFileSync("src/mechanics/fixtures/flight-01-turns.json", "utf8"));
const messageOf = (k: number) => {
  const turns: unknown = Reflect.get(Object(TURNS), "turns");
  const turn: unknown = Array.isArray(turns) ? turns[k - 1] : undefined;
  const message: unknown = Reflect.get(Object(turn), "message");
  return typeof message === "string" ? message : "";
};
const firstLine = (k: number) => messageOf(k).split("\n")[0] ?? "";
const MOVE_MARKER = "PLANTED-MOVE-MARKER";
const TURN_WITHIN = 20_000;
const DEBRIEF_FIRST_LAYER = "You asked before you advised.";
const REPORT_MARKER = "PLANTED-REPORT-MARKER";
const DEBRIEF_WITHIN = 30_000;
const CONSOLIDATION_MEANING = "What Collins means by the concept, briefly.";
const REFUSED_CONSOLIDATION = "PLANTED-CONSOLIDATION-REFUSAL";
const REFUSED_AGAIN = "PLANTED-CONSOLIDATION-REFUSAL-AGAIN";
const CONSOLIDATION_STATEMENT = "Your question reads as close to the concept's mechanism.";
const TALK_TEXT = "Tell me which part of the judgment you read differently.";
const DECISION_REASON = "Your reading and mine are both kept.";
const DECISION_MARKER = "PLANTED-DECISION-MARKER";
const TALK_ENDING_TEXT = "Both readings stand on the same words. A decision follows.";
const ENDED_TALK = "PLANTED-TALK-ENDING";
const REFUSED_DECISION = "PLANTED-DECISION-REFUSAL";
const DISPUTE_OPTION_WORDS = {
  factual: ENGLISH_PILOT_OPTION_WORDS.factual,
  collins: ENGLISH_PILOT_OPTION_WORDS.collins,
  judgment: ENGLISH_PILOT_OPTION_WORDS.judgment,
  criterion: ENGLISH_PILOT_OPTION_WORDS.criterion,
};

const entryOf = (bundle: ReturnType<typeof flightBundle>, nodeId: string) => {
  const found = bundle.entries.find((e) => e.nodeId === nodeId);
  if (found === undefined) throw new Error(`the flight's bundle holds no entry for ${nodeId}`);
  return found;
};

// IF-34
async function headingsShowTheirLevels(
  group: Locator,
  sections: ReturnType<typeof flightBundle>["entries"][number]["sections"],
) {
  const paragraphs = await group.getByRole("paragraph").evaluateAll((elements) =>
    elements.map((element) => {
      const { top, bottom } = element.getBoundingClientRect();
      return { text: element.textContent.trim(), size: parseFloat(getComputedStyle(element).fontSize), top, bottom };
    }),
  );
  let from = 0;
  const headings = sections.flatMap(({ heading, level, text }) => {
    if (heading === null) return [];
    const found = paragraphs.findIndex((p, i) => i >= from && p.text === collinsPlainHeading(heading).trim());
    const shown = paragraphs[found];
    if (shown === undefined) throw new Error(`the opened text shows no heading "${heading}"`);
    from = found + 1;
    return [{ ...shown, level, empty: text === "" }];
  });
  const mainLevel = Math.min(...headings.map((h) => h.level));
  const sizes = (main: boolean) => new Set(headings.filter((h) => (h.level === mainLevel) === main).map((h) => h.size));
  const [mainSize, ...moreSizes] = sizes(true);
  expect(moreSizes).toEqual([]);
  for (const size of sizes(false)) expect(size).toBeLessThan(mainSize ?? 0);
  headings.forEach((heading, i) => {
    const next = headings[i + 1];
    if (heading.empty && next !== undefined) expect(next.top - heading.bottom).toBeLessThan(heading.size);
  });
}

const DOTS = 3;

// IF-34
const darkCard = (panel: Locator) => panel.getByRole("region", { name: ENGLISH_WORDS["consolidation.title"] });
const inOrder = async (panel: Locator, shown: string[]) => {
  let from = 0;
  const text = await panel.innerText();
  for (const part of shown) {
    const at = text.indexOf(part, from);
    expect(at, `"${part}" follows in ${shown.join(" / ")}`).toBeGreaterThanOrEqual(0);
    from = at + part.length;
  }
};
const placeOf = async (card: Locator) => {
  const box = await card.boundingBox();
  return box === null ? null : { x: box.x, y: box.y, width: box.width };
};
const colourOf = (element: Locator) => element.evaluate((e) => getComputedStyle(e).backgroundColor);
const largestText = (panel: Locator) =>
  panel.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const shown: { text: string; size: number }[] = [];
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? "";
      if (text !== "" && node.parentElement?.checkVisibility() === true)
        shown.push({ text, size: parseFloat(getComputedStyle(node.parentElement).fontSize) });
    }
    const largest = Math.max(...shown.map((s) => s.size));
    return shown.filter((s) => s.size === largest).map((s) => s.text);
  });

const written = (step: string, outcome?: string) =>
  activeFlight(SECOND_PILOT).filter((e) => e.step === step && (outcome === undefined || e.outcome === outcome)).length;

test.describe("the whole pilot path, leaving and returning at each screen", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async ({ request }) => {
    await setPassword(request, SECOND_PILOT);
  });

  test.afterEach(async () => {
    await releaseAll();
  });

  test("entry.start shows the waiting screen, then the opening card, which a return finds where it stood, and the entry then offers only that flight (IF-01, IF-04, IF-05, IF-07, IF-29)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(page.getByRole("button")).toHaveText([ENGLISH_WORDS["entry.start"]]);
      await expect(page.getByText(ENGLISH_WORDS["entry.preparation"])).toBeVisible();
    });
    await whileHeld("package designer", async () => {
      await page.getByRole("button", { name: ENGLISH_WORDS["entry.start"] }).click();
      await expect(page).toHaveURL("/flight");
      const waiting = page.getByRole("status");
      await expect(waiting).toHaveText(ENGLISH_WORDS["wait.preparing"]);
      await returnWritesNothing(
        SECOND_PILOT,
        async () => {
          await page.reload();
          await expect(waiting).toHaveText(ENGLISH_WORDS["wait.preparing"]);
        },
        PREPARATION,
      );
      await expect(page.getByText(ENGLISH_WORDS["wait.how-long"])).toBeVisible();
      expect(await pulsingIn(page.getByRole("main"))).toBe(DOTS);
      await holdsStillWhenAsked(page, page.getByRole("main"));
      await expect(page.getByRole("progressbar")).toHaveCount(0);
      await expect(page.getByRole("button")).toHaveCount(0);
      await scan(page);
    });

    const card = page.getByRole("article");
    await expect(card.getByText(ENGLISH_WORDS["card.simulated"])).toBeVisible({ timeout: PREPARED_WITHIN });
    const flown = flownPackage(SECOND_PILOT);
    await expect(card.getByText(at(flown, "initialScene"))).toBeVisible();
    await expect(card.getByRole("term")).toHaveText([
      ENGLISH_WORDS["card.your-role"],
      ENGLISH_WORDS["card.client"],
      ENGLISH_WORDS["card.requested"],
    ]);
    await expect(card.getByRole("definition")).toHaveText([
      at(flown, "pilotRole"),
      clientOnScreen(SECOND_PILOT),
      at(flown, "requestedResponse", "request"),
    ]);
    await expect(card.getByText(ENGLISH_WORDS["card.step-in"])).toBeVisible();
    for (const barred of [
      at(flown, "scenarioWorld", "simulatedClient", "permissibleBehavior"),
      at(flown, "strategicStructure", "intended"),
      at(flown, "consequentialTension"),
      at(flown, "organization", "industry"),
    ])
      await expect(page.getByText(barred, { exact: false })).toHaveCount(0);
    await scan(page);

    const firstTurn = page.getByRole("log").getByText(firstLine(1).slice(0, 40));
    await expect(firstTurn).toBeVisible({ timeout: TURN_WITHIN });
    await expect.poll(() => written("runtime", "delivered"), { timeout: TURN_WITHIN }).toBe(1);
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(card.getByText(at(flown, "initialScene"))).toBeVisible();
      await expect(firstTurn).toHaveCount(1);
    });
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.goto("/");
      await expect(page.getByRole("button")).toHaveText([ENGLISH_WORDS["entry.continue"]]);
      await expect(page.getByText(ENGLISH_WORDS["entry.preparation"])).toHaveCount(0);
      await page.getByRole("button", { name: ENGLISH_WORDS["entry.continue"] }).click();
      await expect(card.getByText(ENGLISH_WORDS["card.simulated"])).toBeVisible();
      await expect(firstTurn).toHaveCount(1);
    });
    expect(written("scene shown")).toBe(1);
  });

  test("the client speaks first, after the card, under its name; the pilot sends on their turn, and the reply comes with nothing of its Move on the page; a return keeps every turn once and no unsent draft (IF-09, IF-10, IF-29, RC-02)", async ({
    page,
  }) => {
    const bodies: Promise<string>[] = [];
    page.on("response", (response) => {
      if (new URL(response.url()).pathname.startsWith("/flight")) bodies.push(response.text().catch(() => ""));
    });
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const log = page.getByRole("log");
    await expect(log.getByText(firstLine(1).slice(0, 40))).toBeVisible({ timeout: TURN_WITHIN });
    await expect(log.getByRole("heading").first()).toHaveText(clientOnScreen(SECOND_PILOT));
    const send = page.getByRole("button", { name: ENGLISH_WORDS["chat.send"] });
    const box = page.getByRole("textbox", { name: ENGLISH_WORDS["chat.message"] });
    await expect(send).toBeDisabled();
    await box.fill("What changed in the last two years?");
    await expect(send).toBeEnabled({ timeout: TURN_WITHIN });
    await whileHeld("runtime", async () => {
      await send.click();
      await expect(log.getByText("What changed in the last two years?")).toBeVisible();
      await expect(page.getByRole("status")).toHaveText(ENGLISH_WORDS["chat.in-progress"]);
    });
    const lastWords = log.getByText(messageOf(2).split("\n").at(-1)?.slice(-30) ?? "");
    await expect(lastWords).toBeVisible({ timeout: TURN_WITHIN });
    await expect(page.getByRole("status")).toHaveCount(0);
    await scan(page);

    await expect.poll(() => written("runtime", "delivered"), { timeout: TURN_WITHIN }).toBe(2);
    await box.fill("A draft never sent");
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(log.getByText("What changed in the last two years?")).toHaveCount(1);
      await expect(log.getByText(firstLine(2).slice(0, 40))).toHaveCount(1);
      await expect(box).toHaveValue("");
    });
    expect(await page.content()).not.toContain(MOVE_MARKER);
    for (const body of await Promise.all(bodies)) expect(body).not.toContain(MOVE_MARKER);
  });

  test("End flight is there at all times and asks first; a return closes the dialog and writes nothing; keep-going changes nothing; ending after a delivered turn removes the message box and marks the end with the divider, the conversation staying read-only and nothing launching; the panel opens on the consolidation, and a return while it is written finds it waiting (IF-14, IF-15, IF-33, IF-29)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const log = page.getByRole("log");
    const box = page.getByRole("textbox", { name: ENGLISH_WORDS["chat.message"] });
    const send = page.getByRole("button", { name: ENGLISH_WORDS["chat.send"] });
    const endFlight = page.getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] });
    const dialog = page.getByRole("dialog");
    await expect(log.getByText(firstLine(2).slice(0, 40))).toBeVisible({ timeout: TURN_WITHIN });

    await endFlight.click();
    await expect(dialog.getByText(ENGLISH_WORDS["end.confirm"])).toBeVisible();
    await scan(page);
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(log.getByText(firstLine(2).slice(0, 40))).toHaveCount(1);
      await expect(box).toBeVisible();
      await expect(dialog).toHaveCount(0);
    });
    await endFlight.click();
    await dialog.getByRole("button", { name: ENGLISH_WORDS["end.keep-going"] }).click();
    await expect(dialog).toHaveCount(0);
    await expect(box).toBeVisible();

    await box.fill("Go on.");
    await expect(send).toBeEnabled();
    await whileHeld("runtime", async () => {
      await send.click();
      await expect(page.getByRole("status")).toHaveText(ENGLISH_WORDS["chat.in-progress"]);
      await expect(endFlight).toBeEnabled();
    });
    await expect(log.getByText(firstLine(3).slice(0, 40))).toBeVisible({ timeout: TURN_WITHIN });
    await expect.poll(() => written("runtime", "delivered"), { timeout: TURN_WITHIN }).toBe(3);

    const divider = page.getByRole("separator", { name: ENGLISH_WORDS["end.divider"] });
    const panel = page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
    let place: Awaited<ReturnType<typeof placeOf>> = null;
    await whileHeld("consolidator", async () => {
      await endFlight.click();
      await dialog.getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] }).click();
      await expect(divider).toBeVisible();
      await expect(box).toHaveCount(0);
      await expect(endFlight).toHaveCount(0);
      await expect(log.getByText("Go on.")).toBeVisible();
      const writing = panel.getByRole("status");
      await expect(panel.getByRole("heading", { name: ENGLISH_WORDS["consolidation.title"] })).toBeVisible();
      await expect(writing).toHaveText(ENGLISH_WORDS["consolidation.writing"]);
      await expect(panel.getByRole("button")).toHaveCount(0);
      await returnWritesNothing(
        SECOND_PILOT,
        async () => {
          await page.reload();
          await expect(writing).toHaveText(ENGLISH_WORDS["consolidation.writing"]);
          await expect(divider).toBeAttached();
          await expect(log.getByText(firstLine(3).slice(0, 40))).toBeAttached();
          await expect(page.getByRole("textbox")).toHaveCount(0);
          await expect(page.getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] })).toHaveCount(0);
          await expect(page.getByRole("button", { name: ENGLISH_WORDS["chat.send"] })).toHaveCount(0);
        },
        AFTER_END,
      );
      const inDarkCard = await pulsingIn(darkCard(panel));
      expect(inDarkCard).toBeGreaterThan(0);
      expect(await pulsingIn(panel)).toBeGreaterThan(inDarkCard + DOTS);
      await holdsStillWhenAsked(page, panel);
      await scan(page);
      place = await placeOf(darkCard(panel));
    });
    await expect(panel.getByText(CONSOLIDATION_MEANING)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    expect(place).not.toBeNull();
    expect(await placeOf(darkCard(panel))).toEqual(place);
    expect(await pulsingIn(panel)).toBe(0);
    await scan(page);
  });

  test("the consolidation shows the Consolidation and nothing else, with one control and no grade, option or text box; a return before moving on finds it; to-debrief shows the debrief, records consolidation closed once, and only then debrief shown; back shows the consolidation again and writes nothing; a return after moving on finds the debrief (IF-15, IF-33 to IF-35, IF-37, IF-16, IF-29; CO-12; §1.1)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const panel = page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
    await expect(panel.getByText(CONSOLIDATION_MEANING)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    const bundle = flightBundle(SECOND_PILOT);
    const drawn = bundle.entries.find((e) => e.nodeId === bundle.drawnConceptId);
    await expect(panel.getByRole("heading", { name: ENGLISH_WORDS["consolidation.title"] })).toBeVisible();
    const named = (name: string) =>
      panel.getByRole("group", { name, exact: true }).getByText(name, { exact: true }).first();
    await expect(named(drawn?.nodeName ?? "the drawn concept's name")).toBeVisible();
    await expect(
      darkCard(panel)
        .getByText(drawn?.nodeName ?? "the drawn concept's name")
        .first(),
    ).toBeVisible();
    await expect(darkCard(panel).getByText(CONSOLIDATION_MEANING)).toBeVisible();
    await expect(darkCard(panel).getByText(CONSOLIDATION_STATEMENT)).toHaveCount(0);
    expect(await largestText(panel)).toEqual([drawn?.nodeName]);
    expect(await colourOf(darkCard(panel))).toBe(await colourOf(page.getByRole("article")));
    await expect(panel.getByText(CONSOLIDATION_STATEMENT)).toBeVisible();
    await expect(panel.getByText("What changed in the last two y")).toBeVisible();
    await expect(panel.getByRole("button")).toHaveText([ENGLISH_WORDS["consolidation.to-debrief"]]);
    await expect(panel.getByRole("textbox")).toHaveCount(0);
    await expect(panel.getByRole("radio")).toHaveCount(0);
    await expect(panel.getByRole("checkbox")).toHaveCount(0);
    await expect(panel.getByRole("img")).toHaveCount(0);
    await expect(panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"] })).toHaveCount(0);
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toHaveCount(0);
    const text = await panel.innerText();
    expect(text).not.toContain("§");
    expect(text).not.toMatch(/\b(followed|passed by)\b/);
    expect(text).not.toMatch(/\.(md|ts|json)\b/);
    const content = await page.content();
    expect(content).not.toContain(bundle.drawnConceptId);
    expect(content).not.toContain(bundle.id);
    expect(written("consolidator", "accepted")).toBe(1);
    await scan(page);

    const caseId = at(flownPackage(SECOND_PILOT), "sceneSource", "modelledOn", "0");
    const concept = entryOf(bundle, bundle.drawnConceptId);
    const modelledOn = entryOf(bundle, caseId);
    await expect(named(modelledOn.nodeName)).toBeVisible();
    const flat = (text: string) => text.replace(/\s+/g, " ").trim();
    const closed = await panel.innerText();
    expect(closed).not.toContain(ENGLISH_WORDS["collins-text.note"]);
    const url = page.url();
    await returnWritesNothing(SECOND_PILOT, async () => {
      for (const entry of [concept, modelledOn]) {
        await named(entry.nodeName).click();
        const group = panel.getByRole("group", { name: entry.nodeName, exact: true });
        const opened = flat(await group.innerText());
        let from = 0;
        for (const section of entry.sections) {
          const shown = [collinsPlainHeading(section.heading ?? ""), flat(collinsPlainText(section.text)).slice(0, 60)];
          for (const part of shown) {
            const found = opened.indexOf(part, from);
            expect(found, `${entry.nodeName}: "${part}" in its place`).toBeGreaterThanOrEqual(from);
            from = found + part.length;
          }
        }
        expect(opened.endsWith(ENGLISH_WORDS["collins-text.note"])).toBe(true);
        expect(opened.split(ENGLISH_WORDS["collins-text.note"])).toHaveLength(2);
        expect(opened).not.toMatch(/\]\(|<br|[\w-]+\.md\b/i);
        await headingsShowTheirLevels(group, entry.sections);
      }
      expect(page.url()).toBe(url);
    });
    const around = [concept, modelledOn]
      .flatMap((e) => e.sections.flatMap((s) => [flat(collinsPlainText(s.text)), collinsPlainHeading(s.heading ?? "")]))
      .filter((part) => part !== "")
      .sort((a, b) => b.length - a.length)
      .reduce((text, part) => text.split(part).join(" "), flat(await panel.innerText()));
    expect(around).not.toMatch(/bundle|evidence/i);
    await expect(panel.getByRole("button")).toHaveText([ENGLISH_WORDS["consolidation.to-debrief"]]);
    await scan(page);

    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(panel.getByText(CONSOLIDATION_MEANING)).toHaveCount(1);
      await expect(panel.getByRole("button")).toHaveText([ENGLISH_WORDS["consolidation.to-debrief"]]);
    });
    expect(written("debrief shown")).toBe(0);

    await panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.to-debrief"] }).click();
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await expect(panel.getByText(CONSOLIDATION_MEANING)).toHaveCount(0);
    expect(written("consolidation closed")).toBe(1);
    await expect.poll(() => written("debrief shown"), { timeout: DEBRIEF_WITHIN }).toBe(1);
    const steps = activeFlight(SECOND_PILOT).map((e) => e.step);
    expect(steps.indexOf("consolidation closed")).toBeLessThan(steps.indexOf("debrief shown"));

    await returnWritesNothing(SECOND_PILOT, async () => {
      await panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.back"] }).click();
      await expect(panel.getByText(CONSOLIDATION_MEANING)).toBeVisible();
      await expect(darkCard(panel).getByText(CONSOLIDATION_MEANING)).toBeVisible();
      await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeHidden();
      await expect(panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"] })).toHaveCount(0);
      await expect(panel.getByRole("button")).toHaveText([ENGLISH_WORDS["consolidation.to-debrief"]]);
      await scan(page);
      await panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.to-debrief"] }).click();
      await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible();
      await expect(panel.getByText(CONSOLIDATION_MEANING)).toHaveCount(0);
    });
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible();
      await expect(panel.getByText(CONSOLIDATION_MEANING)).toHaveCount(0);
    });
    expect(written("consolidation closed")).toBe(1);
    expect(written("debrief shown")).toBe(1);
    await scan(page);
  });

  test("the debrief opens over the read-only conversation and shows only the pilot view, in IF-18's order, the route ended by the one sentence that names its classification, the aim in its own word with its sentence, and nothing of the system's own material; a return by the entry finds it where it stood (IF-15 to IF-18, IF-29; IF-11; §1.1)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const panel = page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await expect
      .poll(() => written("debrief shown") + written("undeclared-help comparison"), { timeout: DEBRIEF_WITHIN })
      .toBe(2);
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.goto("/");
      await page.getByRole("button", { name: ENGLISH_WORDS["entry.continue"] }).click();
      await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toHaveCount(1);
    });
    const text = await panel.innerText();
    const at = (shown: string) => text.indexOf(shown);
    const order = [
      DEBRIEF_FIRST_LAYER,
      ENGLISH_WORDS["judgment.contestable"],
      "Your first question went to what changed.",
      "What changed in the last two",
      `The flight ended before a defensible move. ${ENGLISH_WORDS["classification.not-yet-arrived"]}`,
      ENGLISH_WORDS["debrief.judged-against"],
      ENGLISH_WORDS["debrief.aim"],
      ENGLISH_WORDS["debrief.evidence-of-arrival"],
      ENGLISH_WORDS["debrief.more-detail"],
      ENGLISH_WORDS["debrief.done"],
    ].map(at);
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const aims = Object.values(AIM_WORDS).map((id) => [ENGLISH_WORDS[id], ENGLISH_WORDS[AIM_MEANING_WORDS[id]]]);
    const aim = await panel.getByRole("definition").allInnerTexts();
    expect(aims).toContainEqual(aim.slice(0, 2));
    expect(text.split("This counts as")).toHaveLength(2);
    expect(text).not.toContain("§");
    expect(text).not.toMatch(/\b\d+\.\d+\b/);
    expect(text).not.toMatch(/\.(md|ts|json)\b/);
    expect(await page.content()).not.toContain(REPORT_MARKER);
    expect(text).not.toContain(ENGLISH_WORDS["debrief.attractive-failures"]);
    await panel.getByText(ENGLISH_WORDS["debrief.more-detail"]).click();
    await expect(panel.getByText("What the flight showed, at more length.")).toBeVisible();
    await scan(page);
  });

  test("talking about a judgment: the options, none picked, the Collins one only on a judgment that quotes the Collins material and under something missed, and a picked option a return does not keep; a double click on start opens one conversation, the Evaluator's turn streaming under its label; I'm done brings the decision's explanation and nothing else of it, a return finding each stage where it stood; the option used about that judgment is then disabled (IF-20, IF-21, IF-23 to IF-26, IF-29)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const panel = page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    expect((await panel.innerText()).toLowerCase()).not.toContain("dispute");
    const talks = panel.getByRole("button", { name: ENGLISH_WORDS["dispute.talk-about-this"] });
    await expect(talks).toHaveCount(4);
    await expect(panel.getByRole("button", { name: ENGLISH_WORDS["dispute.talk-about-missed"] })).toBeEnabled();

    const collins = panel.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS.collins });
    const criterion = panel.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS.criterion });
    const missed = panel.getByRole("button", { name: ENGLISH_WORDS["dispute.talk-about-missed"] });
    for (const [talk, offered] of [
      [talks.nth(1), 1],
      [missed, 1],
      [talks.nth(2), 0],
      [talks.nth(3), 0],
      [talks.first(), 0],
    ] as const) {
      await talk.click();
      await expect(talk).toHaveAttribute("aria-expanded", "true");
      await expect(criterion).toHaveCount(1);
      await expect(collins).toHaveCount(offered);
    }
    const options = Object.entries(DISPUTE_OPTION_WORDS)
      .filter(([option]) => option !== "collins")
      .map(([, words]) => panel.getByRole("button", { name: words }));
    for (const option of options) await expect(option).toHaveAttribute("aria-pressed", "false");
    const start = panel.getByRole("button", { name: ENGLISH_WORDS["dispute.start"] });
    const judgment = panel.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS.judgment });
    await expect(start).toBeDisabled();
    await judgment.click();
    await expect(start).toBeEnabled();
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible();
      await expect(start).toHaveCount(0);
    });
    await talks.first().click();
    await expect(judgment).toHaveAttribute("aria-pressed", "false");
    await judgment.click();
    await panel.getByLabel(ENGLISH_WORDS["optional-sentence"]).first().fill("It went to the mechanism.");
    await start.dblclick();

    await expect(panel.getByText(TALK_TEXT)).toBeVisible({ timeout: TURN_WITHIN });
    await expect(panel.getByRole("heading", { name: ENGLISH_WORDS["voice.evaluator"] })).toBeVisible();
    for (const talk of await talks.all()) await expect(talk).toBeDisabled();
    await expect.poll(() => written("dispute talk", "accepted"), { timeout: TURN_WITHIN }).toBe(1);
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(panel.getByText(TALK_TEXT)).toHaveCount(1);
      await expect(panel.getByText("It went to the mechanism.")).toHaveCount(1);
    });
    await scan(page);

    const ended = panel.getByText(ENGLISH_WORDS["dispute.ended-by-pilot"]);
    await expect(ended).toHaveCount(0);
    await whileHeld("dispute decision", async () => {
      await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.im-done"] }).click();
      const deciding = panel.getByText(ENGLISH_WORDS["dispute.deciding"]);
      await expect(deciding).toBeVisible();
      await inOrder(panel, [TALK_TEXT, ENGLISH_WORDS["dispute.ended-by-pilot"], ENGLISH_WORDS["dispute.deciding"]]);
      await returnWritesNothing(
        SECOND_PILOT,
        async () => {
          await page.reload();
          await expect(deciding).toBeVisible();
          await expect(ended).toHaveCount(1);
        },
        DECIDING,
      );
      expect(await pulsingIn(panel)).toBe(DOTS);
      await holdsStillWhenAsked(page, panel);
      await scan(page);
    });
    await expect(panel.getByText(DECISION_REASON)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await expect.poll(() => written("dispute decision", "accepted"), { timeout: DEBRIEF_WITHIN }).toBe(1);
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(panel.getByText(DECISION_REASON)).toHaveCount(1);
      await expect(panel.getByText(TALK_TEXT)).toHaveCount(1);
      await expect(ended).toHaveCount(1);
    });
    await inOrder(panel, [TALK_TEXT, ENGLISH_WORDS["dispute.ended-by-pilot"], DECISION_REASON]);
    await expect(panel.getByText(ENGLISH_WORDS["dispute.ended-by-evaluator"])).toHaveCount(0);
    await expect(panel.getByRole("group", { name: ENGLISH_WORDS["dispute.decision"] })).toBeVisible();
    const text = await panel.innerText();
    expect(text.toLowerCase()).not.toContain("dispute");
    expect(text).not.toContain("contested");
    expect(text).not.toContain("§");
    expect(text).not.toMatch(/\.(md|ts|json)\b/);
    expect(await page.content()).not.toContain(DECISION_MARKER);
    await scan(page);

    await talks.first().click();
    await expect(judgment).toBeDisabled();
    await expect(panel.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS.criterion })).toBeEnabled();
  });

  test("talking about something the debrief missed: picking the Collins option offers a type-ahead over the copy's names, which matches what the pilot types; the thread opens there and stays there after a return; I'm done brings the decision (IF-20, IF-22, IF-24, IF-29)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const panel = page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    const talksSoFar = await panel.getByText(TALK_TEXT).count();
    const decisionsSoFar = await panel.getByText(DECISION_REASON).count();
    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.talk-about-missed"] }).click();
    const pick = panel.getByRole("textbox", { name: ENGLISH_WORDS["dispute.collins-pick"] });
    await expect(pick).toHaveCount(0);
    await panel.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS.collins }).click();
    await pick.fill("flywheel");
    const names = panel.getByRole("list", { name: ENGLISH_WORDS["dispute.collins-pick"] });
    await expect(names.getByRole("button", { name: "The Flywheel Effect" }).first()).toBeVisible();
    for (const name of await names.getByRole("button").allInnerTexts())
      expect(name.toLowerCase()).toContain("flywheel");
    await scan(page);
    await names.getByRole("button", { name: "The Flywheel Effect" }).first().click();
    await expect(pick).toHaveValue("The Flywheel Effect");
    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.start"] }).click();

    await expect(panel.getByText(TALK_TEXT)).toHaveCount(talksSoFar + 1, { timeout: TURN_WITHIN });
    await expect.poll(() => written("dispute talk", "accepted"), { timeout: TURN_WITHIN }).toBe(2);
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(panel.getByText(TALK_TEXT)).toHaveCount(talksSoFar + 1);
    });
    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.im-done"] }).click();
    await expect(panel.getByText(DECISION_REASON)).toHaveCount(decisionsSoFar + 1, { timeout: DEBRIEF_WITHIN });
    const text = await panel.innerText();
    expect(text).not.toMatch(/bafy|\.(md|ts|json)\b/);
  });

  test("a sentence about the flight that was not saved is not lost: after a refusal, a server failure and a network failure the screen shows failure.unexpected, keeps the sentence and lets the pilot try again, and the record holds nothing (IF-27, IF-31)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const panel = page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    const feedback = panel.getByRole("region", { name: ENGLISH_WORDS["feedback.prompt"] });
    const sentence = feedback.getByRole("textbox", { name: ENGLISH_WORDS["optional-sentence"] });
    const useful = feedback.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS.useful, exact: true });
    const url = "**/flight/debrief/feedback";
    await sentence.fill("Close to my week.");
    const failures: ((route: Route) => Promise<void>)[] = [
      (route) => route.fulfill({ status: 409 }),
      (route) => route.fulfill({ status: 500, json: { word: "failure.unexpected" } }),
      (route) => route.abort(),
    ];
    for (const fail of failures) {
      let asked = 0;
      await page.route(url, async (route) => {
        asked++;
        await fail(route);
      });
      await useful.click();
      await expect.poll(() => asked).toBe(1);
      await expect(feedback.getByRole("alert")).toHaveText(ENGLISH_WORDS["failure.unexpected"]);
      await expect(sentence).toHaveValue("Close to my week.");
      await expect(useful).toBeEnabled();
      await expect(feedback.getByText(ENGLISH_WORDS["feedback.acknowledgment"])).toHaveCount(0);
      await page.unroute(url);
    }
    await scan(page);
    expect(written("acknowledgment")).toBe(0);
  });

  test("an experience tap with its sentence is acknowledged by code, shown with the sentence saved, and not asked again, and a return finds it so; done records leaving and returns the pilot to the entry, which a return finds where it stood (IF-19, IF-27, IF-29)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.goto("/flight");
    const panel = page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    const feedback = panel.getByRole("region", { name: ENGLISH_WORDS["feedback.prompt"] });
    const useful = feedback.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS.useful, exact: true });
    await expect(feedback.getByRole("button")).toHaveText([
      ENGLISH_PILOT_OPTION_WORDS["too-heavy"],
      ENGLISH_PILOT_OPTION_WORDS["too-light"],
      ENGLISH_PILOT_OPTION_WORDS.useful,
      ENGLISH_PILOT_OPTION_WORDS["not-useful"],
    ]);
    await expect(feedback.getByText(ENGLISH_WORDS["feedback.acknowledgment"])).toHaveCount(0);
    await feedback.getByRole("textbox", { name: ENGLISH_WORDS["optional-sentence"] }).fill("Close to my week.");
    await useful.click();
    await expect(feedback.getByRole("status")).toHaveText(ENGLISH_WORDS["feedback.acknowledgment"]);
    await expect(feedback.getByRole("listitem")).toHaveText([
      `${ENGLISH_PILOT_OPTION_WORDS.useful}: Close to my week.`,
    ]);
    await expect(feedback.getByRole("textbox")).toHaveValue("");
    await expect(useful).toBeDisabled();
    await expect(
      feedback.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS["too-heavy"], exact: true }),
    ).toBeEnabled();
    await scan(page);

    await expect.poll(() => written("acknowledgment")).toBe(1);
    await expect.poll(() => written("dispute decision", "accepted"), { timeout: DEBRIEF_WITHIN }).toBe(2);
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible();
      await expect(feedback.getByRole("status")).toHaveText(ENGLISH_WORDS["feedback.acknowledgment"]);
      await expect(feedback.getByRole("listitem")).toHaveText([
        `${ENGLISH_PILOT_OPTION_WORDS.useful}: Close to my week.`,
      ]);
      await expect(useful).toBeDisabled();
    });
    await panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"] }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("button")).toHaveText([ENGLISH_WORDS["entry.start"]]);
    expect(written("debrief closed")).toBe(1);
    await returnWritesNothing(SECOND_PILOT, async () => {
      await page.reload();
      await expect(page.getByRole("button")).toHaveText([ENGLISH_WORDS["entry.start"]]);
      await page.goto("/flight");
      await expect(page).toHaveURL("/");
    });
  });

  test("once the next flight is ready the entry no longer says how long a preparation takes, but says it for another language; entry.start then opens that flight with no waiting screen and no model call for its package (IF-02, IF-05; #165)", async ({
    page,
  }) => {
    test.slow();
    await signIn(page, SECOND_PILOT);
    const { words } = FLIGHT_LANGUAGES["hebrew-feminine"];
    await expect
      .poll(
        async () => {
          await page.reload();
          await expect(page.getByRole("button")).toHaveText([ENGLISH_WORDS["entry.start"]]);
          return page.getByText(ENGLISH_WORDS["entry.preparation"]).count();
        },
        { timeout: PREPARED_WITHIN },
      )
      .toBe(0);
    await scan(page);
    await page.getByRole("radio", { name: words["language.hebrew"] }).check();
    await page.getByRole("radio", { name: words["language.feminine"] }).check();
    await expect(page.getByText(words["entry.preparation"])).toBeVisible();
    await page.getByRole("radio", { name: words["language.english"] }).check();
    await expect(page.getByText(ENGLISH_WORDS["entry.preparation"])).toHaveCount(0);
    await whileHeld("package designer", async () => {
      await page.getByRole("button", { name: ENGLISH_WORDS["entry.start"] }).click();
      await expect(page).toHaveURL("/flight");
      await expect(page.getByRole("article").getByText(ENGLISH_WORDS["card.simulated"])).toBeVisible();
    });
    expect(written("preparation chosen")).toBe(1);
    await expect.poll(() => written("runtime", "delivered"), { timeout: TURN_WITHIN }).toBe(1);
  });

  async function flownAndEnded(page: Page, message: string) {
    await signIn(page, SECOND_PILOT);
    await page.getByRole("button").first().click();
    await expect(page).toHaveURL("/flight");
    const log = page.getByRole("log");
    await expect(log.getByText(firstLine(1).slice(0, 40))).toBeVisible({ timeout: PREPARED_WITHIN + TURN_WITHIN });
    await page.getByRole("textbox", { name: ENGLISH_WORDS["chat.message"] }).fill(message);
    await page.getByRole("button", { name: ENGLISH_WORDS["chat.send"] }).click();
    await expect.poll(() => written("runtime", "delivered"), { timeout: TURN_WITHIN }).toBe(2);
    await page.getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] }).click();
    await page.getByRole("dialog").getByRole("button", { name: ENGLISH_WORDS["chat.end-flight"] }).click();
    return page.getByRole("region", { name: ENGLISH_WORDS["end.divider"] });
  }

  async function flownToAFailedConsolidation(page: Page, marker = REFUSED_CONSOLIDATION) {
    const panel = await flownAndEnded(page, `${marker} What changed?`);
    await expect(panel.getByRole("alert")).toHaveText(ENGLISH_WORDS["consolidation.failed"], {
      timeout: DEBRIEF_WITHIN,
    });
    expect(written("consolidator", "refused")).toBe(3);
    expect(written("consolidator", "accepted")).toBe(0);
    await expect(panel.getByRole("heading", { name: ENGLISH_WORDS["consolidation.title"] })).toBeVisible();
    await expect(panel.getByRole("button")).toHaveText([
      ENGLISH_WORDS["failure.try-again"],
      ENGLISH_WORDS["consolidation.to-debrief"],
    ]);
    await expect(panel.getByRole("status")).toHaveCount(0);
    await expect(panel.getByRole("textbox")).toHaveCount(0);
    return panel;
  }

  test("a consolidation that cannot be written shows consolidation.failed with try again and to-debrief, and no other control; a return finds it so; to-debrief reaches the debrief, recording consolidation closed and then debrief shown, and the debrief offers no way back to a consolidation (IF-36, IF-35, IF-16, IF-29)", async ({
    page,
  }) => {
    test.slow();
    const panel = await flownToAFailedConsolidation(page);
    await scan(page);
    await returnWritesNothing(
      SECOND_PILOT,
      async () => {
        await page.reload();
        await expect(panel.getByRole("alert")).toHaveText(ENGLISH_WORDS["consolidation.failed"]);
        await expect(panel.getByRole("button")).toHaveText([
          ENGLISH_WORDS["failure.try-again"],
          ENGLISH_WORDS["consolidation.to-debrief"],
        ]);
      },
      AFTER_END,
    );
    expect(written("consolidation closed")).toBe(0);

    await panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.to-debrief"] }).click();
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await expect(panel.getByText(ENGLISH_WORDS["consolidation.failed"])).toHaveCount(0);
    await expect(panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.back"] })).toHaveCount(0);
    expect(written("consolidation closed")).toBe(1);
    await expect.poll(() => written("debrief shown"), { timeout: DEBRIEF_WITHIN }).toBe(1);
    const steps = activeFlight(SECOND_PILOT).map((e) => e.step);
    expect(steps.indexOf("consolidation closed")).toBeLessThan(steps.indexOf("debrief shown"));
    expect(written("consolidator")).toBe(3);
    await scan(page);
    await panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"] }).click();
    await expect(page).toHaveURL("/");
  });

  test("a try again whose calls are refused again shows consolidation.failed with try again and to-debrief again, with no reload (IF-36, IF-29)", async ({
    page,
  }) => {
    test.slow();
    const panel = await flownToAFailedConsolidation(page, REFUSED_AGAIN);
    await whileHeld("consolidator", async () => {
      await panel.getByRole("button", { name: ENGLISH_WORDS["failure.try-again"] }).click();
      await expect(panel.getByRole("status")).toHaveText(ENGLISH_WORDS["consolidation.writing"]);
      await expect(panel.getByRole("button")).toHaveCount(0);
    });
    await expect.poll(() => written("consolidator", "refused"), { timeout: DEBRIEF_WITHIN }).toBe(6);
    await expect(panel.getByRole("alert")).toHaveText(ENGLISH_WORDS["consolidation.failed"], {
      timeout: DEBRIEF_WITHIN,
    });
    await expect(panel.getByRole("button")).toHaveText([
      ENGLISH_WORDS["failure.try-again"],
      ENGLISH_WORDS["consolidation.to-debrief"],
    ]);
    await expect(panel.getByRole("status")).toHaveCount(0);
    await panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.to-debrief"] }).click();
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"] }).click();
    await expect(page).toHaveURL("/");
  });

  test("try again on a consolidation that cannot be written writes no event, shows it being written again, and then the Consolidation, from a call at retry 3 (IF-36, IF-33)", async ({
    page,
  }) => {
    test.slow();
    const panel = await flownToAFailedConsolidation(page);
    await returnWritesNothing(
      SECOND_PILOT,
      async () => {
        await whileHeld("consolidator", async () => {
          await panel.getByRole("button", { name: ENGLISH_WORDS["failure.try-again"] }).click();
          await expect(panel.getByRole("status")).toHaveText(ENGLISH_WORDS["consolidation.writing"]);
          await expect(panel.getByRole("button")).toHaveCount(0);
        });
        await expect(panel.getByText(CONSOLIDATION_MEANING)).toBeVisible({ timeout: DEBRIEF_WITHIN });
      },
      AFTER_END,
    );
    const calls = activeFlight(SECOND_PILOT).filter((e) => e.step === "consolidator");
    expect(calls.map((e) => [e.retry, e.outcome])).toEqual([
      [0, "refused"],
      [1, "refused"],
      [2, "refused"],
      [3, "accepted"],
    ]);
    await scan(page);
    await expect(panel.getByRole("button")).toHaveText([ENGLISH_WORDS["consolidation.to-debrief"]]);
    await panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.to-debrief"] }).click();
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"] }).click();
    await expect(page).toHaveURL("/");
  });

  test("a decision whose calls are refused shows dispute.decision-failed with try again; a try again whose calls are refused again shows them again, with no reload; a conversation the Evaluator ends then says it has ended, and one the pilot ends with done that the pilot ended it; done still leaves (IF-25, IF-29, IF-19)", async ({
    page,
  }) => {
    test.slow();
    const panel = await flownAndEnded(page, "What changed?");
    await expect(panel.getByText(CONSOLIDATION_MEANING)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await panel.getByRole("button", { name: ENGLISH_WORDS["consolidation.to-debrief"] }).click();
    await expect(panel.getByText(DEBRIEF_FIRST_LAYER)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.talk-about-this"] }).first().click();
    await panel.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS.judgment }).click();
    await panel
      .getByLabel(ENGLISH_WORDS["optional-sentence"])
      .first()
      .fill(`${REFUSED_DECISION} It went to the mechanism.`);
    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.start"] }).click();
    await expect(panel.getByText(TALK_TEXT)).toBeVisible({ timeout: TURN_WITHIN });
    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.im-done"] }).click();

    const failed = panel.getByRole("alert");
    const tryAgain = failed.getByRole("button", { name: ENGLISH_WORDS["failure.try-again"] });
    await expect(failed.getByText(ENGLISH_WORDS["dispute.decision-failed"])).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await expect(tryAgain).toBeVisible();
    expect(written("dispute decision", "refused")).toBe(3);
    const endedByPilot = ENGLISH_WORDS["dispute.ended-by-pilot"];
    await inOrder(panel, [TALK_TEXT, endedByPilot, ENGLISH_WORDS["dispute.decision-failed"]]);
    await whileHeld("dispute decision", async () => {
      await tryAgain.click();
      await expect(panel.getByText(ENGLISH_WORDS["dispute.deciding"])).toBeVisible();
      await expect(tryAgain).toHaveCount(0);
      expect(await pulsingIn(panel)).toBe(DOTS);
    });
    await expect.poll(() => written("dispute decision", "refused"), { timeout: DEBRIEF_WITHIN }).toBe(6);
    await expect(failed.getByText(ENGLISH_WORDS["dispute.decision-failed"])).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await expect(tryAgain).toBeVisible();
    await expect(panel.getByText(ENGLISH_WORDS["dispute.deciding"])).toHaveCount(0);
    expect(written("dispute decision", "accepted")).toBe(0);
    await expect(panel.getByText(endedByPilot)).toHaveCount(1);

    const criterion = panel.getByRole("button", { name: ENGLISH_PILOT_OPTION_WORDS.criterion });
    const sentence = panel.getByLabel(ENGLISH_WORDS["optional-sentence"]).first();
    const endedByEvaluator = ENGLISH_WORDS["dispute.ended-by-evaluator"];
    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.talk-about-this"] }).nth(1).click();
    await criterion.click();
    await sentence.fill(ENDED_TALK);
    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.start"] }).click();
    await expect(panel.getByText(DECISION_REASON)).toBeVisible({ timeout: DEBRIEF_WITHIN });
    await inOrder(panel, [TALK_ENDING_TEXT, endedByEvaluator, DECISION_REASON]);
    await expect(panel.getByText(endedByEvaluator)).toHaveCount(1);
    await expect(panel.getByText(endedByPilot)).toHaveCount(1);

    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.talk-about-missed"] }).click();
    await criterion.click();
    await panel.getByRole("button", { name: ENGLISH_WORDS["dispute.start"] }).click();
    await expect(panel.getByText(TALK_TEXT)).toHaveCount(2, { timeout: TURN_WITHIN });
    await expect(panel.getByRole("button", { name: ENGLISH_WORDS["chat.send"] })).toBeVisible({ timeout: TURN_WITHIN });
    await panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"], exact: true }).click();
    await expect(panel.getByText(endedByPilot)).toHaveCount(2);
    await expect(panel.getByText(DECISION_REASON)).toHaveCount(2, { timeout: DEBRIEF_WITHIN });
    await expect(panel.getByText(endedByPilot)).toHaveCount(2);
    await panel.getByRole("button", { name: ENGLISH_WORDS["debrief.done"] }).click();
    await expect(page).toHaveURL("/");
  });

  test("a preparation that fails shows wait.no-flight with entry.start and how long a preparation takes, and gives no reason (IF-02, IF-06)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    const { words } = FLIGHT_LANGUAGES["hebrew-feminine"];
    await page.getByRole("radio", { name: words["language.hebrew"] }).check();
    await page.getByRole("radio", { name: words["language.feminine"] }).check();
    await whileHeld("package designer", async () => {
      await page.getByRole("button", { name: words["entry.start"] }).click();
      await expect(page).toHaveURL("/flight");
      await expect.poll(() => written("preparation chosen"), { timeout: PREPARED_WITHIN }).toBe(2);
      await refusePackagesFor(flightBundle(SECOND_PILOT).id);
    });
    await expect(page.getByRole("status")).toHaveText(words["wait.no-flight"], { timeout: PREPARED_WITHIN });
    expect(written("preparation failed")).toBe(1);
    await expect(page.getByText(words["entry.preparation"])).toBeVisible();
    await expect(page.getByRole("button")).toHaveText([words["entry.start"]]);
    await scan(page);
    await page.getByRole("radio", { name: words["language.english"] }).check();
    await expect(page.getByRole("status")).toHaveText(ENGLISH_WORDS["wait.no-flight"]);
    await expect(page.getByText(ENGLISH_WORDS["entry.preparation"])).toBeVisible();
    await scan(page);
  });

  test("a pilot who leaves while the flight is prepared is offered entry.continue, then entry.ready once it is, and neither says how long a preparation takes (IF-02, IF-04, IF-29)", async ({
    page,
  }) => {
    await signIn(page, SECOND_PILOT);
    await page.getByRole("radio", { name: ENGLISH_WORDS["language.english"] }).check();
    const offered = page.getByRole("button");
    const preparation = page.getByText(ENGLISH_WORDS["entry.preparation"]);
    await whileHeld("package designer", async () => {
      await offered.click();
      await expect(page).toHaveURL("/flight");
      await page.goto("/");
      await expect(offered).toHaveText([ENGLISH_WORDS["entry.continue"]]);
      await expect(preparation).toHaveCount(0);
    });
    await expect.poll(() => written("package flown"), { timeout: PREPARED_WITHIN }).toBe(1);
    await page.reload();
    await expect(offered).toHaveText([ENGLISH_WORDS["entry.ready"]]);
    await expect(preparation).toHaveCount(0);
  });
});
