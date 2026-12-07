"use client";
// IF-27, IF-28, IF-23, IF-29; MVP §8: about one tap and an optional sentence
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PILOT_OPTION_WORDS, WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import type { ExperienceOption } from "@/mechanics/experience-feedback";

export interface ExperienceFeedbackView {
  options: readonly ExperienceOption[];
  given: readonly ExperienceOption[];
}

export function ExperienceFeedback({ options, given }: ExperienceFeedbackView) {
  const router = useRouter();
  const [sentence, setSentence] = useState("");
  const [sending, setSending] = useState(false);
  const [feedbackIds] = useState(() => new Map(options.map((option) => [option, crypto.randomUUID()])));
  const open = options.filter((option) => !given.includes(option));

  const give = (option: ExperienceOption) => {
    setSending(true);
    void fetch("/flight/debrief/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ feedbackId: feedbackIds.get(option), option, pilotText: sentence }),
    }).then(() => {
      setSentence("");
      setSending(false);
      router.refresh();
    });
  };

  return (
    <section aria-labelledby="experience-feedback" className="flex flex-col gap-3 rounded-2xl bg-card p-6 shadow-sm">
      <h3 id="experience-feedback" className="text-sm font-semibold">
        {WORDS["feedback.prompt"]}
      </h3>
      {open.length === 0 ? null : (
        <textarea
          aria-label={WORDS["optional-sentence"]}
          placeholder={WORDS["optional-sentence"]}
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
            aria-pressed={given.includes(option)}
            disabled={sending || given.includes(option)}
            onClick={() => {
              give(option);
            }}
          >
            {PILOT_OPTION_WORDS[option]}
          </Button>
        ))}
      </div>
      {given.length === 0 ? null : (
        <p role="status" className="text-sm text-muted-foreground">
          {WORDS["feedback.acknowledgment"]}
        </p>
      )}
    </section>
  );
}
