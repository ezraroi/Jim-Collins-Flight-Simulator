"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ExperienceOption, GivenExperience } from "@/mechanics/experience-feedback";
import { useWords } from "../language";

export interface ExperienceFeedbackView {
  options: readonly ExperienceOption[];
  given: readonly GivenExperience[];
}

export function ExperienceFeedback({ options, given }: ExperienceFeedbackView) {
  const { words, pilotOptionWords } = useWords();
  const router = useRouter();
  const [sentence, setSentence] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [feedbackIds] = useState(() => new Map(options.map((option) => [option, crypto.randomUUID()])));
  const isGiven = (option: ExperienceOption) => given.some((g) => g.option === option);
  const open = options.filter((option) => !isGiven(option));

  // IF-31
  const settled = (saved: boolean) => {
    setSending(false);
    setFailed(!saved);
    if (saved) setSentence("");
  };
  const give = (option: ExperienceOption) => {
    setSending(true);
    setFailed(false);
    void fetch("/flight/debrief/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ feedbackId: feedbackIds.get(option), option, pilotText: sentence }),
    }).then(
      (answer) => {
        settled(answer.ok);
        router.refresh();
      },
      () => {
        settled(false);
      },
    );
  };

  return (
    <section aria-labelledby="experience-feedback" className="flex flex-col gap-3 rounded-2xl bg-card p-6 shadow-sm">
      <h3 id="experience-feedback" className="text-sm font-semibold">
        {words["feedback.prompt"]}
      </h3>
      {open.length === 0 && sentence === "" ? null : (
        <textarea
          aria-label={words["optional-sentence"]}
          placeholder={words["optional-sentence"]}
          value={sentence}
          onChange={(event) => {
            setSentence(event.target.value);
          }}
          rows={2}
          className="min-h-12 resize-none rounded-xl border border-border bg-transparent px-3 py-2 text-sm outline-none"
        />
      )}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={option}
            type="button"
            variant="outline"
            className="rounded-xl"
            aria-pressed={isGiven(option)}
            disabled={sending || isGiven(option)}
            onClick={() => {
              give(option);
            }}
          >
            {pilotOptionWords[option]}
          </Button>
        ))}
      </div>
      {failed ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {words["failure.unexpected"]}
        </p>
      ) : null}
      {given.length === 0 ? null : (
        <>
          <ul className="flex flex-col gap-2 text-sm leading-relaxed">
            {given.map(({ option, pilotText }) => (
              <li key={option}>
                {pilotText === undefined ? pilotOptionWords[option] : `${pilotOptionWords[option]}: `}
                {pilotText === undefined ? null : <q dir="auto">{pilotText}</q>}
              </li>
            ))}
          </ul>
          <p role="status" className="text-sm text-muted-foreground">
            {words["feedback.acknowledgment"]}
          </p>
        </>
      )}
    </section>
  );
}
