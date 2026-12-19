import { readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, test } from "vitest";
import { FLIGHT_LANGUAGES, FlightLanguage } from "@/authored/flight-languages";
import { filesUnderSrc, ROOT, SRC } from "./layout";

const CORE = ["mechanics", "worker"].map((folder) => join(SRC, folder) + sep);

const names = [...new Set(FlightLanguage.options.flatMap((language) => language.split("-")))];
const pages = Object.values(FLIGHT_LANGUAGES).flatMap(({ page }) => [page.lang, page.dir]);
const NAMES_A_LANGUAGE = new RegExp(`${names.join("|")}|["'\`](?:${[...new Set(pages)].join("|")})["'\`]`, "i");

const COMPARES_A_LANGUAGE =
  /[=!]==?\s*(?:FIRST_PICKED_LANGUAGE|LANGUAGE_BEFORE_THE_CHOICE)|(?:FIRST_PICKED_LANGUAGE|LANGUAGE_BEFORE_THE_CHOICE)\s*[=!]==?/;

const problemsIn = (source: string) => [
  ...(/\p{Script=Hebrew}/u.test(source) ? ["holds Hebrew text"] : []),
  ...(NAMES_A_LANGUAGE.test(source) || COMPARES_A_LANGUAGE.test(source) ? ["names a particular language"] : []),
];

describe("the core passes the flight's language on and never inspects it (IF-38; #154)", () => {
  test("no product code in src/mechanics/ or src/worker/ holds Hebrew text or names a particular language", () => {
    const core = filesUnderSrc()
      .filter((file) => CORE.some((folder) => file.startsWith(folder)))
      .filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts"));
    expect(core.length).toBeGreaterThan(0);
    const failures = core.flatMap((file) =>
      problemsIn(readFileSync(file, "utf8")).map((problem) => `${relative(ROOT, file)} ${problem}`),
    );
    expect(failures).toEqual([]);
  });

  test.each([
    `const TITLE = "הטיסה";`,
    `if (language === "hebrew-feminine") return;`,
    `if (language.startsWith("hebrew")) return;`,
    `if (language !== "english") return;`,
    `if (language === FIRST_PICKED_LANGUAGE) return;`,
    `if (page.dir === "rtl") return;`,
    `if (page.lang === 'he') return;`,
  ])("the check fails on planted code: %s", (line) => {
    expect(problemsIn(line)).not.toEqual([]);
  });

  test("the check passes code that only passes the language on", () => {
    expect(problemsIn(`const text = file(texts, FLIGHT_LANGUAGES[languageOf(record)].text);`)).toEqual([]);
  });
});
