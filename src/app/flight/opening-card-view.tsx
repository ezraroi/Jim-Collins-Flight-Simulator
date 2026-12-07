// IF-07, IF-08, IF-32; #85, look E: the opening card as a hero card at the top of the conversation
import { WORDS } from "@/authored/interface-words";
import type { OpeningCard } from "@/mechanics/opening-card";

function Item({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`rounded-2xl bg-hero-foreground/10 p-4 ${wide === true ? "sm:col-span-2" : ""}`}>
      <dt className="text-xs font-semibold opacity-80">{label}</dt>
      <dd className="mt-1 leading-relaxed">{children}</dd>
    </div>
  );
}

export function OpeningCardView({ card }: { card: OpeningCard }) {
  return (
    <article className="flex w-full flex-col gap-5 rounded-3xl bg-hero p-8 text-hero-foreground shadow-lg">
      <p className="w-fit rounded-full bg-hero-foreground/15 px-3 py-1 text-xs font-semibold">
        {WORDS["card.simulated"]}
      </p>
      <p className="text-lg leading-relaxed whitespace-pre-line">{card.scene}</p>
      <dl className="grid gap-3 sm:grid-cols-2">
        <Item label={WORDS["card.your-role"]}>{card.pilotRole}</Item>
        <Item label={WORDS["card.client"]}>
          <span className="block font-medium">{card.client.name}</span>
          <span className="block opacity-80">{card.client.role}</span>
        </Item>
        <Item label={WORDS["card.requested"]} wide>
          {card.requested}
        </Item>
        {card.constraint === undefined ? null : (
          <Item label={WORDS["card.constraint"]} wide>
            {card.constraint}
          </Item>
        )}
      </dl>
      <p className="text-xs opacity-80">{WORDS["card.step-in"]}</p>
    </article>
  );
}
