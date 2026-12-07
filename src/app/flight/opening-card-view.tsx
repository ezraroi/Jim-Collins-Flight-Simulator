// IF-07, IF-08, IF-09, IF-32
import { WORDS } from "@/authored/interface-words";
import type { OpeningCard } from "@/mechanics/opening-card";

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="text-base leading-relaxed">{children}</dd>
    </div>
  );
}

export function OpeningCardView({ card }: { card: OpeningCard }) {
  return (
    <article className="flex w-full max-w-2xl flex-col gap-6 rounded-3xl bg-card p-8 shadow-lg">
      <p className="text-sm font-medium text-muted-foreground">{WORDS["card.simulated"]}</p>
      <p className="text-base leading-relaxed whitespace-pre-line">{card.scene}</p>
      <dl className="flex flex-col gap-4">
        <Item label={WORDS["card.your-role"]}>{card.pilotRole}</Item>
        <Item label={WORDS["card.client"]}>
          <span className="block font-medium">{card.client.name}</span>
          <span className="block text-muted-foreground">{card.client.role}</span>
        </Item>
        <Item label={WORDS["card.requested"]}>{card.requested}</Item>
        {card.constraint === undefined ? null : <Item label={WORDS["card.constraint"]}>{card.constraint}</Item>}
      </dl>
      <p className="text-sm text-muted-foreground">{WORDS["card.step-in"]}</p>
    </article>
  );
}
