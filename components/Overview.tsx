import { MONTHS, MONTHS_SHORT } from "@/lib/constants";
import { monthKey, peso, today } from "@/lib/format";
import { cardLabel, cardStats } from "@/lib/money";
import type { Card, Expense } from "@/lib/types";
import { StatTile } from "./StatTile";

/** Summarizes unpaid balance, current-month spending, and the next card due date. */
export function Overview({ cards, expenses }: { cards: Card[]; expenses: Expense[] }) {
  const unpaidExpenses = expenses.filter((expense) => expense.status !== "Paid");
  const totalUnpaidBalance = unpaidExpenses.reduce((sum, expense) => sum + expense.amount, 0);

  const currentMonthKey = monthKey(today());
  const currentMonthExpenses = expenses.filter((expense) => expense.date.startsWith(currentMonthKey) && expense.amount > 0);

  const nextDueCard = cards
    .map((card) => ({ card, stats: cardStats(card, expenses) }))
    .filter(({ stats }) => stats.due && stats.balance > 0)
    .sort((firstCard, secondCard) => firstCard.stats.due!.getTime() - secondCard.stats.due!.getTime())[0];

  return (
    <section aria-label="Buod" className="mx-auto mt-7 grid max-w-[1240px] grid-cols-1 gap-4 px-[max(4vw,16px)] md:grid-cols-3">
      <StatTile
        label="Kabuuang utang sa lahat ng card"
        value={peso(totalUnpaidBalance)}
        sub={unpaidExpenses.length ? `${unpaidExpenses.length} linyang hindi pa bayad` : "Wala kang utang. Ang galing!"}
      />
      <StatTile
        label="Nagastos ngayong buwan"
        value={peso(currentMonthExpenses.reduce((sum, expense) => sum + expense.amount, 0))}
        sub={`${currentMonthExpenses.length} swipe ngayong ${MONTHS[today().getMonth()]}`}
      />
      {nextDueCard ? (
        <StatTile
          label="Susunod na due"
          value={`${MONTHS_SHORT[nextDueCard.stats.due!.getMonth()]} ${nextDueCard.stats.due!.getDate()}`}
          sub={`${cardLabel(nextDueCard.card)} · ${peso(nextDueCard.stats.balance)} · ${nextDueCard.stats.daysToDue === 0 ? "ngayon na" : `${nextDueCard.stats.daysToDue} araw pa`}`}
          warn={(nextDueCard.stats.daysToDue ?? 99) <= 5}
        />
      ) : (
        <StatTile label="Susunod na due" value="—" sub={cards.length ? "Walang hinahabol na due" : "Magdagdag ng card para makita ang due"} />
      )}
    </section>
  );
}
