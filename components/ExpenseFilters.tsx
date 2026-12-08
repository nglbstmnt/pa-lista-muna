import { CATEGORIES } from "@/lib/constants";
import { monthLabel } from "@/lib/format";
import { cardLabel } from "@/lib/money";
import type { Card, ExpenseFilters as Filters } from "@/lib/types";
import { Input, Select } from "./ui/Field";

interface Props {
  filters: Filters;
  months: string[];
  cards: Card[];
  onChange: (next: Partial<Filters>) => void;
}

export function ExpenseFilters({ filters, months, cards, onChange }: Props) {
  return (
    <div role="group" aria-label="Filters" className="mb-3.5 flex flex-wrap gap-2.5">
      <Select aria-label="Buwan" className="w-auto" value={filters.month} onChange={(e) => onChange({ month: e.target.value })}>
        {months.map((m) => (
          <option key={m} value={m}>
            {monthLabel(m)}
          </option>
        ))}
        <option value="all">Lahat ng buwan</option>
      </Select>
      <Select aria-label="Card" className="w-auto" value={filters.card} onChange={(e) => onChange({ card: e.target.value })}>
        <option value="all">Lahat ng card</option>
        {cards.map((c) => (
          <option key={c.id} value={c.id}>
            {cardLabel(c)}
          </option>
        ))}
        <option value="none">Walang card</option>
      </Select>
      <Select aria-label="Category" className="w-auto" value={filters.category} onChange={(e) => onChange({ category: e.target.value })}>
        <option value="all">Lahat ng category</option>
        {CATEGORIES.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </Select>
      <Input
        type="search"
        aria-label="Hanapin"
        placeholder="Hanapin ang merchant…"
        className="w-auto flex-[1_1_180px]"
        value={filters.query}
        onChange={(e) => onChange({ query: e.target.value })}
      />
    </div>
  );
}
