import { cardStats } from "@/lib/money";
import type { Card, Expense } from "@/lib/types";
import { CreditCardTile } from "./CreditCardTile";
import { SectionHeading } from "./SectionHeading";

interface Props {
  cards: Card[];
  expenses: Expense[];
  selectedCard: string;
  onView: (card: Card) => void;
  onMarkPaid: (card: Card) => void;
  onEdit: (card: Card) => void;
  onAdd: () => void;
}

/** Renders the card collection and add-card action, used by the dashboard. */
export function CardGrid({ cards, expenses, selectedCard, onView, onMarkPaid, onEdit, onAdd }: Props) {
  return (
    <section aria-labelledby="cards-h" className="mx-auto max-w-[1240px] px-[max(4vw,16px)]">
      <SectionHeading id="cards-h" title="Mga card mo" note={cards.length ? undefined : "Wala pang card — o mag-upload ng SOA, ako na ang gagawa."} />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
        {cards.map((card) => (
          <CreditCardTile
            key={card.id}
            card={card}
            stats={cardStats(card, expenses)}
            selected={selectedCard === card.id}
            onView={() => onView(card)}
            onMarkPaid={() => onMarkPaid(card)}
            onEdit={() => onEdit(card)}
          />
        ))}
        <button
          type="button"
          onClick={onAdd}
          className="flex min-h-60 flex-col items-center justify-center gap-1 rounded-[22px] border-2 border-dashed border-muted font-semibold transition hover:border-tinta hover:bg-white"
        >
          <span className="font-display text-5xl leading-none">+</span>
          Magdagdag ng card
        </button>
      </div>
    </section>
  );
}
