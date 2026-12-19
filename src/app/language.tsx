"use client";
import { createContext, useContext, useLayoutEffect, type ReactNode } from "react";
import { FIRST_PICKED_LANGUAGE, FLIGHT_LANGUAGES, type FlightLanguage } from "@/authored/flight-languages";

const LanguageContext = createContext<FlightLanguage | null>(null);

export function useWords() {
  const language = useContext(LanguageContext);
  if (language === null) throw new Error("a screen's words sit inside InLanguage");
  const { words, pilotOptionWords } = FLIGHT_LANGUAGES[language];
  return { words, pilotOptionWords };
}

// IF-32, IF-38
export function InLanguage({ language, children }: { language: FlightLanguage; children: ReactNode }) {
  const { page, words } = FLIGHT_LANGUAGES[language];
  const title = words["app.title"];
  useLayoutEffect(() => {
    const html = document.documentElement;
    const { lang, dir } = html;
    html.lang = page.lang;
    html.dir = page.dir;
    return () => {
      html.lang = lang;
      html.dir = dir;
    };
  }, [page]);
  return (
    <LanguageContext value={language}>
      <title>{title}</title>
      <div lang={page.lang} dir={page.dir} className="contents">
        <h1 className="sr-only">{title}</h1>
        {children}
      </div>
    </LanguageContext>
  );
}

export function BeforeLanguage() {
  const title = FLIGHT_LANGUAGES[FIRST_PICKED_LANGUAGE].words["app.title"];
  return (
    <>
      <title>{title}</title>
      <h1 className="sr-only">{title}</h1>
    </>
  );
}
