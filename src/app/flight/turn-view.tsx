"use client";
import type { ShownTurn } from "@/mechanics/conversation";
import type { OpeningCard } from "@/mechanics/opening-card";
import { useWords } from "../language";

export type Client = OpeningCard["client"];

function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n\n+/).map((paragraph, i) => (
        <p key={i} className="whitespace-pre-line not-first:mt-2.5">
          {paragraph}
        </p>
      ))}
    </>
  );
}

export function TurnView({ from, text, client }: { from: ShownTurn["from"]; text: string; client: Client }) {
  const { words } = useWords();
  if (from === "simulator")
    return (
      <section
        aria-label={words["voice.simulator"]}
        className="rounded-2xl border-2 border-dashed border-primary/35 bg-card px-6 py-5"
      >
        <h2 className="mb-2 text-sm font-semibold text-primary">{words["voice.simulator"]}</h2>
        <div className="leading-relaxed">
          <Paragraphs text={text} />
        </div>
      </section>
    );
  if (from === "client")
    return (
      <div className="flex flex-col gap-1">
        <h2 className="flex gap-1.5 text-xs">
          <span className="font-semibold">{client.name}</span>
          <span className="text-muted-foreground">{client.label}</span>
        </h2>
        <div className="max-w-[34rem] rounded-2xl rounded-ss-md bg-card px-4 py-3 leading-relaxed shadow-sm">
          <Paragraphs text={text} />
        </div>
      </div>
    );
  return (
    <div className="flex justify-end">
      <div className="max-w-[30rem] rounded-2xl rounded-ee-md bg-primary px-4 py-3 leading-relaxed text-primary-foreground shadow-sm">
        <div dir="auto">
          <Paragraphs text={text} />
        </div>
      </div>
    </div>
  );
}
