import { CATEGORIES } from "@/lib/constants";
import { monthLabel } from "@/lib/format";
import { cardHint } from "@/lib/money";
import type { Card, ExpenseFilters as Filters } from "@/lib/types";
import { Dropdown } from "./ui/Dropdown";
import { Input } from "./ui/Field";

interface Props {
  filters: Filters;
  months: string[];
  cards: Card[];
  onChange: (next: Partial<Filters>) => void;
}

/** Renders month, card, category, and merchant filters for the expense list. */
export function ExpenseFilters({ filters, months, cards, onChange }: Props) {
  return (
    <div role="group" aria-label="Filters" className="mb-3.5 flex flex-wrap gap-2.5">
      <div className="w-[calc(50%-5px)] sm:w-44">
        <Dropdown
          ariaLabel="Buwan"
          value={filters.month}
          onChange={(month) => onChange({ month })}
          options={[...months.map((month) => ({ value: month, label: monthLabel(month) })), { value: "all", label: "Lahat ng buwan" }]}
        />
      </div>
      <div className="w-[calc(50%-5px)] sm:w-52">
        <Dropdown
          ariaLabel="Card"
          value={filters.card}
          onChange={(card) => onChange({ card })}
          options={[
            { value: "all", label: "Lahat ng card" },
            ...cards.map((card) => ({ value: card.id, label: card.name || card.bank || "Card", hint: cardHint(card) })),
            { value: "none", label: "Walang card", hint: "Cash" },
          ]}
        />
      </div>
      <div className="w-full sm:w-52">
        <Dropdown
          ariaLabel="Category"
          value={filters.category}
          onChange={(category) => onChange({ category })}
          options={[{ value: "all", label: "Lahat ng category" }, ...CATEGORIES.map((category) => ({ value: category, label: category }))]}
        />
      </div>
      <Input
        type="search"
        aria-label="Hanapin"
        placeholder="Hanapin ang merchant…"
        className="w-auto flex-[1_1_180px]"
        value={filters.query}
        onChange={(event) => onChange({ query: event.target.value })}
      />
    </div>
  );
}
