import { MONTHS, MONTHS_SHORT } from "@/lib/constants";
import { monthKey, peso, today } from "@/lib/format";
import { cardLabel, cardStats } from "@/lib/money";
import type { Card, Expense } from "@/lib/types";
import { StatTile } from "./StatTile";

export function Overview({ cards, expenses }: { cards: Card[]; expenses: Expense[] }) {
  const unpaid = expenses.filter((e) => e.status !== "Paid");
  const total = unpaid.reduce((a, e) => a + e.amount, 0);

  const mk = monthKey(today());
  const thisMonth = expenses.filter((e) => e.date.startsWith(mk) && e.amount > 0);

  const next = cards
    .map((c) => ({ c, st: cardStats(c, expenses) }))
    .filter((x) => x.st.due && x.st.balance > 0)
    .sort((a, b) => a.st.due!.getTime() - b.st.due!.getTime())[0];

  return (
    <section aria-label="Buod" className="mx-auto mt-7 grid max-w-[1240px] grid-cols-1 gap-4 px-[max(4vw,16px)] md:grid-cols-3">
      <StatTile
        label="Kabuuang utang sa lahat ng card"
        value={peso(total)}
        sub={unpaid.length ? `${unpaid.length} linyang hindi pa bayad` : "Wala kang utang. Ang galing!"}
      />
      <StatTile
        label="Nagastos ngayong buwan"
        value={peso(thisMonth.reduce((a, e) => a + e.amount, 0))}
        sub={`${thisMonth.length} swipe ngayong ${MONTHS[today().getMonth()]}`}
      />
      {next ? (
        <StatTile
          label="Susunod na due"
          value={`${MONTHS_SHORT[next.st.due!.getMonth()]} ${next.st.due!.getDate()}`}
          sub={`${cardLabel(next.c)} · ${peso(next.st.balance)} · ${next.st.daysToDue === 0 ? "ngayon na" : `${next.st.daysToDue} araw pa`}`}
          warn={(next.st.daysToDue ?? 99) <= 5}
        />
      ) : (
        <StatTile label="Susunod na due" value="—" sub={cards.length ? "Walang hinahabol na due" : "Magdagdag ng card para makita ang due"} />
      )}
    </section>
  );
}
