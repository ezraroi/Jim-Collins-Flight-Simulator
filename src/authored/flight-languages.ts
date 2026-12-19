import { z } from "zod/v4";
import {
  ENGLISH_PILOT_OPTION_WORDS,
  ENGLISH_WORDS,
  HEBREW_PILOT_OPTION_WORDS,
  HEBREW_WORDS,
  type PilotOptionWords,
  type WordId,
  type Words,
} from "./interface-words";

export const FLIGHT_LANGUAGES_VERSION = "0.1";

/** IF-38 */
export const FlightLanguage = z.enum(["english", "hebrew-masculine", "hebrew-feminine"]);
export type FlightLanguage = z.infer<typeof FlightLanguage>;

/** IF-38 */
export const FIRST_PICKED_LANGUAGE: FlightLanguage = "english";

/** IF-38; ADR 0001 */
export const LANGUAGE_BEFORE_THE_CHOICE: FlightLanguage = "english";

interface LanguageData {
  text: string;
  words: Words;
  pilotOptionWords: PilotOptionWords;
  page: { lang: string; dir: "ltr" | "rtl" };
  name: WordId;
  formOfAddress?: WordId;
}

const HEBREW = {
  words: HEBREW_WORDS,
  pilotOptionWords: HEBREW_PILOT_OPTION_WORDS,
  page: { lang: "he", dir: "rtl" },
  name: "language.hebrew",
} as const;

/** IF-32, IF-38 */
export const FLIGHT_LANGUAGES: Readonly<Record<FlightLanguage, LanguageData>> = {
  english: {
    text: "flight-language-english.md",
    words: ENGLISH_WORDS,
    pilotOptionWords: ENGLISH_PILOT_OPTION_WORDS,
    page: { lang: "en", dir: "ltr" },
    name: "language.english",
  },
  "hebrew-masculine": {
    ...HEBREW,
    text: "flight-language-hebrew-masculine.md",
    formOfAddress: "language.masculine",
  },
  "hebrew-feminine": {
    ...HEBREW,
    text: "flight-language-hebrew-feminine.md",
    formOfAddress: "language.feminine",
  },
};
