"use client";
import { useState } from "react";
import { FLIGHT_LANGUAGES, FlightLanguage } from "@/authored/flight-languages";
import type { PaidBy } from "@/authored/flight-record.schema";
import type { WordId } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import { InLanguage, useWords } from "./language";
import { PaidByLine } from "./paid-by-line";

const NAMES = [...new Set(FlightLanguage.options.map((language) => FLIGHT_LANGUAGES[language].name))];
const named = (name: WordId) => FlightLanguage.options.filter((language) => FLIGHT_LANGUAGES[language].name === name);

const CHOICE =
  "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm has-checked:border-primary has-checked:ring-2 has-checked:ring-primary/30";

interface Picked {
  name: WordId;
  language: FlightLanguage | undefined;
}

function Choice({ picked, pick }: { picked: Picked; pick: (picked: Picked) => void }) {
  const { words } = useWords();
  const forms = named(picked.name);
  return (
    <>
      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-muted-foreground">{words["language.prompt"]}</legend>
        <div className="flex gap-2">
          {NAMES.map((name) => {
            const [first, ...others] = named(name);
            const page = first === undefined ? undefined : FLIGHT_LANGUAGES[first].page;
            return (
              <label key={name} className={CHOICE}>
                <input
                  type="radio"
                  name="name"
                  value={name}
                  checked={picked.name === name}
                  onChange={() => {
                    pick({ name, language: others.length === 0 ? first : undefined });
                  }}
                />
                <span {...page}>{words[name]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {forms.length < 2 ? null : (
        <fieldset>
          <legend className="mb-2 text-xs font-semibold text-muted-foreground">
            {words["language.form-of-address"]}
          </legend>
          <div className="flex gap-2">
            {forms.map((language) => {
              const { formOfAddress, name } = FLIGHT_LANGUAGES[language];
              return (
                <label key={language} className={CHOICE}>
                  <input
                    type="radio"
                    name="form-of-address"
                    value={language}
                    checked={picked.language === language}
                    onChange={() => {
                      pick({ name, language });
                    }}
                  />
                  <span>{words[formOfAddress ?? name]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
    </>
  );
}

function Screen({
  word,
  ready,
  picked,
  pick,
  paidBy,
}: {
  ready: FlightLanguage | undefined;
  word: "entry.about" | "wait.no-flight";
  picked: Picked;
  pick: (picked: Picked) => void;
  paidBy: PaidBy;
}) {
  const { words } = useWords();
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl bg-card p-10 text-center shadow-lg">
      <p
        {...(word === "wait.no-flight" ? { role: "status" } : {})}
        className="text-base leading-relaxed text-muted-foreground"
      >
        {words[word]}
      </p>
      {ready !== undefined && picked.language === ready ? null : (
        <p className="text-sm leading-relaxed text-muted-foreground">{words["entry.preparation"]}</p>
      )}
      <form method="post" action="/flights" className="flex w-full flex-col gap-5">
        <Choice picked={picked} pick={pick} />
        <input type="hidden" name="language" value={picked.language ?? ""} />
        <Button type="submit" className="h-11 w-full rounded-xl" size="lg" disabled={picked.language === undefined}>
          {words["entry.start"]}
        </Button>
      </form>
      <PaidByLine paidBy={paidBy} />
    </div>
  );
}

// IF-01, IF-02, IF-06, IF-38, IF-39
export function StartFlight({
  last,
  ready,
  word,
  paidBy,
}: {
  last: FlightLanguage;
  ready: FlightLanguage | undefined;
  word: "entry.about" | "wait.no-flight";
  paidBy: PaidBy;
}) {
  const [picked, setPicked] = useState<Picked>({ name: FLIGHT_LANGUAGES[last].name, language: last });
  return (
    <InLanguage language={picked.language ?? named(picked.name)[0] ?? last}>
      <Screen word={word} ready={ready} picked={picked} pick={setPicked} paidBy={paidBy} />
    </InLanguage>
  );
}
